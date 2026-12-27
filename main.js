/* bootstrap + a small test/debug handle */
(function(){
  Profile.load();
  Sfx.setMuted(!!Profile.data.muted);
  Game.init($('game'));
  Input.init();
  UI.bind();
  UI.drawMenuBg();
  window.addEventListener('resize', function(){ UI.drawMenuBg(); });
  window.addEventListener('orientationchange', function(){ setTimeout(function(){ UI.drawMenuBg(); }, 250); });

  /* simple autopilot used for automated play-testing (not wired to any UI) */
  let autopilot = false;
  function autoStep(){
    const p = Game.player;
    if (!p || !p.alive || Game.state !== 'playing'){
      Input.firing = false;
      Input.move.x = 0; Input.move.y = 0;
      return;
    }
    const z = Game.zone;
    const outside = z && dist(p.x, p.y, z.cx, z.cy) > z.r * 0.85;
    if (outside){
      const a = angleTo(p.x, p.y, z.cx, z.cy);
      Input.move.x = Math.cos(a); Input.move.y = Math.sin(a);
      Input.firing = false;
      return;
    }
    const e = Game.nearestEnemy(p, 900);
    if (!e){
      const a = angleTo(p.x, p.y, z.cx, z.cy);
      Input.move.x = Math.cos(a) * 0.6; Input.move.y = Math.sin(a) * 0.6;
      Input.firing = false;
      if (bagOf(p).mag < WEAPONS[p.weapon].mag * 0.5) startReload(p);
      return;
    }
    const d = dist(p.x, p.y, e.x, e.y);
    const w = WEAPONS[p.weapon];
    Input.firing = d < w.range * 0.95;
    if (bagOf(p).mag === 0) startReload(p);
    if (p.hp < 45 && d < 260){
      const a = angleTo(e.x, e.y, p.x, p.y);
      Input.move.x = Math.cos(a); Input.move.y = Math.sin(a);
    } else if (d > w.range * 0.55){
      const a = angleTo(p.x, p.y, e.x, e.y);
      Input.move.x = Math.cos(a); Input.move.y = Math.sin(a);
    } else {
      const a = angleTo(p.x, p.y, e.x, e.y) + Math.PI / 2;
      Input.move.x = Math.cos(a) * 0.75; Input.move.y = Math.sin(a) * 0.75;
    }
  }
  setInterval(() => { if (autopilot) autoStep(); }, 60);

  window.JR = {
    game: Game, input: Input, profile: Profile, ui: UI, map: GameMap,
    set autopilot(v){ autopilot = !!v; if (!v){ Input.firing = false; Input.move.x = 0; Input.move.y = 0; } },
    get autopilot(){ return autopilot; },
    setSpeed(v){
      Game.timeScale = v;
      Game.maxSteps = v > 1 ? 30 : 4;
    },
    /* headless-friendly: run the match logic forward without waiting on rAF */
    sim(secs){
      const uh = UI.updateHud;
      UI.updateHud = function(){};
      const n = Math.round(secs * 60);
      let i = 0;
      for (; i < n; i++){
        if (Game.state !== 'playing' && Game.state !== 'countdown') break;
        if (autopilot) autoStep();
        Game.update(Game.step);
      }
      UI.updateHud = uh;
      UI.updateHud();
      Game.render();
      return { steps: i, state: this.state() };
    },
    state(){
      const p = Game.player;
      return {
        state: Game.state,
        alive: Game.aliveCount(),
        hp: p ? Math.round(p.hp) : null,
        kills: p ? p.kills : 0,
        phase: Game.zone ? Game.zone.phase : null,
        zoneR: Game.zone ? Math.round(Game.zone.r) : null,
        bullets: Game.bullets.length,
        loot: Game.loot.length,
        coins: Profile.data.coins,
        result: Game.lastResult
      };
    }
  };
})();
