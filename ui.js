/* screens, HUD, store, recharge, result */
const UI = {
  screens: ['menu', 'store', 'recharge', 'result', 'howto', 'pause'],
  current: 'menu',
  storeWeapon: 'pistol',
  toastT: 0,

  bind(){
    const on = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', fn); };
    const startGame = () => {
      Sfx.init(); Sfx.resume(); Sfx.click();
      this.hideAll();
      $('hud').classList.remove('hide');
      Game.start();
    };
    on('btnPlay', startGame);
    on('btnAgain', startGame);
    on('btnStore', () => { Sfx.click(); this.openStore(); });
    on('btnResStore', () => { Sfx.click(); this.openStore(); });
    on('btnRecharge', () => { Sfx.click(); this.renderRecharge(); this.show('recharge'); });
    on('btnHow', () => { Sfx.click(); this.show('howto'); });
    on('btnHowClose', () => { Sfx.click(); this.show('menu'); });
    on('btnStoreBack', () => { Sfx.click(); this.show('menu'); });
    on('btnRechBack', () => { Sfx.click(); this.show('menu'); });
    on('btnResHome', () => { Sfx.click(); this.show('menu'); });
    on('btnRedeem', () => this.redeem());
    on('btnPause', () => { Sfx.click(); Game.pause(); this.show('pause'); });
    on('btnResume', () => { Sfx.click(); this.closePause(); });
    on('btnLeaveMatch', () => { Sfx.click(); Game.quit(); this.show('menu'); });
    const inp = $('codeInput');
    if (inp) inp.addEventListener('keydown', e => { if (e.key === 'Enter') this.redeem(); });
    this.refreshCoins();
    this.show('menu');
  },

  redeem(){
    const inp = $('codeInput'), msg = $('redeemMsg');
    const res = Profile.redeem(inp.value);
    msg.className = 'msg' + (res.ok ? '' : ' bad');
    msg.textContent = res.msg;
    if (res.ok){
      inp.value = '';
      Sfx.pickup();
      this.refreshCoins();
      this.renderRecharge();
    } else Sfx.empty();
  },

  closePause(){
    $('pause').classList.add('hide');
    $('hud').classList.remove('hide');
    Game.resume();
  },

  hideAll(){ this.screens.forEach(s => $(s).classList.add('hide')); },

  show(name){
    this.hideAll();
    $('hud').classList.add('hide');
    if (name) $(name).classList.remove('hide');
    this.current = name;
    if (name === 'menu') this.renderMenu();
    if (name === 'store') this.openStore();
    this.refreshCoins();
  },

  renderMenu(){
    const st = Profile.data.stats;
    $('menuStats').textContent = 'مباريات ' + st.matches + ' · فوز ' + st.wins + ' · قتلات ' + st.kills;
    $('vcashNum').textContent = PAY_NUMBER;
  },

  refreshCoins(){
    const c = Profile.data ? Profile.data.coins : 0;
    ['menuCoins', 'storeCoins', 'rechCoins', 'hudCoins'].forEach(id => {
      const el = $(id); if (el) el.textContent = fmt(c);
    });
  },

  onMatchStart(){
    this.hideAll();
    $('hud').classList.remove('hide');
    this.refreshCoins();
  },

  /* ---------------- HUD ---------------- */
  updateHud(){
    const p = Game.player;
    if (!p) return;
    $('hudAlive').textContent = Game.aliveCount();
    const z = Game.zone;
    if (z){
      const pill = $('hudZone').parentElement;
      if (z.mode === 'wait'){
        $('hudZone').innerHTML = 'تضيق بعد <span class="num">' + Math.ceil(z.timer) + '</span>ث';
        pill.classList.toggle('warn', z.timer < 6);
      } else if (z.mode === 'shrink'){
        $('hudZone').innerHTML = 'بتضيق <span class="num">' + Math.ceil(z.timer) + '</span>ث';
        pill.classList.add('warn');
      } else {
        $('hudZone').textContent = 'آخر دايرة';
        pill.classList.add('warn');
      }
    }
    $('hpFill').style.transform = 'scaleX(' + clamp(p.hp / p.maxHp, 0, 1) + ')';
    $('hpText').textContent = Math.ceil(p.hp);
    $('arFill').style.transform = 'scaleX(' + clamp(p.armor / 100, 0, 1) + ')';
    $('arText').textContent = Math.ceil(p.armor);
    const w = WEAPONS[p.weapon], b = bagOf(p);
    $('wName').textContent = w.name;
    $('wAmmo').innerHTML = '<b>' + b.mag + '</b> / <span>' + b.reserve + '</span>';
    $('wAmmo').classList.toggle('low', b.mag <= Math.max(1, Math.floor(w.mag * 0.25)));
  },

  showCountdown(n){
    const el = $('countdown');
    if (!n || n <= 0){ el.classList.add('hide'); return; }
    el.classList.remove('hide');
    el.textContent = n > 0 ? n : '';
  },

  toast(msg){
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => el.classList.remove('on'), 1300);
  },

  zoneWarn(on){
    $('zoneWarn').classList.toggle('hide', !on);
  },

  damageFlash(){
    const el = $('damageFx');
    el.classList.add('on');
    clearTimeout(this.dmgT);
    this.dmgT = setTimeout(() => el.classList.remove('on'), 140);
  },

  /* ---------------- result ---------------- */
  showResult(res){
    this.hideAll();
    $('hud').classList.add('hide');
    $('result').classList.remove('hide');
    $('resTitle').textContent = res.won ? 'فوز! آخر واحد واقف' : 'انتهت المباراة';
    const place = $('resPlace');
    place.innerHTML = '<span class="num">#' + res.place + '</span>';
    place.className = 'res-place' + (res.won ? ' win' : '');
    $('resOf').innerHTML = '<span class="num">' + res.total + '</span>';
    $('resKills').innerHTML = '<span class="num">' + res.kills + '</span>';
    $('resCoins').innerHTML = '<span class="num">+' + res.coins + '</span>';
    $('resBreak').textContent = res.lines.join('  ·  ');
    this.refreshCoins();
  },

  /* ---------------- store ---------------- */
  openStore(){
    this.renderTabs();
    this.renderGrid();
    this.refreshCoins();
    this.show('store');
  },

  renderTabs(){
    const wrap = $('storeTabs');
    wrap.innerHTML = '';
    WEAPON_ORDER.forEach(k => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = WEAPONS[k].name;
      b.className = (k === this.storeWeapon) ? 'on' : '';
      b.addEventListener('click', () => {
        this.storeWeapon = k;
        Sfx.click();
        this.renderTabs(); this.renderGrid();
      });
      wrap.appendChild(b);
    });
  },

  renderGrid(){
    const grid = $('storeGrid');
    grid.innerHTML = '';
    SKINS.filter(s => s.weapon === this.storeWeapon).forEach(skin => {
      const owned = Profile.owns(skin.id);
      const equipped = Profile.data.equipped[skin.weapon] === skin.id;
      const card = document.createElement('div');
      card.className = 'skin' + (owned ? ' owned' : '') + (equipped ? ' equipped' : '');
      const cv = document.createElement('canvas');
      cv.width = 220; cv.height = 128;
      this.drawSkinPreview(cv, skin);
      card.appendChild(cv);
      const nm = document.createElement('div');
      nm.className = 'nm'; nm.textContent = skin.name;
      const wp = document.createElement('div');
      wp.className = 'wp'; wp.textContent = WEAPONS[skin.weapon].name;
      card.appendChild(nm); card.appendChild(wp);
      if (!owned){
        const pr = document.createElement('div');
        pr.className = 'price'; pr.textContent = fmt(skin.price) + ' JC';
        card.appendChild(pr);
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'buy'; btn.textContent = 'اشتري';
        btn.addEventListener('click', () => {
          if (Profile.buy(skin.id)){
            Sfx.pickup();
            Profile.equip(skin.id);
            this.toast('اشتريت ' + skin.name + ' — واتلبس على طول');
            this.renderGrid(); this.refreshCoins();
          } else {
            Sfx.empty();
            this.toast('رصيدك مش كفاية — اشحن JC');
          }
        });
        card.appendChild(btn);
      } else {
        if (equipped){
          const tag = document.createElement('div');
          tag.className = 'tag-eq'; tag.textContent = 'مختار';
          card.appendChild(tag);
        }
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = equipped ? '' : 'eq';
        btn.textContent = equipped ? 'مختار' : 'اختار';
        btn.addEventListener('click', () => {
          if (Profile.equip(skin.id)){ Sfx.click(); this.renderGrid(); }
        });
        card.appendChild(btn);
      }
      grid.appendChild(card);
    });
  },

  drawSkinPreview(cv, skin){
    const g = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    const bg = g.createRadialGradient(w/2, h/2, 10, w/2, h/2, w * 0.6);
    bg.addColorStop(0, 'rgba(47,107,255,.18)');
    bg.addColorStop(1, 'rgba(11,16,32,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate(-0.22);
    const L = 150, T = skin.weapon === 'sniper' ? 12 : (skin.weapon === 'shotgun' ? 20 : 16);
    // stock
    g.fillStyle = skin.colors[1];
    g.fillRect(-L * 0.34, -T * 0.9, L * 0.34, T * 1.8);
    // barrel
    g.fillStyle = skin.colors[0];
    g.fillRect(-L * 0.5, -T / 2, L, T);
    // pattern
    g.fillStyle = skin.colors[1];
    if (skin.pattern === 'stripe' || skin.pattern === 'flame'){
      for (let i = -L * 0.4; i < L * 0.45; i += 14) g.fillRect(i, -T / 2, 5, T);
    } else if (skin.pattern === 'dots'){
      for (let i = -L * 0.4; i < L * 0.45; i += 15){
        g.beginPath(); g.arc(i, 0, 3.4, 0, 6.284); g.fill();
      }
    } else if (skin.pattern === 'ice'){
      for (let i = -L * 0.4; i < L * 0.45; i += 12) g.fillRect(i, -T / 2, 3, T * 0.5);
    } else if (skin.pattern === 'neon'){
      g.shadowColor = skin.colors[0]; g.shadowBlur = 18;
      g.fillRect(-L * 0.5, -T * 0.18, L, 3.2);
      g.shadowBlur = 0;
    } else if (skin.pattern === 'gold'){
      g.fillRect(-L * 0.5, -T * 0.3, L, 2.4);
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.fillRect(-L * 0.3, -T * 0.5, L * 0.28, 1.6);
    }
    // grip + mag
    g.fillStyle = skin.colors[1];
    g.fillRect(-L * 0.06, T / 2, 12, T * 1.2);
    g.fillRect(L * 0.06, T / 2, 9, T * 0.9);
    g.restore();
  },

  /* ---------------- recharge ---------------- */
  renderRecharge(){
    $('vcashNum').textContent = PAY_NUMBER;
    this.refreshCoins();
  }
};
