/* fighters, bullets, loot, particles + their drawing */

const SKIN_COLORS = { player: '#2f6bff', bot: '#e63946' };

function makeFighter(opts){
  const f = {
    x: opts.x, y: opts.y,
    r: opts.isBot ? CFG.botRadius : CFG.playerRadius,
    hp: CFG.playerHp, maxHp: CFG.playerHp, armor: 0,
    speed: opts.isBot ? CFG.botSpeed : CFG.playerSpeed,
    angle: rnd(-Math.PI, Math.PI), moveAng: 0,
    alive: true, isBot: !!opts.isBot,
    weapon: 'pistol', bags: {}, fireT: 0, reloading: false, reloadT: 0,
    kills: 0, hitT: 0, skinId: 'pistol_std', name: opts.name || '',
    tint: opts.isBot ? BOT_TINTS[Math.floor(Math.random()*BOT_TINTS.length)] : '#2f6bff',
    charId: opts.isBot ? ('bot' + Math.floor(Math.random()*4)) : (typeof Profile !== 'undefined' ? Profile.equippedChar() : 'op'),
    tone: Math.floor(Math.random()*SKIN_TONES.length), walk: 0,
    ai: null, lastHitBy: null, spawnT: 0
  };
  f.bags.pistol = { mag: WEAPONS.pistol.mag, reserve: 36 };
  if (opts.isBot){
    f.ai = {
      state: 'loot', target: null, retarget: 0, aimErr: 0,
      skill: rnd(0.5, 1.0), wander: null, reaction: 0,
      calm: rnd(14, 36), aimT: 0, burst: 0
    };
    // bots start with a random gun so fights happen early
    const wk = pick(['pistol','smg','shotgun','smg','pistol']);
    giveWeapon(f, wk);
  }
  return f;
}

function giveWeapon(f, type, ammo){
  const w = WEAPONS[type];
  if (!w) return;
  if (!f.bags[type]) f.bags[type] = { mag: w.mag, reserve: w.mag * 2 };
  if (ammo) f.bags[type].reserve += ammo;
  f.weapon = type;
  f.reloading = false; f.reloadT = 0;
  f.skinId = f.isBot ? (type + '_std') : Profile.equippedSkin(type).id;
}

/* if the current gun is completely dry, switch to something that still shoots */
function ensureUsableWeapon(f){
  const b = f.bags[f.weapon];
  if (b && (b.mag > 0 || b.reserve > 0)) return;
  let best = null, bestAmmo = 0;
  for (const k in f.bags){
    const g = f.bags[k];
    const ammo = g.mag + g.reserve;
    if (ammo > bestAmmo){ bestAmmo = ammo; best = k; }
  }
  if (best) giveWeapon(f, best);
}

function bagOf(f){ return f.bags[f.weapon] || (f.bags[f.weapon] = { mag: 0, reserve: 0 }); }

function startReload(f){
  const w = WEAPONS[f.weapon], b = bagOf(f);
  if (f.reloading || b.mag >= w.mag || b.reserve <= 0) return false;
  f.reloading = true; f.reloadT = w.reload;
  if (!f.isBot) Sfx.reload();
  return true;
}

function finishReload(f){
  const w = WEAPONS[f.weapon], b = bagOf(f);
  const need = w.mag - b.mag;
  const take = Math.min(need, b.reserve);
  b.mag += take; b.reserve -= take;
  f.reloading = false; f.reloadT = 0;
}

function canFire(f){
  const b = bagOf(f);
  return f.alive && !f.reloading && f.fireT <= 0 && b.mag > 0;
}

/* fires one shot (or a shotgun spread); returns array of bullets */
function fireWeapon(f, aim, out){
  const w = WEAPONS[f.weapon], b = bagOf(f);
  if (b.mag <= 0){ startReload(f); return false; }
  b.mag--; f.fireT = w.rate;
  const dmgMul = f.isBot ? CFG.botDmgMul : 1;
  const skin = SKIN_BY_ID[f.skinId] || SKIN_BY_ID[f.weapon + '_std'];
  const bx = f.x + Math.cos(aim) * (f.r + 12);
  const by = f.y + Math.sin(aim) * (f.r + 12);
  for (let i = 0; i < w.pellets; i++){
    const a = aim + (Math.random() - 0.5) * w.spread * 2;
    const sp = w.speed * (w.pellets > 1 ? rnd(0.85, 1.05) : 1);
    out.push({
      x: bx, y: by, px: bx, py: by,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      dmg: w.dmg * dmgMul, life: w.range / sp, owner: f, color: skin.colors[1],
      big: w.key === 'sniper' || w.key === 'shotgun'
    });
  }
  if (!f.isBot || dist(f.x, f.y, Game.player.x, Game.player.y) < 900) Sfx.shot(w.sfx);
  // muzzle flash particles
  for (let i = 0; i < 4; i++){
    Game.particles.push({ x: bx, y: by, vx: Math.cos(aim + rnd(-0.4,0.4)) * rnd(60,200),
      vy: Math.sin(aim + rnd(-0.4,0.4)) * rnd(60,200), life: 0.14, max: 0.14,
      c: '#ffd166', s: rnd(2,4) });
  }
  return true;
}

/* damage with armor absorbing 60% while it lasts */
function damageFighter(f, amount, source){
  if (!f.alive) return;
  let left = amount;
  if (f.armor > 0){
    const absorbed = Math.min(f.armor, amount * 0.6);
    f.armor -= absorbed; left -= absorbed;
  }
  f.hp -= left;
  f.hitT = 0.14;
  f.lastHitBy = source || null;
  if (f.hp <= 0){ f.hp = 0; f.alive = false; }
}

/* ---------------- gun sprites (our own shapes) ---------------- */
const GUN_LEN = { pistol:26, pistolAuto:31, smg:40, ar:52, dmr:58, sniper:68, shotgun:48, lmg:60 };

function gunPattern(ctx, x, y, w, h, pattern, accent){
  ctx.fillStyle = accent;
  if (pattern === 'stripe'){
    for (let i = x + 4; i < x + w - 2; i += 7) ctx.fillRect(i, y, 3, h);
  } else if (pattern === 'flame'){
    for (let i = x + 3; i < x + w - 2; i += 9){
      ctx.beginPath();
      ctx.moveTo(i, y + h); ctx.lineTo(i + 3, y + h * 0.25); ctx.lineTo(i + 6, y + h);
      ctx.closePath(); ctx.fill();
    }
  } else if (pattern === 'dots'){
    for (let i = x + 4; i < x + w - 2; i += 8){
      ctx.beginPath(); ctx.arc(i, y + h * 0.5, 2, 0, 6.284); ctx.fill();
    }
  } else if (pattern === 'ice'){
    for (let i = x + 4; i < x + w - 2; i += 6) ctx.fillRect(i, y, 2, h * 0.55);
  } else if (pattern === 'neon'){
    ctx.fillRect(x, y + h * 0.15, w, 2.2);
  } else if (pattern === 'gold'){
    ctx.fillRect(x, y + h * 0.3, w, 2);
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.fillRect(x + w * 0.1, y + h * 0.1, w * 0.35, 1.4);
  }
}

/* side view gun sprite: baked once in art.js, blitted here (rear at x=0, centred on y=0) */
function drawGunSprite(ctx, key, skin, s){
  const a = Art.gun(key, skin && skin.id);
  const k = s || 1;
  const w = a.w * k, h = a.h * k;
  ctx.drawImage(a.cv, 0, -h / 2, w, h);
}

/* ---------------- drawing ---------------- */
const SKIN_TONES = ['#e8b48a','#c98d5f','#8d5a34','#f0c9a6','#7a4a2a'];
const BOT_TINTS = ['#e63946','#c22a37','#ff5c6a','#a81f2c'];

function drawFighter(ctx, f, t){
  if (!f.alive) return;
  const skin = SKIN_BY_ID[f.skinId] || SKIN_BY_ID[f.weapon + '_std'];
  const team = f.isBot ? (f.tint || BOT_TINTS[0]) : '#2f6bff';
  const walk = f.walk || 0;
  const sw = Math.sin(walk);
  const R = f.r;
  const w = WEAPONS[f.weapon] || WEAPONS.pistol;
  const glen = (GUN_LEN[f.weapon] || 30);

  // shadow + team ring, unrotated
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.fillStyle = 'rgba(0,0,0,.42)';
  ctx.beginPath(); ctx.ellipse(2, R * 0.62, R * 1.5, R * 1.05, 0, 0, 6.284); ctx.fill();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = team; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, 0, R * 1.55, 0, 6.284); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.rotate(f.angle);

  // baked operator sprite (helmet, mask, vest, pouches, boots)
  const art = Art.char(f.charId || (f.isBot ? 'bot0' : 'op'));
  const k = (R * 4.75) / art.w;
  ctx.save();
  ctx.translate(sw * 1.1, 0);
  ctx.drawImage(art.cv, -art.w * k / 2, -art.h * k / 2, art.w * k, art.h * k);
  ctx.restore();

  // hit flash
  if (f.hitT > 0){
    ctx.globalAlpha = Math.min(0.6, f.hitT * 2.2);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, 0, R * 1.15, 0, 6.284); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // held weapon + muzzle flash
  ctx.save();
  ctx.translate(R * 0.62, 0);
  drawGunSprite(ctx, f.weapon, skin, 0.72);
  if (f.fireT > w.rate - 0.06){
    const tip = glen * 0.72;
    ctx.fillStyle = 'rgba(255,226,120,.95)';
    ctx.beginPath(); ctx.moveTo(tip, 0); ctx.lineTo(tip + 16, -6.5); ctx.lineTo(tip + 11, 0); ctx.lineTo(tip + 16, 6.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.arc(tip + 3, 0, 3.4, 0, 6.284); ctx.fill();
  }
  ctx.restore();

  // reload ring
  if (f.reloading){
    const p = 1 - f.reloadT / w.reload;
    ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, R + 8, -Math.PI/2, -Math.PI/2 + p*6.284); ctx.stroke();
  }
  ctx.restore();

  if (f.armor > 0){
    ctx.strokeStyle = 'rgba(120,180,255,.75)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 5, -Math.PI/2, -Math.PI/2 + 6.284*(f.armor/100)); ctx.stroke();
  }
  if (f.hp < f.maxHp){
    const bw = 36, bh = 4;
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(f.x - bw/2, f.y - f.r - 16, bw, bh);
    ctx.fillStyle = f.isBot ? '#ff6b74' : '#7fe0a0';
    ctx.fillRect(f.x - bw/2, f.y - f.r - 16, bw * (f.hp/f.maxHp), bh);
  }
}

function drawBullet(ctx, b){
  ctx.strokeStyle = b.color;
  ctx.lineWidth = b.big ? 3.4 : 2.2;
  ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath(); ctx.arc(b.x, b.y, b.big ? 2.4 : 1.5, 0, 6.284); ctx.fill();
}

const LOOT_STYLE = {
  weapon: { c:'#ffd166' },
  ammo:   { c:'#9fd0ff' },
  armor:  { c:'#7fa8ff' },
  med:    { c:'#7fe0a0' }
};

function roundRect(ctx, x, y, w, h, r){
  if (ctx.roundRect){ ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath();
}

function drawLoot(ctx, l, t){
  const pulse = 1 + Math.sin(t*3 + l.x*0.05) * 0.05;
  const st = LOOT_STYLE[l.type];
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(2, 5, 14, 9, 0, 0, 6.284); ctx.fill();
  ctx.scale(pulse, pulse);

  if (l.type === 'weapon'){
    const skin = SKIN_BY_ID[(l.weapon || 'pistol') + '_std'];
    ctx.fillStyle = 'rgba(12,18,32,.94)';
    roundRect(ctx, -15, -15, 30, 30, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 1.8; ctx.stroke();
    const gl = GUN_LEN[l.weapon] || 26, gs = 0.44;
    ctx.save();
    ctx.translate(-gl * gs / 2, 0);
    drawGunSprite(ctx, l.weapon, skin, gs);
    ctx.restore();
  } else if (l.type === 'ammo'){
    ctx.fillStyle = 'rgba(12,18,32,.9)';
    roundRect(ctx, -13, -11, 26, 22, 5); ctx.fill();
    ctx.strokeStyle = st.c; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = st.c;
    for (let i=-7;i<=7;i+=7) ctx.fillRect(i-1.6, -7, 3.2, 9);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-9, 3, 18, 3);
  } else if (l.type === 'armor'){
    ctx.fillStyle = st.c;
    ctx.beginPath();
    ctx.moveTo(0,-13); ctx.lineTo(11,-6); ctx.lineTo(9,11); ctx.lineTo(-9,11); ctx.lineTo(-11,-6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(11,16,32,.45)'; ctx.fillRect(-4,-5,8,10);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.4; ctx.stroke();
  } else {
    ctx.fillStyle = st.c;
    roundRect(ctx, -12, -9, 24, 20, 5); ctx.fill();
    ctx.fillStyle = 'rgba(11,16,32,.85)';
    ctx.fillRect(-7, -1, 14, 4); ctx.fillRect(-2, -5, 4, 12);
    ctx.strokeStyle = st.c; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -9, 5, Math.PI, 0); ctx.stroke();
  }
  ctx.restore();
}
