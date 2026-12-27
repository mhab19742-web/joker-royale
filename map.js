/* world: named areas, real buildings with walls and doors, props, collision grid, prerendered art */
const GameMap = {
  W: 0, H: 0, obstacles: [], water: [], areas: [], bg: null, mini: null,
  scale: 0.6, cell: 200, grid: null,

  build(seed){
    const rng = makeRng(seed || 12345);
    const W = this.W = CFG.world, H = this.H = CFG.world;
    this.obstacles = []; this.water = []; this.areas = [];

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
    // trees + rocks
    for (let i=0;i<64;i++){
      const p = this._freeSpot(rng, 30, 60);
      if (p) this.obstacles.push({ t:'circle', kind:'tree', x:p.x, y:p.y, r:20+rng()*16 });
    }
    for (let i=0;i<40;i++){
      const p = this._freeSpot(rng, 26, 60);
      if (p) this.obstacles.push({ t:'circle', kind:'rock', x:p.x, y:p.y, r:16+rng()*22 });
    }

    this._buildGrid();
    this._renderBg(rng);
    this._renderMini();
    return this;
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
    g.fillStyle = '#20301f'; g.fillRect(0,0,c.width,c.height);

    // grass / sand / dirt patches
    for (let i=0;i<420;i++){
      const x = rng()*c.width, y = rng()*c.height, r = (30 + rng()*130)*s;
      g.fillStyle = ['rgba(46,72,40,.55)','rgba(38,58,34,.5)','rgba(74,66,42,.35)','rgba(30,44,30,.5)'][i%4];
      g.beginPath(); g.arc(x,y,r,0,6.284); g.fill();
    }
    // roads
    const road = (x,y,w,h) => {
      g.fillStyle = '#3a3d42'; g.fillRect(x*s,y*s,w*s,h*s);
      g.fillStyle = 'rgba(220,210,160,.35)';
      if (w > h) for (let i=0;i<w;i+=90) g.fillRect((x+i+30)*s,(y+h/2-2)*s,44*s,4*s);
      else for (let i=0;i<h;i+=90) g.fillRect((x+w/2-2)*s,(y+i+30)*s,4*s,44*s);
    };
    road(0, 1520, this.W, 110);
    road(1450, 0, 100, this.H);
    road(0, 300, 700, 80);

    // area plazas
    for (const a of this.areas){
      g.fillStyle = a.kind === 'factory' ? 'rgba(60,64,70,.75)' : 'rgba(78,72,52,.55)';
      g.beginPath(); g.arc(a.x*s, a.y*s, a.r*0.62*s, 0, 6.284); g.fill();
      g.fillStyle = 'rgba(230,235,245,.30)';
      g.font = 'bold ' + Math.round(38*s) + 'px Cairo, Tahoma, sans-serif';
      g.textAlign = 'center';
      g.fillText(a.name, a.x*s, a.y*s);
    }

    // water
    for (const wa of this.water){
      g.beginPath();
      wa.pts.forEach((p,i)=> i ? g.lineTo(p.x*s,p.y*s) : g.moveTo(p.x*s,p.y*s));
      g.closePath();
      g.fillStyle = '#173a54'; g.fill();
      g.strokeStyle = 'rgba(110,190,235,.45)'; g.lineWidth = 4*s; g.stroke();
      g.fillStyle = 'rgba(60,150,200,.20)';
      g.beginPath(); g.arc(wa.x*s, wa.y*s, wa.r*0.55*s, 0, 6.284); g.fill();
    }

    // building floors
    for (const r of (this.rooms || [])){
      g.fillStyle = r.kind === 'factory' ? '#3d4148' : (r.kind === 'port' ? '#4a4238' : '#4b4034');
      g.fillRect((r.x+7)*s, (r.y+7)*s, (r.w-14)*s, (r.h-14)*s);
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
      for (let x=r.x+7; x<r.x+r.w-7; x+=26){
        g.beginPath(); g.moveTo(x*s,(r.y+7)*s); g.lineTo(x*s,(r.y+r.h-7)*s); g.stroke();
      }
    }

    // props
    for (const o of this.obstacles){
      if (o.kind === 'wall'){
        g.fillStyle = 'rgba(0,0,0,.40)';
        g.fillRect((o.x+5)*s,(o.y+6)*s,o.w*s,o.h*s);
        g.fillStyle = '#8d8f96'; g.fillRect(o.x*s,o.y*s,o.w*s,o.h*s);
        g.fillStyle = 'rgba(255,255,255,.22)';
        g.fillRect(o.x*s, o.y*s, o.w*s, Math.max(2, o.h*0.28*s));
      } else if (o.kind === 'sandbag'){
        g.fillStyle = '#7a6a45';
        g.fillRect(o.x*s,o.y*s,o.w*s,o.h*s);
        g.fillStyle = 'rgba(0,0,0,.25)';
        for (let x=0;x<o.w;x+=22) g.fillRect((o.x+x)*s, o.y*s, 2*s, o.h*s);
      } else if (o.kind === 'crate'){
        g.fillStyle = '#6b4a2a'; g.fillRect(o.x*s,o.y*s,o.w*s,o.h*s);
        g.strokeStyle = '#8d6437'; g.lineWidth = 2*s;
        g.strokeRect(o.x*s,o.y*s,o.w*s,o.h*s);
      } else if (o.kind === 'rock'){
        g.fillStyle = '#4a5262';
        g.beginPath(); g.arc(o.x*s,o.y*s,o.r*s,0,6.284); g.fill();
        g.fillStyle = '#5d6779';
        g.beginPath(); g.arc((o.x-o.r*0.25)*s,(o.y-o.r*0.25)*s,o.r*0.6*s,0,6.284); g.fill();
      } else if (o.kind === 'tree'){
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.beginPath(); g.arc((o.x+6)*s,(o.y+8)*s,o.r*s,0,6.284); g.fill();
        g.fillStyle = '#1d3a24';
        g.beginPath(); g.arc(o.x*s,o.y*s,o.r*s,0,6.284); g.fill();
        g.fillStyle = '#2f5c36';
        g.beginPath(); g.arc((o.x-o.r*0.22)*s,(o.y-o.r*0.22)*s,o.r*0.68*s,0,6.284); g.fill();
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
