/* match loop, zone, bot AI, collisions, camera, rendering */
const Game = {
  canvas: null, ctx: null, dpr: 1, cw: 0, ch: 0, zoom: 1,
  state: 'idle',           // idle | countdown | playing | over
  player: null, bots: [], bullets: [], loot: [], particles: [],
  zone: null, cam: { x: 0, y: 0 }, time: 0,
  countdown: 0, timeScale: 1, maxSteps: 4, shake: 0,
  totalPlayers: 0, lastResult: null, raf: 0, lastT: 0, acc: 0, step: 1/60,

  init(canvas){
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    const mm = document.getElementById('minimap');
    this.miniCtx = mm ? mm.getContext('2d') : null;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
    this.lastT = performance.now();
    const loop = ts => {
      this.raf = requestAnimationFrame(loop);
      this.tick(ts);
    };
    this.raf = requestAnimationFrame(loop);
  },

  resize(){
    // measure the canvas element itself so dvh/safe-area CSS is respected
    const w = Math.max(240, this.canvas.clientWidth || window.innerWidth);
    const h = Math.max(240, this.canvas.clientHeight || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, CFG.maxDpr);
    this.cw = w; this.ch = h;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.zoom = Math.min(w / CFG.viewWidth, h / (CFG.viewMinH || CFG.viewWidth));
  },

  tick(ts){
    const raw = Math.min(0.06, Math.max(0, (ts - this.lastT) / 1000));
    this.lastT = ts;
    if (this.state === 'playing' || this.state === 'countdown'){
      this.acc += raw * this.timeScale;
      let n = 0;
      while (this.acc >= this.step && n < this.maxSteps){
        this.update(this.step);
        this.acc -= this.step;
        n++;
      }
      if (this.acc > this.step * 4) this.acc = 0;
    }
    if (this.state !== 'idle') this.render();
  },

  /* ---------------- match setup ---------------- */
  start(){
    Profile.load();
    const seed = (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    GameMap.build(seed);
    this.bullets = []; this.loot = []; this.particles = [];
    this.time = 0; this.shake = 0; this.acc = 0;
    this.totalPlayers = CFG.botCount + 1;

    const p = GameMap.randomFree(Math.random, 20, 260);
    this.player = makeFighter({ x: p.x, y: p.y, isBot: false, name: 'انت' });
    this.player.skinId = Profile.equippedSkin('pistol').id;

    this.bots = [];
    for (let i = 0; i < CFG.botCount; i++){
      let pos = null;
      for (let k = 0; k < 60; k++){
        const c = GameMap.randomFree(Math.random, 20, 140);
        let ok = dist(c.x, c.y, p.x, p.y) > 460;
        if (ok) for (const o of this.bots){ if (dist(c.x, c.y, o.x, o.y) < 480){ ok = false; break; } }
        if (ok){ pos = c; break; }
      }
      pos = pos || GameMap.randomFree(Math.random, 20, 140);
      this.bots.push(makeFighter({ x: pos.x, y: pos.y, isBot: true, name: 'بوت' + (i + 1) }));
    }

    this.spawnLoot();
    this.zone = {
      cx: GameMap.W / 2, cy: GameMap.H / 2,
      r: GameMap.W * 0.70, from: GameMap.W * 0.70, to: GameMap.W * 0.70,
      phase: 0, mode: 'wait', timer: CFG.zone[0].wait, dps: 0
    };
    this.state = 'countdown';
    this.countdown = 3.2;
    UI.onMatchStart();
  },

  spawnLoot(){
    const inRoom = (x, y) => (GameMap.rooms || []).some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
    const mid = GameMap.W / 2;
    // weapons: close range inside buildings, long range out in the open / far corners
    for (let i = 0; i < 40; i++){
      const pos = GameMap.randomFree(Math.random, 16, 90);
      let key;
      if (inRoom(pos.x, pos.y)) key = pick(['shotgun','shotgun','pistol','pistolAuto','smg','ar']);
      else if (dist(pos.x, pos.y, mid, mid) > GameMap.W * 0.31) key = pick(['sniper','dmr','dmr','ar','sniper']);
      else key = pick(['ar','smg','lmg','dmr','pistolAuto','ar']);
      this.loot.push({ x: pos.x, y: pos.y, r: 13, type:'weapon', weapon: key });
    }
    for (let i = 0; i < 30; i++){
      const pos = GameMap.randomFree(Math.random, 16, 90);
      this.loot.push({ x: pos.x, y: pos.y, r: 13, type:'ammo', amount: rndInt(20, 44) });
    }
    for (let i = 0; i < 16; i++){
      const pos = GameMap.randomFree(Math.random, 16, 90);
      this.loot.push({ x: pos.x, y: pos.y, r: 13, type:'armor', amount: 50 });
    }
    for (let i = 0; i < 14; i++){
      const pos = GameMap.randomFree(Math.random, 16, 90);
      this.loot.push({ x: pos.x, y: pos.y, r: 13, type:'med', amount: 40 });
    }
  },

  /* ---------------- update ---------------- */
  update(dt){
    this.time += dt;
    if (this.state === 'countdown'){
      this.countdown -= dt;
      UI.showCountdown(Math.ceil(this.countdown));
      if (this.countdown <= 0){ this.state = 'playing'; UI.showCountdown(0); }
      return;
    }
    this.updateZone(dt);
    this.updatePlayer(dt);
    for (const b of this.bots) this.updateBot(b, dt);
    this.updateBullets(dt);
    this.updateLoot(dt);
    this.updateParticles(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
    this.checkEnd();
    UI.updateHud();
  },

  updateZone(dt){
    const z = this.zone, phases = CFG.zone;
    if (z.mode === 'done'){
      /* final circle: only the damage keeps running */
    } else if (z.mode === 'wait'){
      z.timer -= dt;
      if (z.timer <= 0){
        z.mode = 'shrink';
        z.timer = phases[z.phase].shrink;
        z.from = z.r;
        z.to = GameMap.W * phases[z.phase].to;
        z.dps = phases[z.phase].dps;
        Sfx.zone();
        UI.toast('المنطقة بدأت تضيق');
      }
    } else {
      z.timer -= dt;
      const p = clamp(1 - z.timer / phases[z.phase].shrink, 0, 1);
      z.r = lerp(z.from, z.to, p);
      if (z.timer <= 0){
        z.r = z.to;
        z.phase++;
        if (z.phase < phases.length){
          z.mode = 'wait'; z.timer = phases[z.phase].wait;
        } else {
          z.mode = 'done'; z.dps = phases[phases.length - 1].dps;
        }
      }
    }
    const dps = z.mode === 'wait' ? 0 : z.dps;
    if (dps > 0){
      const all = [this.player].concat(this.bots);
      for (const f of all){
        if (!f.alive) continue;
        if (dist(f.x, f.y, z.cx, z.cy) > z.r){
          f.hp -= dps * dt;
          if (f === this.player){
            UI.zoneWarn(true);
            if (f.hp <= 0){ f.hp = 0; f.alive = false; this.onDeath(f, null); }
          } else if (f.hp <= 0){ f.hp = 0; f.alive = false; this.onDeath(f, null); }
        } else if (f === this.player) UI.zoneWarn(false);
      }
    } else UI.zoneWarn(false);
  },

  updatePlayer(dt){
    const p = this.player;
    if (!p.alive) return;
    p.fireT = Math.max(0, p.fireT - dt);
    p.hitT = Math.max(0, p.hitT - dt);
    if (p.reloading){
      p.reloadT -= dt;
      if (p.reloadT <= 0) finishReload(p);
    }
    ensureUsableWeapon(p);
    const mv = Input.move;
    const len = Math.hypot(mv.x, mv.y);
    if (len > 0.12){
      const nx = mv.x / (len || 1), ny = mv.y / (len || 1);
      this.moveFighter(p, nx, ny, dt, p.speed * Math.min(1, len));
      p.angle = Math.atan2(ny, nx);
    }
    // aim assist toward the nearest visible enemy
    const target = this.nearestEnemy(p, WEAPONS[p.weapon].range * 1.15);
    if (target){
      const w = WEAPONS[p.weapon];
      const tt = dist(p.x, p.y, target.x, target.y) / w.speed;
      p.angle = angleTo(p.x, p.y, target.x + (target.vx || 0) * tt * 0.9,
                                  target.y + (target.vy || 0) * tt * 0.9);
    }
    if (Input.firing && p.alive){
      if (canFire(p)) fireWeapon(p, p.angle, this.bullets);
      else if (bagOf(p).mag <= 0) startReload(p);
      else if (!p.reloading && p.fireT <= 0) Sfx.empty();
    }
  },

  nearestEnemy(from, range){
    let best = null, bd = range * range;
    const all = from.isBot ? [this.player].concat(this.bots) : this.bots;
    for (const f of all){
      if (f === from || !f.alive) continue;
      const d = dist2(from.x, from.y, f.x, f.y);
      if (d < bd && GameMap.los(from.x, from.y, f.x, f.y)){ bd = d; best = f; }
    }
    return best;
  },

  moveFighter(f, dx, dy, dt, speed){
    const stepLen = speed * dt;
    const tries = [0, 0.5, -0.5, 1.0, -1.0, 1.6, -1.6];
    for (const off of tries){
      const a = Math.atan2(dy, dx) + off;
      const nx = f.x + Math.cos(a) * stepLen;
      const ny = f.y + Math.sin(a) * stepLen;
      if (!GameMap.blocked(nx, ny, f.r * 0.92)){
        f.x = nx; f.y = ny;
        f.vx = Math.cos(a) * speed; f.vy = Math.sin(a) * speed;
        f.walk = (f.walk || 0) + stepLen * 0.13;
        return true;
      }
    }
    return false;
  },

  updateBot(b, dt){
    if (!b.alive) return;
    b.fireT = Math.max(0, b.fireT - dt);
    b.hitT = Math.max(0, b.hitT - dt);
    if (b.reloading){
      b.reloadT -= dt;
      if (b.reloadT <= 0) finishReload(b);
    }
    ensureUsableWeapon(b);
    const ai = b.ai;
    ai.retarget -= dt;
    const z = this.zone;
    const outside = dist(b.x, b.y, z.cx, z.cy) > z.r * 0.90;

    if (ai.retarget <= 0){
      ai.retarget = 0.35 + Math.random() * 0.25;
      const prev = ai.target;
      ai.target = this.nearestEnemy(b, CFG.botVision);
      if (ai.target !== prev){
        ai.aimT = 0;
        ai.reaction = 0.45 + (1 - ai.skill) * 0.9;
        ai.burst = 0;
      }
      if (ai.calm > 0 && ai.target && dist(b.x, b.y, ai.target.x, ai.target.y) > 230) ai.target = null;
      if (!ai.wander || dist(b.x, b.y, ai.wander.x, ai.wander.y) < 60){
        const ang = Math.random() * 6.284, rr = Math.random() * z.r * 0.85;
        ai.wander = { x: clamp(z.cx + Math.cos(ang) * rr, 60, GameMap.W - 60),
                      y: clamp(z.cy + Math.sin(ang) * rr, 60, GameMap.H - 60) };
      }
      ai.aimErr = (1 - ai.skill) * 0.50;
    }

    ai.calm = Math.max(0, (ai.calm || 0) - dt);
    let tx, ty, speed = b.speed;
    if (outside){ tx = z.cx; ty = z.cy; }
    else if (ai.target){
      const d = dist(b.x, b.y, ai.target.x, ai.target.y);
      const w = WEAPONS[b.weapon];
      if (d > w.range * 0.62){
        tx = ai.target.x; ty = ai.target.y;
      } else if (d < w.range * 0.28){
        tx = b.x - (ai.target.x - b.x); ty = b.y - (ai.target.y - b.y);
      } else {
        // strafe
        const a = angleTo(b.x, b.y, ai.target.x, ai.target.y) + Math.PI / 2 * (b.strafeDir || 1);
        tx = b.x + Math.cos(a) * 100; ty = b.y + Math.sin(a) * 100;
        if (Math.random() < 0.01) b.strafeDir = -(b.strafeDir || 1);
        speed = b.speed * 0.8;
      }
    } else { tx = ai.wander.x; ty = ai.wander.y; }

    if (ai.target && b.hp < 32){
      const away = angleTo(ai.target.x, ai.target.y, b.x, b.y);
      tx = b.x + Math.cos(away) * 220; ty = b.y + Math.sin(away) * 220;
    }
    const ang = angleTo(b.x, b.y, tx, ty);
    this.moveFighter(b, Math.cos(ang), Math.sin(ang), dt, speed);

    if (ai.target){
      const w = WEAPONS[b.weapon];
      const tt = dist(b.x, b.y, ai.target.x, ai.target.y) / w.speed;
      const lead = ai.skill * 0.55;
      const aim = angleTo(b.x, b.y, ai.target.x + (ai.target.vx || 0) * tt * lead,
                          ai.target.y + (ai.target.vy || 0) * tt * lead)
                  + (Math.random() - 0.5) * ai.aimErr;
      b.angle = aim;
      const d = dist(b.x, b.y, ai.target.x, ai.target.y);
      if (d < w.range && GameMap.los(b.x, b.y, ai.target.x, ai.target.y)){
        ai.aimT = (ai.aimT || 0) + dt;
        if (ai.aimT >= (ai.reaction || 0.35)){
          if (canFire(b)){
            fireWeapon(b, aim, this.bullets);
            ai.burst = (ai.burst || 0) + 1;
            const maxBurst = w.auto ? 7 : 3;
            if (ai.burst >= maxBurst){
              ai.burst = 0; ai.aimT = 0;
              b.fireT = Math.max(b.fireT, rnd(0.6, 1.3));
            }
          } else if (bagOf(b).mag <= 0) startReload(b);
        }
      } else { ai.aimT = 0; }
    } else {
      b.angle = ang;
    }
  },

  updateBullets(dt){
    const alive = this.bullets;
    for (let i = alive.length - 1; i >= 0; i--){
      const b = alive[i];
      b.px = b.x; b.py = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > GameMap.W || b.y > GameMap.H){
        alive.splice(i, 1); continue;
      }
      if (GameMap.blocked(b.x, b.y, 1)){
        this.spark(b.x, b.y, '#ffd166');
        alive.splice(i, 1); continue;
      }
      let hit = null;
      const targets = b.owner.isBot ? [this.player].concat(this.bots) : this.bots;
      for (const f of targets){
        if (!f.alive || f === b.owner) continue;
        if (segDist(f.x, f.y, b.px, b.py, b.x, b.y) < f.r + 1.5){ hit = f; break; }
      }
      if (hit){
        damageFighter(hit, b.dmg, b.owner);
        this.spark(b.x, b.y, '#ff8a92');
        if (hit === this.player){ Sfx.hurt(); UI.damageFlash(); this.shake = 1; }
        else Sfx.hit();
        if (!hit.alive) this.onDeath(hit, b.owner);
        alive.splice(i, 1);
      }
    }
  },

  onDeath(f, killer){
    if (killer && killer.alive) killer.kills++;
    // drop their gun + ammo
    const drop = { x: f.x, y: f.y, r: 13, type:'weapon', weapon: f.weapon };
    this.loot.push(drop);
    this.loot.push({ x: f.x + rnd(-22, 22), y: f.y + rnd(-22, 22), r: 13, type:'ammo', amount: rndInt(20, 36) });
    for (let i = 0; i < 14; i++){
      this.particles.push({ x: f.x, y: f.y, vx: rnd(-140,140), vy: rnd(-140,140),
        life: 0.6, max: 0.6, c: f.isBot ? '#e63946' : '#2f6bff', s: rnd(2,5) });
    }
    if (f === this.player){
      Sfx.lose();
      this.endMatch(this.aliveCount() + 1, f.kills, false);
    } else if (killer === this.player){
      UI.toast('قتلت واحد · قتلاتك ' + killer.kills);
    }
  },

  updateLoot(dt){
    const all = [this.player].concat(this.bots);
    for (let i = this.loot.length - 1; i >= 0; i--){
      const l = this.loot[i];
      for (const f of all){
        if (!f.alive) continue;
        if (dist2(f.x, f.y, l.x, l.y) < (CFG.pickupRadius + l.r) * (CFG.pickupRadius + l.r)){
          this.applyPickup(f, l);
          this.loot.splice(i, 1);
          break;
        }
      }
    }
  },

  applyPickup(f, l){
    if (l.type === 'weapon'){
      giveWeapon(f, l.weapon, WEAPONS[l.weapon].mag);
      if (f === this.player){ Sfx.pickup(); UI.toast('خدت ' + WEAPONS[l.weapon].name); }
    } else if (l.type === 'ammo'){
      for (const k in f.bags){
        f.bags[k].reserve += (k === f.weapon ? l.amount : Math.round(l.amount * 0.4));
      }
      if (f === this.player){ Sfx.pickup(); UI.toast('+' + l.amount + ' ذخيرة'); }
    } else if (l.type === 'armor'){
      f.armor = Math.min(100, f.armor + l.amount);
      if (f === this.player){ Sfx.pickup(); UI.toast('+' + l.amount + ' درع'); }
    } else if (l.type === 'med'){
      f.hp = Math.min(f.maxHp, f.hp + l.amount);
      if (f === this.player){ Sfx.pickup(); UI.toast('+' + l.amount + ' دم'); }
    }
  },

  spark(x, y, c){
    for (let i = 0; i < 4; i++){
      this.particles.push({ x, y, vx: rnd(-120,120), vy: rnd(-120,120), life: 0.25, max: 0.25, c, s: rnd(1.5,3) });
    }
  },

  updateParticles(dt){
    for (let i = this.particles.length - 1; i >= 0; i--){
      const p = this.particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
  },

  aliveCount(){
    let n = this.player.alive ? 1 : 0;
    for (const b of this.bots) if (b.alive) n++;
    return n;
  },

  checkEnd(){
    if (this.state !== 'playing') return;
    if (!this.player.alive){
      Sfx.lose();
      this.endMatch(this.aliveCount() + 1, this.player.kills, false);
      return;
    }
    if (this.aliveCount() === 1){
      Sfx.win();
      this.endMatch(1, this.player.kills, true);
    }
  },

  endMatch(place, kills, won){
    if (this.state === 'over') return;
    this.state = 'over';
    const R = CFG.reward;
    let coins = R.base + kills * R.perKill;
    const lines = ['مشاركة +' + R.base];
    if (kills > 0) lines.push('قتلات ×' + kills + ' +' + kills * R.perKill);
    if (place === 1){ coins += R.win; lines.push('فوز +' + R.win); }
    else if (place <= 3){ coins += R.top3; lines.push('توب 3 +' + R.top3); }
    else if (place <= 10){ coins += R.top10; lines.push('توب 10 +' + R.top10); }
    this.lastResult = { place, total: this.totalPlayers, kills, coins, lines, won };
    Profile.recordMatch(this.lastResult);
    UI.showResult(this.lastResult);
  },

  pause(){
    if (this.state === 'playing' || this.state === 'countdown') this.pausedFrom = this.state;
    if (this.pausedFrom) this.state = 'paused';
  },
  resume(){
    if (this.state === 'paused' && this.pausedFrom){
      this.state = this.pausedFrom;
      this.lastT = performance.now();
      this.acc = 0;
    }
  },
  quit(){
    this.state = 'idle';
    this.pausedFrom = null;
    this.bullets = []; this.particles = [];
  },

  /* ---------------- render ---------------- */
  render(){
    const ctx = this.ctx, z = this.zoom * this.dpr;
    const viewW = this.cw / this.zoom, viewH = this.ch / this.zoom;
    const p = this.player;
    let camX, camY;
    if (this.state === 'over' && p){
      camX = p.x - viewW / 2; camY = p.y - viewH / 2;
    } else if (p){
      camX = p.x - viewW / 2; camY = p.y - viewH / 2;
    } else { camX = 0; camY = 0; }
    camX = clamp(camX, 0, Math.max(0, GameMap.W - viewW));
    camY = clamp(camY, 0, Math.max(0, GameMap.H - viewH));
    if (this.shake > 0){
      camX += (Math.random() - 0.5) * this.shake * 8;
      camY += (Math.random() - 0.5) * this.shake * 8;
    }
    this.cam.x = camX; this.cam.y = camY;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0a0f1a';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(z, 0, 0, z, -camX * z, -camY * z);

    const inView = (x, y, pad) => x > camX - (pad || 60) && x < camX + viewW + (pad || 60)
                             && y > camY - (pad || 60) && y < camY + viewH + (pad || 60);

    GameMap.draw(ctx, { x: camX, y: camY }, viewW, viewH);

    for (const l of this.loot) if (inView(l.x, l.y, 40)) drawLoot(ctx, l, this.time);
    for (const b of this.bots) if (b.alive && inView(b.x, b.y)) drawFighter(ctx, b, this.time);
    if (p && p.alive) drawFighter(ctx, p, this.time);
    for (const b of this.bullets) drawBullet(ctx, b);
    for (const pa of this.particles){
      const a = pa.life / pa.max;
      ctx.globalAlpha = a;
      ctx.fillStyle = pa.c;
      ctx.fillRect(pa.x - pa.s/2, pa.y - pa.s/2, pa.s, pa.s);
    }
    ctx.globalAlpha = 1;

    // zone
    const zo = this.zone;
    if (zo){
      ctx.save();
      ctx.beginPath();
      ctx.rect(camX - 20, camY - 20, viewW + 40, viewH + 40);
      ctx.moveTo(zo.cx + zo.r, zo.cy);
      ctx.arc(zo.cx, zo.cy, zo.r, 0, 6.284, true);
      ctx.closePath();
      ctx.fillStyle = 'rgba(140,20,40,.34)';
      ctx.fill('evenodd');
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,90,110,.9)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(zo.cx, zo.cy, zo.r, 0, 6.284); ctx.stroke();
      if (zo.mode === 'shrink'){
        ctx.strokeStyle = 'rgba(255,255,255,.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath(); ctx.arc(zo.cx, zo.cy, zo.to, 0, 6.284); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (this.miniCtx && GameMap.mini) GameMap.drawMini(this.miniCtx, this.player, this.zone);
  }
};
