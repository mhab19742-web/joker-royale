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
  viewWidth: 640,          // world units visible across the screen width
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
  pistol:  { key:'pistol',  name:'مسدس',        dmg:20, rate:0.30, mag:12, reload:1.15, spread:0.045, speed:900,  range:700,  pellets:1, auto:false, kick:1.4, sfx:'pistol' },
  smg:     { key:'smg',     name:'رشاش',        dmg:11, rate:0.085,mag:32, reload:1.70, spread:0.105, speed:960,  range:600,  pellets:1, auto:true,  kick:0.9, sfx:'smg' },
  sniper:  { key:'sniper',  name:'بندقية قنص',  dmg:70, rate:1.55, mag:5,  reload:2.60, spread:0.008, speed:1900, range:1500, pellets:1, auto:false, kick:4.5, sfx:'sniper' },
  shotgun: { key:'shotgun', name:'شوزن',        dmg:12, rate:0.85, mag:6,  reload:2.30, spread:0.185, speed:820,  range:400,  pellets:6, auto:false, kick:3.2, sfx:'shotgun' }
};
const WEAPON_ORDER = ['pistol','smg','shotgun','sniper'];

/* Skins: look only. colors[0] = body, colors[1] = accent, pattern is drawn on the gun */
const SKINS = [
  { id:'pistol_std',     weapon:'pistol',  name:'المسدس الأساسي', price:0,   colors:['#9aa4b2','#4b5563'], pattern:'none' },
  { id:'pistol_fire',    weapon:'pistol',  name:'نار',            price:150, colors:['#ff6b2c','#ffd166'], pattern:'flame' },
  { id:'pistol_ice',     weapon:'pistol',  name:'تلج',            price:150, colors:['#7fd7ff','#e6f7ff'], pattern:'ice' },
  { id:'smg_std',        weapon:'smg',     name:'الرشاش الأساسي', price:0,   colors:['#8b95a8','#3d4657'], pattern:'none' },
  { id:'smg_neon',       weapon:'smg',     name:'نيون',           price:220, colors:['#39ff14','#0d2b0d'], pattern:'neon' },
  { id:'smg_desert',     weapon:'smg',     name:'صحرا',           price:220, colors:['#c2a26b','#6b5231'], pattern:'stripe' },
  { id:'sniper_std',     weapon:'sniper',  name:'القنص الأساسي',  price:0,   colors:['#7f8a9e','#2f3746'], pattern:'none' },
  { id:'sniper_gold',    weapon:'sniper',  name:'ذهبي',           price:420, colors:['#ffd700','#8a6d00'], pattern:'gold' },
  { id:'shotgun_std',    weapon:'shotgun', name:'الشوزن الأساسي', price:0,   colors:['#8d7f6d','#3b332a'], pattern:'none' },
  { id:'shotgun_toxic',  weapon:'shotgun', name:'توكسيك',         price:260, colors:['#a6ff00','#2a3a00'], pattern:'dots' },
  { id:'shotgun_crimson',weapon:'shotgun', name:'كريمزون',        price:260, colors:['#ff2d55','#5a0010'], pattern:'stripe' }
];
const SKIN_BY_ID = {};
SKINS.forEach(s => { SKIN_BY_ID[s.id] = s; });

/* Recharge codes (v1: checked on the device, one use per device) */
const RECHARGE_CODES = {
  'JOKER100': 100,
  'JOKER250': 250,
  'JOKER500': 500,
  'BOOST75': 75,
  'WELCOME50': 50
};
const PAY_NUMBER = '01119942427';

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
