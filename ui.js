/* screens, HUD, store, recharge, result */
const UI = {
  screens: ['menu', 'store', 'recharge', 'result', 'howto', 'pause'],
  current: 'menu',
  storeWeapon: 'pistol',
  toastT: 0,

  drawMenuBg(){
    const cv = document.getElementById('menuBg');
    if (!cv || typeof Art === 'undefined') return;
    const r = cv.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const img = Art.menuScene(r.width, r.height);
    cv.width = img.width; cv.height = img.height;
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0);
  },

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
    if (this._iconWeapon !== p.weapon + '|' + p.skinId) this.drawHudIcon(p.weapon, p.skinId);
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
    const cb = document.createElement('button');
    cb.type = 'button';
    cb.textContent = 'شخصيات';
    cb.className = (this.storeWeapon === 'char') ? 'on' : '';
    cb.addEventListener('click', () => {
      this.storeWeapon = 'char';
      Sfx.click();
      this.renderTabs(); this.renderGrid();
    });
    wrap.appendChild(cb);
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
    if (this.storeWeapon === 'char') return this.renderCharGrid(grid);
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

  renderCharGrid(grid){
    CHAR_SKINS.forEach(cs => {
      const owned = Profile.ownsChar(cs.id);
      const equipped = Profile.equippedChar() === cs.id;
      const card = document.createElement('div');
      card.className = 'skin charcard' + (owned ? ' owned' : '') + (equipped ? ' equipped' : '');
      const cv = document.createElement('canvas');
      cv.width = 220; cv.height = 128;
      this.drawCharPreview(cv, cs.id);
      card.appendChild(cv);
      const nm = document.createElement('div');
      nm.className = 'nm'; nm.textContent = cs.name;
      const wp = document.createElement('div');
      wp.className = 'wp' + (cs.tag === 'legend' ? ' legend' : ''); wp.textContent = cs.sub;
      card.appendChild(nm); card.appendChild(wp);
      if (!owned){
        const pr = document.createElement('div');
        pr.className = 'price'; pr.textContent = fmt(cs.price) + ' JC';
        card.appendChild(pr);
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'buy'; btn.textContent = 'اشتري';
        btn.addEventListener('click', () => {
          if (Profile.buyChar(cs.id)){
            Sfx.pickup();
            Profile.equipChar(cs.id);
            this.toast('اشتريت ' + cs.name + ' — واتلبس على طول');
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
          if (Profile.equipChar(cs.id)){ Sfx.click(); this.renderGrid(); }
        });
        card.appendChild(btn);
      }
      grid.appendChild(card);
    });
  },

  drawCharPreview(cv, charId){
    const g = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    const leg = charId === 'jester';
    const bg = g.createRadialGradient(w/2, h*0.46, 8, w/2, h*0.46, w * 0.6);
    bg.addColorStop(0, leg ? 'rgba(138,75,214,.30)' : 'rgba(47,107,255,.20)');
    bg.addColorStop(1, 'rgba(11,16,32,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,160,255,.16)';
    g.beginPath(); g.ellipse(w/2, h*0.82, w*0.28, h*0.10, 0, 0, 6.284); g.fill();
    const art = Art.char(charId);
    const k = Math.min((w - 30) / art.w, (h - 8) / art.h) * 2.15;
    g.save();
    g.translate(w/2, h*0.5);
    g.rotate(-Math.PI/2);
    g.drawImage(art.cv, -art.w*k/2, -art.h*k/2, art.w*k, art.h*k);
    g.restore();
  },

  drawHudIcon(key, skinId){
    const cv = $('wIcon');
    if (!cv) return;
    this._iconWeapon = key + '|' + skinId;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, cv.width, cv.height);
    const skin = SKIN_BY_ID[skinId] || SKIN_BY_ID[key + '_std'];
    const sprite = Art.gun(key, skin && skin.id);
    const s = Math.min((cv.width - 14) / sprite.w, (cv.height - 12) / sprite.h);
    g.save();
    g.translate(7, cv.height / 2);
    drawGunSprite(g, key, skin, s);
    g.restore();
  },

  drawSkinPreview(cv, skin){
    const g = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    g.clearRect(0, 0, w, h);
    const bg = g.createRadialGradient(w/2, h/2, 8, w/2, h/2, w * 0.62);
    bg.addColorStop(0, 'rgba(47,107,255,.20)');
    bg.addColorStop(1, 'rgba(11,16,32,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const sprite = Art.gun(skin.weapon, skin.id);
    const s = Math.min((w - 18) / sprite.w, (h - 10) / sprite.h);
    g.save();
    g.translate(9, h / 2);
    drawGunSprite(g, skin.weapon, skin, s);
    g.restore();
  },

  /* ---------------- recharge ---------------- */
  renderRecharge(){
    $('vcashNum').textContent = PAY_NUMBER;
    this.refreshCoins();
  }
};
