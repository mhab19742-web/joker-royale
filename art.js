/* character palettes: each one is baked into its own sprite */
const CHAR_PALETTES = {
  op: { hair:'#0c0f15', hairHi:'#2a3142', skin:'#e8b48a',
        jacket:'#33405f', jacketDark:'#1c2436', quilt:'rgba(190,215,255,.075)', trim:'#a6ff2e',
        trouser:'#1e232d', knee:'#2b3341', strap:'#4a3a26', metal:'#9aa4b2',
        boot:'#6b4526', sole:'#241708', lace:'#d9b98a', glove:'#10141b',
        pack:'#2b3550', packDark:'#1b2236', holster:true },
  jester: { hair:'#4c1c86', hairHi:'#8a4bd6', skin:'#221534',
        jacket:'#3d1568', jacketDark:'#26094a', quilt:'rgba(255,215,102,.06)', trim:'#2fd68a',
        trouser:'#2a1140', knee:'#3d1f5e', strap:'#ffd166', metal:'#ffd166',
        boot:'#2a1236', sole:'#150820', lace:'#ffd166', glove:'#1a0f28',
        pack:'#3a1a5e', packDark:'#241039', armour:true, plate:'#5a2398', gold:'#ffd166', hood:true },
  bot0: { hair:'#0e0b12', hairHi:'#3a2430', skin:'#c98d5f', helmet:'#1a1420', visor:'#ff5c6a',
        jacket:'#3a2e42', jacketDark:'#20182a', quilt:'rgba(255,190,190,.05)', trim:'#ff5c6a',
        trouser:'#221c28', knee:'#2e2636', strap:'#3a2f24', metal:'#7b8494',
        boot:'#2a2018', sole:'#120d09', lace:'#8a7a66', glove:'#121016',
        pack:'#2e2436', packDark:'#1d1622' },
  bot1: { hair:'#0d1010', hairHi:'#33403a', skin:'#8d5a34', helmet:'#182018', visor:'#ff8a3d',
        jacket:'#33402f', jacketDark:'#1c241a', quilt:'rgba(200,255,190,.05)', trim:'#ff8a3d',
        trouser:'#1d241c', knee:'#2a3328', strap:'#3a3524', metal:'#7b8494',
        boot:'#33261a', sole:'#120d09', lace:'#8a7a66', glove:'#11150f',
        pack:'#29331f', packDark:'#1a2015' },
  bot2: { hair:'#0b0d12', hairHi:'#2b3340', skin:'#f0c9a6', helmet:'#151b24', visor:'#c22a37',
        jacket:'#2b3340', jacketDark:'#171d26', quilt:'rgba(200,220,255,.05)', trim:'#ff8a3d',
        trouser:'#1c212a', knee:'#28303c', strap:'#3a3226', metal:'#7b8494',
        boot:'#3a2a1c', sole:'#120d09', lace:'#8a7a66', glove:'#0f131a',
        pack:'#232b36', packDark:'#161c24' },
  bot3: { hair:'#100b0b', hairHi:'#3a2222', skin:'#7a4a2a', helmet:'#1c1216', visor:'#ff5c6a',
        jacket:'#3d2b28', jacketDark:'#241816', quilt:'rgba(255,200,180,.05)', trim:'#ffd166',
        trouser:'#241a18', knee:'#30221f', strap:'#3f3222', metal:'#7b8494',
        boot:'#3a2a1c', sole:'#120d09', lace:'#8a7a66', glove:'#15100f',
        pack:'#33231f', packDark:'#211512' }
};

/* pre-baked high resolution sprites: characters and guns, drawn once, blitted every frame */
const Art = {
  S: 3,                  // supersample factor
  charCache: {},
  gunCache: {},
  vignette: null,

  /* ---------- characters: top-down, facing +x, baked at 3x ---------- */
  char(id){
    id = id || 'op';
    if (this.charCache[id]) return this.charCache[id];
    const P = CHAR_PALETTES[id] || CHAR_PALETTES.op;
    const S = this.S, W = 120, H = 120;
    const cv = document.createElement('canvas');
    cv.width = W * S; cv.height = H * S;
    const g = cv.getContext('2d');
    g.scale(S, S);
    g.translate(W / 2, H / 2);
    this.paintChar(g, P);
    const out = { cv, w: W, h: H };
    this.charCache[id] = out;
    return out;
  },

  paintChar(g, P){
    const rr = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
    const OUT = 'rgba(4,8,14,.62)';
    const ol = (w) => { g.lineWidth = w || 1.1; g.strokeStyle = OUT; g.stroke(); };

    /* ---- legs: trousers, thigh strap, knee pad, laced boot ---- */
    [-1, 1].forEach(s => {
      g.fillStyle = P.trouser;
      g.beginPath(); g.ellipse(-12, s * 8, 8.8, 5.2, 0, 0, 6.284); g.fill(); ol(1.1);
      g.fillStyle = P.strap; g.fillRect(-14.6, s * 8 - 5.2, 3.2, 10.4);
      g.fillStyle = P.metal; g.fillRect(-13.7, s * 8 - 1.4, 1.5, 2.8);
      g.fillStyle = P.knee; rr(-18.8, s * 8 - 4.1, 7.4, 8.2, 2.4); g.fill(); ol(0.9);
      g.globalAlpha = .85; g.fillStyle = P.trim; g.fillRect(-18.4, s * 8 - 0.6, 6.6, 1.2); g.globalAlpha = 1;
      g.fillStyle = P.boot; g.beginPath(); g.ellipse(-20.6, s * 8, 5.4, 4.6, 0, 0, 6.284); g.fill(); ol(1);
      g.fillStyle = P.sole; g.beginPath(); g.ellipse(-22.4, s * 8, 2.5, 3.8, 0, 0, 6.284); g.fill();
      g.strokeStyle = P.lace; g.lineWidth = 0.7; g.globalAlpha = .75;
      g.beginPath();
      g.moveTo(-22.6, s * 8 - 1.5); g.lineTo(-20.4, s * 8 - 1.5);
      g.moveTo(-22.9, s * 8 + 0.4); g.lineTo(-20.7, s * 8 + 0.4);
      g.stroke(); g.globalAlpha = 1;
    });

    /* holstered pistol on the right thigh */
    if (P.holster){
      g.save(); g.translate(-11.5, -13.8);
      g.fillStyle = P.strap; rr(-4.4, -3, 3, 6, 1.2); g.fill();
      g.fillStyle = '#141821'; rr(-3.2, -2.4, 9.2, 4.8, 1.5); g.fill(); ol(0.8);
      g.fillStyle = '#0a0d12'; g.fillRect(1.8, -1.2, 3.8, 2.4);
      g.restore();
    }

    /* ---- torso: quilted jacket ---- */
    const tg = g.createLinearGradient(-10, -14, 12, 12);
    tg.addColorStop(0, P.jacketDark); tg.addColorStop(.55, P.jacket); tg.addColorStop(1, P.jacketDark);
    g.fillStyle = tg;
    g.beginPath(); g.ellipse(0, 0, 10, 14.5, 0, 0, 6.284); g.fill();
    g.save();
    g.beginPath(); g.ellipse(0, 0, 10, 14.5, 0, 0, 6.284); g.clip();
    g.strokeStyle = P.quilt; g.lineWidth = 0.9;
    for (let d = -30; d <= 30; d += 5.5){
      g.beginPath(); g.moveTo(d - 16, -17); g.lineTo(d + 16, 17); g.stroke();
      g.beginPath(); g.moveTo(d - 16, 17); g.lineTo(d + 16, -17); g.stroke();
    }
    g.restore();
    g.globalAlpha = .85; g.strokeStyle = P.trim; g.lineWidth = 1.15;
    g.beginPath(); g.ellipse(0, 0, 9.4, 13.9, 0, 0, 6.284); g.stroke(); g.globalAlpha = 1;
    g.globalAlpha = .7; g.lineWidth = 1;
    [-1, 1].forEach(s => { g.beginPath(); g.moveTo(-3, s * 10.6); g.lineTo(5.5, s * 13.2); g.stroke(); });
    g.globalAlpha = 1;

    if (P.armour){
      g.fillStyle = P.plate; rr(-6.5, -10.5, 13.5, 21, 5); g.fill();
      g.strokeStyle = P.gold; g.lineWidth = 1.1; g.stroke();
      g.globalAlpha = .85; g.fillStyle = P.trim;
      [-1, 1].forEach(s => { rr(-1, s * 8.4 - 2.4, 7.5, 4.8, 2); g.fill(); });
      g.globalAlpha = 1;
      g.save(); g.translate(3.2, -7.4);
      g.fillStyle = P.gold; g.beginPath(); g.arc(0, 0, 4, 0, 6.284); g.fill();
      g.fillStyle = '#17d17a'; g.beginPath(); g.arc(0, 0, 2.9, 0, 6.284); g.fill();
      g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(-0.8, -0.9, 1, 0, 6.284); g.fill();
      g.restore();
    } else {
      /* spade badge on the chest */
      g.save(); g.translate(3.4, -7.6);
      g.fillStyle = P.trim;
      g.beginPath(); g.moveTo(0, -3.3); g.quadraticCurveTo(3.3, -0.3, 0, 1.5); g.quadraticCurveTo(-3.3, -0.3, 0, -3.3); g.fill();
      g.fillRect(-0.7, 1.1, 1.4, 2.8);
      g.strokeStyle = 'rgba(4,8,14,.5)'; g.lineWidth = 0.7; g.stroke();
      g.restore();
    }

    /* ---- pauldrons ---- */
    [-1, 1].forEach(s => {
      g.fillStyle = P.armour ? P.plate : P.jacketDark;
      g.beginPath(); g.ellipse(-0.5, s * 12.4, 5.6, 5.4, 0, 0, 6.284); g.fill(); ol(1.1);
      g.globalAlpha = .9; g.fillStyle = P.armour ? P.gold : P.trim;
      g.fillRect(-5.6, s * 12.4 - 0.8, 10.4, 1.6); g.globalAlpha = 1;
    });

    /* ---- arms forward + fingerless gloves ---- */
    [-1, 1].forEach(s => {
      g.save(); g.translate(1.5, s * 10.4); g.rotate(s * -0.16);
      g.fillStyle = P.jacketDark;
      g.beginPath(); g.ellipse(0, 0, 10.5, 3.9, 0, 0, 6.284); g.fill(); ol(1);
      g.globalAlpha = .8; g.fillStyle = P.trim; g.fillRect(5.4, -3.8, 1.4, 7.6); g.globalAlpha = 1;
      g.fillStyle = P.glove; rr(8.2, -3.1, 5.2, 6.2, 2); g.fill();
      g.fillStyle = P.skin;
      g.beginPath(); g.arc(12.9, -1.5, 1.05, 0, 6.284); g.fill();
      g.beginPath(); g.arc(12.9, 1.5, 1.05, 0, 6.284); g.fill();
      g.restore();
    });

    /* ---- head ---- */
    if (P.hood){
      const hg = g.createRadialGradient(7, -4, 2, 9, 0, 11);
      hg.addColorStop(0, P.hairHi); hg.addColorStop(1, P.hair);
      g.fillStyle = hg; g.beginPath(); g.arc(9, 0, 9.2, 0, 6.284); g.fill();
      [-1, 1].forEach(s => {
        g.save(); g.translate(4, s * 7.6); g.rotate(s * -0.5);
        g.fillStyle = P.hair;
        g.beginPath(); g.moveTo(-2, -2.9); g.quadraticCurveTo(5, -2.6, 8, 0); g.quadraticCurveTo(5, 2.6, -2, 2.9); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(4,8,14,.5)'; g.lineWidth = 0.8; g.stroke();
        g.restore();
        g.fillStyle = P.gold; g.beginPath(); g.arc(12.6, s * 12.2, 2.5, 0, 6.284); g.fill();
        g.fillStyle = '#7a5c00'; g.beginPath(); g.arc(12.6, s * 12.2, 1, 0, 6.284); g.fill();
      });
      g.fillStyle = P.skin; g.beginPath(); g.ellipse(14.4, 0, 5.6, 6.2, 0, 0, 6.284); g.fill();
      g.save(); g.shadowColor = P.trim; g.shadowBlur = 6; g.fillStyle = '#c9ff5a';
      g.beginPath(); g.ellipse(14.6, 2.7, 1.7, 1.2, 0, 0, 6.284); g.fill();
      g.beginPath(); g.ellipse(14.6, -2.7, 1.7, 1.2, 0, 0, 6.284); g.fill();
      g.restore();
      g.fillStyle = P.trim; rr(16.6, -3.2, 4, 6.4, 1.6); g.fill();
      g.strokeStyle = 'rgba(4,8,14,.55)'; g.lineWidth = 0.8; g.stroke();
      g.strokeStyle = P.gold; g.lineWidth = 1; g.globalAlpha = .9;
      g.beginPath(); g.arc(9, 0, 8.4, Math.PI * 0.58, Math.PI * 1.42); g.stroke();
      g.globalAlpha = 1;
    } else if (P.helmet){
      g.fillStyle = P.helmet; g.beginPath(); g.arc(9, 0, 8.8, 0, 6.284); g.fill();
      g.fillStyle = P.hairHi; g.beginPath(); g.ellipse(6.5, -3.8, 5, 2.1, -0.5, 0, 6.284); g.fill();
      g.fillStyle = P.skin; g.beginPath(); g.ellipse(14.4, 0, 5.4, 5.9, 0, 0, 6.284); g.fill();
      g.fillStyle = P.visor; rr(15.4, -3.9, 3.6, 7.8, 1.8); g.fill();
      g.strokeStyle = 'rgba(4,8,14,.55)'; g.lineWidth = 0.9; g.stroke();
      g.globalAlpha = .45; g.fillStyle = '#fff'; g.fillRect(16.1, -3.1, 1, 6.2); g.globalAlpha = 1;
      g.strokeStyle = 'rgba(4,8,14,.5)'; g.lineWidth = 1;
      g.beginPath(); g.arc(9, 0, 8.8, Math.PI * 0.6, Math.PI * 1.4); g.stroke();
    } else {
      /* black bob: hair mass at the back, face at the front, fringe over the forehead */
      g.fillStyle = P.hair; g.beginPath(); g.arc(8.6, 0, 8.4, 0, 6.284); g.fill();
      g.beginPath(); g.ellipse(4.6, 6.8, 5.4, 4.2, 0, 0, 6.284); g.fill();
      g.beginPath(); g.ellipse(4.6, -6.8, 5.4, 4.2, 0, 0, 6.284); g.fill();
      g.fillStyle = P.skin; g.beginPath(); g.ellipse(14.8, 0, 6.1, 6.5, 0, 0, 6.284); g.fill();
      /* fringe */
      g.fillStyle = P.hair;
      g.beginPath(); g.ellipse(12.2, -3.4, 4.1, 2.1, -0.35, 0, 6.284); g.fill();
      g.beginPath(); g.ellipse(12.2, 3.4, 4.1, 2.1, 0.35, 0, 6.284); g.fill();
      /* hair sheen */
      g.fillStyle = P.hairHi; g.beginPath(); g.ellipse(6.6, -3.2, 4.2, 1.9, -0.5, 0, 6.284); g.fill();
      /* eyes */
      g.fillStyle = '#12161d';
      g.beginPath(); g.arc(15.4, 2.6, 0.95, 0, 6.284); g.fill();
      g.beginPath(); g.arc(15.4, -2.6, 0.95, 0, 6.284); g.fill();
      /* acid-green spade mask over nose and mouth */
      g.fillStyle = P.trim; rr(16.1, -4.4, 5.7, 8.8, 2.8); g.fill();
      g.strokeStyle = 'rgba(4,8,14,.5)'; g.lineWidth = 0.9; g.stroke();
      g.fillStyle = '#0f1a0c';
      g.beginPath(); g.moveTo(19, -2.2); g.quadraticCurveTo(21.4, 0, 19, 1.6); g.quadraticCurveTo(16.6, 0, 19, -2.2); g.fill();
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(16.4, -3.4, 1.1, 6.8);
      g.strokeStyle = 'rgba(4,8,14,.5)'; g.lineWidth = 1;
      g.beginPath(); g.arc(8.6, 0, 8.4, Math.PI * 0.6, Math.PI * 1.4); g.stroke();
      /* rim light so the head reads against the ground */
      g.globalAlpha = .5; g.strokeStyle = P.trim; g.lineWidth = 1.1;
      g.beginPath(); g.arc(8.6, 0, 8.9, Math.PI * 0.72, Math.PI * 1.28); g.stroke(); g.globalAlpha = 1;
    }
  },

  /* ---------- weapon: side view, rear at 0, muzzle at +x ---------- */
  gun(key, skinId){
    const id = key + '|' + (skinId || '');
    if (this.gunCache[id]) return this.gunCache[id];
    const skin = SKIN_BY_ID[skinId] || SKIN_BY_ID[key + '_std'] || { colors: ['#8f97a6', '#4a5261'], pattern: 'none' };
    const S = this.S;
    const L = (GUN_LEN[key] || 30) + 8;
    const H = 46;
    const cv = document.createElement('canvas');
    cv.width = L * S; cv.height = H * S;
    const g = cv.getContext('2d');
    g.scale(S, S);
    g.translate(4, H / 2);

    const kind = (WEAPONS[key] && WEAPONS[key].kind) || key;
    const body = skin.colors[0], accent = skin.colors[1], pattern = skin.pattern;
    const steelG = g.createLinearGradient(0, -3, 0, 3);
    steelG.addColorStop(0, '#e2e8f2'); steelG.addColorStop(0.5, '#aab4c4'); steelG.addColorStop(1, '#6d7787');
    const bodyG = g.createLinearGradient(0, -7, 0, 7);
    bodyG.addColorStop(0, body);
    bodyG.addColorStop(0.55, body);
    bodyG.addColorStop(1, 'rgba(0,0,0,.45)');
    const dark = '#1d232c';
    const line = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const stroke = (w) => { g.lineWidth = w || 1.1; g.strokeStyle = 'rgba(4,8,14,.75)'; g.stroke(); };
    const rrect = (x, y, w, h, r, c) => {
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
      g.fillStyle = c; g.fill(); stroke();
    };
    const pat = (x, y, w, h) => {
      g.save();
      g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.fillStyle = accent;
      if (pattern === 'stripe') for (let i = x + 3; i < x + w; i += 7) g.fillRect(i, y, 2.6, h);
      else if (pattern === 'flame') for (let i = x + 2; i < x + w; i += 9) {
        g.beginPath(); g.moveTo(i, y + h); g.lineTo(i + 3, y); g.lineTo(i + 6, y + h); g.closePath(); g.fill();
      }
      else if (pattern === 'dots') for (let i = x + 4; i < x + w; i += 8) { g.beginPath(); g.arc(i, y + h / 2, 1.9, 0, 6.284); g.fill(); }
      else if (pattern === 'ice') for (let i = x + 3; i < x + w; i += 6) g.fillRect(i, y, 1.8, h * 0.6);
      else if (pattern === 'neon') { g.fillRect(x, y + h * 0.18, w, 1.8); }
      else if (pattern === 'gold') { g.fillRect(x, y + h * 0.32, w, 1.6); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + w * 0.1, y + h * 0.1, w * 0.4, 1.2); }
      else if (pattern === 'spade'){
        for (let i = x + 7; i < x + w - 2; i += 13){
          const cy = y + h / 2, r = 2.6;
          g.beginPath();
          g.moveTo(i, cy - r);
          g.quadraticCurveTo(i + r * 1.5, cy + r * 0.5, i, cy + r * 0.8);
          g.quadraticCurveTo(i - r * 1.5, cy + r * 0.5, i, cy - r);
          g.fill();
        }
      }
      g.restore();
    };

    if (kind === 'pistol' || kind === 'pistolAuto'){
      const len = kind === 'pistol' ? 22 : 26;
      rrect(-2, -6, len, 7, 1.6, dark);                     // slide shadow
      rrect(0, -6, len, 6, 1.6, body);
      pat(1, -5.4, len - 2, 5, body);
      line(len - 2, -4, 3, 3, '#e2e8f2');                    // muzzle
      g.save(); g.translate(2, 0); g.rotate(0.22);
      rrect(0, -1, 7, 13, 2, dark); rrect(1, 0, 5, 11, 2, accent);
      g.restore();
      // trigger guard
      g.beginPath(); g.arc(8, 2, 3.4, -0.2, 3.0); g.lineWidth = 1.6; g.strokeStyle = dark; g.stroke();
      if (kind === 'pistolAuto') rrect(6, 3, 5, 11, 1.6, accent);
      line(2, -6, len - 4, 1.2, 'rgba(255,255,255,.35)');
    } else if (kind === 'smg'){
      rrect(-8, -3, 10, 6, 2, dark);                          // stock
      rrect(0, -6, 26, 12, 2, body); pat(1, -5, 24, 10);
      line(26, -1.8, 12, 3.6, steelG);                        // barrel
      rrect(34, -3, 4, 6, 1.2, '#3b4250');                    // muzzle
      g.save(); g.translate(6, 4); g.rotate(0.16); rrect(0, 0, 7, 15, 2, accent); g.restore();
      g.save(); g.translate(15, 5); g.rotate(0.3); rrect(0, 0, 6, 11, 2, dark); g.restore();
      rrect(20, -9, 8, 3, 1, accent);                         // rail
      line(1, -6, 22, 1.2, 'rgba(255,255,255,.3)');
    } else if (kind === 'ar' || kind === 'dmr'){
      const len = kind === 'ar' ? 40 : 44;
      rrect(-10, -3.5, 12, 7, 2, dark);                       // stock
      rrect(0, -6, len, 12, 2, body); pat(1, -5, len - 2, 10);
      line(len, -1.6, kind === 'ar' ? 12 : 16, 3.2, steelG);  // barrel
      rrect(len + (kind === 'ar' ? 10 : 14), -2.6, 4, 5.2, 1.2, '#3b4250');
      g.save(); g.translate(8, 5); g.rotate(0.22); rrect(0, 0, 8, 18, 2, accent); g.restore();  // mag
      g.save(); g.translate(22, 6); g.rotate(0.32); rrect(0, 0, 6.5, 12, 2, dark); g.restore(); // grip
      rrect(5, -10, 13, 3, 1, accent);                        // rail
      if (kind === 'dmr'){
        rrect(11, -15, 18, 6, 2, dark);                       // scope
        rrect(12, -14.2, 16, 2.4, 1, accent);
        line(29, -12.6, 2, 3, '#8fd7ff');
        rrect(19, -9, 3, 4, 1, dark);
      } else {
        rrect(28, -9, 4, 3, 1, '#3b4250');                    // front sight
      }
      line(1, -6, len - 2, 1.2, 'rgba(255,255,255,.3)');
      g.beginPath(); g.arc(12, 3, 3.6, -0.2, 3.0); g.lineWidth = 1.6; g.strokeStyle = dark; g.stroke();
    } else if (kind === 'sniper'){
      rrect(-12, -4, 14, 8, 2, dark);
      rrect(0, -6, 28, 12, 2, body); pat(1, -5, 26, 10);
      line(28, -1.3, 34, 2.6, steelG);
      rrect(60, -2.4, 5, 4.8, 1.2, '#3b4250');
      g.save(); g.translate(6, 5); g.rotate(0.2); rrect(0, 0, 8, 14, 2, accent); g.restore();
      g.save(); g.translate(20, 6); g.rotate(0.32); rrect(0, 0, 6.5, 11, 2, dark); g.restore();
      rrect(8, -17, 26, 7, 2.4, dark);                        // big scope
      rrect(9, -16, 24, 2.8, 1, accent);
      g.beginPath(); g.arc(34, -13.5, 3.2, 0, 6.284); g.fillStyle = '#8fd7ff'; g.fill();
      rrect(19, -10, 3, 5, 1, dark);
      // bipod
      g.strokeStyle = '#4c5563'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(40, 2); g.lineTo(46, 12); g.moveTo(40, 2); g.lineTo(46, -8); g.stroke();
      line(1, -6, 26, 1.2, 'rgba(255,255,255,.3)');
    } else if (kind === 'shotgun'){
      rrect(-10, -4, 12, 8, 2, dark);
      rrect(0, -6, 30, 12, 2, body); pat(1, -5, 28, 10);
      line(30, -3.5, 16, 7, steelG);                           // wide barrel
      rrect(46, -4, 4, 8, 1.2, '#3b4250');
      rrect(14, 3, 16, 6, 2.4, accent);                       // pump
      g.save(); g.translate(24, 6); g.rotate(0.32); rrect(0, 0, 6.5, 11, 2, dark); g.restore();
      line(1, -6, 28, 1.2, 'rgba(255,255,255,.3)');
    } else { /* lmg */
      rrect(-12, -4.5, 14, 9, 2, dark);
      rrect(0, -7, 36, 14, 2, body); pat(1, -6, 34, 12);
      line(36, -2, 20, 4, steelG);
      rrect(56, -3, 4, 6, 1.2, '#3b4250');
      g.beginPath(); g.arc(14, 10, 10, 0, 6.284); g.fillStyle = dark; g.fill(); stroke();
      g.beginPath(); g.arc(14, 10, 6, 0, 6.284); g.fillStyle = accent; g.fill();
      g.save(); g.translate(28, 7); g.rotate(0.3); rrect(0, 0, 7, 11, 2, dark); g.restore();
      rrect(6, -11, 14, 3, 1, accent);
      g.strokeStyle = '#4c5563'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(42, 2); g.lineTo(48, 12); g.moveTo(42, 2); g.lineTo(48, -8); g.stroke();
      line(1, -7, 34, 1.2, 'rgba(255,255,255,.3)');
    }

    // premium charm, like the hero weapon in the concept art
    if (skin.price >= 380){
      g.strokeStyle = '#d8b04a'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(11, 4); g.quadraticCurveTo(14, 10, 11, 15); g.stroke();
      g.fillStyle = '#e8c24a';
      g.beginPath(); g.arc(11, 17, 3.2, 0, 6.284); g.fill();
      g.fillStyle = 'rgba(255,255,255,.6)';
      g.beginPath(); g.arc(10, 16, 1, 0, 6.284); g.fill();
    }

    const out = { cv, w: L, h: H };
    this.gunCache[id] = out;
    return out;
  },

  /* screen edge light + vignette, drawn over the world */
  /* menu backdrop: squad in a dropship doorway looking at a neon sunset, like the concept lobby */
  menuScene(w, h){
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cv = document.createElement('canvas');
    cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr);
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);

    // ship interior shell
    g.fillStyle = '#0a0d16'; g.fillRect(0, 0, w, h);

    // doorway opening
    const fx = w*0.035, fy = h*0.02, fw = w*0.93, fh = h*0.635;
    g.save();
    g.beginPath(); g.rect(fx, fy, fw, fh); g.clip();
    const sky = g.createLinearGradient(0, fy, 0, fy + fh);
    sky.addColorStop(0, '#3a1160');
    sky.addColorStop(0.30, '#a5289a');
    sky.addColorStop(0.62, '#ff5fa8');
    sky.addColorStop(0.88, '#ffa978');
    sky.addColorStop(1, '#ffd9a8');
    g.fillStyle = sky; g.fillRect(fx, fy, fw, fh);
    // sun + halo
    const sunX = w*0.5, sunY = fy + fh*0.58, sunR = Math.min(w, h)*0.17;
    const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR*2.6);
    glow.addColorStop(0, 'rgba(255,255,255,.95)');
    glow.addColorStop(0.28, 'rgba(255,245,220,.6)');
    glow.addColorStop(1, 'rgba(255,120,190,0)');
    g.fillStyle = glow; g.fillRect(fx, fy, fw, fh);
    g.fillStyle = '#fffaf2';
    g.beginPath(); g.arc(sunX, sunY, sunR*0.52, 0, 6.284); g.fill();
    // mountain ridges
    const ridge = (baseY, amp, col, seed) => {
      g.fillStyle = col;
      g.beginPath(); g.moveTo(fx, fy + fh);
      g.lineTo(fx, baseY + amp);
      for (let x = 0; x <= fw; x += fw/16){
        const y = baseY - Math.abs(Math.sin((x/fw)*5.4 + seed)) * amp;
        g.lineTo(fx + x, y);
      }
      g.lineTo(fx + fw, fy + fh);
      g.closePath(); g.fill();
    };
    ridge(fy + fh*0.80, fh*0.13, 'rgba(92,30,120,.9)', 0.7);
    ridge(fy + fh*0.90, fh*0.09, 'rgba(48,14,74,.96)', 2.1);
    // thin cloud bands
    g.fillStyle = 'rgba(255,190,230,.16)';
    for (let i=0;i<4;i++){
      const y = fy + fh*(0.28 + i*0.11);
      g.fillRect(fx, y, fw, Math.max(1.5, h*0.004));
    }
    g.restore();

    // neon frame around the doorway
    const framePath = () => {
      g.beginPath();
      g.moveTo(w*0.02, h*0.655);
      g.lineTo(w*0.02, h*0.115);
      g.lineTo(w*0.155, h*0.012);
      g.lineTo(w*0.845, h*0.012);
      g.lineTo(w*0.98, h*0.115);
      g.lineTo(w*0.98, h*0.655);
    };
    g.lineJoin = 'round';
    g.globalAlpha = 0.30; g.strokeStyle = '#a6ff2e'; g.lineWidth = 9; framePath(); g.stroke();
    g.globalAlpha = 1; g.strokeStyle = '#a6ff2e'; g.lineWidth = 2.2; framePath(); g.stroke();
    g.globalAlpha = 0.30; g.strokeStyle = '#7b3fe4'; g.lineWidth = 1.2;
    g.strokeRect(fx + 3, fy + 3, fw - 6, fh - 6);
    g.globalAlpha = 1;

    // deck floor
    const floorY = h*0.655;
    const fg = g.createLinearGradient(0, floorY, 0, h);
    fg.addColorStop(0, '#101a2c'); fg.addColorStop(1, '#070a12');
    g.fillStyle = fg; g.fillRect(w*0.10, floorY, w*0.80, h - floorY);
    g.strokeStyle = 'rgba(120,160,255,.12)'; g.lineWidth = 1;
    for (let i=1;i<7;i++){
      const y = floorY + (h - floorY) * (i/7);
      g.beginPath(); g.moveTo(w*0.10, y); g.lineTo(w*0.90, y); g.stroke();
    }
    for (let i=0;i<=6;i++){
      const x0 = w*0.10 + (w*0.80) * (i/6);
      g.beginPath(); g.moveTo(x0, floorY); g.lineTo(w*0.5 + (x0 - w*0.5)*1.3, h); g.stroke();
    }
    g.fillStyle = 'rgba(255,214,102,.9)';
    for (let i=0;i<4;i++){
      const y = floorY + (h - floorY)*(0.14 + i*0.21);
      g.fillRect(w*0.105, y, w*0.04, Math.max(2, h*0.005));
      g.fillRect(w*0.855, y, w*0.04, Math.max(2, h*0.005));
    }

    // squad of four, seen from behind
    const figure = (cx, baseY, sc, accent) => {
      g.save();
      g.translate(cx, baseY);
      g.scale(sc, sc);
      // soft rim glow behind the silhouette
      const rg = g.createRadialGradient(0, -60, 4, 0, -60, 60);
      rg.addColorStop(0, 'rgba(166,255,46,.10)');
      rg.addColorStop(1, 'rgba(166,255,46,0)');
      g.fillStyle = rg;
      g.beginPath(); g.arc(0, -60, 60, 0, 6.284); g.fill();
      // one merged silhouette: legs, torso, shoulders
      g.fillStyle = '#0b0f19';
      g.beginPath();
      g.moveTo(-14, 0); g.lineTo(-12, -44); g.lineTo(-17, -62);
      g.quadraticCurveTo(-18, -74, -8, -76);
      g.lineTo(8, -76);
      g.quadraticCurveTo(18, -74, 17, -62);
      g.lineTo(12, -44); g.lineTo(14, 0);
      g.lineTo(3, 0); g.lineTo(1, -40); g.lineTo(-1, -40); g.lineTo(-3, 0);
      g.closePath(); g.fill();
      // boots
      g.fillStyle = '#161d2b';
      g.fillRect(-15, -4, 12, 4); g.fillRect(3, -4, 12, 4);
      // backpack + strap accent
      g.fillStyle = '#131a28';
      g.beginPath();
      g.roundRect ? g.roundRect(-9, -70, 18, 24, 3) : g.rect(-9, -70, 18, 24);
      g.fill();
      g.fillStyle = accent;
      g.fillRect(-9, -64, 18, 2.6);
      // head
      g.fillStyle = '#161d2b';
      g.beginPath(); g.arc(0, -80, 10.5, 0, 6.284); g.fill();
      g.fillStyle = '#1f2839';
      g.beginPath(); g.arc(-1.5, -82, 7.5, 0, 6.284); g.fill();
      // acid-green rim light along the left edge
      g.strokeStyle = 'rgba(166,255,46,.6)'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(-17, -62); g.lineTo(-12, -44); g.stroke();
      g.beginPath(); g.arc(0, -80, 10.5, Math.PI*0.78, Math.PI*1.5); g.stroke();
      g.restore();
    };
    const baseY = h*0.94;
    const sc = Math.max(h/560, Math.min(w, h)/420);
    figure(w*0.28, baseY, sc*1.05, 'rgba(166,255,46,.85)');
    figure(w*0.40, baseY + h*0.016, sc*1.16, 'rgba(120,170,255,.75)');
    figure(w*0.60, baseY + h*0.012, sc*1.20, 'rgba(166,255,46,.85)');
    figure(w*0.72, baseY, sc*1.00, 'rgba(255,120,190,.7)');

    // vignette keeps the buttons readable
    const vg = g.createRadialGradient(w*0.5, h*0.42, w*0.12, w*0.5, h*0.5, h*0.80);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(0.55, 'rgba(4,7,14,.35)');
    vg.addColorStop(1, 'rgba(4,7,14,.82)');
    g.fillStyle = vg; g.fillRect(0, 0, w, h);
    const bottom = g.createLinearGradient(0, h*0.55, 0, h);
    bottom.addColorStop(0, 'rgba(4,7,14,0)');
    bottom.addColorStop(1, 'rgba(4,7,14,.75)');
    g.fillStyle = bottom; g.fillRect(0, h*0.55, w, h*0.45);
    return cv;
  },

  makeVignette(w, h){
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    const rad = g.createRadialGradient(w * 0.5, h * 0.42, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    rad.addColorStop(0, 'rgba(0,0,0,0)');
    rad.addColorStop(1, 'rgba(2,5,12,.55)');
    g.fillStyle = rad; g.fillRect(0, 0, w, h);
    this.vignette = cv;
    return cv;
  }
};
