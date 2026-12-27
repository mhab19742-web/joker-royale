/* world generation, obstacles, collision, background pre-render */
const GameMap = {
  W: 0, H: 0, obstacles: [], water: [], bg: null, scale: 0.5,

  build(seed){
    const rng = makeRng(seed || 12345);
    const W = this.W = CFG.world, H = this.H = CFG.world;
    this.obstacles = [];
    this.water = [];

    // ---- water lakes (blocked, round-ish blobs) ----
    for (let i = 0; i < 3; i++){
      const cx = rng() * W, cy = rng() * H, r = 150 + rng() * 130;
      const lake = { x: cx, y: cy, r, pts: [] };
      for (let a = 0; a < 12; a++){
        const ang = a / 12 * Math.PI * 2;
        const rr = r * (0.78 + rng() * 0.4);
        lake.pts.push({ x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr });
      }
      this.water.push(lake);
    }

    // ---- buildings: 7 clusters of 2-4 boxes ----
    for (let c = 0; c < 7; c++){
      const bx = 220 + rng() * (W - 440), by = 220 + rng() * (H - 440);
      const n = 2 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++){
        const w = 90 + rng() * 130, h = 80 + rng() * 120;
        const x = clamp(bx + (rng() - 0.5) * 240, 40, W - w - 40);
        const y = clamp(by + (rng() - 0.5) * 240, 40, H - h - 40);
        const o = { t:'rect', kind:'building', x, y, w, h, c: 0 };
        if (!this._overWater(o)) this.obstacles.push(o);
      }
    }
    // ---- rocks ----
    for (let i = 0; i < 46; i++){
      const r = 18 + rng() * 26;
      const o = { t:'circle', kind:'rock', x: 60 + rng() * (W - 120), y: 60 + rng() * (H - 120), r };
      if (!this._overWater(o)) this.obstacles.push(o);
    }
    // ---- trees ----
    for (let i = 0; i < 70; i++){
      const r = 22 + rng() * 18;
      const o = { t:'circle', kind:'tree', x: 60 + rng() * (W - 120), y: 60 + rng() * (H - 120), r };
      if (!this._overWater(o)) this.obstacles.push(o);
    }
    // ---- crates (small cover, loot-friendly) ----
    for (let i = 0; i < 54; i++){
      const s = 34 + rng() * 16;
      const o = { t:'rect', kind:'crate', x: 60 + rng() * (W - 120), y: 60 + rng() * (H - 120), w: s, h: s };
      if (!this._overWater(o) && !this.blocked(o.x + s/2, o.y + s/2, 4)) this.obstacles.push(o);
    }

    this._renderBg(rng);
    return this;
  },

  _overWater(o){
    const pts = o.t === 'circle'
      ? [{x:o.x,y:o.y}]
      : [{x:o.x,y:o.y},{x:o.x+o.w,y:o.y},{x:o.x,y:o.y+o.h},{x:o.x+o.w,y:o.y+o.h},{x:o.x+o.w/2,y:o.y+o.h/2}];
    for (const w of this.water){
      for (const p of pts){
        if (dist(p.x,p.y,w.x,w.y) < w.r * 0.95) return true;
      }
    }
    return false;
  },

  inWater(x,y){
    for (const w of this.water) if (dist(x,y,w.x,w.y) < w.r * 0.86) return true;
    return false;
  },

  blocked(x, y, r){
    r = r || 0;
    if (x < r || y < r || x > this.W - r || y > this.H - r) return true;
    if (this.inWater(x,y)) return true;
    for (const o of this.obstacles){
      if (o.t === 'rect'){
        if (x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r) return true;
      } else {
        if (dist2(x,y,o.x,o.y) < (o.r + r) * (o.r + r)) return true;
      }
    }
    return false;
  },

  /* push an entity out of anything it overlaps */
  resolve(e){
    const r = e.r;
    e.x = clamp(e.x, r, this.W - r);
    e.y = clamp(e.y, r, this.H - r);
    for (const o of this.obstacles){
      if (o.t === 'rect'){
        const cx = clamp(e.x, o.x, o.x + o.w), cy = clamp(e.y, o.y, o.y + o.h);
        const d = dist(e.x, e.y, cx, cy);
        if (d < r){
          if (d < 0.001){
            // deep inside: push to nearest edge
            const dl = e.x - o.x, dr = o.x + o.w - e.x, dt = e.y - o.y, db = o.y + o.h - e.y;
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) e.x = o.x - r; else if (m === dr) e.x = o.x + o.w + r;
            else if (m === dt) e.y = o.y - r; else e.y = o.y + o.h + r;
          } else {
            const nx = (e.x - cx) / d, ny = (e.y - cy) / d;
            e.x = cx + nx * r; e.y = cy + ny * r;
          }
        }
      } else {
        const d = dist(e.x, e.y, o.x, o.y);
        const min = o.r + r;
        if (d < min && d > 0.001){
          const nx = (e.x - o.x) / d, ny = (e.y - o.y) / d;
          e.x = o.x + nx * min; e.y = o.y + ny * min;
        }
      }
    }
    // water: shove out toward the lake edge
    for (const w of this.water){
      const d = dist(e.x, e.y, w.x, w.y);
      if (d < w.r * 0.86){
        const nx = (e.x - w.x) / (d || 1), ny = (e.y - w.y) / (d || 1);
        e.x = w.x + nx * w.r * 0.88; e.y = w.y + ny * w.r * 0.88;
      }
    }
    e.x = clamp(e.x, r, this.W - r);
    e.y = clamp(e.y, r, this.H - r);
  },

  /* line of sight: blocked if a segment crosses a building/rock (trees and crates don't block sight) */
  los(ax, ay, bx, by){
    const steps = Math.min(24, Math.ceil(dist(ax,ay,bx,by) / 70));
    for (let i = 1; i < steps; i++){
      const t = i / steps;
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      for (const o of this.obstacles){
        if (o.kind === 'tree' || o.kind === 'crate') continue;
        if (o.t === 'rect'){
          if (x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h) return false;
        } else if (dist2(x,y,o.x,o.y) < o.r * o.r) return false;
      }
    }
    return true;
  },

  randomFree(rng, minR, margin){
    const R = rng || Math.random;
    margin = margin || 80;
    for (let i = 0; i < 60; i++){
      const x = margin + R() * (this.W - margin * 2);
      const y = margin + R() * (this.H - margin * 2);
      if (!this.blocked(x, y, minR || 20)) return { x, y };
    }
    return { x: this.W / 2, y: this.H / 2 };
  },

  _renderBg(rng){
    const s = this.scale;
    const c = document.createElement('canvas');
    c.width = Math.floor(this.W * s); c.height = Math.floor(this.H * s);
    const g = c.getContext('2d');
    g.fillStyle = '#18222f';
    g.fillRect(0, 0, c.width, c.height);

    // ground patches
    for (let i = 0; i < 260; i++){
      const x = rng() * c.width, y = rng() * c.height, r = (40 + rng() * 150);
      g.fillStyle = ['rgba(38,58,46,.30)','rgba(30,46,66,.32)','rgba(52,56,40,.22)','rgba(20,30,44,.30)'][i % 4];
      g.beginPath(); g.arc(x, y, r, 0, 6.284); g.fill();
    }
    // roads
    g.fillStyle = 'rgba(58,66,84,.55)';
    g.fillRect(0, c.height * 0.47, c.width, 26 * s);
    g.fillRect(c.width * 0.33, 0, 24 * s, c.height);
    g.fillRect(c.width * 0.71, 0, 20 * s, c.height);
    g.fillStyle = 'rgba(120,130,150,.20)';
    for (let x = 0; x < c.width; x += 60 * s) g.fillRect(x, c.height * 0.47 + 12 * s, 34 * s, 2 * s);

    // water
    for (const w of this.water){
      g.beginPath();
      w.pts.forEach((p, i) => i ? g.lineTo(p.x * s, p.y * s) : g.moveTo(p.x * s, p.y * s));
      g.closePath();
      g.fillStyle = '#123049'; g.fill();
      g.strokeStyle = 'rgba(90,170,220,.35)'; g.lineWidth = 3 * s; g.stroke();
      g.beginPath(); g.arc(w.x * s, w.y * s, w.r * 0.5 * s, 0, 6.284);
      g.fillStyle = 'rgba(60,140,190,.22)'; g.fill();
    }

    // obstacles
    for (const o of this.obstacles){
      if (o.kind === 'building'){
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect((o.x + 8) * s, (o.y + 10) * s, o.w * s, o.h * s);
        g.fillStyle = '#2b3550';
        g.fillRect(o.x * s, o.y * s, o.w * s, o.h * s);
        g.strokeStyle = '#4b5a86'; g.lineWidth = 3 * s;
        g.strokeRect(o.x * s, o.y * s, o.w * s, o.h * s);
        g.fillStyle = 'rgba(120,160,230,.10)';
        g.fillRect((o.x + 10) * s, (o.y + 10) * s, (o.w - 20) * s, (o.h - 20) * s);
      } else if (o.kind === 'crate'){
        g.fillStyle = '#6b4a2a';
        g.fillRect(o.x * s, o.y * s, o.w * s, o.h * s);
        g.strokeStyle = '#8d6437'; g.lineWidth = 2 * s;
        g.strokeRect(o.x * s, o.y * s, o.w * s, o.h * s);
        g.beginPath();
        g.moveTo(o.x * s, o.y * s); g.lineTo((o.x + o.w) * s, (o.y + o.h) * s);
        g.moveTo((o.x + o.w) * s, o.y * s); g.lineTo(o.x * s, (o.y + o.h) * s);
        g.strokeStyle = 'rgba(140,100,55,.7)'; g.stroke();
      } else if (o.kind === 'rock'){
        g.fillStyle = '#3b4557';
        g.beginPath(); g.arc(o.x * s, o.y * s, o.r * s, 0, 6.284); g.fill();
        g.fillStyle = '#4d5a70';
        g.beginPath(); g.arc(o.x * s - o.r * 0.25 * s, o.y * s - o.r * 0.25 * s, o.r * 0.6 * s, 0, 6.284); g.fill();
      } else {
        g.fillStyle = 'rgba(0,0,0,.30)';
        g.beginPath(); g.arc((o.x + 5) * s, (o.y + 7) * s, o.r * s, 0, 6.284); g.fill();
        g.fillStyle = '#1f3a2a';
        g.beginPath(); g.arc(o.x * s, o.y * s, o.r * s, 0, 6.284); g.fill();
        g.fillStyle = '#2c5238';
        g.beginPath(); g.arc(o.x * s - o.r * 0.2 * s, o.y * s - o.r * 0.2 * s, o.r * 0.7 * s, 0, 6.284); g.fill();
      }
    }
    this.bg = c;
  },

  draw(ctx, cam, vw, vh){
    const s = this.scale;
    const sx = Math.max(0, cam.x * s), sy = Math.max(0, cam.y * s);
    const sw = Math.min(this.bg.width - sx, vw * s), sh = Math.min(this.bg.height - sy, vh * s);
    if (sw > 0 && sh > 0) ctx.drawImage(this.bg, sx, sy, sw, sh, cam.x, cam.y, sw / s, sh / s);
  }
};
