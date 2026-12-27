/* pre-baked high resolution sprites: characters and guns, drawn once, blitted every frame */
const Art = {
  S: 3,                  // supersample factor
  charCache: {},
  gunCache: {},
  vignette: null,

  /* ---------- character: top-down soldier facing +x ---------- */
  char(team){
    const key = team;
    if (this.charCache[key]) return this.charCache[key];
    const S = this.S, W = 120, H = 120;
    const cv = document.createElement('canvas');
    cv.width = W * S; cv.height = H * S;
    const g = cv.getContext('2d');
    g.scale(S, S);
    g.translate(W / 2, H / 2);

    const isBot = team === 'bot';
    const cloth = isBot ? '#3a2e42' : '#2c3752';
    const clothDark = isBot ? '#20182a' : '#1a2233';
    const vest = isBot ? '#1a1420' : '#0e1420';
    const trim = '#a6ff2e';
    const gear = '#0b0f16';
    const skin = isBot ? '#c98d5f' : '#e8b48a';
    const boot = '#141821';

    const outline = (path, w) => { g.lineWidth = w || 1.4; g.strokeStyle = 'rgba(4,8,14,.65)'; g.stroke(); };

    // backpack (behind the body)
    g.fillStyle = '#3a3f2c';
    g.beginPath(); g.roundRect ? g.roundRect(-24, -12, 14, 24, 5) : g.rect(-24, -12, 14, 24); g.fill(); outline(null, 1.2);

    // legs
    g.fillStyle = '#242a33';
    [-1, 1].forEach(sgn => {
      g.beginPath();
      g.ellipse(-2, sgn * 10, 13, 6.5, 0, 0, 6.284);
      g.fill(); outline(null, 1.1);
      g.fillStyle = boot;
      g.beginPath(); g.ellipse(9, sgn * 10, 5.5, 5.5, 0, 0, 6.284); g.fill();
      g.fillStyle = '#242a33';
    });

    // torso
    const tg = g.createLinearGradient(-14, -14, 12, 14);
    tg.addColorStop(0, cloth);
    tg.addColorStop(1, clothDark);
    g.fillStyle = tg;
    g.beginPath(); g.ellipse(0, 0, 16, 15, 0, 0, 6.284); g.fill(); outline(null, 1.6);

    // tactical vest
    g.fillStyle = vest;
    g.beginPath();
    g.roundRect ? g.roundRect(-9, -11, 18, 22, 4) : g.rect(-9, -11, 18, 22);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.13)';
    g.fillRect(-8, -10, 16, 3);
    g.strokeStyle = 'rgba(190,210,240,.35)'; g.lineWidth = 1;
    g.beginPath();
    if (g.roundRect) g.roundRect(-9, -11, 18, 22, 4); else g.rect(-9, -11, 18, 22);
    g.stroke();
    // acid-green chest trim, like the concept operator
    g.fillStyle = trim;
    g.fillRect(-9, -11, 18, 1.6);
    g.fillRect(-6, -11, 1.4, 9);
    // pouches
    g.fillStyle = '#1b1f26';
    [-6, 0, 6].forEach(y => { g.fillRect(-4, y - 2.2, 8, 4.4); });
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 1; g.strokeRect(-9, -11, 18, 22);

    // shoulder pads
    [-1, 1].forEach(sgn => {
      g.fillStyle = clothDark;
      g.beginPath(); g.ellipse(1, sgn * 13, 8, 6, 0, 0, 6.284); g.fill(); outline(null, 1.2);
      g.fillStyle = trim;
      g.fillRect(-6, sgn * 13 - 0.9, 13, 1.8);
    });

    // arms forward to the gun
    g.fillStyle = clothDark;
    [-1, 1].forEach(sgn => {
      g.save();
      g.translate(8, sgn * 9);
      g.rotate(sgn * -0.28);
      g.beginPath(); g.ellipse(0, 0, 12, 4.6, 0, 0, 6.284); g.fill(); outline(null, 1.1);
      g.restore();
    });
    // gloves
    g.fillStyle = gear;
    [-1, 1].forEach(sgn => {
      g.beginPath(); g.arc(19, sgn * 6, 4.2, 0, 6.284); g.fill(); outline(null, 1);
    });

    // head + helmet
    g.fillStyle = skin;
    g.beginPath(); g.arc(7, 0, 9.2, 0, 6.284); g.fill();
    const hg = g.createLinearGradient(0, -9, 12, 9);
    hg.addColorStop(0, isBot ? '#3a2430' : '#28324a');
    hg.addColorStop(1, '#0d121b');
    g.fillStyle = hg;
    g.beginPath(); g.arc(6, 0, 10, Math.PI * 0.42, Math.PI * 1.58); g.fill();
    // brim + visor
    g.fillStyle = '#12161d';
    g.beginPath(); g.ellipse(14, 0, 3.4, 7.6, 0, 0, 6.284); g.fill();
    // acid-green face mask with a spade mark
    g.fillStyle = '#8dff2e';
    g.beginPath(); g.ellipse(12.5, 0, 4.6, 6.2, 0, 0, 6.284); g.fill();
    g.fillStyle = '#141a12';
    g.beginPath();
    g.moveTo(13.5, -3.2);
    g.quadraticCurveTo(16.4, -0.6, 13.5, 1.2);
    g.quadraticCurveTo(10.6, -0.6, 13.5, -3.2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.fillRect(9, -5, 2, 10);
    g.strokeStyle = 'rgba(4,8,14,.6)'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(6, 0, 10, Math.PI * 0.42, Math.PI * 1.58); g.stroke();
    // helmet highlight
    g.fillStyle = 'rgba(255,255,255,.18)';
    g.beginPath(); g.ellipse(2, -5, 5, 2.4, -0.5, 0, 6.284); g.fill();

    const out = { cv, w: W, h: H };
    this.charCache[key] = out;
    return out;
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
