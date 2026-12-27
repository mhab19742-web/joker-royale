/* profile storage: coins, owned skins, equipped, stats, redeemed codes */
const STORE_KEY = 'jokerRoyale.v1';
const Profile = {
  data: null,
  load(){
    let d = null;
    try { d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch(e){ d = null; }
    const stdOwned = WEAPON_ORDER.map(function(w){ return w + '_std'; });
    const stdEquip = {};
    WEAPON_ORDER.forEach(function(w){ stdEquip[w] = w + '_std'; });
    stdEquip.char = 'op';
    const base = {
      coins: CFG.startCoins,
      owned: stdOwned.slice(),
      equipped: stdEquip,
      redeemed: [],
      stats: { matches:0, wins:0, kills:0, bestPlace:0 },
      muted: false
    };
    this.data = Object.assign(base, d || {});
    this.data.stats = Object.assign(base.stats, (d && d.stats) || {});
    this.data.equipped = Object.assign(base.equipped, (d && d.equipped) || {});
    if (!Array.isArray(this.data.owned)) this.data.owned = base.owned;
    if (!Array.isArray(this.data.redeemed)) this.data.redeemed = [];
    WEAPON_ORDER.forEach(function(w){
      const id = w + '_std';
      if (this.data.owned.indexOf(id) === -1) this.data.owned.push(id);
      if (!this.data.equipped[w]) this.data.equipped[w] = id;
    }, this);
    if (this.data.owned.indexOf('op') === -1) this.data.owned.push('op');
    if (typeof CHAR_BY_ID !== 'undefined' && !CHAR_BY_ID[this.data.equipped.char]) this.data.equipped.char = 'op';
    this.save();
    return this.data;
  },
  save(){
    try { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); } catch(e){}
  },
  get coins(){ return this.data.coins; },
  addCoins(n){ this.data.coins = Math.max(0, this.data.coins + n); this.save(); return this.data.coins; },
  spend(n){ if (this.data.coins < n) return false; this.data.coins -= n; this.save(); return true; },
  owns(id){ return this.data.owned.indexOf(id) !== -1; },
  buy(id){
    const s = SKIN_BY_ID[id];
    if (!s || this.owns(id)) return false;
    if (!this.spend(s.price)) return false;
    this.data.owned.push(id);
    this.save();
    return true;
  },
  equip(id){
    const s = SKIN_BY_ID[id];
    if (!s || !this.owns(id)) return false;
    this.data.equipped[s.weapon] = id;
    this.save();
    return true;
  },
  ownsChar(id){ return this.data.owned.indexOf(id) !== -1; },
  buyChar(id){
    const c = CHAR_BY_ID[id];
    if (!c || this.ownsChar(id)) return false;
    if (!this.spend(c.price)) return false;
    this.data.owned.push(id);
    this.save();
    return true;
  },
  equipChar(id){
    const c = CHAR_BY_ID[id];
    if (!c || !this.ownsChar(id)) return false;
    this.data.equipped.char = id;
    this.save();
    return true;
  },
  equippedChar(){ return this.data.equipped.char || 'op'; },
  equippedSkin(weapon){
    return SKIN_BY_ID[this.data.equipped[weapon]] || SKIN_BY_ID[weapon + '_std'];
  },
  redeem(code){
    const key = String(code || '').trim().toUpperCase().replace(/\s+/g,'');
    if (!key) return { ok:false, msg:'اكتب الكود الأول.' };
    if (this.data.redeemed.indexOf(key) !== -1) return { ok:false, msg:'الكود ده اتحقق قبل كده على الجهاز.' };
    const val = RECHARGE_CODES[key];
    if (!val) return { ok:false, msg:'الكود مش صحيح. راجع الكود اللي وصلك.' };
    this.data.redeemed.push(key);
    this.addCoins(val);
    return { ok:true, msg:'تم. اتضاف ' + val + ' JC لرصيدك.', amount: val };
  },
  recordMatch({ place, total, kills, coins }){
    const st = this.data.stats;
    st.matches++;
    st.kills += kills;
    if (place === 1) st.wins++;
    if (!st.bestPlace || place < st.bestPlace) st.bestPlace = place;
    this.addCoins(coins);
    this.save();
  }
};
