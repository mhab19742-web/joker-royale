/* Joker Royale 3D — first walkable slice: ground, buildings with doorways,
   third-person camera, joystick movement. Original art, no borrowed assets. */
(function () {
  'use strict';

  var CFG = {
    ground: 260,
    walk: 5.2,
    run: 7.4,
    camDist: 4.4,
    camHeight: 2.15,
    camLook: 1.35
  };

  var canvas = document.getElementById('c');
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fc4e8);
  scene.fog = new THREE.Fog(0x9fc4e8, 60, 190);

  var camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 500);

  /* lights */
  var hemi = new THREE.HemisphereLight(0xdfefff, 0x4a6b3a, 1.05);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xfff2d8, 1.15);
  sun.position.set(40, 70, 25);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  sun.shadow.camera.left = -26; sun.shadow.camera.right = 26;
  sun.shadow.camera.top = 26; sun.shadow.camera.bottom = -26;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 160;
  sun.shadow.bias = -0.0012;
  scene.add(sun);
  scene.add(sun.target);
  var fill = new THREE.DirectionalLight(0x9fc0ff, 0.35);
  fill.position.set(-30, 25, -40);
  scene.add(fill);

  /* ---------------- materials ---------------- */
  function mat(color, opts) {
    var m = new THREE.MeshLambertMaterial({ color: color });
    if (opts && opts.emissive) m.emissive = new THREE.Color(opts.emissive);
    if (opts && opts.transparent) { m.transparent = true; m.opacity = opts.opacity || 0.6; }
    return m;
  }
  var M = {
    grass: mat(0x5d8a46),
    grassDark: mat(0x4e7a3b),
    road: mat(0x3b3f47),
    line: mat(0xe8e2c8),
    wallA: mat(0xb9a98d),
    wallB: mat(0x9c8a70),
    wallC: mat(0x8fa2b4),
    roof: mat(0x6b5540),
    floor: mat(0x7d6f5c),
    door: mat(0x4a3b2c),
    trunk: mat(0x5b432c),
    leaf: mat(0x2f6b34),
    leaf2: mat(0x3b8240),
    rock: mat(0x7a7f86),
    crate: mat(0x8a6a3f),
    buggy: mat(0x6a2ea8),
    buggyDark: mat(0x3d1568),
    tyre: mat(0x1a1a1e),
    glow: mat(0x2fd68a, { emissive: 0x1e8f5c })
  };

  function box(w, h, d, m, x, y, z, rotY) {
    var g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    g.position.set(x, y, z);
    if (rotY) g.rotation.y = rotY;
    scene.add(g);
    return g;
  }

  /* ---------------- world ---------------- */
  var colliders = [];   // {x,z,hw,hd} axis aligned walls, in world units

  function addCollider(x, z, w, d) {
    colliders.push({ x: x, z: z, hw: w / 2, hd: d / 2 });
  }

  function buildGround() {
    var g = new THREE.Mesh(new THREE.PlaneGeometry(CFG.ground, CFG.ground, 1, 1), M.grass);
    g.rotation.x = -Math.PI / 2;
    g.receiveShadow = true;
    scene.add(g);

    /* roads: one north-south, one east-west */
    var road1 = new THREE.Mesh(new THREE.PlaneGeometry(14, CFG.ground), M.road);
    road1.rotation.x = -Math.PI / 2;
    road1.position.y = 0.02;
    scene.add(road1);
    var road2 = new THREE.Mesh(new THREE.PlaneGeometry(CFG.ground, 14), M.road);
    road2.rotation.x = -Math.PI / 2;
    road2.position.y = 0.021;
    scene.add(road2);

    /* dashed centre lines */
    for (var i = -12; i <= 12; i++) {
      box(0.5, 0.02, 3.4, M.line, 0, 0.04, i * 10);
      box(3.4, 0.02, 0.5, M.line, i * 10, 0.041, 0);
    }
  }

  /* a building: 4 walls, one with a doorway gap, no roof so the camera can see in */
  var houses = [];
  var glassMat = mat(0x2f4a6b, { emissive: 0x0d1a2c });

  function buildHouse(x, z, w, d, h, wallMat, rotY) {
    rotY = rotY || 0;
    var wallT = 0.45;
    var group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    scene.add(group);

    function part(pw, ph, pd, px, py, pz, m) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, pd), m || wallMat);
      b.position.set(px, py, pz);
      group.add(b);
      return b;
    }

    var doorW = 2.6;
    /* north and south walls */
    part(w, h, wallT, 0, h / 2, -d / 2);
    part(w, h, wallT, 0, h / 2, d / 2);
    /* west wall solid, east wall with a doorway */
    part(wallT, h, d, -w / 2, h / 2, 0);
    part(wallT, h, (d - doorW) / 2, w / 2, h / 2, -(doorW + (d - doorW) / 2) / 2);
    part(wallT, h, (d - doorW) / 2, w / 2, h / 2, (doorW + (d - doorW) / 2) / 2);
    /* lintel over the door */
    part(wallT, 0.7, doorW, w / 2, h - 0.35, 0);
    /* floor slab */
    var fl = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, 0.12, d - 0.2), M.floor);
    fl.position.set(0, 0.06, 0);
    group.add(fl);
    /* windows sit just proud of the wall's outer face */
    function windowAt(px, pz, alongX) {
      var win = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 1.6 : 0.18, 1.1, alongX ? 0.18 : 1.6), glassMat);
      win.position.set(px, h * 0.62, pz);
      group.add(win);
      var sill = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 1.8 : 0.3, 0.12, alongX ? 0.3 : 1.8), M.door);
      sill.position.set(px, h * 0.62 - 0.62, pz);
      group.add(sill);
      var bar = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.1 : 0.22, 1.1, alongX ? 0.22 : 0.1), M.door);
      bar.position.set(px, h * 0.62, pz);
      group.add(bar);
    }
    var off = wallT / 2 + 0.03;
    windowAt(-w * 0.26, -d / 2 - off, true);
    windowAt(w * 0.26, -d / 2 - off, true);
    windowAt(-w * 0.26, d / 2 + off, true);
    windowAt(w * 0.26, d / 2 + off, true);
    windowAt(-w / 2 - off, -d * 0.3, false);
    windowAt(-w / 2 - off, d * 0.3, false);
    windowAt(w / 2 + off, -d * 0.34, false);
    windowAt(w / 2 + off, d * 0.34, false);
    /* plinth so the walls read as standing on the ground */
    var plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.34, d + 0.24), M.door);
    plinth.position.set(0, 0.17, 0);
    group.add(plinth);
    /* roof: hidden while the player is inside so the camera keeps its view */
    var roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.3, d + 0.7), M.roof);
    roof.position.set(0, h + 0.15, 0);
    roof.castShadow = true;
    group.add(roof);
    var ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.12, 0.5), M.door);
    ridge.position.set(0, h + 0.34, 0);
    group.add(ridge);

    /* door frame accent */
    part(0.12, h - 0.7, 0.18, w / 2 - 0.24, (h - 0.7) / 2, -doorW / 2, M.door);
    part(0.12, h - 0.7, 0.18, w / 2 - 0.24, (h - 0.7) / 2, doorW / 2, M.door);

    /* register colliders in world space (rotY is 0 or PI/2 here) */
    var cos = Math.cos(rotY), sin = Math.sin(rotY);
    function col(px, pz, pw, pd) {
      var wx = x + px * cos - pz * sin;
      var wz = z + px * sin + pz * cos;
      var rw = (Math.abs(cos) > 0.7) ? pw : pd;
      var rd = (Math.abs(cos) > 0.7) ? pd : pw;
      addCollider(wx, wz, rw, rd);
    }
    col(0, -d / 2, w, wallT);
    col(0, d / 2, w, wallT);
    col(-w / 2, 0, wallT, d);
    col(w / 2, -(doorW + (d - doorW) / 2) / 2, wallT, (d - doorW) / 2);
    col(w / 2, (doorW + (d - doorW) / 2) / 2, wallT, (d - doorW) / 2);
    houses.push({ x: x, z: z, w: w, d: d, roof: roof, group: group });
    return group;
  }

  function buildTrees() {
    var i, t, trunk, crown;
    for (i = 0; i < 46; i++) {
      var a = Math.random() * Math.PI * 2;
      var r = 22 + Math.random() * 92;
      var x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 9 || Math.abs(z) < 9) continue;   // keep the roads clear
      t = 2.4 + Math.random() * 2.6;
      trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, t, 6), M.trunk);
      trunk.position.set(x, t / 2, z);
      scene.add(trunk);
      crown = new THREE.Mesh(new THREE.ConeGeometry(1.5 + Math.random() * 0.7, 3.6 + Math.random() * 2, 7),
        Math.random() > 0.5 ? M.leaf : M.leaf2);
      crown.position.set(x, t + 1.5, z);
      scene.add(crown);
      addCollider(x, z, 0.7, 0.7);
    }
    /* a few rocks */
    for (i = 0; i < 14; i++) {
      var ra = Math.random() * Math.PI * 2, rr = 18 + Math.random() * 80;
      var rx = Math.cos(ra) * rr, rz = Math.sin(ra) * rr;
      if (Math.abs(rx) < 10 || Math.abs(rz) < 10) continue;
      var rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + Math.random() * 0.8, 0), M.rock);
      rk.position.set(rx, 0.4, rz);
      rk.rotation.set(Math.random(), Math.random(), Math.random());
      scene.add(rk);
    }
  }

  function buildWorld() {
    buildGround();
    /* the block around the crossing: four buildings with doorways facing the road */
    buildHouse(-22, -20, 18, 13, 3.6, M.wallA, 0);
    buildHouse(23, -22, 14, 16, 4.2, M.wallC, 0);
    buildHouse(-24, 21, 15, 12, 3.2, M.wallB, 0);
    buildHouse(24, 22, 17, 14, 3.8, M.wallA, 0);
    /* a couple further out */
    buildHouse(-58, 6, 12, 20, 3.4, M.wallC, Math.PI / 2);
    buildHouse(56, -8, 12, 18, 3.6, M.wallB, Math.PI / 2);

    /* crates and a low wall for cover near the crossing */
    box(1.6, 1.6, 1.6, M.crate, 8, 0.8, -9);
    addCollider(8, -9, 1.6, 1.6);
    box(1.6, 1.6, 1.6, M.crate, 9.7, 0.8, -9.2);
    addCollider(9.7, -9.2, 1.6, 1.6);
    box(6, 1.1, 0.5, M.wallB, -10, 0.55, 12);
    addCollider(-10, 12, 6, 0.5);

    buildTrees();
  }

  /* ---------------- JC economy: shop, skins, recharge ---------------- */
  var STORE_KEY = 'jr3_save_v1';
  var SAVE = { coins: 120, owned: ['gun_std', 'op'], equipped: { gun: 'gun_std', char: 'op' }, codes: [] };

  function loadSave() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o.coins === 'number') {
          SAVE.coins = o.coins;
          SAVE.owned = Array.isArray(o.owned) ? o.owned : SAVE.owned;
          SAVE.equipped = o.equipped || SAVE.equipped;
          SAVE.codes = Array.isArray(o.codes) ? o.codes : [];
        }
      }
    } catch (e) {}
  }
  function saveNow() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(SAVE)); } catch (e) {}
  }

  var GUN_SKINS = [
    { id: 'gun_std', name: 'السلاح الأساسي', price: 0, color: 0x14181f },
    { id: 'gun_blue', name: 'أزرق نيون', price: 150, color: 0x2f6bff },
    { id: 'gun_gold', name: 'ذهبي', price: 400, color: 0xc9a227 },
    { id: 'gun_royal', name: 'بنفسجي أسطوري', price: 900, color: 0x7b2ff7 }
  ];
  var CHAR_SKINS3 = [
    { id: 'op', name: 'الأوبريتور', price: 0, swatch: '#33405f',
      pal: { jacket: 0x33405f, jacketDark: 0x1c2436, trim: 0x9be32b, trouser: 0x1e232d,
             boot: 0x6b4526, hair: 0x0c0f15, skin: 0xe8b48a, glove: 0x10141b } },
    { id: 'jester', name: 'الجوكر الأسطوري', price: 1200, swatch: '#6a2fa0',
      pal: { jacket: 0x5b2a94, jacketDark: 0x2d1350, trim: 0xffd166, trouser: 0x241338,
             boot: 0x3a2a18, hair: 0x1a0f28, skin: 0xe8b48a, glove: 0x1b1030 } }
  ];
  var RECHARGE_CODES = { 'JOKER100': 100, 'JOKER250': 250, 'JOKER500': 500, 'BOOST75': 75, 'WELCOME50': 50 };

  function findSkin(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }

  function applyGunSkin() {
    var sk = findSkin(GUN_SKINS, SAVE.equipped.gun);
    if (player && player.obj && player.obj.userData && player.obj.userData.gun) {
      player.obj.userData.gun.material.color.setHex(sk.color);
    }
  }

  function applyCharSkin() {
    var sk = findSkin(CHAR_SKINS3, SAVE.equipped.char);
    if (!player || !player.obj) return;
    var old = player.obj;
    var next = makeCharacter(sk.pal);
    next.position.copy(old.position);
    next.rotation.copy(old.rotation);
    scene.add(next);
    scene.remove(old);
    player.obj = next;
    applyGunSkin();
  }

  function renderShop(tab) {
    var grid = document.getElementById('shopGrid');
    if (!grid) return;
    grid.innerHTML = '';
    var list = tab === 'char' ? CHAR_SKINS3 : GUN_SKINS;
    for (var i = 0; i < list.length; i++) {
      (function (item) {
        var owned = SAVE.owned.indexOf(item.id) >= 0;
        var on = SAVE.equipped[tab === 'char' ? 'char' : 'gun'] === item.id;
        var card = document.createElement('div');
        card.className = 'card';
        var sw = document.createElement('div');
        sw.className = 'sw';
        sw.style.background = item.swatch || ('#' + item.color.toString(16).padStart(6, '0'));
        var nm = document.createElement('div');
        nm.className = 'nm';
        nm.textContent = item.name;
        var pr = document.createElement('div');
        pr.className = 'pr';
        pr.textContent = item.price === 0 ? 'مجاني' : item.price + ' JC';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = on ? 'on' : (owned ? 'owned' : '');
        btn.textContent = on ? 'مستخدم' : (owned ? 'استخدم' : 'اشتري');
        btn.addEventListener('click', function () {
          if (owned) {
            SAVE.equipped[tab === 'char' ? 'char' : 'gun'] = item.id;
          } else if (SAVE.coins >= item.price) {
            SAVE.coins -= item.price;
            SAVE.owned.push(item.id);
            SAVE.equipped[tab === 'char' ? 'char' : 'gun'] = item.id;
          } else {
            document.getElementById('redeemMsg');
            return;
          }
          coins = SAVE.coins;
          saveNow();
          if (tab === 'char') applyCharSkin(); else applyGunSkin();
          updateShopBalance();
          renderShop(tab);
        });
        card.appendChild(sw); card.appendChild(nm); card.appendChild(pr); card.appendChild(btn);
        grid.appendChild(card);
      })(list[i]);
    }
  }

  function updateShopBalance() {
    var a = document.getElementById('shopCoins');
    var b = document.getElementById('rechCoins');
    if (a) a.textContent = SAVE.coins;
    if (b) b.textContent = SAVE.coins;
  }

  function wireShop() {
    loadSave();
    var shop = document.getElementById('shop');
    var rech = document.getElementById('recharge');
    var tab = 'gun';
    document.getElementById('btnShop').addEventListener('click', function () {
      updateShopBalance(); renderShop(tab); shop.classList.add('open');
    });
    document.getElementById('shopClose').addEventListener('click', function () { shop.classList.remove('open'); });
    var tabs = document.querySelectorAll('#shop .tab');
    for (var i = 0; i < tabs.length; i++) {
      (function (t) {
        t.addEventListener('click', function () {
          for (var k = 0; k < tabs.length; k++) tabs[k].classList.remove('on');
          t.classList.add('on');
          tab = t.getAttribute('data-tab');
          renderShop(tab);
        });
      })(tabs[i]);
    }
    document.getElementById('btnRech').addEventListener('click', function () {
      updateShopBalance(); rech.classList.add('open');
    });
    document.getElementById('rechClose').addEventListener('click', function () { rech.classList.remove('open'); });
    document.getElementById('btnRedeem').addEventListener('click', function () {
      var inp = document.getElementById('codeInput');
      var msg = document.getElementById('redeemMsg');
      var code = (inp.value || '').trim().toUpperCase();
      if (!code) { msg.textContent = 'اكتب الكود الأول'; msg.style.color = '#ff8a8a'; return; }
      if (SAVE.codes.indexOf(code) >= 0) { msg.textContent = 'الكود ده مستخدم قبل كده'; msg.style.color = '#ff8a8a'; return; }
      var val = RECHARGE_CODES[code];
      if (!val) { msg.textContent = 'الكود غلط أو مش موجود'; msg.style.color = '#ff8a8a'; return; }
      SAVE.codes.push(code);
      SAVE.coins += val;
      coins = SAVE.coins;
      saveNow(); updateShopBalance();
      inp.value = '';
      msg.textContent = 'تم · +' + val + ' JC';
      msg.style.color = '#a6ff2e';
    });
    coins = SAVE.coins;
    updateShopBalance();
  }

  /* ---------------- sound: generated with WebAudio, no audio files ---------------- */
  var AC = null, MASTER = null, muted = false;

  function audioInit() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      AC = new Ctx();
      MASTER = AC.createGain();
      MASTER.gain.value = 0.28;
      MASTER.connect(AC.destination);
    } catch (e) { AC = null; }
  }

  function now() { return AC ? AC.currentTime : 0; }

  function tone(freq, dur, type, gain, slideTo) {
    if (!AC || muted) return;
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, now());
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now() + dur);
    g.gain.setValueAtTime(0.0001, now());
    g.gain.exponentialRampToValueAtTime(gain || 0.3, now() + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now() + dur);
    o.connect(g); g.connect(MASTER);
    o.start(); o.stop(now() + dur + 0.02);
  }

  function noiseBurst(dur, gain, cut) {
    if (!AC || muted) return;
    var len = Math.max(1, Math.floor(AC.sampleRate * dur));
    var buf = AC.createBuffer(1, len, AC.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = AC.createBufferSource();
    src.buffer = buf;
    var f = AC.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = cut || 2200;
    var g = AC.createGain();
    g.gain.value = gain || 0.5;
    src.connect(f); f.connect(g); g.connect(MASTER);
    src.start();
  }

  var SFX = {
    shot: function () { noiseBurst(0.09, 0.5, 2600); tone(150, 0.1, 'square', 0.22, 55); },
    enemyShot: function () { noiseBurst(0.07, 0.16, 1200); },
    hit: function () { tone(1180, 0.06, 'square', 0.16); },
    kill: function () { tone(660, 0.09, 'triangle', 0.25); setTimeout(function () { tone(990, 0.14, 'triangle', 0.22); }, 90); },
    reload: function () { noiseBurst(0.05, 0.28, 900); setTimeout(function () { noiseBurst(0.05, 0.22, 700); }, 620); },
    hurt: function () { tone(190, 0.18, 'sawtooth', 0.2, 70); },
    pickup: function () { tone(520, 0.07, 'sine', 0.22); setTimeout(function () { tone(780, 0.1, 'sine', 0.2); }, 70); },
    zone: function () { tone(420, 0.16, 'sine', 0.24); setTimeout(function () { tone(320, 0.22, 'sine', 0.22); }, 190); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.22, 'triangle', 0.24); }, i * 130); }); },
    lose: function () { [440, 350, 260].forEach(function (f, i) { setTimeout(function () { tone(f, 0.28, 'sawtooth', 0.2); }, i * 150); }); }
  };

  /* ---------------- shrinking zone ---------------- */
  var zone = { r: 62, target: 62, phase: 0, t: 0, t0: 0, mesh: null, tick: 0 };

  function buildZone() {
    var geo = new THREE.CylinderGeometry(1, 1, 70, 48, 1, true);
    var m = new THREE.MeshBasicMaterial({
      color: 0x2f6bff, transparent: true, opacity: 0.16,
      side: THREE.DoubleSide, depthWrite: false
    });
    var mesh = new THREE.Mesh(geo, m);
    mesh.position.set(0, 35, 0);
    mesh.scale.set(zone.r, 1, zone.r);
    scene.add(mesh);
    zone.mesh = mesh;
    var floor = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 64), new THREE.MeshBasicMaterial({
      color: 0x59b8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.06;
    mesh.add(floor);
    floor.scale.set(1, 1, 1);
  }

  function updateZone(dt) {
    if (matchOver) return;
    if (!zone.t0) zone.t0 = performance.now();
    /* real elapsed time, so a slow frame rate does not stall the zone */
    zone.t = (performance.now() - zone.t0) / 1000 - zone.phase * 20;
    if (zone.t > 20 && zone.phase < 6) {
      zone.phase++; zone.t = 0;
      zone.target = Math.max(13, zone.r * 0.72);
      SFX.zone();
      el.kill.textContent = 'المنطقة بتصغر · Zone shrinking';
      el.kill.style.opacity = '1'; killFeedT = 2.2;
    }
    if (zone.r > zone.target) zone.r = Math.max(zone.target, zone.r - dt * 2.4);
    zone.mesh.scale.set(zone.r, 1, zone.r);

    zone.tick += dt;
    if (zone.tick < 1) return;
    zone.tick = 0;
    if (Math.hypot(player.x, player.z) > zone.r) hurtPlayer(7);
    for (var i = 0; i < bots.length; i++) {
      var b = bots[i];
      if (!b.alive) continue;
      if (Math.hypot(b.x, b.z) > zone.r) {
        b.hp -= 14;
        if (b.hp <= 0) killBot(b, true);
      }
    }
  }

  /* ---------------- loot on the ground ---------------- */
  var loots = [];
  var LOOT_DEF = {
    ammo: { color: 0x3f7bff, glow: 0x1b3a80, label: 'ذخيرة +24' },
    armor: { color: 0x7fe0a0, glow: 0x1e6b46, label: 'درع +40' },
    medkit: { color: 0xff6b74, glow: 0x7a1620, label: 'علبة إسعاف +35' },
    mag: { color: 0xffd166, glow: 0x7a5a10, label: 'مخزن أكبر +6' }
  };

  function spawnLoot() {
    var made = 0, guard = 0;
    while (made < 16 && guard++ < 320) {
      var a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 44;
      var lx = Math.cos(a) * r, lz = Math.sin(a) * r;
      if (blockedAt(lx, lz, 1.3)) continue;
      var type = ['armor', 'mag', 'medkit', 'ammo', 'ammo'][made % 5];
      var def = LOOT_DEF[type];
      var g = new THREE.Group();
      var core = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42),
        mat(def.color, { emissive: def.glow }));
      core.position.y = 0.5;
      g.add(core);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 6, 18),
        mat(def.glow, { emissive: def.glow }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.08;
      g.add(ring);
      g.position.set(lx, 0, lz);
      scene.add(g);
      loots.push({ x: lx, z: lz, type: type, obj: g, t: Math.random() * 6 });
      made++;
    }
  }

  function pickupCheck() {
    for (var i = loots.length - 1; i >= 0; i--) {
      var l = loots[i];
      if (Math.hypot(player.x - l.x, player.z - l.z) > 1.4) continue;
      var def = LOOT_DEF[l.type];
      if (l.type === 'ammo') { ammo.reserve += 24; }
      else if (l.type === 'armor') { armor = Math.min(100, armor + 40); }
      else if (l.type === 'medkit') { hp = Math.min(100, hp + 35); }
      else if (l.type === 'mag') { ammo.size += 6; ammo.mag = ammo.size; }
      scene.remove(l.obj);
      loots.splice(i, 1);
      SFX.pickup();
      el.kill.textContent = 'لقطت ' + def.label;
      el.kill.style.opacity = '1'; killFeedT = 1.4;
    }
  }

  /* ---------------- character ---------------- */
  var PAL = {
    player: {
      jacket: 0x33405f, jacketDark: 0x1c2436, trim: 0x9be32b, trouser: 0x1e232d,
      boot: 0x6b4526, hair: 0x0c0f15, skin: 0xe8b48a, glove: 0x10141b
    },
    bot: {
      jacket: 0x3a2e42, jacketDark: 0x20182a, trim: 0xff5c6a, trouser: 0x221c28,
      boot: 0x2a2018, hair: 0x0e0b12, skin: 0xc98d5f, glove: 0x121016
    }
  };

  function makeCharacter(pal) {
    var root = new THREE.Group();
    var body = new THREE.Group();
    root.add(body);
    function mk(geo, m) { return new THREE.Mesh(geo, mat(m)); }

    /* ---- legs: trousers, thigh strap, knee pad, brown laced boot ---- */
    function leg(side) {
      var pivot = new THREE.Group();
      pivot.position.set(0.12 * side, 0.84, 0);
      body.add(pivot);
      var thigh = mk(new THREE.BoxGeometry(0.18, 0.46, 0.2), pal.trouser);
      thigh.position.y = -0.23; pivot.add(thigh);
      var strap = mk(new THREE.BoxGeometry(0.2, 0.05, 0.22), 0x4a3a26);
      strap.position.y = -0.16; pivot.add(strap);
      var knee = mk(new THREE.BoxGeometry(0.19, 0.15, 0.21), 0x2b3341);
      knee.position.set(0, -0.5, 0.015); pivot.add(knee);
      var kneeTrim = mk(new THREE.BoxGeometry(0.2, 0.03, 0.02), pal.trim);
      kneeTrim.position.set(0, -0.5, 0.12); pivot.add(kneeTrim);
      var shin = mk(new THREE.BoxGeometry(0.155, 0.34, 0.175), pal.trouser);
      shin.position.y = -0.71; pivot.add(shin);
      var boot = mk(new THREE.BoxGeometry(0.185, 0.16, 0.26), pal.boot);
      boot.position.set(0, -0.86, 0.03); pivot.add(boot);
      var toe = mk(new THREE.BoxGeometry(0.19, 0.09, 0.12), 0x2a1a10);
      toe.position.set(0, -0.9, 0.19); pivot.add(toe);
      return pivot;
    }
    var legL = leg(1), legR = leg(-1);

    /* ---- torso: navy quilted jacket, green piping, spade badge ---- */
    var torso = mk(new THREE.BoxGeometry(0.46, 0.62, 0.3), pal.jacket);
    torso.position.y = 1.15; body.add(torso);
    var chest = mk(new THREE.BoxGeometry(0.34, 0.5, 0.06), pal.jacketDark);
    chest.position.set(0, 1.18, 0.17); body.add(chest);
    /* quilting: a few thin cross strips on the chest */
    for (var qi = 0; qi < 3; qi++) {
      var q1 = mk(new THREE.BoxGeometry(0.34, 0.012, 0.012), 0x11161f);
      q1.position.set(0, 1.02 + qi * 0.16, 0.2); body.add(q1);
    }
    /* acid-green piping: collar, hem, shoulder seams */
    var collar = mk(new THREE.BoxGeometry(0.465, 0.032, 0.305), pal.trim);
    collar.position.y = 1.45; body.add(collar);
    var hem = mk(new THREE.BoxGeometry(0.465, 0.028, 0.305), pal.trim);
    hem.position.y = 0.86; body.add(hem);
    [-1, 1].forEach(function (sd) {
      var seam = mk(new THREE.BoxGeometry(0.014, 0.5, 0.305), pal.trim);
      seam.position.set(0.23 * sd, 1.16, 0); body.add(seam);
    });
    /* spade badge on the chest: two lobes, a point and a stem */
    var badgeG = new THREE.Group();
    badgeG.position.set(0.11, 1.28, 0.205);
    body.add(badgeG);
    var lobeL = mk(new THREE.SphereGeometry(0.032, 8, 6), pal.trim);
    lobeL.position.set(-0.026, 0.012, 0); badgeG.add(lobeL);
    var lobeR = mk(new THREE.SphereGeometry(0.032, 8, 6), pal.trim);
    lobeR.position.set(0.026, 0.012, 0); badgeG.add(lobeR);
    var point = mk(new THREE.ConeGeometry(0.045, 0.06, 8), pal.trim);
    point.position.set(0, 0.012, 0); badgeG.add(point);
    var stem = mk(new THREE.BoxGeometry(0.022, 0.05, 0.02), pal.trim);
    stem.position.set(0, -0.05, 0); badgeG.add(stem);
    /* shoulder pads */
    [-1, 1].forEach(function (sd) {
      var pad = mk(new THREE.SphereGeometry(0.13, 10, 8), pal.jacketDark);
      pad.scale.set(1, 0.7, 1);
      pad.position.set(0.24 * sd, 1.4, 0); body.add(pad);
      var padTrim = mk(new THREE.BoxGeometry(0.05, 0.014, 0.19), pal.trim);
      padTrim.position.set(0.28 * sd, 1.44, 0); body.add(padTrim);
    });

    /* ---- arms: sleeve, fingerless glove with skin fingertips ---- */
    function arm(side) {
      var pivot = new THREE.Group();
      pivot.position.set(0.3 * side, 1.36, 0);
      body.add(pivot);
      var upper = mk(new THREE.BoxGeometry(0.14, 0.4, 0.16), pal.jacketDark);
      upper.position.y = -0.19; pivot.add(upper);
      var cuff = mk(new THREE.BoxGeometry(0.145, 0.02, 0.165), pal.trim);
      cuff.position.y = -0.36; pivot.add(cuff);
      var glove = mk(new THREE.BoxGeometry(0.135, 0.15, 0.15), pal.glove);
      glove.position.set(0, -0.45, 0.02); pivot.add(glove);
      var fingers = mk(new THREE.BoxGeometry(0.135, 0.05, 0.06), pal.skin);
      fingers.position.set(0, -0.52, 0.06); pivot.add(fingers);
      return pivot;
    }
    var armL = arm(1), armR = arm(-1);

    /* ---- head: black bob, face, acid-green spade mask ---- */
    var head = new THREE.Group();
    head.position.y = 1.66;
    body.add(head);
    var skull = mk(new THREE.SphereGeometry(0.155, 14, 12), pal.hair);
    skull.scale.set(1, 1.02, 1.04);
    head.add(skull);
    var bobBack = mk(new THREE.BoxGeometry(0.3, 0.2, 0.16), pal.hair);
    bobBack.position.set(0, -0.06, -0.09); head.add(bobBack);
    var bobL = mk(new THREE.BoxGeometry(0.07, 0.19, 0.12), pal.hair);
    bobL.position.set(0.15, -0.07, 0.02); head.add(bobL);
    var bobR = mk(new THREE.BoxGeometry(0.07, 0.19, 0.12), pal.hair);
    bobR.position.set(-0.15, -0.07, 0.02); head.add(bobR);
    var fringe = mk(new THREE.BoxGeometry(0.27, 0.07, 0.06), pal.hair);
    fringe.position.set(0, 0.07, 0.13); head.add(fringe);
    var face = mk(new THREE.SphereGeometry(0.125, 12, 10), pal.skin);
    face.scale.set(1, 1.05, 0.7);
    face.position.set(0, -0.02, 0.06); head.add(face);
    var mask = mk(new THREE.BoxGeometry(0.23, 0.11, 0.07), pal.trim);
    mask.position.set(0, -0.075, 0.115); head.add(mask);
    /* spade mark on the mask */
    var mspade = mk(new THREE.ConeGeometry(0.032, 0.045, 6), 0x101a0d);
    mspade.position.set(0, -0.07, 0.155); head.add(mspade);
    var eyeL = mk(new THREE.BoxGeometry(0.045, 0.03, 0.02), 0x12161d);
    eyeL.position.set(0.055, 0.012, 0.172); head.add(eyeL);
    var eyeR = mk(new THREE.BoxGeometry(0.045, 0.03, 0.02), 0x12161d);
    eyeR.position.set(-0.055, 0.012, 0.172); head.add(eyeR);

    /* ---- pistol in the right hand + holster on the right thigh ---- */
    var gun = mk(new THREE.BoxGeometry(0.07, 0.1, 0.3), 0x14181f);
    gun.position.set(-0.3, 1.06, 0.3); body.add(gun);
    var grip = mk(new THREE.BoxGeometry(0.06, 0.12, 0.07), 0x0d1015);
    grip.position.set(-0.3, 0.97, 0.2); body.add(grip);
    var holster = mk(new THREE.BoxGeometry(0.09, 0.16, 0.1), 0x141821);
    holster.position.set(-0.19, 0.62, 0.06); body.add(holster);
    var holsterStrap = mk(new THREE.BoxGeometry(0.21, 0.04, 0.22), 0x4a3a26);
    holsterStrap.position.set(-0.12, 0.68, 0.02); body.add(holsterStrap);

    /* soft blob shadow under the feet */
    var sh = new THREE.Mesh(new THREE.CircleGeometry(0.5, 18),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.26 }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.015;
    root.add(sh);

    root.traverse(function (o) {
      if (o.isMesh && o.geometry && o.geometry.type !== 'CircleGeometry') o.castShadow = true;
    });
    root.userData = { legL: legL, legR: legR, armL: armL, armR: armR, body: body, gun: gun, head: head };
    return root;
  }

  /* ---------------- player state ---------------- */
  var player = {
    obj: makeCharacter(PAL.player),
    x: 0, z: 6, yaw: 0, speed: 0, walkT: 0
  };
  scene.add(player.obj);

  /* a parked buggy, so the world is not empty */
  function buildBuggy(x, z, rotY, bodyCol, cabinCol) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    scene.add(g);
    var bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 3.1), mat(bodyCol || 0x6a2ea8));
    bodyMesh.position.y = 0.75;
    g.add(bodyMesh);
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.3), mat(cabinCol || 0x3d1568));
    cabin.position.set(0, 1.28, -0.15);
    g.add(cabin);
    var bar = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.16), M.glow);
    bar.position.set(0, 1.5, 0.45);
    g.add(bar);
    [[0.95, 1.05], [-0.95, 1.05], [0.95, -1.05], [-0.95, -1.05]].forEach(function (p) {
      var w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 14), M.tyre);
      w.rotation.z = Math.PI / 2;
      w.position.set(p[0], 0.46, p[1]);
      g.add(w);
    });
    addCollider(x, z, 2.0, 3.4);
    return g;
  }
  var vehicles = [];
  [[7, 12, 0.4, 0x6a2ea8, 0x3d1568], [-31, 21, 1.3, 0x1f7a6a, 0x0f3f36], [41, -27, -0.9, 0x8c2b2b, 0x4a1414]]
    .forEach(function (v) {
      /* nudge the spot until it is clear of trees, rocks and walls */
      var sx = v[0], sz = v[1], guard = 0;
      while (blockedAt(sx, sz, 2.4) && guard++ < 40) { sx += 3; sz += 3; }
      var o = { obj: buildBuggy(sx, sz, v[2], v[3], v[4]), x: sx, z: sz, yaw: v[2],
                speed: 0, driving: false, wheels: [], col: null };
      o.obj.traverse(function (m) { if (m.isMesh && m.geometry.type === 'CylinderGeometry') o.wheels.push(m); });
      o.col = colliders[colliders.length - 1];
      vehicles.push(o);
    });
  var buggy = vehicles[0];
  var nearV = null;

  /* ---------------- camera + input ---------------- */
  var camYaw = 0, camPitch = 0.18, camDist = CFG.camDist, inspecting = false;
  var keys = {};
  var joy = { active: false, x: 0, y: 0 };
  var look = { active: false, id: -1, x: 0, y: 0 };

  window.addEventListener('keydown', function (e) { keys[e.code] = true; });
  window.addEventListener('keyup', function (e) { keys[e.code] = false; });

  var joyEl = document.getElementById('joy');
  var knobEl = document.getElementById('knob');
  var joyRect = null;
  function joyStart(e) {
    joy.active = true;
    joyRect = joyEl.getBoundingClientRect();
    joyMove(e);
  }
  function joyMove(e) {
    if (!joy.active || !joyRect) return;
    var t = e.touches ? e.touches[0] : e;
    var cx = joyRect.left + joyRect.width / 2, cy = joyRect.top + joyRect.height / 2;
    var dx = t.clientX - cx, dy = t.clientY - cy;
    var r = joyRect.width / 2, len = Math.hypot(dx, dy) || 1;
    var k = Math.min(len, r) / r;
    joy.x = (dx / len) * k;
    joy.y = (dy / len) * k;
    knobEl.style.transform = 'translate(' + (joy.x * r * 0.6) + 'px,' + (joy.y * r * 0.6) + 'px)';
  }
  function joyEnd() {
    joy.active = false; joy.x = 0; joy.y = 0;
    knobEl.style.transform = 'translate(0,0)';
  }
  joyEl.addEventListener('touchstart', function (e) { e.preventDefault(); joyStart(e); }, { passive: false });
  joyEl.addEventListener('touchmove', function (e) { e.preventDefault(); joyMove(e); }, { passive: false });
  joyEl.addEventListener('touchend', function (e) { e.preventDefault(); joyEnd(); }, { passive: false });
  joyEl.addEventListener('mousedown', function (e) { e.preventDefault(); joyStart(e); });
  window.addEventListener('mousemove', function (e) { if (joy.active) joyMove(e); });
  window.addEventListener('mouseup', function () { if (joy.active) joyEnd(); });

  /* drag anywhere on the canvas to look around */
  canvas.addEventListener('touchstart', function (e) {
    var t = e.changedTouches[0];
    look.active = true; look.id = t.identifier; look.x = t.clientX; look.y = t.clientY;
  }, { passive: true });
  canvas.addEventListener('touchmove', function (e) {
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (t.identifier !== look.id) continue;
      camYaw -= (t.clientX - look.x) * 0.006;
      camPitch = Math.max(-0.15, Math.min(0.7, camPitch + (t.clientY - look.y) * 0.004));
      look.x = t.clientX; look.y = t.clientY;
    }
  }, { passive: true });
  canvas.addEventListener('touchend', function () { look.active = false; look.id = -1; }, { passive: true });
  canvas.addEventListener('mousedown', function (e) { look.active = true; look.x = e.clientX; look.y = e.clientY; });
  window.addEventListener('mousemove', function (e) {
    if (!look.active || joy.active) return;
    camYaw -= (e.clientX - look.x) * 0.006;
    camPitch = Math.max(-0.15, Math.min(0.7, camPitch + (e.clientY - look.y) * 0.004));
    look.x = e.clientX; look.y = e.clientY;
  });
  window.addEventListener('mouseup', function () { look.active = false; });

  /* ---------------- collision ---------------- */
  function collide(nx, nz, radius) {
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      var dx = nx - c.x, dz = nz - c.z;
      var ox = Math.abs(dx) - (c.hw + radius);
      var oz = Math.abs(dz) - (c.hd + radius);
      if (ox < 0 && oz < 0) {
        if (ox > oz) nx = c.x + Math.sign(dx || 1) * (c.hw + radius);
        else nz = c.z + Math.sign(dz || 1) * (c.hd + radius);
      }
    }
    return { x: nx, z: nz };
  }

  /* is a point inside a wall (used to pull the camera out of geometry) */
  function blockedAt(x, z, pad) {
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (Math.abs(x - c.x) < c.hw + pad && Math.abs(z - c.z) < c.hd + pad) return true;
    }
    return false;
  }
  /* how far the camera can sit behind the player before a wall gets in the way */
  function camRoom(px, pz, dx, dz, maxD) {
    var step = 0.3, d = 0;
    while (d < maxD) {
      d += step;
      if (blockedAt(px + dx * d, pz + dz * d, 0.4)) return Math.max(1.1, d - step * 1.4);
    }
    return maxD;
  }


  /* ---------------- combat: bots, gunfire, health, result ---------------- */
  var BOT_COUNT = 6;
  var bots = [];
  var tracers = [];
  var kills = 0, coins = 120, hp = 100, armor = 0;
  var ammo = { mag: 12, reserve: 36, size: 12 };
  var reloading = false, reloadT = 0, fireCd = 0, firing = false;
  var matchOver = false, hitT = 0, killFeedT = 0;
  var muzzle = null, muzzleT = 0;

  var el = {
    alive: document.getElementById('alive'),
    hp: document.querySelector('#hp i'),
    ar: document.querySelector('#ar i'),
    ammo: document.getElementById('ammo'),
    coins: document.getElementById('pCoins'),
    hit: document.getElementById('hit'),
    kill: document.getElementById('kill'),
    cross: document.querySelector('.crosshair'),
    enter: document.getElementById('enter'),
    fire: document.getElementById('fire'),
    reload: document.getElementById('reload')
  };

  function hasLOS(ax, az, bx, bz) {
    for (var i = 1; i < 14; i++) {
      var t = i / 14;
      if (blockedAt(ax + (bx - ax) * t, az + (bz - az) * t, 0.05)) return false;
    }
    return true;
  }

  function aliveBots() {
    var n = 0;
    for (var i = 0; i < bots.length; i++) if (bots[i].alive) n++;
    return n;
  }

  function spawnBots() {
    bots = [];
    for (var i = 0; i < BOT_COUNT; i++) {
      var a = (i / BOT_COUNT) * Math.PI * 2 + Math.random() * 0.5;
      var r = 26 + Math.random() * 34;
      var bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      var obj = makeCharacter(PAL.bot);
      obj.position.set(bx, 0, bz);
      scene.add(obj);
      bots.push({
        obj: obj, x: bx, z: bz, yaw: Math.random() * 6.28, hp: 100, alive: true,
        target: null, retarget: 0, shootT: 1 + Math.random() * 1.5, walkT: 0, speed: 3.1,
        name: 'بوت ' + (i + 1)
      });
    }
  }

  function tracer(from, to, color) {
    var d = new THREE.Vector3().subVectors(to, from);
    var len = d.length();
    if (len < 0.01) return;
    var geo = new THREE.BoxGeometry(0.055, 0.055, len);
    var mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: color || 0xfff2a0 }));
    mesh.position.copy(from).add(d.clone().multiplyScalar(0.5));
    mesh.lookAt(to);
    scene.add(mesh);
    tracers.push({ line: mesh, t: 0.11 });
  }

  function muzzlePos() {
    var f = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
    return new THREE.Vector3(player.x + f.x * 0.55, 1.2, player.z + f.z * 0.55);
  }

  function flashMuzzle() {
    if (!muzzle) {
      muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff6c0, transparent: true, opacity: 0.95 }));
      scene.add(muzzle);
    }
    var m = muzzlePos();
    muzzle.position.copy(m);
    muzzle.visible = true;
    muzzleT = 0.09;
    SFX.shot();
  }

  /* the shot goes where the camera points: ray vs. bot capsules, walls block it */
  function playerShoot() {
    if (matchOver || reloading || fireCd > 0) return;
    if (ammo.mag <= 0) { startReload(); return; }
    ammo.mag--; fireCd = 0.16; flashMuzzle();
    player.yaw = camYaw;   /* face where the camera looks */
    var origin = new THREE.Vector3();
    camera.getWorldPosition(origin);
    var dir = new THREE.Vector3();
    camera.getWorldDirection(dir);

    /* cylinder hit test: the crosshair ray must pass through the bot's body height */
    var hlen = Math.hypot(dir.x, dir.z) || 0.001;
    var nx = dir.x / hlen, nz = dir.z / hlen, slope = dir.y / hlen;
    var best = null, bestD = 1e9;
    for (var i = 0; i < bots.length; i++) {
      var b = bots[i];
      if (!b.alive) continue;
      var tox = b.x - origin.x, toz = b.z - origin.z;
      var projH = tox * nx + toz * nz;
      if (projH <= 0 || projH > 120) continue;
      if (Math.abs(tox * nz - toz * nx) > 0.95) continue;
      var rayY = origin.y + slope * projH;
      if (rayY < -0.1 || rayY > 2.3) continue;
      if (!hasLOS(player.x, player.z, b.x, b.z)) continue;
      if (projH < bestD) { bestD = projH; best = b; }
    }
    var end = origin.clone().add(dir.clone().multiplyScalar(best ? bestD / hlen : 60));
    tracer(muzzlePos(), end, 0xfff2a0);
    if (best) {
      best.hp -= 34;
      best.hurtT = 1.5;
      best.strafe = Math.random() < 0.5 ? 1 : -1;
      best.strafeT = 1.5;
      hitT = 0.12;
      SFX.hit();
      if (best.hp <= 0) killBot(best);
    }
  }

  function killBot(b, silent) {
    b.alive = false;
    scene.remove(b.obj);
    if (!silent) {
      SFX.kill();
      kills++; coins += 35;
      el.kill.textContent = 'قتلت ' + b.name + ' · +35 JC';
      el.kill.style.opacity = '1'; killFeedT = 1.6;
    }
    if (aliveBots() === 0) endMatch(true);
  }

  function startReload() {
    if (reloading || ammo.reserve <= 0 || ammo.mag >= ammo.size) return;
    reloading = true; reloadT = 1.5;
    SFX.reload();
  }

  function hurtPlayer(n) {
    if (matchOver) return;
    if (armor > 0) {
      var soak = Math.min(armor, n * 0.6);
      armor -= soak; n -= soak;
    }
    hp -= n;
    SFX.hurt();
    el.hit.style.opacity = '0.9';
    setTimeout(function () { el.hit.style.opacity = '0'; }, 120);
    if (hp <= 0) { hp = 0; endMatch(false); }
  }

  function endMatch(win) {
    matchOver = true;
    var box = document.getElementById('result');
    document.getElementById('resTitle').textContent = win ? 'فزت بالمباراة' : 'انتهت المباراة';
    document.getElementById('resTitle').className = win ? 'win' : '';
    document.getElementById('resPlace').textContent = win ? '#1' : '#' + (aliveBots() + 1);
    document.getElementById('resKills').textContent = kills;
    document.getElementById('resCoins').textContent = '+' + (win ? 250 + kills * 35 : kills * 35);
    document.getElementById('resOf').textContent = (bots.length + 1);
    box.style.display = 'flex';
    SAVE.coins += (win ? 250 + kills * 35 : kills * 35);
    coins = SAVE.coins;
    saveNow(); updateShopBalance();
    if (win) SFX.win(); else SFX.lose();
  }

  function updateBots(dt) {
    for (var i = 0; i < bots.length; i++) {
      var b = bots[i];
      if (!b.alive) continue;
      if (b.strafeT == null) { b.strafeT = 1 + Math.random() * 1.5; b.strafe = Math.random() < 0.5 ? 1 : -1; b.hurtT = 0; }
      var d = Math.hypot(player.x - b.x, player.z - b.z);
      var los = hasLOS(b.x, b.z, player.x, player.z);
      var seen = d < 42 && los;

      if (seen) {
        /* face the player, close in or hold, and shoot */
        var want = Math.atan2(player.x - b.x, player.z - b.z);
        var dy = want - b.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        b.yaw += dy * Math.min(1, dt * 6);
        if (b.hurtT > 0) b.hurtT -= dt;
        b.strafeT -= dt;
        if (b.strafeT <= 0) {
          b.strafe = Math.random() < 0.5 ? 1 : -1;
          b.strafeT = 1.1 + Math.random() * 1.7;
        }
        var move = d > 16 ? 1 : (d < 9 ? -0.6 : 0);
        if (b.hurtT > 0) move = -1;                     /* back off when it gets hit */
        var stepX = 0, stepZ = 0;
        if (move !== 0) {
          stepX += Math.sin(b.yaw) * b.speed * move * dt;
          stepZ += Math.cos(b.yaw) * b.speed * move * dt;
        }
        /* keep moving sideways so they are not standing targets */
        var sideA = b.yaw + Math.PI / 2 * b.strafe;
        var strafeAmt = (d < 30 ? 0.9 : 0.5) * b.speed * dt;
        stepX += Math.sin(sideA) * strafeAmt;
        stepZ += Math.cos(sideA) * strafeAmt;
        var p2 = collide(b.x + stepX, b.z + stepZ, 0.45);
        b.x = p2.x; b.z = p2.z;
        b.walkT += dt * 7;
        b.shootT -= dt;
        if (b.shootT <= 0 && los && d < 40) {
          b.shootT = 0.85 + Math.random() * 1.1;
          if (d < 34) SFX.enemyShot();
          var hitChance = Math.max(0.18, 0.72 - d * 0.012) * (b.hurtT > 0 ? 0.6 : 1);
          var from = new THREE.Vector3(b.x, 1.2, b.z);
          var to = new THREE.Vector3(player.x, 1.1, player.z);
          if (Math.random() < hitChance) {
            tracer(from, to, 0xff8a8a);
            hurtPlayer(5 + Math.random() * 5);
          } else {
            tracer(from, new THREE.Vector3(player.x + (Math.random() - 0.5) * 3, 1.1, player.z + (Math.random() - 0.5) * 3), 0xff8a8a);
          }
        }
      } else {
        /* wander */
        b.retarget -= dt;
        if (!b.target || b.retarget <= 0 || Math.hypot(b.target.x - b.x, b.target.z - b.z) < 1.5) {
          var ang = Math.random() * Math.PI * 2, rr = 8 + Math.random() * 30;
          b.target = { x: b.x + Math.cos(ang) * rr, z: b.z + Math.sin(ang) * rr };
          b.retarget = 3 + Math.random() * 3;
        }
        var wy = Math.atan2(b.target.x - b.x, b.target.z - b.z);
        var ddy = wy - b.yaw;
        while (ddy > Math.PI) ddy -= Math.PI * 2;
        while (ddy < -Math.PI) ddy += Math.PI * 2;
        b.yaw += ddy * Math.min(1, dt * 4);
        var wx = b.x + Math.sin(b.yaw) * b.speed * 0.6 * dt;
        var wz = b.z + Math.cos(b.yaw) * b.speed * 0.6 * dt;
        var p3 = collide(wx, wz, 0.45);
        b.x = p3.x; b.z = p3.z;
        b.walkT += dt * 4;
      }
      b.obj.position.set(b.x, 0, b.z);
      b.obj.rotation.y = b.yaw;
      var sw = Math.sin(b.walkT) * 0.5;
      b.obj.userData.legL.rotation.x = sw;
      b.obj.userData.legR.rotation.x = -sw;
    }
  }

  function updateCombat(dt) {
    fireCd = Math.max(0, fireCd - dt);
    if (firing && !matchOver) playerShoot();
    if (reloading) {
      reloadT -= dt;
      if (reloadT <= 0) {
        reloading = false;
        var need = ammo.size - ammo.mag;
        var take = Math.min(need, ammo.reserve);
        ammo.mag += take; ammo.reserve -= take;
      }
    }
    if (muzzleT > 0) { muzzleT -= dt; if (muzzleT <= 0 && muzzle) muzzle.visible = false; }
    for (var i = tracers.length - 1; i >= 0; i--) {
      tracers[i].t -= dt;
      if (tracers[i].t <= 0) { scene.remove(tracers[i].line); tracers[i].line.geometry.dispose(); tracers.splice(i, 1); }
    }
    if (hitT > 0) { hitT -= dt; el.cross.style.filter = 'drop-shadow(0 0 6px #a6ff2e)'; }
    else el.cross.style.filter = 'none';
    if (killFeedT > 0) { killFeedT -= dt; if (killFeedT <= 0) el.kill.style.opacity = '0'; }

    /* hud */
    el.alive.textContent = aliveBots();
    el.hp.style.transform = 'scaleX(' + (hp / 100) + ')';
    el.ar.style.transform = 'scaleX(' + (armor / 100) + ')';
    el.ammo.innerHTML = '<b>' + ammo.mag + '</b> <span>/ ' + ammo.reserve + '</span>';
    el.coins.textContent = coins + ' JC';
    if (buggy.driving) { el.enter.style.display = 'block'; el.enter.textContent = 'انزل'; }
    else if (nearBuggy()) { el.enter.style.display = 'block'; el.enter.textContent = 'اركب'; }
    else el.enter.style.display = 'none';
  }

  function nearBuggy() {
    var best = null, bd = 3.6;
    for (var i = 0; i < vehicles.length; i++) {
      var v = vehicles[i];
      var d = Math.hypot(player.x - v.x, player.z - v.z);
      if (d < bd) { bd = d; best = v; }
    }
    nearV = best;
    return !!best;
  }
  function toggleVehicle() {
    if (buggy.driving) {
      buggy.driving = false;
      buggy.speed = 0;
      player.obj.visible = true;
      player.x = buggy.x + Math.cos(buggy.yaw) * 2.3;
      player.z = buggy.z - Math.sin(buggy.yaw) * 2.3;
      if (buggy.col && colliders.indexOf(buggy.col) === -1) colliders.push(buggy.col);
      el.enter.textContent = 'اركب';
    } else if (nearBuggy() && nearV) {
      buggy = nearV;
      buggy.driving = true;
      if (buggy.col) {
        var idx = colliders.indexOf(buggy.col);
        if (idx !== -1) colliders.splice(idx, 1);
      }
      el.enter.textContent = 'انزل';
    }
  }
  el.enter.addEventListener('click', toggleVehicle);
  window.addEventListener('keydown', function (e) { if (e.code === 'KeyF') toggleVehicle(); });

  el.fire.addEventListener('touchstart', function (e) { e.preventDefault(); firing = true; }, { passive: false });
  el.fire.addEventListener('touchend', function (e) { e.preventDefault(); firing = false; }, { passive: false });
  el.fire.addEventListener('mousedown', function (e) { e.preventDefault(); firing = true; });
  window.addEventListener('mouseup', function () { firing = false; });
  el.reload.addEventListener('click', function () { startReload(); });
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space') { firing = true; }
    if (e.code === 'KeyR') startReload();
  });
  window.addEventListener('keyup', function (e) { if (e.code === 'Space') firing = false; });

  spawnBots();
  spawnLoot();
  buildZone();

  /* ---------------- loop ---------------- */
  var clock = new THREE.Clock();
  var running = false;
  var fpsEl = document.getElementById('pFps');
  var fpsAcc = 0, fpsFrames = 0;

  function update(dt) {
    /* movement input: joystick or WASD, relative to where the camera looks */
    var ix = joy.x, iz = joy.y;
    if (keys.KeyW || keys.ArrowUp) iz = -1;
    if (keys.KeyS || keys.ArrowDown) iz = 1;
    if (keys.KeyA || keys.ArrowLeft) ix = -1;
    if (keys.KeyD || keys.ArrowRight) ix = 1;
    var mag = Math.hypot(ix, iz);
    if (mag > 1) { ix /= mag; iz /= mag; mag = 1; }

    var speed = (keys.ShiftLeft || keys.ShiftRight) ? CFG.run : CFG.walk;
    var moving = mag > 0.06;

    if (buggy.driving) {
      /* ---- driving: joystick forward/back and steer ---- */
      var throttle = -iz, steer = ix;
      buggy.speed += throttle * 16 * dt;
      buggy.speed -= buggy.speed * 1.1 * dt;
      if (Math.abs(buggy.speed) < 0.05) buggy.speed = 0;
      buggy.speed = Math.max(-6, Math.min(17, buggy.speed));
      buggy.yaw -= steer * 1.7 * dt * Math.min(1, Math.abs(buggy.speed) / 5);
      var bnx = buggy.x + Math.sin(buggy.yaw) * buggy.speed * dt;
      var bnz = buggy.z + Math.cos(buggy.yaw) * buggy.speed * dt;
      var bp = collide(bnx, bnz, 1.05);
      if (bp.x !== bnx || bp.z !== bnz) buggy.speed *= 0.25;
      buggy.x = bp.x; buggy.z = bp.z;
      buggy.obj.position.set(buggy.x, 0, buggy.z);
      buggy.obj.rotation.y = buggy.yaw;
      for (var wi = 0; wi < buggy.wheels.length; wi++) buggy.wheels[wi].rotation.x -= buggy.speed * dt * 1.6;
      player.x = buggy.x; player.z = buggy.z; player.yaw = buggy.yaw;
      player.obj.visible = false;
      player.walkT = 0;
    } else {
      player.obj.visible = true;
    }

    if (moving && !buggy.driving) {
      /* forward is the camera's forward projected on the ground */
      var fx = Math.sin(camYaw), fz = Math.cos(camYaw);      /* camera forward on the ground */
      var rx = -Math.cos(camYaw), rz = Math.sin(camYaw);     /* camera right */
      var dx = (fx * -iz + rx * ix) * speed * dt;
      var dz = (fz * -iz + rz * ix) * speed * dt;
      var p = collide(player.x + dx, player.z + dz, 0.45);
      player.x = p.x; player.z = p.z;
      var wantYaw = Math.atan2(-iz * fx + ix * rx, -iz * fz + ix * rz);
      /* shortest angular step toward the movement direction */
      var d = wantYaw - player.yaw;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      player.yaw += d * Math.min(1, dt * 14);
      player.walkT += dt * speed * 2.1;
    } else {
      player.walkT += dt * 1.2;
    }
    player.speed = moving ? speed : 0;

    player.obj.position.set(player.x, 0, player.z);
    player.obj.rotation.y = player.yaw;

    /* walk cycle */
    var swing = moving ? Math.sin(player.walkT) * 0.55 : Math.sin(player.walkT * 0.6) * 0.04;
    var u = player.obj.userData;
    u.legL.rotation.x = swing;
    u.legR.rotation.x = -swing;
    u.armL.rotation.x = -swing * 0.55;
    u.armR.rotation.x = swing * 0.55;
    u.body.position.y = moving ? Math.abs(Math.sin(player.walkT * 2)) * 0.03 : 0;

    /* third-person camera behind the player */
    var targetYaw = player.yaw;
    /* camera orbits freely; when the player moves, ease it behind them */
    if (moving && !look.active) {
      var dd = targetYaw - camYaw;
      while (dd > Math.PI) dd -= Math.PI * 2;
      while (dd < -Math.PI) dd += Math.PI * 2;
      camYaw += dd * Math.min(1, dt * 1.6);
    }
    var baseDist = buggy.driving ? 7.2 : camDist;
    var cd = baseDist * Math.cos(camPitch);
    var bx = -Math.sin(camYaw), bz = -Math.cos(camYaw);
    cd = camRoom(player.x, player.z, bx, bz, cd);
    var camX = player.x + bx * cd;
    var camZ = player.z + bz * cd;
    var camY = CFG.camHeight + baseDist * Math.sin(camPitch);
    /* over-the-shoulder: camera sits a little to the right so the crosshair is clear */
    var ox = -Math.cos(camYaw) * 0.7, oz = Math.sin(camYaw) * 0.7;
    if (inspecting) return;
    /* never let the camera sit inside a wall: pull it toward the player until clear */
    var cx = camX + ox, cz = camZ + oz, guardCam = 0;
    while (blockedAt(cx, cz, 0.45) && guardCam++ < 14) {
      cx = player.x + (cx - player.x) * 0.75;
      cz = player.z + (cz - player.z) * 0.75;
    }
    camera.position.set(cx, camY, cz);
    camera.lookAt(player.x + Math.sin(camYaw) * 22 + ox, 1.45, player.z + Math.cos(camYaw) * 22 + oz);
    camera.position.y = camY;

    /* hide the roof of the house the player is standing in */
    for (var hi = 0; hi < houses.length; hi++) {
      var hs = houses[hi];
      var inside = Math.abs(player.x - hs.x) < hs.w / 2 && Math.abs(player.z - hs.z) < hs.d / 2;
      hs.roof.visible = !inside;
    }
    /* loot spins and gets picked up */
    for (var li = 0; li < loots.length; li++) {
      loots[li].t += dt;
      loots[li].obj.rotation.y += dt * 1.6;
      loots[li].obj.position.y = Math.sin(loots[li].t * 2) * 0.06;
    }
    if (!matchOver && !buggy.driving) pickupCheck();

    sun.position.set(player.x + 28, 52, player.z + 20);
    sun.target.position.set(player.x, 0, player.z);
    sun.target.updateMatrixWorld();

    if (!matchOver) { updateBots(dt); updateZone(dt); }
    updateCombat(dt);
  }

  function frame() {
    if (!running) return;
    var dt = Math.min(clock.getDelta(), 0.05);
    update(dt);
    renderer.render(scene, camera);
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc > 0.5) {
      fpsEl.textContent = Math.round(fpsFrames / fpsAcc) + ' FPS';
      fpsAcc = 0; fpsFrames = 0;
    }
    requestAnimationFrame(frame);
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

  document.getElementById('go').addEventListener('click', function () {
    audioInit();
    lobby.on = false;
    document.querySelector('.hud').style.display = 'block';
    document.getElementById('start').style.display = 'none';
    if (!running) { running = true; clock.start(); frame(); }
  });

  buildWorld();
  wireShop();
  applyGunSkin();
  resize();
  /* the start screen shows the character standing on a slowly turning camera */
  player.obj.position.set(player.x, 0, player.z);
  var lobby = { on: true, a: 0.6 };
  function lobbyFrame() {
    if (!lobby.on) return;
    lobby.a += 0.0045;
    var r = 4.6;
    camera.position.set(player.x + Math.sin(lobby.a) * r, 1.5, player.z + Math.cos(lobby.a) * r);
    camera.lookAt(player.x, 1.5, player.z);
    player.obj.rotation.y = lobby.a + Math.PI;
    if (player.obj.userData && player.obj.userData.legL) {
      player.obj.userData.legL.rotation.x = Math.sin(lobby.a * 2) * 0.03;
      player.obj.userData.legR.rotation.x = -Math.sin(lobby.a * 2) * 0.03;
    }
    renderer.render(scene, camera);
    requestAnimationFrame(lobbyFrame);
  }
  lobbyFrame();

  /* tiny hook for automated testing */
  window.JR3 = {
    scene: scene, camera: camera, player: player, colliders: colliders,
    start: function () { document.getElementById('go').click(); },
    look: function (yaw, pitch) { camYaw = yaw; if (pitch != null) camPitch = pitch; },
    move: function (x, y) { joy.x = x; joy.y = y; },
    pos: function () { return { x: player.x, z: player.z, yaw: player.yaw }; },
    warp: function (x, z) { player.x = x; player.z = z; },
    state: function () { return { hp: hp, alive: aliveBots(), kills: kills, over: matchOver, ammo: ammo.mag }; },
    bots: function () { return bots.map(function (b) { return { x: b.x, z: b.z, hp: b.hp, alive: b.alive }; }); },
    shoot: function () { playerShoot(); },
    auto: function (on) { firing = !!on; },
    inspect: function (on) { inspecting = !!on; },
    zone: function () { return { r: zone.r, target: zone.target, phase: zone.phase }; },
    save: function () { return { coins: SAVE.coins, owned: SAVE.owned.slice(), equipped: SAVE.equipped }; },
    buy: function (id) {
      var item = null, tab = 'gun';
      for (var i = 0; i < GUN_SKINS.length; i++) if (GUN_SKINS[i].id === id) item = GUN_SKINS[i];
      for (var j = 0; j < CHAR_SKINS3.length; j++) if (CHAR_SKINS3[j].id === id) { item = CHAR_SKINS3[j]; tab = 'char'; }
      if (!item) return false;
      if (SAVE.owned.indexOf(id) < 0) {
        if (SAVE.coins < item.price) return false;
        SAVE.coins -= item.price; SAVE.owned.push(id);
      }
      SAVE.equipped[tab] = id;
      coins = SAVE.coins; saveNow();
      if (tab === 'char') applyCharSkin(); else applyGunSkin();
      updateShopBalance();
      return true;
    },
    audio: function () { return { ready: !!AC, state: AC ? AC.state : 'none', muted: muted }; },
    loot: function () { return loots.map(function (l) { return { x: l.x, z: l.z, type: l.type }; }); },
    vehicle: function () { return { driving: buggy.driving, x: buggy.x, z: buggy.z, speed: buggy.speed, yaw: buggy.yaw }; },
    toggleVehicle: function () { toggleVehicle(); },
    warpBuggy: function (x, z) { buggy.x = x; buggy.z = z; buggy.obj.position.set(x, 0, z); },
    vehicles: function () { return vehicles.map(function (v) { return { x: v.x, z: v.z, driving: v.driving }; }); },
    reload: function () { startReload(); },
    hurt: function (n) { hurtPlayer(n); },
    killAll: function () { bots.forEach(function (b) { if (b.alive) killBot(b); }); },
    aimBot: function (i) {
      var b = bots[i]; if (!b) return null;
      camYaw = Math.atan2(b.x - player.x, b.z - player.z);
      return { x: b.x, z: b.z };
    },
    put: function (i, x, z) { var b = bots[i]; if (b) { b.x = x; b.z = z; b.obj.position.set(x, 0, z); } }
  };
})();
