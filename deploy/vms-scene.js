(function () {
  'use strict';
  var THREE = window.THREE;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  // map value from [inA,inB] to [outA,outB], clamped
  function mapRange(v, inA, inB, outA, outB) {
    var t = clamp((v - inA) / (inB - inA), 0, 1);
    return lerp(outA, outB, smooth(t));
  }
  function lerpColor(c1, c2, t, out) {
    out = out || new THREE.Color();
    return out.copy(c1).lerp(c2, clamp(t, 0, 1));
  }

  // piecewise-linear path: keys = [{t, x, y, z}], returns {x,y,z}
  function pathAt(keys, t) {
    t = clamp(t, 0, 1);
    if (t <= keys[0].t) return keys[0];
    for (var i = 0; i < keys.length - 1; i++) {
      var a = keys[i], b = keys[i + 1];
      if (t >= a.t && t <= b.t) {
        var lt = smooth((t - a.t) / (b.t - a.t || 1));
        return { x: lerp(a.x, b.x, lt), y: lerp(a.y, b.y, lt), z: lerp(a.z, b.z, lt) };
      }
    }
    return keys[keys.length - 1];
  }

  function makeDustTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var ctx = c.getContext('2d');
    var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(220,210,195,0.55)');
    g.addColorStop(1, 'rgba(220,210,195,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function makeDamagedFloorTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#7a6a52'; ctx.fillRect(0, 0, 256, 256);
    // worn planks
    for (var i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(70,58,42,0.35)' : 'rgba(100,86,64,0.3)';
      ctx.fillRect(0, i * 32, 256, 30);
    }
    // big broken hole exposing dark subfloor, jagged edges
    ctx.fillStyle = '#241d14';
    ctx.beginPath();
    ctx.moveTo(90, 80); ctx.lineTo(150, 70); ctx.lineTo(175, 105); ctx.lineTo(160, 150);
    ctx.lineTo(120, 165); ctx.lineTo(85, 135); ctx.lineTo(78, 100); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2f20';
    ctx.beginPath();
    ctx.moveTo(100, 92); ctx.lineTo(140, 85); ctx.lineTo(155, 110); ctx.lineTo(142, 138);
    ctx.lineTo(112, 148); ctx.lineTo(95, 118); ctx.closePath();
    ctx.fill();
    // heavy cracks radiating from the hole
    ctx.strokeStyle = 'rgba(20,15,10,0.85)';
    ctx.lineWidth = 4;
    var crackTargets = [[20, 30], [230, 40], [30, 220], [230, 230], [128, 10], [10, 128], [246, 128], [128, 246]];
    crackTargets.forEach(function (t) {
      ctx.beginPath(); ctx.moveTo(128, 118);
      var mx0 = (128 + t[0]) / 2 + (Math.random() - 0.5) * 20, my0 = (118 + t[1]) / 2 + (Math.random() - 0.5) * 20;
      ctx.quadraticCurveTo(mx0, my0, t[0], t[1]);
      ctx.stroke();
    });
    // scuffs & scratches
    ctx.strokeStyle = 'rgba(35,28,20,0.5)';
    ctx.lineWidth = 2;
    for (var k = 0; k < 14; k++) {
      ctx.beginPath();
      var sx = Math.random() * 256, sy = Math.random() * 256;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 70, sy + (Math.random() - 0.5) * 70);
      ctx.stroke();
    }
    for (var s = 0; s < 10; s++) {
      ctx.fillStyle = 'rgba(20,16,12,0.25)';
      ctx.beginPath(); ctx.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 14, 6 + Math.random() * 8, Math.random() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1);
    return tex;
  }

  function makeNewFloorTexture(tone) {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var ctx = c.getContext('2d');
    var base = tone || '#d9b57e';
    ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
    // straight parquet planks with visible grain — clearly reads as real wood flooring
    var plankH = 32;
    for (var row = 0; row < 8; row++) {
      var y0 = row * plankH;
      var shade = (row % 2 === 0) ? 1 : 0.93;
      ctx.fillStyle = shadeColor(base, shade);
      ctx.fillRect(0, y0, 256, plankH - 2);
      ctx.fillStyle = 'rgba(60,40,20,0.35)';
      ctx.fillRect(0, y0 + plankH - 2, 256, 2);
      // plank seams (offset brick pattern) + wood grain lines
      var offset = (row % 2 === 0) ? 0 : 42;
      for (var seam = -offset; seam < 256; seam += 84) {
        ctx.fillStyle = 'rgba(60,40,20,0.3)';
        ctx.fillRect(seam, y0, 2, plankH - 2);
      }
      ctx.strokeStyle = 'rgba(90,62,32,0.18)';
      ctx.lineWidth = 1;
      for (var g = 0; g < 4; g++) {
        ctx.beginPath();
        var gy = y0 + 6 + g * 6 + Math.random() * 2;
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(64, gy + 3, 192, gy - 3, 256, gy);
        ctx.stroke();
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    return tex;
  }

  function shadeColor(hex, factor) {
    var n = parseInt(hex.replace('#', ''), 16);
    var r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
    var g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
    var b = Math.min(255, Math.round((n & 255) * factor));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function makeDamagedTileTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#9aa39a'; ctx.fillRect(0, 0, 256, 256);
    var tile = 42;
    for (var y = 0; y < 256; y += tile) {
      for (var x = 0; x < 256; x += tile) {
        ctx.fillStyle = Math.random() > 0.8 ? '#7d8a80' : '#a9b3aa';
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    // mildew/mold stains
    for (var m0 = 0; m0 < 10; m0++) {
      ctx.fillStyle = 'rgba(70,90,50,0.35)';
      ctx.beginPath(); ctx.ellipse(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 16, 8 + Math.random() * 10, Math.random() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    // dark waterlogged patch (where the leak has been pooling)
    var grd = ctx.createRadialGradient(150, 150, 10, 150, 150, 90);
    grd.addColorStop(0, 'rgba(40,70,85,0.55)'); grd.addColorStop(1, 'rgba(40,70,85,0)');
    ctx.fillStyle = grd; ctx.fillRect(60, 60, 180, 180);
    // cracked/missing tiles
    ctx.strokeStyle = 'rgba(20,20,18,0.7)'; ctx.lineWidth = 3;
    for (var k = 0; k < 8; k++) {
      ctx.beginPath();
      var sx = Math.random() * 256, sy = Math.random() * 256;
      ctx.moveTo(sx, sy); ctx.lineTo(sx + (Math.random() - 0.5) * 60, sy + (Math.random() - 0.5) * 60);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a4e46';
    ctx.fillRect(170, 40, tile - 6, tile - 6);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1);
    return tex;
  }

  function makeCleanTileTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#eef3f2'; ctx.fillRect(0, 0, 256, 256);
    var tile = 42;
    ctx.strokeStyle = 'rgba(180,195,192,0.9)'; ctx.lineWidth = 2;
    for (var y = 0; y <= 256; y += tile) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
    for (var x = 0; x <= 256; x += tile) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1);
    return tex;
  }

  function makeWornFloorTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#5f5346'; ctx.fillRect(0, 0, 256, 256);
    for (var row = 0; row < 8; row++) {
      ctx.fillStyle = row % 2 === 0 ? 'rgba(45,38,28,0.4)' : 'rgba(70,60,46,0.35)';
      ctx.fillRect(0, row * 32, 256, 30);
    }
    ctx.strokeStyle = 'rgba(20,16,10,0.6)'; ctx.lineWidth = 3;
    for (var k = 0; k < 10; k++) {
      ctx.beginPath();
      var sx = Math.random() * 256, sy = Math.random() * 256;
      ctx.moveTo(sx, sy); ctx.lineTo(sx + (Math.random() - 0.5) * 80, sy + (Math.random() - 0.5) * 80);
      ctx.stroke();
    }
    for (var s = 0; s < 12; s++) {
      ctx.fillStyle = 'rgba(15,12,8,0.3)';
      ctx.beginPath(); ctx.ellipse(Math.random() * 256, Math.random() * 256, 8 + Math.random() * 12, 5 + Math.random() * 8, Math.random() * Math.PI, 0, Math.PI * 2); ctx.fill();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    return tex;
  }

  function VMSScene(canvas) {
    this.canvas = canvas;
    this.progress = 0;
    this.mouse = { x: 0, y: 0 };
    this._raf = null;
    this._init();
  }

  VMSScene.prototype._init = function () {
    var self = this;
    var W = canvas0Size(this.canvas);
    var isMobile = window.innerWidth < 780;
    this.isMobile = isMobile;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !isMobile, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
    this.renderer.shadowMap.enabled = !isMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = null;

    this.camera = new THREE.PerspectiveCamera(30, W.w / W.h, 1, 100);
    this.camBase = new THREE.Vector3(13, 15.5, 13.5);
    this.camEnd = new THREE.Vector3(21, 25, 22.5);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(0, 0, 0);

    // lights
    this.hemi = new THREE.HemisphereLight(0xf7f5ee, 0x6b6a5e, 0.75);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff4e0, 1.15);
    this.sun.position.set(9, 16, 6);
    this.sun.castShadow = !isMobile;
    this.sun.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
    this.sun.shadow.camera.left = -16; this.sun.shadow.camera.right = 16;
    this.sun.shadow.camera.top = 16; this.sun.shadow.camera.bottom = -16;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 50;
    this.sun.shadow.bias = -0.002;
    this.scene.add(this.sun);
    this.sunColorA = new THREE.Color(0xfff4e0);
    this.sunColorB = new THREE.Color(0xffdca8);

    // base ground (lush green) beneath everything
    var groundMat = new THREE.MeshStandardMaterial({ color: 0x5a8a42, roughness: 1 });
    var ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), groundMat);
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; ground.receiveShadow = true;
    this.scene.add(ground);

    // road strip (left side)
    var roadMat = new THREE.MeshStandardMaterial({ color: 0xb9b6ac, roughness: 0.95 });
    var road = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 20), roadMat);
    road.rotation.x = -Math.PI / 2; road.position.set(-9.3, 0.0, 0); road.receiveShadow = true;
    this.scene.add(road);
    // lane dashes
    var dashMat = new THREE.MeshBasicMaterial({ color: 0xf1efe6 });
    for (var i = -8; i <= 8; i += 2) {
      var dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.9), dashMat);
      dash.rotation.x = -Math.PI / 2; dash.position.set(-9.3, 0.01, i);
      this.scene.add(dash);
    }
    // driveway connecting road to house
    var drive = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.4), roadMat.clone());
    drive.rotation.x = -Math.PI / 2; drive.position.set(-5.1, 0.0, 3.6); drive.receiveShadow = true;
    this.scene.add(drive);

    // ---- grass grid (boustrophedon-mowable) ----
    this.houseBounds = { x0: -2.6, x1: 6.2, z0: -3.4, z1: 3.6 };
    var gb = { x0: -6.6, x1: 11.2, z0: -7.2, z1: 7.2 };
    var cols = 15, rows = 11;
    var cw = (gb.x1 - gb.x0) / cols, ch = (gb.z1 - gb.z0) / rows;
    var positions = [], colors = [], tileMeta = [];
    this.grassRaw = new THREE.Color(0x6fa04a);
    this.grassRaw2 = new THREE.Color(0x639240);
    this.grassMown = new THREE.Color(0x7fae55);
    this.grassMown2 = new THREE.Color(0x8fbb5f);
    var hcxEarly = (this.houseBounds.x0 + this.houseBounds.x1) / 2, hczEarly = (this.houseBounds.z0 + this.houseBounds.z1) / 2;
    var sweepStartAngle = Math.atan2(3.8 - hczEarly, -6.0 - hcxEarly);
    this.houseCenter = { x: hcxEarly, z: hczEarly };
    this.sweepStartAngle = sweepStartAngle;
    var order = [];
    for (var r = 0; r < rows; r++) {
      for (var c2 = 0; c2 < cols; c2++) {
        var tcx0 = gb.x0 + c2 * cw + cw / 2, tcz0 = gb.z0 + r * ch + ch / 2;
        var ang = Math.atan2(tcz0 - hczEarly, tcx0 - hcxEarly);
        var sweepFrac = ((sweepStartAngle - ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
        order.push({ r: r, c: c2, sweep: sweepFrac });
      }
    }
    order.sort(function (a, b) { return a.sweep - b.sweep; });
    this._tileIndexOf = {};
    var tileIdx = 0;
    this._orderedTiles = [];
    for (var oi = 0; oi < order.length; oi++) {
      var rr = order[oi].r, cc = order[oi].c;
      var cx = gb.x0 + cc * cw + cw / 2, cz = gb.z0 + rr * ch + ch / 2;
      var inHouse = cx > this.houseBounds.x0 - 0.3 && cx < this.houseBounds.x1 + 0.3 && cz > this.houseBounds.z0 - 0.3 && cz < this.houseBounds.z1 + 0.3;
      var inDrive = cx > -7.6 && cx < -2.6 && cz > 1.6 && cz < 5.6;
      if (inHouse || inDrive) continue;
      var vi = positions.length / 3;
      var x0 = gb.x0 + cc * cw, x1 = x0 + cw * 0.92, z0 = gb.z0 + rr * ch, z1 = z0 + ch * 0.92;
      positions.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z0, x1, 0, z1, x0, 0, z1);
      var baseCol = ((rr + cc) % 2 === 0) ? this.grassRaw : this.grassRaw2;
      for (var vv = 0; vv < 6; vv++) colors.push(baseCol.r, baseCol.g, baseCol.b);
      tileMeta.push({ vi: vi, r: rr, c: cc });
      this._orderedTiles.push(tileIdx);
      tileIdx++;
    }
    this.tileMeta = tileMeta;
    var grassGeo = new THREE.BufferGeometry();
    grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    grassGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    grassGeo.computeVertexNormals();
    var grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.grassMesh = new THREE.Mesh(grassGeo, grassMat);
    this.grassMesh.position.y = 0.005;
    this.grassMesh.receiveShadow = true;
    this.scene.add(this.grassMesh);
    this.grassColorAttr = grassGeo.getAttribute('color');
    this.totalTiles = tileMeta.length;

    // path centers (world coords) in mow order, for mower motion
    this.tileCenters = tileMeta.map(function (m) {
      return { x: gb.x0 + m.c * cw + cw / 2, z: gb.z0 + m.r * ch + ch / 2 };
    });

    // perimeter "tour" the mower makes right after coming off the truck, before settling into the grid pattern
    this.mowerLoopKeys = [
      { t: 0.0, x: -6.0, y: 0, z: 3.8 },
      { t: 0.12, x: this.houseBounds.x0 - 1.0, y: 0, z: this.houseBounds.z1 + 1.0 },
      { t: 0.4, x: this.houseBounds.x1 + 1.0, y: 0, z: this.houseBounds.z1 + 1.0 },
      { t: 0.62, x: this.houseBounds.x1 + 1.0, y: 0, z: this.houseBounds.z0 - 1.0 },
      { t: 0.85, x: this.houseBounds.x0 - 1.0, y: 0, z: this.houseBounds.z0 - 1.0 },
      { t: 1.0, x: this.houseBounds.x0 - 1.0, y: 0, z: this.houseBounds.z1 + 1.0 }
    ];
    this._mowerSmooth = { x: -6.0, z: 3.8, heading: 0 };

    // ---- house ----
    var hb = this.houseBounds;
    var hw = hb.x1 - hb.x0, hd = hb.z1 - hb.z0, hcx = (hb.x0 + hb.x1) / 2, hcz = (hb.z0 + hb.z1) / 2;
    this.houseGroup = new THREE.Group();
    this.houseGroup.position.set(hcx, 0, hcz);
    this.scene.add(this.houseGroup);

    var wallMat = new THREE.MeshStandardMaterial({ color: 0xf3f1e9, roughness: 0.85, transparent: true, opacity: 1 });
    var walls = new THREE.Mesh(new THREE.BoxGeometry(hw, 2.6, hd), wallMat);
    walls.position.y = 1.3; walls.castShadow = true; walls.receiveShadow = true;
    this.houseGroup.add(walls);
    this.wallMat = wallMat;

    var roofMat = new THREE.MeshStandardMaterial({ color: 0x3a4750, roughness: 0.65, side: THREE.DoubleSide, transparent: true, opacity: 1 });
    var roofHeight = 1.55, overhang = 1.14;
    var rw = hw * overhang, rd = hd * overhang;
    var roofGeo = new THREE.BufferGeometry();
    var rp = [
      -rw / 2, 0, -rd / 2,  rw / 2, 0, -rd / 2,  rw / 2, 0, rd / 2,  -rw / 2, 0, rd / 2, // base corners 0-3
      0, roofHeight, 0 // apex 4
    ];
    var ri = [
      0, 1, 4,
      1, 2, 4,
      2, 3, 4,
      3, 0, 4
    ];
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
    roofGeo.setIndex(ri);
    roofGeo.computeVertexNormals();
    var roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 2.6;
    roof.castShadow = true;
    this.houseGroup.add(roof);
    this.roofMat = roofMat;

    // gable trim (small fascia box at eave line for a finished edge)
    var fasciaMat = new THREE.MeshStandardMaterial({ color: 0xe9e5d6, roughness: 0.8, transparent: true, opacity: 1 });
    var fascia = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.1, rd), fasciaMat);
    fascia.position.y = 2.6;
    this.houseGroup.add(fascia);
    this.fasciaMat = fasciaMat;

    // permanent footprint outline — always visible so the house boundary reads clearly even when walls fade out
    var outlineMat = new THREE.LineBasicMaterial({ color: 0x2b2d2a, linewidth: 2 });
    var outlinePts = [
      new THREE.Vector3(-hw / 2, 0.02, -hd / 2), new THREE.Vector3(hw / 2, 0.02, -hd / 2),
      new THREE.Vector3(hw / 2, 0.02, hd / 2), new THREE.Vector3(-hw / 2, 0.02, hd / 2),
      new THREE.Vector3(-hw / 2, 0.02, -hd / 2)
    ];
    var outlineGeo = new THREE.BufferGeometry().setFromPoints(outlinePts);
    this.houseGroup.add(new THREE.Line(outlineGeo, outlineMat));

    // interior floor zones — kitchen gets a real before/after floor swap (damaged -> new plank pattern)
    var damagedTex = makeDamagedFloorTexture();
    var newFloorTex = makeNewFloorTexture();
    var kw = hw * 0.42, kd = hd * 0.42, kx = hb.x0 + hw * 0.24, kz = hb.z0 + hd * 0.26;
    this.kitchenBefore = new THREE.Mesh(new THREE.PlaneGeometry(kw, kd), new THREE.MeshStandardMaterial({ map: damagedTex, roughness: 0.95, transparent: true, opacity: 1 }));
    this.kitchenBefore.rotation.x = -Math.PI / 2; this.kitchenBefore.position.set(kx, 0.03, kz); this.kitchenBefore.receiveShadow = true;
    this.kitchenAfter = new THREE.Mesh(new THREE.PlaneGeometry(kw, kd), new THREE.MeshStandardMaterial({ map: newFloorTex, roughness: 0.55, transparent: true, opacity: 0 }));
    this.kitchenAfter.rotation.x = -Math.PI / 2; this.kitchenAfter.position.set(kx, 0.033, kz); this.kitchenAfter.receiveShadow = true;
    this.scene.add(this.kitchenBefore, this.kitchenAfter);

    // literal broken plank sticking up out of the kitchen floor (very visible "before" damage)
    var brokenPlankMat = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 0.95 });
    this.brokenPlank = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.22), brokenPlankMat);
    this.brokenPlank.position.set(kx - kw * 0.08, 0.09, kz + kd * 0.02);
    this.brokenPlank.rotation.z = 0.35; this.brokenPlank.rotation.y = 0.2;
    this.brokenPlank.castShadow = true;
    var holeShadowMat = new THREE.MeshStandardMaterial({ color: 0x1c150e, roughness: 1, transparent: true, opacity: 1 });
    this.floorHole = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), holeShadowMat);
    this.floorHole.rotation.x = -Math.PI / 2; this.floorHole.position.set(kx, 0.028, kz);
    this.scene.add(this.brokenPlank, this.floorHole);

    function texRoom(w, d, x, z, beforeTex, afterTex, beforeRough, afterRough) {
      var before = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: beforeTex, roughness: beforeRough, transparent: true, opacity: 1 }));
      before.rotation.x = -Math.PI / 2; before.position.set(x, 0.03, z); before.receiveShadow = true;
      var after = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: afterTex, roughness: afterRough, transparent: true, opacity: 0 }));
      after.rotation.x = -Math.PI / 2; after.position.set(x, 0.033, z); after.receiveShadow = true;
      return { before: before, after: after };
    }
    var bw = hw * 0.3, bd = hd * 0.42, bx = hb.x0 + hw * 0.72, bz = hb.z0 + hd * 0.26;
    var bathroomPair = texRoom(bw, bd, bx, bz, makeDamagedTileTexture(), makeCleanTileTexture(), 0.85, 0.35);
    this.bathroomBefore = bathroomPair.before; this.bathroomAfter = bathroomPair.after;
    var sw = hw * 0.72, sd = hd * 0.42, sx = hb.x0 + hw * 0.4, sz = hb.z0 + hd * 0.72;
    var salonPair = texRoom(sw, sd, sx, sz, makeWornFloorTexture(), makeNewFloorTexture('#c99a5b'), 0.9, 0.5);
    this.salonBefore = salonPair.before; this.salonAfter = salonPair.after;
    this.scene.add(this.bathroomBefore, this.bathroomAfter, this.salonBefore, this.salonAfter);

    // big flood covering most of the bathroom floor before the leak is fixed
    var floodGeo = new THREE.PlaneGeometry(bw * 0.92, bd * 0.85);
    var floodMat = new THREE.MeshStandardMaterial({ color: 0x4fa3d1, transparent: true, opacity: 0, roughness: 0.06, emissive: 0x1c5b78, emissiveIntensity: 0.3 });
    this.flood = new THREE.Mesh(floodGeo, floodMat);
    this.flood.rotation.x = -Math.PI / 2; this.flood.position.set(bx, 0.036, bz);
    this.scene.add(this.flood);

    // ---- furniture (fades/scales in as each room transforms) ----
    function box(w, h, d, color, x, y, z, rough) {
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: color, roughness: rough != null ? rough : 0.7 }));
      mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true;
      return mesh;
    }
    // kitchen: counter L + island + cabinets + stool (dirty/worn before -> clean after)
    this.kitchenFurniture = new THREE.Group();
    var kCabinet = box(hw * 0.4, 0.7, 0.3, 0x9c8f6a, hb.x0 + hw * 0.24, 0.9, hb.z0 + 0.16, 0.6);
    kCabinet.userData.before = new THREE.Color(0x9c8f6a); kCabinet.userData.after = new THREE.Color(0xe0dccf);
    this.kitchenFurniture.add(
      box(hw * 0.4, 0.5, 0.32, 0xffffff, hb.x0 + hw * 0.24, 0.25, hb.z0 + 0.24, 0.5),
      kCabinet,
      box(0.9, 0.48, 0.55, 0xe7e2d2, hb.x0 + hw * 0.26, 0.24, hb.z0 + hd * 0.32, 0.6),
      box(0.28, 0.14, 0.22, 0x35424a, hb.x0 + hw * 0.26, 0.5, hb.z0 + hd * 0.32, 0.4),
      box(0.3, 0.5, 0.3, 0xdd7a3a, hb.x0 + hw * 0.14, 0.25, hb.z0 + hd * 0.4, 0.55)
    );
    this.kitchenCabinet = kCabinet;
    this.scene.add(this.kitchenFurniture);

    // bathroom: tub + sink + toilet + mirror (grimy before -> white/clean after)
    this.bathroomFurniture = new THREE.Group();
    var bTub = box(0.85, 0.42, 0.5, 0x9aa3a0, hb.x0 + hw * 0.68, 0.21, hb.z0 + hd * 0.16, 0.6);
    bTub.userData.before = new THREE.Color(0x9aa3a0); bTub.userData.after = new THREE.Color(0xffffff);
    this.bathroomFurniture.add(
      bTub,
      box(0.42, 0.42, 0.3, 0xf1eee6, hb.x0 + hw * 0.84, 0.21, hb.z0 + hd * 0.36, 0.5),
      box(0.34, 0.08, 0.4, 0xf5f5f5, hb.x0 + hw * 0.84, 0.42, hb.z0 + hd * 0.36, 0.3),
      box(0.3, 0.36, 0.3, 0xffffff, hb.x0 + hw * 0.94, 0.18, hb.z0 + hd * 0.14, 0.35),
      box(0.3, 0.4, 0.03, 0xbfe2e8, hb.x0 + hw * 0.84, 0.6, hb.z0 + hd * 0.5, 0.15)
    );
    this.bathroomTub = bTub;
    this.scene.add(this.bathroomFurniture);

    // bathroom leak: broken faucet + dramatic water jet + splash droplets + puddle (visible before repair)
    this.faucetBefore = box(0.05, 0.22, 0.05, 0x8a5a3a, hb.x0 + hw * 0.84, 0.58, hb.z0 + hd * 0.38, 0.9);
    this.faucetBefore.rotation.z = 0.35;
    this.faucetAfter = box(0.045, 0.2, 0.045, 0xcfd6da, hb.x0 + hw * 0.84, 0.58, hb.z0 + hd * 0.38, 0.25);
    var jetGeo = new THREE.CylinderGeometry(0.028, 0.06, 0.42, 8);
    var jetMat = new THREE.MeshStandardMaterial({ color: 0x6fc6e8, transparent: true, opacity: 0.85, roughness: 0.1, emissive: 0x2a7fa0, emissiveIntensity: 0.35 });
    this.waterJet = new THREE.Mesh(jetGeo, jetMat);
    this.waterJet.position.set(hb.x0 + hw * 0.84, 0.4, hb.z0 + hd * 0.4);
    this.droplets = new THREE.Group();
    var dropMat = new THREE.MeshStandardMaterial({ color: 0xbfe9f7, transparent: true, opacity: 0.9, roughness: 0.05, emissive: 0x2a7fa0, emissiveIntensity: 0.3 });
    for (var dr = 0; dr < 6; dr++) {
      var drop = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), dropMat);
      drop.position.set(hb.x0 + hw * 0.84 + (Math.random() - 0.5) * 0.3, 0.12 + Math.random() * 0.2, hb.z0 + hd * 0.4 + (Math.random() - 0.5) * 0.3);
      drop.userData.phase = Math.random() * 10;
      this.droplets.add(drop);
    }
    this.scene.add(this.droplets);
    var puddleGeo = new THREE.CircleGeometry(0.5, 20);
    var puddleMat = new THREE.MeshStandardMaterial({ color: 0x5fb8dd, transparent: true, opacity: 0.7, roughness: 0.08, emissive: 0x1c5b78, emissiveIntensity: 0.25 });
    this.puddle = new THREE.Mesh(puddleGeo, puddleMat);
    this.puddle.rotation.x = -Math.PI / 2; this.puddle.position.set(hb.x0 + hw * 0.84, 0.045, hb.z0 + hd * 0.42);
    this.scene.add(this.faucetBefore, this.faucetAfter, this.waterJet, this.puddle);

    // salon: sofa + coffee table + rug + shelf (worn before -> fresh teal after)
    this.salonFurniture = new THREE.Group();
    var sSofa = box(1.5, 0.42, 0.55, 0x8a7c62, hb.x0 + hw * 0.28, 0.21, hb.z0 + hd * 0.62, 0.85);
    sSofa.userData.before = new THREE.Color(0x8a7c62); sSofa.userData.after = new THREE.Color(0x3f7267);
    this.salonFurniture.add(
      sSofa,
      box(0.6, 0.14, 0.6, 0x8a6a45, hb.x0 + hw * 0.44, 0.28, hb.z0 + hd * 0.78, 0.4),
      box(1.3, 0.42, 0.5, 0x8a7c62, hb.x0 + hw * 0.6, 0.21, hb.z0 + hd * 0.9, 0.85),
      box(1.1, 0.7, 0.25, 0x8a6a45, hb.x0 + hw * 0.15, 0.35, hb.z0 + hd * 0.6, 0.6)
    );
    this.salonSofa = sSofa;
    this.scene.add(this.salonFurniture);

    // ---- truck ----
    this.truck = new THREE.Group();
    var cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.3, 1.7), new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.4 }));
    cab.position.set(0.95, 0.85, 0); cab.castShadow = true;
    var body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 1.7), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 }));
    body.position.set(-0.9, 0.95, 0); body.castShadow = true;
    var stripe = new THREE.Mesh(new THREE.BoxGeometry(2.61, 0.28, 1.72), new THREE.MeshStandardMaterial({ color: 0x35d17a, roughness: 0.4 }));
    stripe.position.set(-0.9, 0.55, 0);
    var stripe2 = new THREE.Mesh(new THREE.BoxGeometry(2.61, 0.16, 1.72), new THREE.MeshStandardMaterial({ color: 0xff8f2e, roughness: 0.4 }));
    stripe2.position.set(-0.9, 0.35, 0);
    this.truck.add(cab, body, stripe, stripe2);
    // real VMS logo decal on both flanks
    var logoTex = new THREE.TextureLoader().load('assets/vms-logo.png');
    logoTex.colorSpace = THREE.SRGBColorSpace;
    var logoMat = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.5, transparent: true });
    var logoL = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), logoMat);
    logoL.position.set(-0.9, 1.0, 0.861); logoL.rotation.y = 0;
    var logoR = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), logoMat);
    logoR.position.set(-0.9, 1.0, -0.861); logoR.rotation.y = Math.PI;
    this.truck.add(logoL, logoR);
    var wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 14);
    var wheelMat = new THREE.MeshStandardMaterial({ color: 0x201f1c, roughness: 0.8 });
    [[0.9, 0.32, 0.85], [0.9, 0.32, -0.85], [-1.6, 0.32, 0.85], [-1.6, 0.32, -0.85]].forEach(function (p) {
      var wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.rotation.z = Math.PI / 2; wheel.position.set(p[0], p[1], p[2]); wheel.castShadow = true;
      self.truck.add(wheel);
    });
    this.truck.rotation.y = Math.PI / 2;
    this.scene.add(this.truck);
    this.truckKeys = [
      { t: 0.0, x: -9.3, y: 0, z: 11 },
      { t: 0.12, x: -9.3, y: 0, z: 3.8 },
      { t: 0.17, x: -6.0, y: 0, z: 3.8 },
      { t: 0.85, x: -6.0, y: 0, z: 3.8 },
      { t: 0.9, x: -9.3, y: 0, z: 3.8 },
      { t: 1.0, x: -9.3, y: 0, z: -11 }
    ];

    // ---- mower rig (mower + rider) ----
    this.mowerRig = new THREE.Group();
    var deck = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.9), new THREE.MeshStandardMaterial({ color: 0x4c8f3e, roughness: 0.55 }));
    deck.position.y = 0.3; deck.castShadow = true;
    var seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.34), new THREE.MeshStandardMaterial({ color: 0xf3c23a, roughness: 0.6 }));
    seat.position.set(0, 0.62, 0.15);
    var rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 4, 8), new THREE.MeshStandardMaterial({ color: 0x2c3a44, roughness: 0.7 }));
    rider.position.set(0, 1.02, 0.05); rider.castShadow = true;
    var riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), new THREE.MeshStandardMaterial({ color: 0xdcb08a, roughness: 0.8 }));
    riderHead.position.set(0, 1.34, 0.05);
    var mWheelGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12);
    [[-0.28, 0.2, 0.32], [0.28, 0.2, 0.32], [-0.24, 0.16, -0.32], [0.24, 0.16, -0.32]].forEach(function (p) {
      var w = new THREE.Mesh(mWheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2; w.position.set(p[0], p[1], p[2]);
      self.mowerRig.add(w);
    });
    this.mowerRig.add(deck, seat, rider, riderHead);
    this.scene.add(this.mowerRig);

    // ---- technician (moves between rooms and "works" on each) ----
    this.tech = new THREE.Group();
    var techBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 4, 8), new THREE.MeshStandardMaterial({ color: 0x35424a, roughness: 0.7 }));
    techBody.position.y = 0.55; techBody.castShadow = true;
    var techHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), new THREE.MeshStandardMaterial({ color: 0xdcb08a, roughness: 0.8 }));
    techHead.position.y = 1.02;
    var techArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.32, 4, 6), new THREE.MeshStandardMaterial({ color: 0x35424a, roughness: 0.7 }));
    techArm.position.set(0.18, 0.68, 0.08); techArm.rotation.z = -0.6;
    this.tech.add(techBody, techHead, techArm);
    this.techArm = techArm;
    this.techSpots = {
      kitchen: new THREE.Vector3(hb.x0 + hw * 0.14, 0, hb.z0 + hd * 0.42),
      bathroom: new THREE.Vector3(hb.x0 + hw * 0.72, 0, hb.z0 + hd * 0.42),
      salon: new THREE.Vector3(hb.x0 + hw * 0.44, 0, hb.z0 + hd * 0.9)
    };
    this.tech.position.copy(this.techSpots.kitchen);
    this.scene.add(this.tech);

    // ---- trees around the lot perimeter ----
    this.trees = new THREE.Group();
    var trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a34, roughness: 0.9 });
    var canopyMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c8a4a, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x6f9c56, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x517d43, roughness: 0.85 })
    ];
    function makeTree(scale, matIdx) {
      var g = new THREE.Group();
      var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.9, 7), trunkMat);
      trunk.position.y = 0.45; trunk.castShadow = true;
      var c1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), canopyMats[matIdx % canopyMats.length]);
      c1.position.y = 1.15; c1.castShadow = true;
      var c2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.44, 0), canopyMats[(matIdx + 1) % canopyMats.length]);
      c2.position.y = 1.62; c2.castShadow = true;
      g.add(trunk, c1, c2);
      g.scale.setScalar(scale);
      return g;
    }
    var treeSpots = [
      [-3.4, -6.4], [-1.0, -6.8], [2.4, -6.6], [5.6, -6.2], [8.6, -5.4],
      [9.6, -1.5], [9.8, 2.0], [9.2, 5.6], [6.0, 6.8], [2.2, 6.6], [-1.6, 6.4],
      [-4.6, 5.6], [-4.9, 0.4], [-4.6, -3.2]
    ];
    treeSpots.forEach(function (p, i) {
      if (isMobile && i % 2 === 1) return;
      var t = makeTree(0.85 + (i % 3) * 0.14, i);
      t.position.set(p[0], 0, p[1]);
      t.rotation.y = i * 1.7;
      self.trees.add(t);
    });
    this.scene.add(this.trees);

    // ---- streetlights along the road ----
    this.streetlights = new THREE.Group();
    var poleMat = new THREE.MeshStandardMaterial({ color: 0x2b2d2a, roughness: 0.6 });
    var lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2c4, emissive: 0xffdd88, emissiveIntensity: 0.9, roughness: 0.4 });
    function makeStreetlight() {
      var g = new THREE.Group();
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.4, 8), poleMat);
      pole.position.y = 1.2; pole.castShadow = true;
      var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 6), poleMat);
      arm.rotation.z = Math.PI / 2.4; arm.position.set(0.2, 2.35, 0);
      var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), lampMat);
      lamp.position.set(0.42, 2.5, 0);
      g.add(pole, arm, lamp);
      return g;
    }
    [-9.5, -5.5, -1.5, 2.5, 6.5].forEach(function (z, i) {
      var sl = makeStreetlight();
      sl.position.set(-11.6, 0, z);
      self.streetlights.add(sl);
    });
    this.scene.add(this.streetlights);

    // ---- tall grass tufts across the whole unmown lawn (dense — tidied as the mower passes) ----
    this.tufts = [];
    var tuftMat = new THREE.MeshStandardMaterial({ color: 0x74a352, roughness: 0.9 });
    var tuftMat2 = new THREE.MeshStandardMaterial({ color: 0x8ab463, roughness: 0.9 });
    var tuftGeo = new THREE.ConeGeometry(0.06, 0.4, 5);
    for (var ti = 0; ti < this.tileMeta.length; ti++) {
      var tm = this.tileMeta[ti];
      var tcx = gb.x0 + tm.c * cw + cw / 2, tcz = gb.z0 + tm.r * ch + ch / 2;
      var tuftGroup = new THREE.Group();
      var bladeCount = isMobile ? 3 : (5 + Math.floor(Math.random() * 3));
      for (var b0 = 0; b0 < bladeCount; b0++) {
        var blade = new THREE.Mesh(tuftGeo, (b0 % 2 === 0) ? tuftMat : tuftMat2);
        blade.position.set((Math.random() - 0.5) * cw * 0.7, 0.2, (Math.random() - 0.5) * ch * 0.7);
        blade.rotation.z = (Math.random() - 0.5) * 0.35;
        blade.rotation.x = (Math.random() - 0.5) * 0.2;
        blade.scale.setScalar(0.75 + Math.random() * 0.5);
        tuftGroup.add(blade);
      }
      tuftGroup.position.set(tcx, 0, tcz);
      tuftGroup.userData.tileIndex = ti;
      this.trees.add(tuftGroup);
      this.tufts.push(tuftGroup);
    }

    // ---- dust particles ----
    var dustGeo = new THREE.BufferGeometry();
    var dustN = 16, dustPos = new Float32Array(dustN * 3);
    for (var d0 = 0; d0 < dustN; d0++) { dustPos[d0 * 3] = 0; dustPos[d0 * 3 + 1] = 0.2 + Math.random() * 0.6; dustPos[d0 * 3 + 2] = 0; }
    dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(dustPos, 3));
    this.dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.9, map: makeDustTexture(), transparent: true, opacity: 0, depthWrite: false }));
    this.scene.add(this.dust);

    this._tmpV = new THREE.Vector3();
    this._tmpC = new THREE.Color();
    this._resizeToDisplay();
  };

  function canvas0Size(c) { var r = c.getBoundingClientRect(); return { w: Math.max(1, r.width), h: Math.max(1, r.height) }; }

  VMSScene.prototype._resizeToDisplay = function () {
    var W = canvas0Size(this.canvas);
    this.renderer.setSize(W.w, W.h, false);
    this.camera.aspect = W.w / W.h;
    this.camera.updateProjectionMatrix();
  };
  VMSScene.prototype.resize = function () { this._resizeToDisplay(); };

  VMSScene.prototype.setMouse = function (nx, ny) { this.mouse.x = nx; this.mouse.y = ny; };

  VMSScene.prototype.setProgress = function (p) { this.progress = clamp(p, 0, 1); };

  // stage windows
  var STAGES = { arrive: [0, 0.14], exterior: [0.14, 0.42], interior: [0.4, 0.68], global: [0.66, 0.82], depart: [0.8, 0.92], zoomout: [0.9, 1.0] };

  VMSScene.prototype._update = function () {
    var p = this.progress;

    // truck
    var tp = pathAt(this.truckKeys, p);
    this.truck.position.set(tp.x, tp.y, tp.z);

    // exterior mowing — grass turns green in exact sync with the mower's real angular position around the house
    var exT = mapRange(p, STAGES.exterior[0], STAGES.exterior[1], 0, 1);
    var loopPosForMow = pathAt(this.mowerLoopKeys, exT);
    var mowerAngleNow = Math.atan2(loopPosForMow.z - this.houseCenter.z, loopPosForMow.x - this.houseCenter.x);
    var sweepFracNow = ((this.sweepStartAngle - mowerAngleNow + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
    if (exT <= 0.001) sweepFracNow = 0;
    if (exT >= 0.999) sweepFracNow = 1;
    var mowCount = Math.floor(sweepFracNow * this.totalTiles);
    var partial = sweepFracNow * this.totalTiles - mowCount;
    var colArr = this.grassColorAttr.array;
    for (var i = 0; i < this.tileMeta.length; i++) {
      var meta = this.tileMeta[i];
      var mown = i < mowCount;
      var edge = (i === mowCount);
      var baseA = ((meta.r + meta.c) % 2 === 0) ? this.grassRaw : this.grassRaw2;
      var baseB = ((meta.r + meta.c) % 2 === 0) ? this.grassMown : this.grassMown2;
      var t = mown ? 1 : (edge ? partial : 0);
      lerpColor(baseA, baseB, t, this._tmpC);
      var vi = meta.vi;
      for (var vv = 0; vv < 6; vv++) {
        colArr[(vi + vv) * 3] = this._tmpC.r; colArr[(vi + vv) * 3 + 1] = this._tmpC.g; colArr[(vi + vv) * 3 + 2] = this._tmpC.b;
      }
    }
    this.grassColorAttr.needsUpdate = true;

    // mower position & visibility — a single fluid tour around the house perimeter mows the whole lawn
    var showMower = p > STAGES.arrive[1] - 0.02 && p < STAGES.depart[1] - 0.01;
    var loopPos = pathAt(this.mowerLoopKeys, exT);
    var mx = loopPos.x, mz = loopPos.z;
    if (p < STAGES.exterior[0]) { mx = -6.0; mz = 4.6; }
    if (p > STAGES.exterior[1]) { mx = this.mowerLoopKeys[this.mowerLoopKeys.length - 1].x; mz = this.mowerLoopKeys[this.mowerLoopKeys.length - 1].z; }
    var enterScale = mapRange(p, STAGES.arrive[1] - 0.03, STAGES.arrive[1] + 0.02, 0, 1) * mapRange(p, STAGES.depart[0] - 0.02, STAGES.depart[0] + 0.05, 1, 0);
    this.mowerRig.visible = showMower && enterScale > 0.02;
    // smooth-follow so the mower glides fluidly instead of snapping between waypoints
    var sm = this._mowerSmooth;
    var dx = mx - sm.x, dz = mz - sm.z;
    sm.x += dx * 0.22; sm.z += dz * 0.22;
    if (Math.abs(dx) > 0.002 || Math.abs(dz) > 0.002) {
      var targetHeading = Math.atan2(dx, dz);
      var hd = targetHeading - sm.heading;
      while (hd > Math.PI) hd -= Math.PI * 2; while (hd < -Math.PI) hd += Math.PI * 2;
      sm.heading += hd * 0.15;
    }
    this.mowerRig.position.set(sm.x, 0, sm.z);
    this.mowerRig.rotation.y = sm.heading;
    this.mowerRig.scale.setScalar(clamp(enterScale, 0, 1));
    this.mowerRig.position.y = Math.sin(p * 260) * 0.015;

    // tall grass tufts near the house — shrink away right as the mower reaches that tile
    for (var tu = 0; tu < this.tufts.length; tu++) {
      var tuft = this.tufts[tu];
      var mowed = tuft.userData.tileIndex < mowCount;
      var s = mowed ? 0 : 1;
      if (tuft.userData.tileIndex === mowCount) s = 1 - partial;
      tuft.scale.setScalar(clamp(s, 0, 1));
    }

    // interior reveal — roof fully disappears so the repair work inside is clearly visible
    var wallOpac = 1 - mapRange(p, STAGES.interior[0], STAGES.interior[0] + 0.12, 0, 0.82) + mapRange(p, STAGES.global[0], STAGES.global[1], 0, 0.18);
    this.wallMat.opacity = clamp(wallOpac, 0.18, 1);
    var roofOpac = 1 - mapRange(p, STAGES.interior[0] - 0.02, STAGES.interior[0] + 0.05, 0, 1) + mapRange(p, STAGES.global[0], STAGES.global[1], 0, 1);
    this.roofMat.opacity = clamp(roofOpac, 0, 1);
    this.fasciaMat.opacity = this.roofMat.opacity;
    var kT = mapRange(p, STAGES.interior[0] + 0.0, STAGES.interior[0] + 0.16, 0, 1);
    var bT = mapRange(p, STAGES.interior[0] + 0.1, STAGES.interior[0] + 0.24, 0, 1);
    var sT = mapRange(p, STAGES.interior[0] + 0.2, STAGES.interior[0] + 0.34, 0, 1);
    this.kitchenBefore.material.opacity = clamp(1 - kT, 0, 1);
    this.kitchenAfter.material.opacity = clamp(kT, 0, 1);
    var plankFixedT = mapRange(kT, 0.4, 0.7, 0, 1);
    this.brokenPlank.visible = plankFixedT < 0.98;
    this.brokenPlank.material.opacity = 1 - plankFixedT;
    this.brokenPlank.position.y = 0.09 + Math.sin(p * 50) * 0.01;
    this.floorHole.visible = plankFixedT < 0.98;
    this.floorHole.material.opacity = 1 - plankFixedT;
    this.bathroomBefore.material.opacity = clamp(1 - bT, 0, 1);
    this.bathroomAfter.material.opacity = clamp(bT, 0, 1);
    this.salonBefore.material.opacity = clamp(1 - sT, 0, 1);
    this.salonAfter.material.opacity = clamp(sT, 0, 1);
    // furniture is present from the start (the "before" state) and visibly cleans up as each room transforms
    this.kitchenFurniture.visible = true;
    this.bathroomFurniture.visible = true;
    this.salonFurniture.visible = true;
    lerpColor(this.kitchenCabinet.userData.before, this.kitchenCabinet.userData.after, kT, this._tmpC); this.kitchenCabinet.material.color.copy(this._tmpC);
    lerpColor(this.bathroomTub.userData.before, this.bathroomTub.userData.after, bT, this._tmpC); this.bathroomTub.material.color.copy(this._tmpC);
    lerpColor(this.salonSofa.userData.before, this.salonSofa.userData.after, sT, this._tmpC); this.salonSofa.material.color.copy(this._tmpC);

    // broken faucet leaking -> repaired, clean
    var fixedT = mapRange(bT, 0.45, 0.75, 0, 1);
    this.faucetBefore.visible = fixedT < 0.98;
    this.faucetBefore.material.opacity = 1 - fixedT;
    this.faucetAfter.visible = fixedT > 0.02;
    this.faucetAfter.scale.setScalar(clamp(fixedT, 0, 1));
    var leakOn = clamp(mapRange(bT, 0.05, 0.35, 0, 1) - fixedT, 0, 1);
    this.waterJet.visible = leakOn > 0.02;
    this.waterJet.scale.y = 1 + Math.sin(p * 400) * 0.08;
    this.waterJet.material.opacity = 0.65 * leakOn;
    this.puddle.visible = leakOn > 0.02;
    this.puddle.material.opacity = 0.7 * leakOn;
    this.puddle.scale.setScalar(0.6 + leakOn * 0.5 + Math.sin(p * 120) * 0.03 * leakOn);
    this.droplets.visible = leakOn > 0.02;
    this.droplets.children.forEach(function (drop, di) {
      var cyc = (p * 220 + drop.userData.phase) % 6.28;
      drop.position.y = 0.08 + Math.abs(Math.sin(cyc)) * 0.28;
      drop.material.opacity = 0.9 * leakOn;
    });
    this.flood.material.opacity = 0.72 * leakOn;
    this.flood.scale.setScalar(0.4 + leakOn * 0.6);

    // technician moves room to room and works (kneeling bob + arm motion)
    this.tech.visible = p > STAGES.interior[0] + 0.02 && p < STAGES.depart[0] + 0.03;
    var roomT = mapRange(p, STAGES.interior[0], STAGES.interior[1], 0, 1);
    var target = roomT < 0.4 ? this.techSpots.kitchen : (roomT < 0.75 ? this.techSpots.bathroom : this.techSpots.salon);
    this.tech.position.x = lerp(this.tech.position.x, target.x, 0.12);
    this.tech.position.z = lerp(this.tech.position.z, target.z, 0.12);
    var work = Math.sin(p * 90);
    this.tech.position.y = 0.06 + Math.abs(Math.sin(p * 55)) * 0.02;
    this.tech.rotation.x = Math.sin(p * 30) * 0.05;
    if (this.techArm) this.techArm.rotation.z = -0.6 + work * 0.35;

    // global warm light
    var warm = mapRange(p, STAGES.global[0], STAGES.global[1], 0, 1);
    lerpColor(this.sunColorA, this.sunColorB, warm, this._tmpC);
    this.sun.color.copy(this._tmpC);
    this.sun.intensity = lerp(1.15, 1.4, warm);
    this.hemi.intensity = lerp(0.75, 0.95, warm);

    // dust puffs (arrival + departure)
    var dustArrive = mapRange(p, STAGES.arrive[0], STAGES.arrive[1], 1, 0) * mapRange(p, STAGES.arrive[0], STAGES.arrive[0] + 0.02, 0, 1);
    var dustDepart = mapRange(p, STAGES.depart[0], STAGES.depart[1], 0, 1) * mapRange(p, STAGES.depart[1] - 0.02, STAGES.depart[1] + 0.03, 1, 0);
    var dustOpac = clamp(dustArrive + dustDepart, 0, 0.8);
    this.dust.material.opacity = dustOpac;
    this.dust.position.set(this.truck.position.x - 1.6, 0, this.truck.position.z);

    // camera
    var zoomT = mapRange(p, STAGES.zoomout[0], STAGES.zoomout[1], 0, 1);
    var interiorZoom = mapRange(p, STAGES.interior[0] - 0.02, STAGES.interior[0] + 0.08, 0, 1) * mapRange(p, STAGES.interior[1] - 0.03, STAGES.interior[1] + 0.04, 1, 0);
    this._tmpV.copy(this.camBase).lerp(this.camEnd, zoomT);
    this._tmpV.lerp(new THREE.Vector3(this.houseGroup.position.x + 6, 9.5, this.houseGroup.position.z + 6.5), interiorZoom * 0.55);
    var mxOff = this.mouse.x * 1.1, myOff = this.mouse.y * 0.7;
    this.camera.position.set(this._tmpV.x + mxOff, this._tmpV.y - myOff * 0.4, this._tmpV.z + myOff);
    this.camera.lookAt(this.houseGroup.position.x * interiorZoom * 0.3, lerp(0, 0.4, zoomT), this.houseGroup.position.z * interiorZoom * 0.3);
  };

  VMSScene.prototype.renderFrame = function () {
    this._update();
    this.renderer.render(this.scene, this.camera);
  };

  VMSScene.prototype.start = function () {
    var self = this;
    function loop() { self.renderFrame(); self._raf = requestAnimationFrame(loop); }
    loop();
  };

  VMSScene.prototype.dispose = function () {
    if (this._raf) cancelAnimationFrame(this._raf);
    this.renderer.dispose();
  };

  window.VMSScene = VMSScene;
})();
