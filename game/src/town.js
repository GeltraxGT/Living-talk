// Living Talk — town builder.
//
// Self-contained ES module. It imports NOTHING — the THREE object is passed
// in by the caller (game/index.html), so this file works with whatever Three
// version the page loads (import map: three@0.160.0).
//
//   import { createTown } from './src/town.js';
//   const town = createTown(THREE);
//   scene.add(town.group);
//
// Returns { group, colliders, spots, update }:
//   group     — THREE.Group holding the whole town (no sky / scene lighting)
//   colliders — [{x, z, hx, hz}] axis-aligned boxes, same shape as the
//               original single-file prototype
//   spots     — hangout spots; coordinates/names kept identical to the
//               prototype so the rest of the game keeps working
//   update    — (dt, t) => void; animates fountain water + lamp glow
//
// Layout (metres, town bounded to about -46..46 in x/z):
//   plaza centred on (0,0), fountain at (0,0), park lawn at (-12,8),
//   café corner building at (20,-18) with its terrace at (20,-12).
// Palette: warm, muted — brick, sage, slate blue, cream, terracotta.
// No purple, no neon, no glassmorphism.

export function createTown(THREE) {
  const group = new THREE.Group();
  const colliders = [];
  const lamps = []; // { mat, phase } — bulb materials pulsed by update()
  let water = null; // fountain water disc
  let topWater = null; // water disc in the fountain's top bowl
  let jet = null; // thin water column in the middle of the fountain

  // ---------------------------------------------------------------- materials
  const matCache = new Map();
  function mat(color, opts = {}) {
    const key = color + '|' + JSON.stringify(opts);
    if (!matCache.has(key)) {
      matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...opts }));
    }
    return matCache.get(key);
  }
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffe9a8, emissive: 0xffca66, emissiveIntensity: 0.55, roughness: 0.4,
  });
  const doorMat = mat(0x6b4a2a, { roughness: 0.8 });

  // ---------------------------------------------------------------- helpers
  function addCollider(x, z, hx, hz) {
    colliders.push({ x, z, hx, hz });
  }
  function mesh(geo, material, x, y, z, { cast = true, receive = true, collide = null } = {}) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = receive;
    group.add(m);
    if (collide) addCollider(x, z, collide.hx, collide.hz);
    return m;
  }
  function box(w, h, d, material, x, y, z, opts) {
    return mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, opts);
  }

  // ================================================================ ground
  // Procedural canvas texture: grass with speckle, warm-grey roads in a
  // simple grid (vertical at x = ±20, horizontal at z = 16 and z = -18),
  // centre dashes, and a curb ring where the plaza meets the grass.
  // Canvas mapping: canvas (0,0) is world (-50,-50); 1024 px = 100 m.
  function makeGroundTexture() {
    const S = 1024;
    const px = S / 100; // px per metre
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const c = cv.getContext('2d');
    const X = (wx) => (wx + 50) * px;
    const Z = (wz) => (wz + 50) * px;

    // grass base
    c.fillStyle = '#7fae6e';
    c.fillRect(0, 0, S, S);
    // speckle — patches of slightly lighter / darker green
    const greens = ['#6b9a5a', '#8fbf7d', '#79a868', '#86b573', '#749f63'];
    for (let i = 0; i < 5200; i++) {
      c.fillStyle = greens[(Math.random() * greens.length) | 0];
      c.globalAlpha = 0.10 + Math.random() * 0.12;
      const r = 1 + Math.random() * 3.5;
      c.beginPath();
      c.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;

    // roads — warm grey asphalt, drawn before the plaza curb ring
    const road = (x, z, w, d) => {
      c.fillStyle = '#9a917f';
      c.fillRect(X(x - w / 2), Z(z - d / 2), w * px, d * px);
      // edge lines
      c.strokeStyle = '#b5ac97';
      c.lineWidth = 0.25 * px;
      c.strokeRect(X(x - w / 2) + 0.3 * px, Z(z - d / 2) + 0.3 * px, (w - 0.6) * px, (d - 0.6) * px);
    };
    road(-20, 0, 5, 92);
    road(20, 0, 5, 92);
    road(0, 16, 92, 5);
    road(0, -18, 92, 5);
    // centre dashes
    c.fillStyle = '#e8e2cf';
    const dash = (vertical, fixed, from, to) => {
      for (let p = from; p < to; p += 4) {
        if (vertical) c.fillRect(X(fixed) - 0.15 * px, Z(p), 0.3 * px, 2 * px);
        else c.fillRect(X(p), Z(fixed) - 0.15 * px, 2 * px, 0.3 * px);
      }
    };
    dash(true, -20, -46, 46);
    dash(true, 20, -46, 46);
    dash(false, 16, -46, 46);
    dash(false, -18, -46, 46);

    // curb ring around the plaza (plaza plane sits just above the ground)
    c.strokeStyle = '#b8ad93';
    c.lineWidth = 0.6 * px;
    c.strokeRect(X(-13.2), Z(-13.2), 26.4 * px, 26.4 * px);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // Plaza paving texture: warm stone tiles + concentric rings around the
  // fountain at the centre. 512 px = 26 m; canvas centre is world (0,0).
  function makePlazaTexture() {
    const S = 512;
    const px = S / 26;
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const c = cv.getContext('2d');
    c.fillStyle = '#d8cfb8';
    c.fillRect(0, 0, S, S);
    // tile grid, 2 m tiles
    c.strokeStyle = '#c4b996';
    c.lineWidth = 1.5;
    for (let i = 0; i <= 13; i++) {
      const p = i * 2 * px;
      c.beginPath(); c.moveTo(p, 0); c.lineTo(p, S); c.stroke();
      c.beginPath(); c.moveTo(0, p); c.lineTo(S, p); c.stroke();
    }
    // rings around the fountain
    c.strokeStyle = '#c2b697';
    c.lineWidth = 3;
    for (const r of [4.2, 6.6, 9.2]) {
      c.beginPath();
      c.arc(S / 2, S / 2, r * px, 0, Math.PI * 2);
      c.stroke();
    }
    // speckle
    for (let i = 0; i < 900; i++) {
      c.fillStyle = Math.random() < 0.5 ? '#c9bfa4' : '#e2d9c2';
      c.globalAlpha = 0.25;
      c.fillRect(Math.random() * S, Math.random() * S, 2, 2);
    }
    c.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ map: makeGroundTexture(), roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 26),
    new THREE.MeshStandardMaterial({ map: makePlazaTexture(), roughness: 0.95 }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  group.add(plaza);

  // ================================================================ fountain
  // Stone basin + rim, water disc, centre column, top bowl with its own
  // water disc, and a thin jet column. Water + jet are animated in update().
  (function buildFountain() {
    const stone = mat(0x9aa5ad, { roughness: 0.7 });
    mesh(new THREE.CylinderGeometry(3, 3.4, 0.9, 24), stone, 0, 0.45, 0, { collide: { hx: 3.4, hz: 3.4 } });
    const rim = mesh(new THREE.TorusGeometry(3.15, 0.18, 10, 28), stone, 0, 0.92, 0);
    rim.rotation.x = Math.PI / 2;
    water = mesh(
      new THREE.CircleGeometry(2.7, 24),
      new THREE.MeshStandardMaterial({ color: 0x4aa8d8, roughness: 0.15, metalness: 0.1 }),
      0, 0.86, 0, { cast: false },
    );
    water.rotation.x = -Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.6, 12), stone, 0, 1.6, 0);
    mesh(new THREE.CylinderGeometry(0.95, 0.6, 0.3, 16), stone, 0, 2.5, 0);
    topWater = mesh(
      new THREE.CircleGeometry(0.78, 16),
      new THREE.MeshStandardMaterial({ color: 0x6fc0e8, roughness: 0.15, metalness: 0.1 }),
      0, 2.66, 0, { cast: false },
    );
    topWater.rotation.x = -Math.PI / 2;
    jet = mesh(
      new THREE.CylinderGeometry(0.09, 0.16, 0.9, 8),
      new THREE.MeshStandardMaterial({ color: 0x9fd8f2, roughness: 0.1, transparent: true, opacity: 0.85 }),
      0, 3.05, 0, { cast: false },
    );
  })();

  // ================================================================ buildings
  // Windows: warm emissive panes on the front/back faces plus the face
  // turned toward the plaza. Door: on the plaza-facing side.
  function addWindows(b, floors) {
    const { x, z, w, h, d } = b;
    const winGeo = new THREE.PlaneGeometry(0.9, 1.1);
    const place = (wx, wy, wz, ry) => {
      const win = new THREE.Mesh(winGeo, windowMat);
      win.position.set(wx, wy, wz);
      win.rotation.y = ry;
      group.add(win);
    };
    for (let fy = 1; fy < h - 0.5; fy += 2.2) {
      const wy = fy + 0.8;
      for (let fx = -w / 2 + 1.1; fx < w / 2 - 0.5; fx += 2) {
        place(x + fx, wy, z + d / 2 + 0.06, 0);
        place(x + fx, wy, z - d / 2 - 0.06, Math.PI);
      }
      // side face toward the plaza — only when that face is an x face;
      // when the plaza-facing face is a z face it is already covered by
      // the front/back loop above (adding it again would z-fight).
      if (Math.abs(x) < Math.abs(z)) continue;
      const side = x > 0 ? -1 : 1;
      for (let f = -d / 2 + 1.1; f < d / 2 - 0.5; f += 2) {
        place(x + side * (w / 2 + 0.06), wy, z + f, side > 0 ? Math.PI / 2 : -Math.PI / 2);
      }
    }
    void floors;
  }
  function addDoor(b) {
    const { x, z, w, d } = b;
    // door on the face toward the town centre
    if (Math.abs(x) >= Math.abs(z)) {
      const s = x > 0 ? -1 : 1;
      const door = box(0.18, 2.1, 1.2, doorMat, x + s * (w / 2 + 0.09), 1.05, z);
      door.rotation.y = 0;
    } else {
      const s = z > 0 ? -1 : 1;
      box(1.2, 2.1, 0.18, doorMat, x, 1.05, z + s * (d / 2 + 0.09));
    }
    // little step
    if (Math.abs(x) >= Math.abs(z)) {
      const s = x > 0 ? -1 : 1;
      box(0.7, 0.18, 1.6, mat(0xb8ad93), x + s * (w / 2 + 0.45), 0.09, z, { cast: false });
    } else {
      const s = z > 0 ? -1 : 1;
      box(1.6, 0.18, 0.7, mat(0xb8ad93), x, 0.09, z + s * (d / 2 + 0.45), { cast: false });
    }
  }
  function pitchedRoof(b, color) {
    // 4-sided cone = square pyramid; scale so the base overhangs slightly
    const roof = mesh(
      new THREE.ConeGeometry(1, 1, 4),
      mat(color, { roughness: 0.85 }),
      b.x, b.h + b.roofH / 2, b.z,
    );
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(b.w * 0.72, b.roofH, b.d * 0.72);
    // chimney on taller roofs
    if (b.h >= 9) {
      box(0.7, 1.4, 0.7, mat(0x8a5a44), b.x + b.w * 0.22, b.h + b.roofH * 0.55, b.z, { cast: true });
    }
  }
  function flatRoof(b, color) {
    box(b.w + 0.5, 0.35, b.d + 0.5, mat(color, { roughness: 0.85 }), b.x, b.h + 0.17, b.z);
    // low parapet lip + a roof box (AC / stair bulkhead) for silhouette
    box(b.w * 0.3, 0.9, b.d * 0.3, mat(0x8f8578), b.x + b.w * 0.18, b.h + 0.8, b.z - b.d * 0.15);
  }
  function building(b) {
    box(b.w, b.h, b.d, mat(b.color), b.x, b.h / 2, b.z, { collide: { hx: b.w / 2, hz: b.d / 2 } });
    if (b.roof === 'pitched') pitchedRoof(b, b.roofColor);
    else flatRoof(b, b.roofColor);
    addWindows(b);
    addDoor(b);
    return b;
  }

  const BUILDINGS = [
    { x: -20, z: -18, w: 10, h: 12, d: 9, color: 0xc96f4a, roof: 'pitched', roofColor: 0x8a4a3a, roofH: 3.2 }, // brick
    { x: -20, z: 16, w: 9, h: 8, d: 9, color: 0x4a7a96, roof: 'flat', roofColor: 0x3a5a70, roofH: 0 }, // slate blue
    { x: 20, z: -18, w: 11, h: 15, d: 9, color: 0xe8dcc0, roof: 'pitched', roofColor: 0xb0562f, roofH: 3.6, cafe: true }, // café, cream + terracotta
    { x: 20, z: 16, w: 9, h: 10, d: 9, color: 0x5a8a6a, roof: 'flat', roofColor: 0x46684f, roofH: 0 }, // sage
    { x: 0, z: -28, w: 14, h: 9, d: 8, color: 0xb8a24a, roof: 'pitched', roofColor: 0x7a5a3a, roofH: 2.8 }, // ochre
    { x: -32, z: 0, w: 8, h: 7, d: 10, color: 0x9e6a4a, roof: 'flat', roofColor: 0x6e4a34, roofH: 0 }, // russet
    { x: 32, z: 0, w: 8, h: 11, d: 10, color: 0x6a7a9e, roof: 'pitched', roofColor: 0x4a5568, roofH: 3.0 }, // dusty blue
    { x: -32, z: -24, w: 9, h: 9, d: 8, color: 0xd8c9a8, roof: 'pitched', roofColor: 0x96684a, roofH: 2.6 }, // cream cottage
  ];
  for (const b of BUILDINGS) building(b);

  // ================================================================ café terrace
  // Awning on the café's plaza-facing side + round tables with umbrellas
  // and chairs on a paved terrace patch south of the café.
  (function buildCafeTerrace() {
    const cafe = BUILDINGS[2];
    // terracotta awning, sloped, on the -x face (faces the plaza)
    const awning = box(0.15, 0.12, 7.5, mat(0xb0562f, { roughness: 0.8 }), cafe.x - cafe.w / 2 - 1.1, 3.4, cafe.z + 1);
    awning.rotation.z = 0.28;
    // terrace paving
    const terrace = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 8),
      new THREE.MeshStandardMaterial({ color: 0xcfc4a8, roughness: 0.95 }),
    );
    terrace.rotation.x = -Math.PI / 2;
    terrace.position.set(15.6, 0.03, -10.5);
    terrace.receiveShadow = true;
    group.add(terrace);

    const tableTop = mat(0x8a6f4a, { roughness: 0.7 });
    const umbrellaMat = mat(0xc96f4a, { roughness: 0.85 });
    const chairMat = mat(0x6b4a2a, { roughness: 0.8 });
    function cafeTable(x, z) {
      mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.75, 8), mat(0x5a4a3a), x, 0.38, z, { cast: false });
      mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.08, 16), tableTop, x, 0.8, z, { collide: { hx: 0.9, hz: 0.9 } });
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), mat(0x5a4a3a), x, 1.6, z, { cast: false });
      mesh(new THREE.ConeGeometry(1.15, 0.5, 12), umbrellaMat, x, 2.45, z);
      // two chairs
      for (const [dx, dz] of [[1.1, 0.3], [-1.1, -0.3]]) {
        box(0.5, 0.08, 0.5, chairMat, x + dx, 0.45, z + dz, { cast: false });
        box(0.5, 0.6, 0.08, chairMat, x + dx + Math.sign(dx) * 0.22, 0.75, z + dz, { cast: false });
      }
    }
    cafeTable(15.5, -10);
    cafeTable(15.8, -13);
    cafeTable(14.6, -7.2);
  })();

  // ================================================================ trees
  const trunkMat = mat(0x6b4a2a, { roughness: 1 });
  const pineMat = mat(0x2e7a4a, { roughness: 1 });
  const leafMat = mat(0x4a8a3a, { roughness: 1 });
  const leafMat2 = mat(0x6a9a4a, { roughness: 1 });
  function tree(x, z, kind = 'pine', s = 1) {
    mesh(new THREE.CylinderGeometry(0.28 * s, 0.4 * s, 2 * s, 8), trunkMat, x, 1 * s, z, {
      collide: { hx: 0.6 * s, hz: 0.6 * s },
    });
    if (kind === 'pine') {
      mesh(new THREE.ConeGeometry(1.8 * s, 3.2 * s, 8), pineMat, x, 3.2 * s, z);
      mesh(new THREE.ConeGeometry(1.3 * s, 2.4 * s, 8), pineMat, x, 4.8 * s, z);
    } else {
      mesh(new THREE.IcosahedronGeometry(1.9 * s, 0), s > 1 ? leafMat2 : leafMat, x, 3.6 * s, z);
      mesh(new THREE.IcosahedronGeometry(1.2 * s, 0), leafMat, x + 0.9 * s, 2.9 * s, z);
    }
  }
  // prototype positions, kept exactly
  const TREE_SPOTS = [
    [-12, -8, 'pine'], [12, -8, 'round'], [-12, 8, 'round'], [12, 8, 'pine'],
    [-8, -24, 'pine'], [8, 24, 'round'], [-28, -8, 'round'], [28, 8, 'pine'],
    // park extras around the Park spot (-12, 8)
    [-16.5, 5, 'round', 1.15], [-8.5, 11.5, 'pine', 1.1], [-15.5, 11.5, 'round', 0.95],
  ];
  for (const [x, z, kind, s] of TREE_SPOTS) tree(x, z, kind, s ?? 1);

  // ================================================================ park
  // Lawn ellipse straddling the plaza edge at the Park spot, with tiny
  // flowers and bushes. (Drawn as a mesh, not in the ground texture,
  // because the plaza plane covers part of this area.)
  (function buildPark() {
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(6, 28),
      new THREE.MeshStandardMaterial({ color: 0x6da05e, roughness: 1 }),
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.scale.set(1, 0.85, 1);
    lawn.position.set(-12, 0.03, 8);
    lawn.receiveShadow = true;
    group.add(lawn);
    // flowers: tiny stem + coloured head
    const petalColors = [0xe86a8a, 0xf2c14e, 0xffffff, 0xd84a6a];
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.5 + Math.random() * 4;
      const fx = -12 + Math.cos(a) * r;
      const fz = 8 + Math.sin(a) * r * 0.85;
      if (Math.hypot(fx + 12, fz - 8) > 5.4) continue;
      mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 5), mat(0x3a6a2a), fx, 0.18, fz, { cast: false });
      mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(petalColors[i % petalColors.length], { roughness: 0.6 }), fx, 0.4, fz, { cast: false });
    }
    // bushes
    const bushMat = mat(0x3a7a3a, { roughness: 1 });
    for (const [bx, bz, bs] of [[-17.5, 4.5, 1], [-7, 4.8, 0.8], [-17, 11.5, 0.9], [-7.5, 12, 0.75]]) {
      const bush = mesh(new THREE.SphereGeometry(0.9 * bs, 10, 8), bushMat, bx, 0.55 * bs, bz, {
        collide: { hx: 0.8 * bs, hz: 0.8 * bs },
      });
      bush.scale.y = 0.7;
    }
  })();

  // ================================================================ benches
  const benchWood = mat(0x8a6f4a, { roughness: 0.8 });
  const benchIron = mat(0x4a4a4a, { roughness: 0.6, metalness: 0.4 });
  function bench(x, z, ry) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.6), benchWood);
    seat.position.y = 0.5; seat.castShadow = true; seat.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.1), benchWood);
    back.position.set(0, 0.85, -0.28); back.rotation.x = -0.15; back.castShadow = true;
    g.add(seat, back);
    for (const s of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.55), benchIron);
      leg.position.set(s, 0.25, 0); leg.castShadow = true;
      g.add(leg);
    }
    group.add(g);
    addCollider(x, z, 1.15, 0.45);
  }
  bench(5.8, 3.5, Math.PI * 0.75); // facing the fountain
  bench(-5.8, -3.5, -Math.PI * 0.25);
  bench(3.5, -5.8, Math.PI * 0.25);
  bench(-14, 5.2, Math.PI * 0.5); // park
  bench(-10, 11, -Math.PI * 0.5); // park

  // ================================================================ lamps
  function lamp(x, z, phase) {
    mesh(new THREE.CylinderGeometry(0.09, 0.13, 3.1, 8), mat(0x3a3a3a, { roughness: 0.6, metalness: 0.5 }), x, 1.55, z, {
      collide: { hx: 0.25, hz: 0.25 },
    });
    mesh(new THREE.ConeGeometry(0.42, 0.35, 8), mat(0x3a3a3a, { roughness: 0.6, metalness: 0.5 }), x, 3.3, z);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe9a8, emissive: 0xffd98a, emissiveIntensity: 1.0, roughness: 0.3,
    });
    mesh(new THREE.SphereGeometry(0.22, 10, 8), bulbMat, x, 3.05, z, { cast: false });
    lamps.push({ mat: bulbMat, phase });
  }
  lamp(9, 9, 0);
  lamp(-9, 9, 1.1);
  lamp(9, -9, 2.2);
  lamp(-9, -9, 3.3);
  lamp(-6, 8, 4.4); // park edge
  lamp(-18, 8, 5.5); // park edge

  // ================================================================ spots
  const spots = [
    { name: 'Fountain', x: 0, z: 0, r: 7 },
    { name: 'Park', x: -12, z: 8, r: 6 },
    { name: 'Café corner', x: 20, z: -12, r: 6 },
  ];

  // ================================================================ update
  let time = 0;
  function update(dt, t) {
    time += dt;
    const tt = typeof t === 'number' ? t : time;
    if (water) {
      const pulse = 1 + 0.03 * Math.sin(tt * 2.0);
      water.scale.set(pulse, pulse, 1);
    }
    if (topWater) {
      topWater.position.y = 2.66 + 0.05 * Math.sin(tt * 2.4);
      const pulse = 1 + 0.05 * Math.sin(tt * 2.4 + 0.6);
      topWater.scale.set(pulse, pulse, 1);
    }
    if (jet) {
      jet.scale.y = 1 + 0.18 * Math.sin(tt * 3.1);
      jet.position.y = 3.05 + 0.06 * Math.sin(tt * 3.1);
    }
    for (const l of lamps) {
      l.mat.emissiveIntensity = 0.9 + 0.25 * Math.sin(tt * 1.6 + l.phase);
    }
  }

  return { group, colliders, spots, update };
}
