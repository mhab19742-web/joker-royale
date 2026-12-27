/* Joker Royale - config + small helpers (no modules, plain globals) */
const CFG = {
  world: 3200,
  botCount: 18,            // + player = 19
  playerHp: 100,
  playerSpeed: 208,
  botSpeed: 176,
  botVision: 340,
  botDmgMul: 0.82,
  playerRadius: 15,
  botRadius: 15,
  pickupRadius: 34,
  viewWidth: 405,          // world units visible across the screen width
  viewMinH: 268,           // never show less than this many world units top-to-bottom
  zone: [
    { wait: 24, shrink: 16, to: 0.60, dps: 2 },
    { wait: 18, shrink: 14, to: 0.40, dps: 4 },
    { wait: 16, shrink: 12, to: 0.25, dps: 7 },
    { wait: 13, shrink: 11, to: 0.12, dps: 11 },
    { wait: 11, shrink: 10, to: 0.03, dps: 16 }
  ],
  reward: { base: 25, perKill: 12, win: 80, top3: 25, top10: 10 },
  startCoins: 120,
  maxDpr: 2
};

const WEAPONS = {
  pistol:     { key:'pistol',     name:'مسدس',          dmg:20, rate:0.30, mag:12, reload:1.15, spread:0.045, speed:900,  range:700,  pellets:1, auto:false, kick:1.4, sfx:'pistol',     kind:'pistol' },
  pistolAuto: { key:'pistolAuto', name:'مسدس آلي',      dmg:15, rate:0.14, mag:18, reload:1.35, spread:0.075, speed:920,  range:620,  pellets:1, auto:true,  kick:1.1, sfx:'pistolAuto', kind:'pistolAuto' },
  smg:        { key:'smg',        name:'رشاش SMG',      dmg:11, rate:0.085,mag:32, reload:1.70, spread:0.105, speed:960,  range:600,  pellets:1, auto:true,  kick:0.9, sfx:'smg',        kind:'smg' },
  ar:         { key:'ar',         name:'بندقية AR',     dmg:18, rate:0.12, mag:30, reload:1.90, spread:0.055, speed:1150, range:900,  pellets:1, auto:true,  kick:1.6, sfx:'ar',         kind:'ar' },
  dmr:        { key:'dmr',        name:'بندقية DMR',    dmg:42, rate:0.55, mag:10, reload:2.10, spread:0.020, speed:1600, range:1250, pellets:1, auto:false, kick:2.6, sfx:'dmr',        kind:'dmr' },
  sniper:     { key:'sniper',     name:'بندقية قنص',    dmg:78, rate:1.55, mag:5,  reload:2.60, spread:0.008, speed:1900, range:1500, pellets:1, auto:false, kick:4.5, sfx:'sniper',     kind:'sniper' },
  shotgun:    { key:'shotgun',    name:'شوزن',          dmg:12, rate:0.85, mag:6,  reload:2.30, spread:0.185, speed:820,  range:400,  pellets:6, auto:false, kick:3.2, sfx:'shotgun',    kind:'shotgun' },
  lmg:        { key:'lmg',        name:'رشاش ثقيل LMG', dmg:16, rate:0.10, mag:75, reload:3.20, spread:0.090, speed:1000, range:850,  pellets:1, auto:true,  kick:1.8, sfx:'lmg',        kind:'lmg' }
};
const WEAPON_ORDER = ['pistol','pistolAuto','smg','ar','dmr','sniper','shotgun','lmg'];

/* skins: look only. 3 per weapon (one free default). colors[0] body, colors[1] accent */
const SKIN_THEMES = {
  std:   { name:'الأساسي', price:0,   colors:['#39435c','#a6ff2e'], pattern:'none' },
  acid:  { name:'أسيد',   price:200, colors:['#a6ff2e','#12160f'], pattern:'neon' },
  violet:{ name:'بنفسجي ملكي', price:380, colors:['#7b3fe4','#a6ff2e'], pattern:'spade' },
  fire:  { name:'نار',     price:150, colors:['#ff6b2c','#ffd166'], pattern:'flame' },
  ice:   { name:'تلج',     price:150, colors:['#7fd7ff','#e6f7ff'], pattern:'ice' },
  silver:{ name:'فضي',     price:180, colors:['#c9d2e0','#69728a'], pattern:'stripe' },
  neon:  { name:'نيون',    price:240, colors:['#39ff14','#0d2b0d'], pattern:'neon' },
  desert:{ name:'صحرا',    price:220, colors:['#c2a26b','#6b5231'], pattern:'stripe' },
  forest:{ name:'غابة',    price:260, colors:['#4f8f4a','#1d3a1c'], pattern:'dots' },
  crimson:{name:'كريمزون', price:300, colors:['#ff2d55','#5a0010'], pattern:'stripe' },
  blue:  { name:'أزرق',    price:280, colors:['#3f7bff','#12225c'], pattern:'stripe' },
  grey:  { name:'رمادي',   price:280, colors:['#9aa4b2','#3d4450'], pattern:'dots' },
  gold:  { name:'ذهبي',    price:420, colors:['#ffd700','#8a6d00'], pattern:'gold' },
  toxic: { name:'توكسيك',  price:260, colors:['#a6ff00','#2a3a00'], pattern:'dots' },
  steel: { name:'فولاذي',  price:320, colors:['#aeb8c9','#4b5468'], pattern:'stripe' },
  jade:  { name:'يشم',     price:340, colors:['#3fd6a8','#0d3b2c'], pattern:'dots' }
};
const SKIN_PLAN = {
  pistol:     ['std','fire','ice'],
  pistolAuto: ['std','silver','acid'],
  smg:        ['std','acid','violet'],
  ar:         ['std','acid','violet'],
  dmr:        ['std','blue','grey'],
  sniper:     ['std','violet','gold'],
  shotgun:    ['std','acid','crimson'],
  lmg:        ['std','steel','violet']
};
const SKINS = [];
WEAPON_ORDER.forEach(function(w){
  (SKIN_PLAN[w] || ['std']).forEach(function(th){
    const t = SKIN_THEMES[th];
    SKINS.push({
      id: w + '_' + th, weapon: w, theme: th,
      name: t.name,
      price: t.price, colors: t.colors, pattern: t.pattern
    });
  });
});
const SKIN_BY_ID = {};
SKINS.forEach(s => { SKIN_BY_ID[s.id] = s; });

/* character skins: the operator is the free default, the jester is the legendary drop */
const CHAR_SKINS = [
  { id:'op',     name:'الأوبريتور',      sub:'الأساسي',   price:0,    tag:'std' },
  { id:'jester', name:'الجوكر الأسطوري', sub:'أسطوري',    price:1200, tag:'legend' }
];
const CHAR_BY_ID = {};
CHAR_SKINS.forEach(c => { CHAR_BY_ID[c.id] = c; });

/* Recharge codes (v1: checked on the device, one use per device) */
const RECHARGE_CODES = {
  'JOKER100': 100,
  'JOKER250': 250,
  'JOKER500': 500,
  'BOOST75': 75,
  'WELCOME50': 50
};
const PAY_NUMBER = '01113600048';

/* ---------- helpers ---------- */
const clamp = (v,a,b) => v < a ? a : (v > b ? b : v);
const lerp = (a,b,t) => a + (b - a) * t;
const rnd = (a,b) => a + Math.random() * (b - a);
const rndInt = (a,b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const dist2 = (ax,ay,bx,by) => { const dx = ax-bx, dy = ay-by; return dx*dx + dy*dy; };
const dist = (ax,ay,bx,by) => Math.sqrt(dist2(ax,ay,bx,by));
const norm = a => { while (a > Math.PI) a -= Math.PI*2; while (a < -Math.PI) a += Math.PI*2; return a; };
const angleTo = (ax,ay,bx,by) => Math.atan2(by-ay, bx-ax);
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('en-US');

/* shortest distance from point p to segment ab */
function segDist(px,py,ax,ay,bx,by){
  const dx = bx-ax, dy = by-ay;
  const len2 = dx*dx + dy*dy;
  let t = len2 ? ((px-ax)*dx + (py-ay)*dy) / len2 : 0;
  t = clamp(t,0,1);
  return dist(px,py, ax+dx*t, ay+dy*t);
}
function makeRng(seed){
  let s = seed >>> 0 || 1;
  return function(){
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5;  s >>>= 0;
    return s / 4294967296;
  };
}
