/* world: named areas, real buildings with walls and doors, props, collision grid, prerendered art */
const GameMap = {
  W: 0, H: 0, obstacles: [], water: [], areas: [], bg: null, mini: null,
  scale: 0.9, cell: 200, grid: null,

  build(seed){
    const rng = makeRng(seed || 12345);
    const W = this.W = CFG.world, H = this.H = CFG.world;
    this.obstacles = []; this.water = []; this.areas = []; this.rooms = [];

    this.areas = [
      { name:'القرية',    x: 620,  y: 640,  r: 430, kind:'village' },
      { name:'المصنع',    x: 2430, y: 760,  r: 400, kind:'factory' },
      { name:'الميناء',   x: 2500, y: 2480, r: 400, kind:'port' },
      { name:'المزرعة',   x: 700,  y: 2520, r: 380, kind:'farm' }
    ];

    // lakes
    for (const L of [{x:2560,y:2560,r:250},{x:1180,y:1700,r:170}]){
      const lake = { x:L.x, y:L.y, r:L.r, pts:[] };
      for (let a=0;a<14;a++){
        const ang = a/14*Math.PI*2, rr = L.r*(0.8+rng()*0.35);
        lake.pts.push({ x:L.x+Math.cos(ang)*rr, y:L.y+Math.sin(ang)*rr });
      }
      this.water.push(lake);
    }

    // buildings per area
    for (const area of this.areas){
      const n = area.kind === 'village' ? 5 : 4;
      for (let i=0;i<n;i++){
        const ang = (i/n)*Math.PI*2 + rng()*0.6;
        const d = area.r*(0.35+rng()*0.5);
        const w = 150 + rng()*110, h = 130 + rng()*90;
        const x = clamp(area.x + Math.cos(ang)*d - w/2, 120, W-w-120);
        const y = clamp(area.y + Math.sin(ang)*d - h/2, 120, H-h-120);
        if (this._overWater(x-20, y-20, w+40, h+40)) continue;
        const doors = ['s','n','e','w'];
        this.building(x, y, w, h, doors[Math.floor(rng()*4)], area.kind);
        // sandbags outside a door
        const sb = 46 + rng()*40;
        this.addWall(x + w*0.5 - sb/2, y + h + 26, sb, 20, 'sandbag');
        this.addWall(x + w*0.5 - sb/2, y - 46, sb, 20, 'sandbag');
      }
    }

    // crates + sandbag lines in open ground
    for (let i=0;i<26;i++){
      const s = 30 + rng()*14;
      const p = this._freeSpot(rng, 26, 60);
      if (p) this.addWall(p.x, p.y, s, s, 'crate');
    }
    for (let i=0;i<18;i++){
      const p = this._freeSpot(rng, 40, 60);
      if (p) this.addWall(p.x, p.y, 90 + rng()*70, 20, 'sandbag');
    }
    // pine forests: dense clusters, like the concept island
    const forestCenters = [];
    for (let i=0;i<10;i++){
      const p = this._freeSpot(rng, 250, 230);
      if (p) forestCenters.push(p);
    }
    for (const c of forestCenters){
      const R = 180 + rng()*130;
      const n = 32 + Math.floor(rng()*26);
      for (let i=0;i<n;i++){
        const ang = rng()*6.284, d = Math.pow(rng(), 0.62)*R;
        const x = c.x + Math.cos(ang)*d, y = c.y + Math.sin(ang)*d;
        if (x < 80 || y < 80 || x > this.W-80 || y > this.H-80) continue;
        if (this.blocked(x, y, 24)) continue;
        this.obstacles.push({ t:'circle', kind:'tree', x, y, r: 18+rng()*15 });
      }
      for (let i=0;i<14;i++){
        const ang = rng()*6.284, d = Math.pow(rng(), 0.5)*R*1.2;
        this.obstacles.push({ t:'decor', kind:'bush', x: c.x+Math.cos(ang)*d, y: c.y+Math.sin(ang)*d, r: 11+rng()*9 });
      }
    }
    // scattered trees, bushes and rocks
    for (let i=0;i<80;i++){
      const p = this._freeSpot(rng, 30, 60);
      if (p) this.obstacles.push({ t:'circle', kind:'tree', x:p.x, y:p.y, r:19+rng()*15 });
    }
    for (let i=0;i<70;i++){
      const p = this._freeSpot(rng, 18, 60);
      if (p) this.obstacles.push({ t:'decor', kind:'bush', x:p.x, y:p.y, r:10+rng()*9 });
    }
    for (let i=0;i<48;i++){
      const p = this._freeSpot(rng, 26, 60);
      if (p) this.obstacles.push({ t:'circle', kind:'rock', x:p.x, y:p.y, r:16+rng()*22 });
    }

    this._decorate(rng);
    this._buildGrid();
    this._renderBg(rng);
    this._renderMini();
    return this;
  },

  /* interior furniture + area props: pure decoration, no collision, so it never traps a bot */
  _decorate(rng){
    const D = (kind, x, y, w, h, extra) => {
      this.obstacles.push(Object.assign({ t:'decor', kind, x, y, w, h }, extra || {}));
    };
    // furniture in every building, placed against the walls away from the door
    for (const rm of this.rooms){
      const pad = 26;
      const x0 = rm.x + pad, y0 = rm.y + pad;
      const x1 = rm.x + rm.w - pad, y1 = rm.y + rm.h - pad;
      if (x1 - x0 < 70 || y1 - y0 < 70) continue;
      const factory = rm.kind === 'factory';
      // one piece against the wall opposite the doorway
      if (rm.door === 'n') D(factory ? 'shelf' : 'shelf', x0 + 8, y1 - 30, Math.min(110, x1-x0-16), 26);
      if (rm.door === 's') D('shelf', x0 + 8, y0 + 6, Math.min(110, x1-x0-16), 26);
      if (rm.door === 'w') D('shelf', x1 - 28, y0 + 8, 26, Math.min(110, y1-y0-16));
      if (rm.door === 'e') D('shelf', x0 + 6, y0 + 8, 26, Math.min(110, y1-y0-16));
      // a table or machine in the middle
      const cw = factory ? 68 : 56, ch = factory ? 56 : 34;
      D(factory ? 'machine' : 'table',
        clamp(rm.x + rm.w*0.32, x0, x1 - cw), clamp(rm.y + rm.h*0.42, y0, y1 - ch), cw, ch);
      // crates in a corner
      D('crateStack', x1 - 46, y1 - 46, 40, 40);
      if (rng() < 0.5) D('crateStack', x0 + 4, y1 - 42, 36, 36);
    }
    // area props, out in the open ring around each named area
    for (const a of this.areas){
      const ring = (i, n, d0, d1) => {
        const ang = (i/n)*6.284 + rng()*0.4;
        const d = d0 + rng()*(d1-d0);
        return { x: a.x + Math.cos(ang)*d, y: a.y + Math.sin(ang)*d };
      };
      if (a.kind === 'port'){
        for (let i=0;i<16;i++){
          const p = ring(i, 16, a.r*1.02, a.r*1.55);
          if (this.inWater(p.x, p.y) || this.blocked(p.x, p.y, 20)) continue;
          const vert = rng() < 0.5;
          D('container', p.x - (vert?26:52), p.y - (vert?52:26), vert?52:104, vert?104:52,
            { tint: ['#b4532a','#2f6b8f','#8a6a2f','#4a6b46','#7a3550'][i%5] });
        }
      } else if (a.kind === 'factory'){
        for (let i=0;i<12;i++){
          const p = ring(i, 12, a.r*1.02, a.r*1.5);
          if (this.blocked(p.x, p.y, 20)) continue;
          D('machine', p.x - 34, p.y - 30, 68, 60);
        }
      } else if (a.kind === 'farm'){
        for (let i=0;i<12;i++){
          const p = ring(i, 12, a.r*0.95, a.r*1.6);
          if (this.blocked(p.x, p.y, 20)) continue;
          D('plot', p.x - 60, p.y - 40, 120, 80);
        }
      } else {
        for (let i=0;i<12;i++){
          const p = ring(i, 12, a.r*1.0, a.r*1.55);
          if (this.blocked(p.x, p.y, 20)) continue;
          if (i % 4 === 0) D('well', p.x - 26, p.y - 26, 52, 52);
          else D('fence', p.x - 55, p.y - 6, 110, 12);
        }
      }
    }
  },

  _freeSpot(rng, minR, margin){
    for (let k=0;k<40;k++){
      const x = margin + rng()*(this.W-margin*2), y = margin + rng()*(this.H-margin*2);
      if (!this.blocked(x, y, minR)) return { x, y };
    }
    return null;
  },

  _overWater(x, y, w, h){
    const pts = [{x,y},{x:x+w,y},{x,y:y+h},{x:x+w,y:y+h},{x:x+w/2,y:y+h/2}];
    for (const wa of this.water)
      for (const p of pts)
        if (dist(p.x,p.y,wa.x,wa.y) < wa.r*0.98) return true;
    return false;
  },

  addWall(x, y, w, h, kind){
    this.obstacles.push({ t:'rect', kind, x, y, w, h });
  },

  /* a room: 4 walls, one outside door, one inside divider with a gap */
  building(x, y, w, h, door, kind){
    const t = 14, dw = 58;
    const solid = kind === 'factory';
    const hRun = (yy, gap) => {
      if (gap === undefined) { this.addWall(x, yy, w, t, 'wall'); return; }
      const g = x + w*0.5;
      this.addWall(x, yy, g - dw/2 - x, t, 'wall');
      this.addWall(g + dw/2, yy, x + w - (g + dw/2), t, 'wall');
    };
    const vRun = (xx, gap) => {
      if (gap === undefined) { this.addWall(xx, y+t, h-2*t, t, 'wall'); return; }
      const g = y + h*0.5;
      this.addWall(xx, y+t, t, g - dw/2 - (y+t), 'wall');
      this.addWall(xx, g + dw/2, t, y + h - t - (g + dw/2), 'wall');
    };
    hRun(y, door === 'n' ? 1 : undefined);
    hRun(y + h - t, door === 's' ? 1 : undefined);
    vRun(x, door === 'w' ? 1 : undefined);
    vRun(x + w - t, door === 'e' ? 1 : undefined);
    // interior divider (rooms) unless it is a small shed
    if (w > 170 && h > 150){
      const gx = x + w*0.55;
      this.addWall(gx, y+t, t, (h-2*t)*0.5 - 30, 'wall');
      this.addWall(gx, y + h*0.5 + 30, t, (h-2*t)*0.5 - 30, 'wall');
    }
    this.rooms = this.rooms || [];
    this.rooms.push({ x, y, w, h, kind, door });
  },

  _buildGrid(){
    this.grid = {};
    const c = this.cell;
    for (const o of this.obstacles){
      if (o.t === 'decor') continue;
      const x0 = o.t === 'rect' ? o.x : o.x - o.r;
      const y0 = o.t === 'rect' ? o.y : o.y - o.r;
      const x1 = o.t === 'rect' ? o.x + o.w : o.x + o.r;
      const y1 = o.t === 'rect' ? o.y + o.h : o.y + o.r;
      for (let gx = Math.floor(x0/c); gx <= Math.floor(x1/c); gx++)
        for (let gy = Math.floor(y0/c); gy <= Math.floor(y1/c); gy++){
          const k = gx + ',' + gy;
          (this.grid[k] = this.grid[k] || []).push(o);
        }
    }
  },

  inWater(x, y){
    for (const w of this.water) if (dist(x,y,w.x,w.y) < w.r*0.84) return true;
    return false;
  },

  blocked(x, y, r){
    r = r || 0;
    if (x < r || y < r || x > this.W - r || y > this.H - r) return true;
    if (this.inWater(x,y)) return true;
    if (!this.grid){
      for (const o of this.obstacles) if (this._hit(o,x,y,r)) return true;
      return false;
    }
    const c = this.cell;
    const gx0 = Math.floor((x-r)/c), gx1 = Math.floor((x+r)/c);
    const gy0 = Math.floor((y-r)/c), gy1 = Math.floor((y+r)/c);
    for (let gx=gx0; gx<=gx1; gx++)
      for (let gy=gy0; gy<=gy1; gy++){
        const bucket = this.grid[gx + ',' + gy];
        if (!bucket) continue;
        for (const o of bucket) if (this._hit(o,x,y,r)) return true;
      }
    return false;
  },

  _hit(o, x, y, r){
    if (o.t === 'decor') return false;
    if (o.t === 'rect'){
      return x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r;
    }
    const rr = o.r + r;
    return dist2(x,y,o.x,o.y) < rr*rr;
  },

  resolve(e){
    const r = e.r;
    for (let pass=0; pass<2; pass++){
      e.x = clamp(e.x, r, this.W - r);
      e.y = clamp(e.y, r, this.H - r);
      for (const o of this.obstacles){
        if (o.t === 'rect'){
          if (!(e.x > o.x - r && e.x < o.x + o.w + r && e.y > o.y - r && e.y < o.y + o.h + r)) continue;
          const cx = clamp(e.x, o.x, o.x + o.w), cy = clamp(e.y, o.y, o.y + o.h);
          const d = dist(e.x, e.y, cx, cy);
          if (d < 0.001){
            const dl = e.x - o.x, dr = o.x + o.w - e.x, dtp = e.y - o.y, db = o.y + o.h - e.y;
            const m = Math.min(dl, dr, dtp, db);
            if (m === dl) e.x = o.x - r; else if (m === dr) e.x = o.x + o.w + r;
            else if (m === dtp) e.y = o.y - r; else e.y = o.y + o.h + r;
          } else {
            const nx = (e.x - cx) / d, ny = (e.y - cy) / d;
            e.x = cx + nx * r; e.y = cy + ny * r;
          }
        } else {
          const d = dist(e.x, e.y, o.x, o.y), min = o.r + r;
          if (d < min && d > 0.001){
            const nx = (e.x - o.x) / d, ny = (e.y - o.y) / d;
            e.x = o.x + nx * min; e.y = o.y + ny * min;
          }
        }
      }
      for (const wa of this.water){
        const d = dist(e.x, e.y, wa.x, wa.y);
        if (d < wa.r*0.84){
          const nx = (e.x-wa.x)/(d||1), ny = (e.y-wa.y)/(d||1);
          e.x = wa.x + nx*wa.r*0.86; e.y = wa.y + ny*wa.r*0.86;
        }
      }
    }
    e.x = clamp(e.x, r, this.W - r);
    e.y = clamp(e.y, r, this.H - r);
  },

  los(ax, ay, bx, by){
    const steps = Math.min(30, Math.ceil(dist(ax,ay,bx,by) / 55));
    for (let i=1;i<steps;i++){
      const t = i/steps, x = ax+(bx-ax)*t, y = ay+(by-ay)*t;
      const c = this.cell;
      const bucket = this.grid ? this.grid[Math.floor(x/c) + ',' + Math.floor(y/c)] : this.obstacles;
      if (!bucket) continue;
      for (const o of bucket){
        if (o.kind === 'tree' || o.kind === 'crate' || o.kind === 'sandbag') continue;
        if (o.t === 'rect'){ if (x > o.x && x < o.x+o.w && y > o.y && y < o.y+o.h) return false; }
        else if (dist2(x,y,o.x,o.y) < o.r*o.r) return false;
      }
    }
    return true;
  },

  randomFree(rng, minR, margin){
    const R = rng || Math.random;
    margin = margin || 80;
    for (let i=0;i<80;i++){
      const x = margin + R()*(this.W-margin*2), y = margin + R()*(this.H-margin*2);
      if (!this.blocked(x, y, minR || 20)) return { x, y };
    }
    return { x: this.W/2, y: this.H/2 };
  },

  _renderBg(rng){
    const s = this.scale;
    const c = document.createElement('canvas');
    c.width = Math.floor(this.W*s); c.height = Math.floor(this.H*s);
    const g = c.getContext('2d');
    g.fillStyle = '#2f4a34'; g.fillRect(0,0,c.width,c.height);

    // broad, soft terrain variation (light and shade, not blobs)
    for (let i=0;i<150;i++){
      const x = rng()*c.width, y = rng()*c.height, r = (120 + rng()*380)*s;
      const grd = g.createRadialGradient(x,y,0,x,y,r);
      const c1 = ['58,94,58','44,74,48','86,104,60','40,66,52','70,96,64'][i%5];
      grd.addColorStop(0, 'rgba('+c1+',.20)');
      grd.addColorStop(1, 'rgba('+c1+',0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(x,y,r,0,6.284); g.fill();
    }
    // mid-scale organic patches
    for (let i=0;i<260;i++){
      const x = rng()*c.width, y = rng()*c.height;
      const c1 = ['74,110,70','56,86,54','96,108,66','48,78,60'][i%4];
      g.fillStyle = 'rgba('+c1+',.10)';
      for (let j=0;j<4;j++){
        g.beginPath();
        g.arc(x+(rng()-0.5)*70*s, y+(rng()-0.5)*70*s, (26+rng()*46)*s, 0, 6.284);
        g.fill();
      }
    }
    // area ground: concrete, sand and tilled soil under each named area
    for (const a of this.areas){
      const cx = a.x*s, cy = a.y*s, R = a.r*1.12*s;
      const col = a.kind === 'factory' ? ['92,98,110','#4a5058']
                : a.kind === 'port'    ? ['150,132,96','#6b6152']
                : a.kind === 'farm'    ? ['96,74,46','#4a3a24']
                :                        ['110,96,72','#5a5040'];
      const grd = g.createRadialGradient(cx, cy, R*0.2, cx, cy, R);
      grd.addColorStop(0, 'rgba('+col[0]+',.75)');
      grd.addColorStop(0.72, 'rgba('+col[0]+',.55)');
      grd.addColorStop(1, 'rgba('+col[0]+',0)');
      g.fillStyle = grd;
      g.beginPath(); g.arc(cx, cy, R, 0, 6.284); g.fill();
      // surface detail
      if (a.kind === 'factory'){
        g.strokeStyle = 'rgba(30,36,44,.35)'; g.lineWidth = 1.6*s;
        for (let x = -R; x < R; x += 46*s){
          g.beginPath();
          const yh = Math.sqrt(Math.max(0, R*R - x*x));
          g.moveTo(cx + x, cy - yh); g.lineTo(cx + x, cy + yh); g.stroke();
        }
        for (let y = -R; y < R; y += 46*s){
          g.beginPath();
          const xw = Math.sqrt(Math.max(0, R*R - y*y));
          g.moveTo(cx - xw, cy + y); g.lineTo(cx + xw, cy + y); g.stroke();
        }
      } else if (a.kind === 'port'){
        g.fillStyle = 'rgba(210,196,150,.18)';
        for (let i=0;i<70;i++){
          const ang = rng()*6.284, d = Math.sqrt(rng())*R*0.95;
          g.beginPath();
          g.arc(cx + Math.cos(ang)*d, cy + Math.sin(ang)*d, (2+rng()*5)*s, 0, 6.284);
          g.fill();
        }
      } else if (a.kind === 'farm'){
        g.strokeStyle = 'rgba(40,28,14,.5)'; g.lineWidth = 5*s;
        for (let y = -R*0.8; y < R*0.8; y += 26*s){
          const xw = Math.sqrt(Math.max(0, R*R - y*y));
          g.beginPath(); g.moveTo(cx - xw*0.85, cy + y); g.lineTo(cx + xw*0.85, cy + y); g.stroke();
        }
      } else {
        g.fillStyle = 'rgba(70,58,40,.30)';
        for (let i=0;i<40;i++){
          const ang = rng()*6.284, d = Math.sqrt(rng())*R*0.9;
          g.beginPath();
          g.arc(cx + Math.cos(ang)*d, cy + Math.sin(ang)*d, (6+rng()*18)*s, 0, 6.284);
          g.fill();
        }
      }
    }

    // roads
    const road = (x,y,w,h) => {
      g.fillStyle = '#31353e'; g.fillRect(x*s,y*s,w*s,h*s);
      g.fillStyle = 'rgba(166,255,46,.10)'; g.fillRect(x*s,y*s,w*s,3*s);
      g.fillStyle = 'rgba(226,236,200,.30)';
      if (w > h) for (let i=0;i<w;i+=90) g.fillRect((x+i+30)*s,(y+h/2-2)*s,44*s,4*s);
      else for (let i=0;i<h;i+=90) g.fillRect((x+w/2-2)*s,(y+i+30)*s,4*s,44*s);
    };
    road(0, 1520, this.W, 110);
    road(1450, 0, 100, this.H);
    road(0, 300, 700, 80);

    // area plazas
    for (const a of this.areas){
      g.fillStyle = a.kind === 'factory' ? 'rgba(52,58,68,.8)' : 'rgba(62,64,46,.55)';
      g.beginPath(); g.arc(a.x*s, a.y*s, a.r*0.62*s, 0, 6.284); g.fill();
      g.fillStyle = 'rgba(200,240,180,.34)';
      g.font = 'bold ' + Math.round(38*s) + 'px Cairo, Tahoma, sans-serif';
      g.textAlign = 'center';
      g.fillText(a.name, a.x*s, a.y*s);
    }

    // water
    for (const wa of this.water){
      g.beginPath();
      wa.pts.forEach((p,i)=> i ? g.lineTo(p.x*s,p.y*s) : g.moveTo(p.x*s,p.y*s));
      g.closePath();
      g.fillStyle = '#241a46'; g.fill();
      g.fillStyle = 'rgba(120,90,220,.18)';
      g.beginPath(); g.arc(wa.x*s, wa.y*s, wa.r*0.8*s, 0, 6.284); g.fill();
      g.strokeStyle = 'rgba(160,120,255,.55)'; g.lineWidth = 5*s; g.stroke();
      g.strokeStyle = 'rgba(220,200,255,.25)'; g.lineWidth = 2*s;
      g.beginPath();
      wa.pts.forEach((p,i)=> i ? g.lineTo((p.x-3)*s,(p.y-3)*s) : g.moveTo((p.x-3)*s,(p.y-3)*s));
      g.closePath(); g.stroke();
      g.fillStyle = 'rgba(110,80,200,.22)';
      g.beginPath(); g.arc(wa.x*s, wa.y*s, wa.r*0.55*s, 0, 6.284); g.fill();
    }

    // building floors
    for (const r of (this.rooms || [])){
      g.fillStyle = r.kind === 'factory' ? '#4b535d' : (r.kind === 'port' ? '#5a5344' : '#5c4d3a');
      g.fillRect((r.x+7)*s, (r.y+7)*s, (r.w-14)*s, (r.h-14)*s);
      g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.2*s;
      for (let x=r.x+7; x<r.x+r.w-7; x+=26){
        g.beginPath(); g.moveTo(x*s,(r.y+7)*s); g.lineTo(x*s,(r.y+r.h-7)*s); g.stroke();
      }
    }

    // props
    for (const o of this.obstacles){
      if (o.kind === 'wall'){
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.fillRect((o.x+6)*s,(o.y+8)*s,o.w*s,o.h*s);
        const wg = g.createLinearGradient(o.x*s, o.y*s, (o.x + o.w)*s, (o.y + o.h)*s);
        wg.addColorStop(0, '#9aa2b1'); wg.addColorStop(0.5, '#7c8493'); wg.addColorStop(1, '#5c636f');
        g.fillStyle = wg; g.fillRect(o.x*s,o.y*s,o.w*s,o.h*s);
        // panel seams
        g.strokeStyle = 'rgba(40,46,56,.35)'; g.lineWidth = 1.2*s;
        if (o.w > o.h){
          for (let x = o.x + 34; x < o.x + o.w; x += 34){ g.beginPath(); g.moveTo(x*s, o.y*s); g.lineTo(x*s, (o.y+o.h)*s); g.stroke(); }
        } else {
          for (let y = o.y + 34; y < o.y + o.h; y += 34){ g.beginPath(); g.moveTo(o.x*s, y*s); g.lineTo((o.x+o.w)*s, y*s); g.stroke(); }
        }
        // lit top edge + dark bottom edge
        g.fillStyle = 'rgba(255,255,255,.30)';
        if (o.w > o.h) g.fillRect(o.x*s, o.y*s, o.w*s, Math.max(1.5, 3*s));
        else g.fillRect(o.x*s, o.y*s, Math.max(1.5, 3*s), o.h*s);
        g.fillStyle = 'rgba(10,14,20,.35)';
        if (o.w > o.h) g.fillRect(o.x*s, (o.y+o.h-2)*s, o.w*s, 2*s);
        else g.fillRect((o.x+o.w-2)*s, o.y*s, 2*s, o.h*s);
      } else if (o.kind === 'sandbag'){
        g.fillStyle = '#7a6a45';
        g.fillRect(o.x*s,o.y*s,o.w*s,o.h*s);
        g.fillStyle = 'rgba(0,0,0,.25)';
        for (let x=0;x<o.w;x+=22) g.fillRect((o.x+x)*s, o.y*s, 2*s, o.h*s);
      } else if (o.kind === 'crate'){
        g.fillStyle = '#6b4a2a'; g.fillRect(o.x*s,o.y*s,o.w*s,o.h*s);
        g.strokeStyle = '#8d6437'; g.lineWidth = 2*s;
        g.strokeRect(o.x*s,o.y*s,o.w*s,o.h*s);
      } else if (o.kind === 'table'){
        const tx = o.x*s, ty = o.y*s, tw = o.w*s, th = o.h*s;
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(tx+4*s, ty+5*s, tw, th);
        g.fillStyle = '#6d4a28'; g.fillRect(tx, ty, tw, th);
        g.fillStyle = '#8a6035'; g.fillRect(tx, ty, tw, th*0.42);
        g.fillStyle = '#4a3018'; g.fillRect(tx, ty + th*0.72, tw, th*0.28);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(tx+2*s, ty+1.5*s, tw-4*s, 1.6*s);
      } else if (o.kind === 'shelf'){
        const tx = o.x*s, ty = o.y*s, tw = o.w*s, th = o.h*s;
        g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(tx+3*s, ty+4*s, tw, th);
        g.fillStyle = '#3b4250'; g.fillRect(tx, ty, tw, th);
        const cols = ['#c2762f','#5b8bb0','#8f4a5a','#6f8a45'];
        for (let i=0;i<4;i++){
          g.fillStyle = cols[i];
          g.fillRect(tx + (3 + i*(o.w-6)/4)*s, ty + 3*s, (o.w-8)/4*s, th*0.62);
        }
      } else if (o.kind === 'crateStack'){
        const tx = o.x*s, ty = o.y*s, tw = o.w*s, th = o.h*s;
        g.fillStyle = 'rgba(0,0,0,.32)'; g.fillRect(tx+4*s, ty+5*s, tw, th);
        g.fillStyle = '#7a5530'; g.fillRect(tx, ty, tw, th);
        g.strokeStyle = '#4d3319'; g.lineWidth = 1.6*s;
        g.strokeRect(tx + 0.8*s, ty + 0.8*s, tw - 1.6*s, th - 1.6*s);
        g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx+tw, ty+th); g.stroke();
        g.beginPath(); g.moveTo(tx+tw, ty); g.lineTo(tx, ty+th); g.stroke();
        g.fillStyle = 'rgba(255,225,170,.16)'; g.fillRect(tx, ty, tw, 2*s);
      } else if (o.kind === 'machine'){
        const tx = o.x*s, ty = o.y*s, tw = o.w*s, th = o.h*s;
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(tx+5*s, ty+6*s, tw, th);
        const mg = g.createLinearGradient(tx, ty, tx+tw, ty+th);
        mg.addColorStop(0,'#5c6673'); mg.addColorStop(0.55,'#3f4854'); mg.addColorStop(1,'#2b333d');
        g.fillStyle = mg; g.fillRect(tx, ty, tw, th);
        g.fillStyle = '#20262e'; g.fillRect(tx + tw*0.12, ty + th*0.12, tw*0.76, th*0.3);
        g.fillStyle = '#a6ff2e'; g.fillRect(tx + tw*0.16, ty + th*0.2, tw*0.16, th*0.1);
        g.fillStyle = '#ff6b2c'; g.fillRect(tx + tw*0.4, ty + th*0.2, tw*0.1, th*0.1);
        g.fillStyle = '#1a1f26'; g.fillRect(tx + tw*0.1, ty + th*0.6, tw*0.8, th*0.22);
        g.strokeStyle = 'rgba(190,210,235,.22)'; g.lineWidth = 1.4*s;
        g.strokeRect(tx + 0.7*s, ty + 0.7*s, tw - 1.4*s, th - 1.4*s);
      } else if (o.kind === 'container'){
        const tx = o.x*s, ty = o.y*s, tw = o.w*s, th = o.h*s;
        g.fillStyle = 'rgba(0,0,0,.36)'; g.fillRect(tx+6*s, ty+7*s, tw, th);
        g.fillStyle = o.tint || '#b4532a'; g.fillRect(tx, ty, tw, th);
        g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1.2*s;
        if (o.w > o.h){
          for (let x = 6; x < o.w; x += 9){ g.beginPath(); g.moveTo(tx+x*s, ty); g.lineTo(tx+x*s, ty+th); g.stroke(); }
        } else {
          for (let y = 6; y < o.h; y += 9){ g.beginPath(); g.moveTo(tx, ty+y*s); g.lineTo(tx+tw, ty+y*s); g.stroke(); }
        }
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(tx, ty, tw, 2.4*s);
        g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(tx, ty + th - 2.4*s, tw, 2.4*s);
      } else if (o.kind === 'plot'){
        const tx = o.x*s, ty = o.y*s, tw = o.w*s, th = o.h*s;
        g.fillStyle = '#4a3a24'; g.fillRect(tx, ty, tw, th);
        g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(tx, ty, tw, th*0.15);
        for (let y = 6; y < o.h - 4; y += 12){
          g.fillStyle = '#3a2c1a'; g.fillRect(tx, ty + y*s, tw, 5*s);
          g.fillStyle = '#5f8f3e';
          for (let x = 6; x < o.w - 4; x += 14){
            g.beginPath(); g.arc(tx + x*s, ty + (y+2.5)*s, 3.4*s, 0, 6.284); g.fill();
          }
        }
        g.strokeStyle = 'rgba(90,66,38,.9)'; g.lineWidth = 2*s; g.strokeRect(tx, ty, tw, th);
      } else if (o.kind === 'fence'){
        const tx = o.x*s, ty = o.y*s, tw = o.w*s, th = o.h*s;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(tx+3*s, ty+4*s, tw, th);
        g.fillStyle = '#7b5c34'; g.fillRect(tx, ty + th*0.18, tw, th*0.22);
        g.fillRect(tx, ty + th*0.6, tw, th*0.22);
        for (let x = 0; x <= o.w; x += 26){
          g.fillStyle = '#5d431f'; g.fillRect(tx + x*s, ty, 4*s, th);
        }
      } else if (o.kind === 'well'){
        const tx = o.x*s, ty = o.y*s, tw = o.w*s;
        g.fillStyle = 'rgba(0,0,0,.34)';
        g.beginPath(); g.arc(tx + tw*0.56, ty + tw*0.6, tw*0.5, 0, 6.284); g.fill();
        g.fillStyle = '#6b7280';
        g.beginPath(); g.arc(tx + tw*0.5, ty + tw*0.5, tw*0.48, 0, 6.284); g.fill();
        g.fillStyle = '#20262e';
        g.beginPath(); g.arc(tx + tw*0.5, ty + tw*0.5, tw*0.32, 0, 6.284); g.fill();
        g.fillStyle = '#8f98a6';
        g.beginPath(); g.arc(tx + tw*0.4, ty + tw*0.4, tw*0.16, 0, 6.284); g.fill();
      } else if (o.kind === 'bush'){
        const bx = o.x*s, by = o.y*s, br = o.r*s;
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.beginPath(); g.ellipse(bx + br*0.3, by + br*0.34, br, br*0.8, 0, 0, 6.284); g.fill();
        g.fillStyle = '#1e4a2e';
        g.beginPath(); g.arc(bx, by, br, 0, 6.284); g.fill();
        g.fillStyle = '#2d6b3e';
        g.beginPath(); g.arc(bx - br*0.22, by - br*0.24, br*0.62, 0, 6.284); g.fill();
        g.fillStyle = 'rgba(170,235,140,.45)';
        g.beginPath(); g.arc(bx - br*0.3, by - br*0.34, br*0.22, 0, 6.284); g.fill();
      } else if (o.kind === 'rock'){
        const rx = o.x*s, ry = o.y*s, rr = o.r*s;
        g.fillStyle = 'rgba(0,0,0,.34)';
        g.beginPath(); g.ellipse(rx + rr*0.25, ry + rr*0.3, rr, rr*0.85, 0, 0, 6.284); g.fill();
        g.fillStyle = '#3a404c';
        g.beginPath(); g.arc(rx, ry, rr, 0, 6.284); g.fill();
        g.fillStyle = '#4d5567';
        g.beginPath(); g.arc(rx - rr*0.22, ry - rr*0.24, rr*0.66, 0, 6.284); g.fill();
        g.fillStyle = '#636c81';
        g.beginPath(); g.arc(rx - rr*0.34, ry - rr*0.38, rr*0.34, 0, 6.284); g.fill();
        g.strokeStyle = 'rgba(10,14,20,.55)'; g.lineWidth = 1.2*s;
        g.beginPath(); g.arc(rx, ry, rr*0.98, 0, 6.284); g.stroke();
      } else if (o.kind === 'tree'){
        const cx = o.x*s, cy = o.y*s, rr = o.r*s;
        const star = (cx, cy, r, pts, inner, rot) => {
          g.beginPath();
          for (let i=0;i<pts*2;i++){
            const ang = rot + i*Math.PI/pts;
            const rad = i%2 ? r*inner : r;
            const px = cx + Math.cos(ang)*rad, py = cy + Math.sin(ang)*rad;
            i ? g.lineTo(px,py) : g.moveTo(px,py);
          }
          g.closePath();
        };
        // cast shadow
        g.fillStyle = 'rgba(0,0,0,.38)';
        star(cx + rr*0.34, cy + rr*0.4, rr*1.02, 9, 0.62, o.r);
        g.fill();
        // pine canopy: spiky rosette
        g.fillStyle = '#123222';
        star(cx, cy, rr, 9, 0.55, o.r);
        g.fill();
        g.fillStyle = '#1d4c2e';
        star(cx - rr*0.06, cy - rr*0.08, rr*0.78, 9, 0.55, o.r + 0.2);
        g.fill();
        g.fillStyle = '#2c6b3f';
        star(cx - rr*0.12, cy - rr*0.14, rr*0.5, 8, 0.58, o.r + 0.4);
        g.fill();
        g.fillStyle = 'rgba(150,225,140,.42)';
        star(cx - rr*0.16, cy - rr*0.18, rr*0.24, 6, 0.5, o.r + 0.7);
        g.fill();
      } else if (o.kind === 'bush'){
        const bx = o.x*s, by = o.y*s, br = o.r*s;
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.beginPath(); g.ellipse(bx + br*0.3, by + br*0.34, br, br*0.8, 0, 0, 6.284); g.fill();
        g.fillStyle = '#1e4a2e';
        g.beginPath(); g.arc(bx, by, br, 0, 6.284); g.fill();
        g.fillStyle = '#2d6b3e';
        g.beginPath(); g.arc(bx - br*0.22, by - br*0.24, br*0.62, 0, 6.284); g.fill();
        g.fillStyle = 'rgba(170,235,140,.45)';
        g.beginPath(); g.arc(bx - br*0.3, by - br*0.34, br*0.22, 0, 6.284); g.fill();
      } else if (o.kind === 'rock'){
        const rx = o.x*s, ry = o.y*s, rr = o.r*s;
        g.fillStyle = 'rgba(0,0,0,.34)';
        g.beginPath(); g.ellipse(rx + rr*0.25, ry + rr*0.3, rr, rr*0.85, 0, 0, 6.284); g.fill();
        g.fillStyle = '#3a404c';
        g.beginPath(); g.arc(rx, ry, rr, 0, 6.284); g.fill();
        g.fillStyle = '#4d5567';
        g.beginPath(); g.arc(rx - rr*0.22, ry - rr*0.24, rr*0.66, 0, 6.284); g.fill();
        g.fillStyle = '#636c81';
        g.beginPath(); g.arc(rx - rr*0.34, ry - rr*0.38, rr*0.34, 0, 6.284); g.fill();
        g.strokeStyle = 'rgba(10,14,20,.55)'; g.lineWidth = 1.2*s;
        g.beginPath(); g.arc(rx, ry, rr*0.98, 0, 6.284); g.stroke();
      } else if (o.kind === 'tree'){
        const cx = o.x*s, cy = o.y*s, rr = o.r*s;
        g.fillStyle = 'rgba(0,0,0,.38)';
        g.beginPath(); g.ellipse((o.x+o.r*0.35)*s,(o.y+o.r*0.42)*s, rr, rr*0.92, 0, 0, 6.284); g.fill();
        g.fillStyle = '#0f2618';
        g.beginPath(); g.arc(cx, cy, rr, 0, 6.284); g.fill();
        // leaf clusters
        g.fillStyle = '#1d4a2c';
        for (let i = 0; i < 5; i++){
          const ang = i * 1.257 + o.r;
          g.beginPath();
          g.arc(cx + Math.cos(ang)*rr*0.42, cy + Math.sin(ang)*rr*0.42, rr*0.56, 0, 6.284);
          g.fill();
        }
        g.fillStyle = '#2d6b3c';
        g.beginPath(); g.arc(cx - rr*0.18, cy - rr*0.2, rr*0.62, 0, 6.284); g.fill();
        g.fillStyle = '#3f8a4c';
        g.beginPath(); g.arc(cx - rr*0.3, cy - rr*0.32, rr*0.36, 0, 6.284); g.fill();
        g.fillStyle = 'rgba(180,240,150,.35)';
        g.beginPath(); g.arc(cx - rr*0.38, cy - rr*0.4, rr*0.16, 0, 6.284); g.fill();
        g.strokeStyle = 'rgba(4,12,8,.5)'; g.lineWidth = 1.4*s;
        g.beginPath(); g.arc(cx, cy, rr*0.99, 0, 6.284); g.stroke();
      }
    }
    // interior shading gives rooms depth
    for (const r of (this.rooms || [])){
      const grd = g.createLinearGradient((r.x+7)*s,(r.y+7)*s,(r.x+r.w)*s,(r.y+r.h)*s);
      grd.addColorStop(0,'rgba(0,0,0,.34)'); grd.addColorStop(.55,'rgba(0,0,0,0)'); grd.addColorStop(1,'rgba(0,0,0,.26)');
      g.fillStyle = grd; g.fillRect((r.x+7)*s,(r.y+7)*s,(r.w-14)*s,(r.h-14)*s);
    }

    // ground texture: grass tufts, worn dirt, pebbles
    for (let i=0;i<11000;i++){
      const x = rng()*c.width, y = rng()*c.height, t = rng();
      if (t < 0.7){
        g.strokeStyle = rng() < 0.5 ? 'rgba(104,158,86,.55)' : 'rgba(56,102,60,.6)';
        g.lineWidth = Math.max(1, 1.05*s);
        const h = (5 + rng()*8)*s;
        g.beginPath();
        g.moveTo(x, y); g.lineTo(x + (rng()-0.5)*3*s, y - h);
        g.moveTo(x, y); g.lineTo(x + (2+rng()*2)*s, y - h*0.65);
        g.moveTo(x, y); g.lineTo(x - (2+rng()*2)*s, y - h*0.55);
        g.stroke();
      } else if (t < 0.9){
        g.fillStyle = 'rgba(28,42,30,.32)';
        g.beginPath(); g.arc(x, y, (2+rng()*6)*s, 0, 6.284); g.fill();
      } else {
        g.fillStyle = 'rgba(160,170,150,.26)';
        g.beginPath(); g.arc(x, y, (1+rng()*1.9)*s, 0, 6.284); g.fill();
      }
    }

    this.bg = c;
  },

  _renderMini(){
    const size = 220;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const g = c.getContext('2d');
    g.drawImage(this.bg, 0, 0, size, size);
    g.fillStyle = 'rgba(6,10,20,.12)'; g.fillRect(0,0,size,size);
    this.mini = c;
  },

  draw(ctx, cam, vw, vh){
    const s = this.scale;
    const sx = Math.max(0, cam.x*s), sy = Math.max(0, cam.y*s);
    const sw = Math.min(this.bg.width - sx, vw*s), sh = Math.min(this.bg.height - sy, vh*s);
    if (sw > 0 && sh > 0) ctx.drawImage(this.bg, sx, sy, sw, sh, cam.x, cam.y, sw/s, sh/s);
  },

  drawMini(ctx, player, zone){
    const S = ctx.canvas.width, k = S / this.W;
    ctx.clearRect(0,0,S,S);
    ctx.drawImage(this.mini, 0, 0, S, S);
    if (zone){
      ctx.strokeStyle = 'rgba(255,90,110,.95)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(zone.cx*k, zone.cy*k, zone.r*k, 0, 6.284); ctx.stroke();
    }
    if (player && player.alive){
      ctx.save();
      ctx.translate(player.x*k, player.y*k);
      ctx.rotate(player.angle);
      ctx.fillStyle = '#9fc6ff';
      ctx.strokeStyle = '#0b1020'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(9,0); ctx.lineTo(-6,-6); ctx.lineTo(-6,6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }
};
