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

/* side view gun, muzzle toward +x, rear at x=0, centred on y=0 */
function drawGunSprite(ctx, key, skin, s){
  const kind = (WEAPONS[key] && WEAPONS[key].kind) || key || 'pistol';
  const body = skin ? skin.colors[0] : '#8f97a6';
  const accent = skin ? skin.colors[1] : '#4a5261';
  const pattern = skin ? skin.pattern : 'none';
  ctx.save();
  ctx.scale(s || 1, s || 1);
  const dark = '#222833';
  const steel = '#c3cbd8';

  const block = (x, y, w, h, c) => {
    ctx.fillStyle = 'rgba(6,10,18,.75)';
    ctx.fillRect(x - 1.2, y - 1.2, w + 2.4, h + 2.4);
    ctx.fillStyle = c; ctx.fillRect(x, y, w, h);
  };
  const barrel = (x, w, h) => { block(x, -h/2, w, h, steel); block(x, -h/2, w, Math.max(1, h*0.3), 'rgba(255,255,255,.35)'); };

  if (kind === 'pistol' || kind === 'pistolAuto'){
    const L = kind === 'pistol' ? 26 : 31;
    block(0, -4, L - 4, 8, body);           // slide
    barrel(L - 6, 6, 4);                     // muzzle
    block(2, 3, 8, 13, dark);                // grip
    block(3, 4, 6, 11, accent);              // grip panel
    block(6, 4, 10, 5, 'rgba(0,0,0,.35)');   // ejection port
    if (kind === 'pistolAuto') block(10, 6, 7, 12, accent); // extended mag
    gunPattern(ctx, 1, -3, L - 6, 6, pattern, accent);
  } else if (kind === 'smg'){
    block(-4, -3, 8, 6, dark);               // stock
    block(0, -5, 30, 10, body);              // body
    barrel(30, 10, 4);
    block(4, 5, 9, 16, dark);                // mag
    block(5, 6, 7, 14, accent);
    block(14, 5, 7, 11, dark);               // grip
    block(20, -8, 8, 3, accent);             // rail
    gunPattern(ctx, 2, -4, 26, 8, pattern, accent);
  } else if (kind === 'ar'){
    block(-6, -3, 8, 6, dark);               // stock
    block(0, -5, 40, 10, body);              // receiver
    barrel(40, 12, 4);
    block(10, 5, 9, 18, dark);               // curved mag
    block(11, 6, 7, 16, accent);
    block(24, 5, 7, 11, dark);               // grip
    block(6, -10, 12, 3, accent);            // rail
    block(34, -7, 5, 2, steel);              // sight
    gunPattern(ctx, 2, -4, 34, 8, pattern, accent);
  } else if (kind === 'dmr'){
    block(-8, -3, 9, 6, dark);
    block(0, -5, 44, 10, body);
    barrel(44, 14, 3.6);
    block(10, 5, 8, 16, dark);
    block(11, 6, 6, 14, accent);
    block(24, 5, 7, 11, dark);
    block(12, -13, 18, 6, dark);             // scope body
    block(13, -12, 16, 3, accent);
    block(20, -7, 3, 3, dark);
    gunPattern(ctx, 2, -4, 38, 8, pattern, accent);
  } else if (kind === 'sniper'){
    block(-10, -3, 12, 6, dark);
    block(0, -5, 30, 10, body);
    barrel(30, 38, 3);
    block(8, 5, 8, 15, dark);
    block(9, 6, 6, 13, accent);
    block(24, 5, 7, 10, dark);
    block(8, -15, 24, 7, dark);              // long scope
    block(9, -14, 22, 3, accent);
    block(18, -8, 3, 4, dark);
    block(34, 2, 6, 4, steel);               // bipod mount
    gunPattern(ctx, 2, -4, 26, 8, pattern, accent);
  } else if (kind === 'shotgun'){
    block(-8, -3, 10, 6, dark);              // stock
    block(0, -5, 34, 10, body);
    barrel(34, 14, 7);
    block(14, 5, 16, 6, accent);             // pump
    block(26, 5, 7, 11, dark);               // grip
    gunPattern(ctx, 2, -4, 30, 8, pattern, accent);
  } else { /* lmg */
    block(-10, -4, 12, 8, dark);
    block(0, -6, 40, 12, body);
    barrel(40, 20, 4.5);
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(16, 12, 11, 0, 6.284); ctx.fill();   // drum
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(16, 12, 6.5, 0, 6.284); ctx.fill();
    block(30, 6, 8, 12, dark);               // grip
    block(46, 4, 4, 14, steel);              // bipod leg
    block(46, -18, 4, 14, steel);
    block(8, -10, 16, 3, accent);
    gunPattern(ctx, 2, -5, 36, 10, pattern, accent);
  }
  ctx.restore();
}

/* ---------------- drawing ---------------- */
const SKIN_TONES = ['#e8b48a','#c98d5f','#8d5a34','#f0c9a6','#7a4a2a'];
const BOT_TINTS = ['#e63946','#c22a37','#ff5c6a','#a81f2c'];

function drawFighter(ctx, f, t){
  if (!f.alive) return;
  const skin = SKIN_BY_ID[f.skinId] || SKIN_BY_ID[f.weapon + '_std'];
  const team = f.isBot ? (f.tint || BOT_TINTS[0]) : '#2f6bff';
  const teamDark = f.isBot ? '#6d1620' : '#1a3a8f';
  const tone = SKIN_TONES[f.tone || 0];
  const walk = f.walk || 0;
  const sw = Math.sin(walk) * 3.2;
  const R = f.r;

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.fillStyle = 'rgba(0,0,0,.38)';
  ctx.beginPath(); ctx.ellipse(3, 7, R*1.25, R*0.9, 0, 0, 6.284); ctx.fill();
  ctx.rotate(f.angle);

  // legs
  ctx.fillStyle = '#242b38';
  ctx.beginPath(); ctx.ellipse(-R*0.15 + sw*0.5, -R*0.55, R*0.62, R*0.34, 0, 0, 6.284); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-R*0.15 - sw*0.5,  R*0.55, R*0.62, R*0.34, 0, 0, 6.284); ctx.fill();
  ctx.fillStyle = '#141a24';
  ctx.beginPath(); ctx.arc(R*0.34 + sw*0.5, -R*0.55, R*0.26, 0, 6.284); ctx.fill();
  ctx.beginPath(); ctx.arc(R*0.34 - sw*0.5,  R*0.55, R*0.26, 0, 6.284); ctx.fill();

  // torso
  const grad = ctx.createLinearGradient(-R, -R, R, R);
  grad.addColorStop(0, f.hitT > 0 ? '#ffffff' : team);
  grad.addColorStop(1, teamDark);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, 0, R*1.02, R*1.28, 0, 0, 6.284); ctx.fill();
  // vest
  if (f.armor > 0){
    ctx.fillStyle = 'rgba(120,180,255,.55)';
    ctx.beginPath(); ctx.ellipse(R*0.05, 0, R*0.62, R*1.05, 0, 0, 6.284); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 2; ctx.stroke();

  // arms + gun
  const gl = f.weapon === 'sniper' ? 30 : (f.weapon === 'shotgun' ? 23 : (f.weapon === 'smg' ? 21 : 17));
  const gw = f.weapon === 'shotgun' ? 7 : (f.weapon === 'sniper' ? 5 : 6);
  ctx.fillStyle = tone;
  ctx.beginPath(); ctx.ellipse(R*0.55, -R*0.62, R*0.42, R*0.28, -0.5, 0, 6.284); ctx.fill();
  ctx.beginPath(); ctx.ellipse(R*0.55,  R*0.62, R*0.42, R*0.28,  0.5, 0, 6.284); ctx.fill();

  const glen = (GUN_LEN[f.weapon] || 30);
  ctx.save();
  ctx.translate(R*0.72, 0);
  drawGunSprite(ctx, f.weapon, skin, 0.62);
  const w = WEAPONS[f.weapon];
  if (f.fireT > w.rate - 0.06){
    ctx.fillStyle = 'rgba(255,214,102,.95)';
    const tip = glen * 0.62;
    ctx.beginPath(); ctx.moveTo(tip, 0); ctx.lineTo(tip + 12, -5); ctx.lineTo(tip + 12, 5); ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // head + helmet
  ctx.fillStyle = tone;
  ctx.beginPath(); ctx.arc(R*0.12, 0, R*0.62, 0, 6.284); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = teamDark;
  ctx.beginPath(); ctx.arc(R*0.02, 0, R*0.58, Math.PI*0.55, Math.PI*1.45); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  ctx.beginPath(); ctx.arc(R*0.02, -R*0.2, R*0.2, 0, 6.284); ctx.fill();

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
