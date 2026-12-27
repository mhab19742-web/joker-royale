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

/* ---------------- drawing ---------------- */

function drawFighter(ctx, f, t){
  if (!f.alive) return;
  const skin = SKIN_BY_ID[f.skinId] || SKIN_BY_ID[f.weapon + '_std'];
  const base = f.isBot ? SKIN_COLORS.bot : SKIN_COLORS.player;
  ctx.save();
  ctx.translate(f.x, f.y);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(3, 5, f.r * 1.05, f.r * 0.9, 0, 0, 6.284); ctx.fill();

  // body
  ctx.rotate(f.angle);
  const grad = ctx.createRadialGradient(-f.r*0.3, -f.r*0.3, 2, 0, 0, f.r);
  grad.addColorStop(0, f.hitT > 0 ? '#ffffff' : (f.isBot ? '#ff7d86' : '#7fa8ff'));
  grad.addColorStop(1, base);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(0, 0, f.r, 0, 6.284); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.stroke();

  // gun (skin colors + pattern)
  const gl = f.weapon === 'sniper' ? 26 : (f.weapon === 'shotgun' ? 20 : (f.weapon === 'smg' ? 18 : 15));
  const gw = f.weapon === 'shotgun' ? 7 : (f.weapon === 'sniper' ? 5 : 6);
  ctx.save();
  ctx.translate(f.r - 2, 0);
  ctx.fillStyle = skin.colors[0];
  ctx.fillRect(0, -gw / 2, gl, gw);
  ctx.fillStyle = skin.colors[1];
  if (skin.pattern === 'stripe' || skin.pattern === 'flame'){
    for (let i = 3; i < gl; i += 6) ctx.fillRect(i, -gw / 2, 2.5, gw);
  } else if (skin.pattern === 'dots'){
    for (let i = 4; i < gl; i += 6){ ctx.beginPath(); ctx.arc(i, 0, 1.8, 0, 6.284); ctx.fill(); }
  } else if (skin.pattern === 'ice'){
    for (let i = 4; i < gl; i += 5){ ctx.fillRect(i, -gw/2, 1.6, gw * 0.5); }
  } else if (skin.pattern === 'neon'){
    ctx.shadowColor = skin.colors[0]; ctx.shadowBlur = 10;
    ctx.fillRect(0, -gw/2, gl, 2); ctx.shadowBlur = 0;
  } else if (skin.pattern === 'gold'){
    ctx.fillRect(0, -gw/2, gl, 2);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(2, -gw/2 + 1, gl * 0.4, 1.2);
  }
  ctx.restore();

  // reload spinner
  if (f.reloading){
    const w = WEAPONS[f.weapon];
    const p = 1 - f.reloadT / w.reload;
    ctx.rotate(0);
    ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, f.r + 7, -Math.PI/2, -Math.PI/2 + p * 6.284); ctx.stroke();
  }
  ctx.restore();

  // armor ring
  if (f.armor > 0){
    ctx.strokeStyle = 'rgba(120,180,255,.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r + 4, 0, 6.284 * (f.armor / 100)); ctx.stroke();
  }
  // hp bar above bots
  if (f.hp < f.maxHp){
    const w = 34, h = 4;
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(f.x - w/2, f.y - f.r - 13, w, h);
    ctx.fillStyle = f.isBot ? '#ff6b74' : '#7fe0a0';
    ctx.fillRect(f.x - w/2, f.y - f.r - 13, w * (f.hp / f.maxHp), h);
  }
}

function drawBullet(ctx, b){
  ctx.strokeStyle = b.color;
  ctx.lineWidth = b.big ? 3.4 : 2.2;
  ctx.beginPath();
  ctx.moveTo(b.px, b.py);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(b.x, b.y, b.big ? 2.4 : 1.5, 0, 6.284); ctx.fill();
}

const LOOT_STYLE = {
  weapon: { c:'#ffd166', label:'سلاح' },
  ammo:   { c:'#9fd0ff', label:'ذخيرة' },
  armor:  { c:'#7fa8ff', label:'درع' },
  med:    { c:'#7fe0a0', label:'علاج' }
};

function drawLoot(ctx, l, t){
  const pulse = 1 + Math.sin(t * 3 + l.x) * 0.06;
  ctx.save();
  ctx.translate(l.x, l.y);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(2, 4, 13, 9, 0, 0, 6.284); ctx.fill();
  const st = LOOT_STYLE[l.type];
  ctx.scale(pulse, pulse);
  if (l.type === 'weapon'){
    const skin = SKIN_BY_ID[(l.weapon || 'pistol') + '_std'];
    ctx.fillStyle = 'rgba(12,18,32,.92)';
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(-13, -13, 26, 26, 7); ctx.fill(); } else ctx.fillRect(-13,-13,26,26);
    ctx.strokeStyle = 'rgba(255,209,102,.85)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.save(); ctx.rotate(-0.6);
    ctx.fillStyle = skin ? skin.colors[0] : '#ffd166';
    ctx.fillRect(-8, -2, 16, 4);
    ctx.fillStyle = '#0b1020'; ctx.fillRect(-3, 2, 4, 5);
    ctx.restore();
  } else if (l.type === 'ammo'){
    ctx.fillStyle = st.c;
    ctx.fillRect(-10, -8, 20, 16);
    ctx.fillStyle = '#0b1020'; ctx.fillRect(-6, -4, 12, 8);
  } else if (l.type === 'armor'){
    ctx.fillStyle = st.c;
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(10, -4); ctx.lineTo(7, 10); ctx.lineTo(-7, 10); ctx.lineTo(-10, -4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(11,16,32,.5)'; ctx.fillRect(-4, -4, 8, 9);
  } else {
    ctx.fillStyle = st.c;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = '#0b1020'; ctx.fillRect(-7, -2.5, 14, 5); ctx.fillRect(-2.5, -7, 5, 14);
  }
  ctx.restore();
}
