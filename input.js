/* touch joystick, fire/reload buttons, keyboard for desktop */
const Input = {
  move: { x: 0, y: 0 },
  firing: false,
  joyId: null, joyCx: 0, joyCy: 0, joyMax: 52,

  init(){
    const zone = $('joyZone'), base = $('joyBase'), knob = $('joyKnob');
    const fire = $('btnFire'), reload = $('btnReload');

    const setKnob = (dx, dy) => {
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    };
    const startJoy = e => {
      if (this.joyId !== null) return;
      this.joyId = e.pointerId;
      const r = base.getBoundingClientRect();
      this.joyCx = r.left + r.width / 2;
      this.joyCy = r.top + r.height / 2;
      this.joyMax = r.width * 0.42;
      moveJoy(e);
      e.preventDefault();
    };
    const moveJoy = e => {
      if (this.joyId !== e.pointerId) return;
      let dx = e.clientX - this.joyCx, dy = e.clientY - this.joyCy;
      const len = Math.hypot(dx, dy);
      const max = this.joyMax;
      if (len > max){ dx = dx / len * max; dy = dy / len * max; }
      setKnob(dx, dy);
      this.move.x = dx / max;
      this.move.y = dy / max;
      e.preventDefault();
    };
    const endJoy = e => {
      if (this.joyId !== e.pointerId) return;
      this.joyId = null;
      this.move.x = 0; this.move.y = 0;
      setKnob(0, 0);
      e.preventDefault();
    };
    zone.addEventListener('pointerdown', startJoy, { passive: false });
    zone.addEventListener('pointermove', moveJoy, { passive: false });
    zone.addEventListener('pointerup', endJoy, { passive: false });
    zone.addEventListener('pointercancel', endJoy, { passive: false });
    zone.addEventListener('pointerleave', endJoy, { passive: false });

    fire.addEventListener('pointerdown', e => {
      this.firing = true; Sfx.resume(); e.preventDefault();
    }, { passive: false });
    const stopFire = e => { this.firing = false; };
    fire.addEventListener('pointerup', stopFire);
    fire.addEventListener('pointercancel', stopFire);
    fire.addEventListener('pointerleave', stopFire);
    document.addEventListener('pointerup', stopFire);

    reload.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (Game.player) startReload(Game.player);
    }, { passive: false });

    // keyboard (desktop testing)
    const keys = {};
    window.addEventListener('keydown', e => {
      keys[e.key.toLowerCase()] = true;
      if (e.key === ' ') this.firing = true;
      if (e.key.toLowerCase() === 'r' && Game.player) startReload(Game.player);
      this.syncKeys(keys);
    });
    window.addEventListener('keyup', e => {
      keys[e.key.toLowerCase()] = false;
      if (e.key === ' ') this.firing = false;
      this.syncKeys(keys);
    });
    window.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('gesturestart', e => e.preventDefault());
  },

  syncKeys(keys){
    if (this.joyId !== null) return;
    let x = 0, y = 0;
    if (keys['a'] || keys['arrowleft']) x -= 1;
    if (keys['d'] || keys['arrowright']) x += 1;
    if (keys['w'] || keys['arrowup']) y -= 1;
    if (keys['s'] || keys['arrowdown']) y += 1;
    this.move.x = x; this.move.y = y;
  }
};
