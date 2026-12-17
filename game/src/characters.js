// Living Talk — low-poly 3D characters.
//
// Self-contained ES module. It imports nothing — the caller passes its own
// THREE object in (e.g. `import * as THREE from 'three'`), so this file
// works with whatever Three.js build the game already loads and never pulls
// in a second copy of three.
//
// Look shape (identical to the server's cleanLook in server/server.mjs):
//   { gender: 'male' | 'female',
//     skin, hairColor, top, bottom,   // CSS colour strings
//     hairStyle: 'short' | 'long' | 'bun' | 'curly' | 'mohawk' | 'ponytail' | 'buzz' | 'spiky',
//     hat: 'none' | 'cap' | 'party' | 'beanie' | 'headphones',
//     eyebrows: 'soft' | 'bold' | 'arched' | 'straight',
//     eyes: 'round' | 'happy' | 'wink' | 'sleepy',
//     mouth: 'smile' | 'grin' | 'flat' | 'open',
//     face: 'none' | 'blush' | 'freckles',
//     body: 'slim' | 'fit' | 'heavy',
//     height: 'short' | 'normal' | 'tall',
//     glasses: 'none' | 'round' | 'shades',
//     earrings: 'none' | 'stud' | 'hoop',
//     chain: 'none' | 'gold' | 'silver',
//     backpack: 'none' | 'pack' }
//
// Old looks with only the original fields still cleanLook to a valid
// character: every new field has a default (see DEFAULTS below).
//
// The returned character is a THREE.Group standing on y = 0 (feet on the
// ground), ~2.5 units tall. Arms and legs hang from pivot Groups at the
// shoulder / hip, so rotating armL / armR / legL / legR swings the limb
// around the joint instead of around its own centre — which is what the
// main game loop does each frame (arm swing, wave raise, walk bob).
//
// Performance: geometries and materials are cached per THREE instance
// (module-level WeakMap), so a town full of characters shares one box /
// sphere / capsule per size and one material per colour. Only the name
// label (canvas texture + sprite material) is per-character, and dispose()
// frees exactly that.

// ---------------------------------------------------------------------------
// Cosmetic palettes — same values the game and server already use.
// ---------------------------------------------------------------------------

export const SKINS = ['#f2c9a0', '#e8b88a', '#c98d5f', '#8a5a3b', '#ffd9b3', '#a06a3f', '#6b3f22', '#3d2417'];
export const HAIR_COLORS = ['#222222', '#6b4a2a', '#c96f4a', '#f2c14e', '#7a1f1f', '#3a5a8a', '#8a2a6a', '#e8e8e8'];
export const TOPS = ['#2e7a4a', '#c96f4a', '#4a7a96', '#8a6f9e', '#b8a24a', '#d84a6a', '#143e32', '#f2f2f2', '#222222', '#e85a3a'];
export const BOTTOMS = ['#143e32', '#333a4a', '#6b4a2a', '#5a3a6e', '#2e7a4a', '#8a2a3a', '#c9c9c9', '#1a1a1a'];

const GENDERS = ['male', 'female'];
export const HAIR_STYLES = ['short', 'long', 'bun', 'curly', 'mohawk', 'ponytail', 'buzz', 'spiky'];
export const HATS = ['none', 'cap', 'party', 'beanie', 'headphones'];
export const EYEBROWS = ['soft', 'bold', 'arched', 'straight'];
export const EYES = ['round', 'happy', 'wink', 'sleepy'];
export const MOUTHS = ['smile', 'grin', 'flat', 'open'];
export const FACES = ['none', 'blush', 'freckles'];
export const BODIES = ['slim', 'fit', 'heavy'];
export const HEIGHTS = ['short', 'normal', 'tall'];
export const GLASSES = ['none', 'round', 'shades'];
export const EARRINGS = ['none', 'stud', 'hoop'];
export const CHAINS = ['none', 'gold', 'silver'];
export const BACKPACKS = ['none', 'pack'];

// Defaults for every new field (also used to complete the old presets).
const DEFAULTS = {
  eyebrows: 'soft',
  eyes: 'round',
  mouth: 'smile',
  face: 'none',
  body: 'fit',
  height: 'normal',
  glasses: 'none',
  earrings: 'none',
  chain: 'none',
  backpack: 'none',
};

// Quick-pick presets (same four the town UI offers, plus five new ones).
// Every preset is a COMPLETE valid look with all fields filled.
export const PRESETS = [
  { name: 'Forest', look: { gender: 'male', skin: SKINS[0], hairColor: HAIR_COLORS[0], hairStyle: 'short', top: '#2e7a4a', bottom: '#143e32', hat: 'cap', ...DEFAULTS } },
  { name: 'Sunset', look: { gender: 'female', skin: SKINS[1], hairColor: HAIR_COLORS[2], hairStyle: 'long', top: '#c96f4a', bottom: '#333a4a', hat: 'none', ...DEFAULTS } },
  { name: 'Ocean', look: { gender: 'male', skin: SKINS[2], hairColor: HAIR_COLORS[1], hairStyle: 'short', top: '#4a7a96', bottom: '#143e32', hat: 'none', ...DEFAULTS } },
  { name: 'Berry', look: { gender: 'female', skin: SKINS[0], hairColor: HAIR_COLORS[3], hairStyle: 'bun', top: '#8a6f9e', bottom: '#5a3a6e', hat: 'party', ...DEFAULTS } },
  { name: 'Baddie', look: { gender: 'female', skin: '#e8b88a', hairColor: '#222222', hairStyle: 'long', top: '#d84a6a', bottom: '#1a1a1a', hat: 'none', eyebrows: 'bold', eyes: 'happy', mouth: 'grin', face: 'blush', body: 'slim', height: 'tall', glasses: 'shades', earrings: 'hoop', chain: 'silver', backpack: 'none' } },
  { name: 'Cool', look: { gender: 'male', skin: '#f2c9a0', hairColor: '#6b4a2a', hairStyle: 'spiky', top: '#4a7a96', bottom: '#143e32', hat: 'cap', eyebrows: 'straight', eyes: 'round', mouth: 'smile', face: 'none', body: 'fit', height: 'normal', glasses: 'shades', earrings: 'none', chain: 'gold', backpack: 'none' } },
  { name: 'Gang', look: { gender: 'male', skin: '#c98d5f', hairColor: '#222222', hairStyle: 'buzz', top: '#222222', bottom: '#333a4a', hat: 'cap', eyebrows: 'bold', eyes: 'round', mouth: 'flat', face: 'none', body: 'heavy', height: 'normal', glasses: 'shades', earrings: 'stud', chain: 'gold', backpack: 'pack' } },
  { name: 'Slim', look: { gender: 'female', skin: '#f2c9a0', hairColor: '#f2c14e', hairStyle: 'ponytail', top: '#8a6f9e', bottom: '#5a3a6e', hat: 'none', eyebrows: 'arched', eyes: 'happy', mouth: 'smile', face: 'blush', body: 'slim', height: 'tall', glasses: 'none', earrings: 'stud', chain: 'none', backpack: 'none' } },
  { name: 'Chubby', look: { gender: 'male', skin: '#e8b88a', hairColor: '#c96f4a', hairStyle: 'curly', top: '#2e7a4a', bottom: '#6b4a2a', hat: 'beanie', eyebrows: 'soft', eyes: 'round', mouth: 'grin', face: 'freckles', body: 'heavy', height: 'short', glasses: 'none', earrings: 'none', chain: 'none', backpack: 'none' } },
];

// ---------------------------------------------------------------------------
// Gestures — local poses (arm + hand + finger curl) played by
// playGesture() / animateCharacter(). `key` is a digit 1-8: WASD, E, Q and
// Space are already taken by movement / wave / spin. `emoji` matches the
// town's reaction emojis exactly where one exists (wave 👋, thumbs-up 👍,
// heart ❤️, dance 🎉); the other four are local-only gestures, so null.
// ---------------------------------------------------------------------------

export const GESTURES = [
  { id: 'wave', label: 'Wave', key: '1', emoji: '👋' },
  { id: 'thumbs-up', label: 'Thumbs up', key: '2', emoji: '👍' },
  { id: 'peace', label: 'Peace', key: '3', emoji: null },
  { id: 'heart', label: 'Heart', key: '4', emoji: '❤️' },
  { id: 'point', label: 'Point', key: '5', emoji: null },
  { id: 'clap', label: 'Clap', key: '6', emoji: null },
  { id: 'dance', label: 'Dance', key: '7', emoji: '🎉' },
  { id: 'shrug', label: 'Shrug', key: '8', emoji: null },
];

// Seconds each gesture plays before the character returns to walk / idle.
const GESTURE_DURATIONS = {
  wave: 2, 'thumbs-up': 2, peace: 2, heart: 2.5,
  point: 2, clap: 2.5, dance: 3, shrug: 2,
};

// ---------------------------------------------------------------------------
// cleanLook — validates / normalises a look to the allowed values.
// Same rules as server/server.mjs cleanLook: unknown values fall back to
// the defaults, missing fields get defaults, extra fields are dropped.
// ---------------------------------------------------------------------------

export function cleanLook(look = {}) {
  const src = look ?? {};
  const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);
  return {
    gender: pick(src.gender, GENDERS, 'male'),
    skin: pick(src.skin, SKINS, SKINS[0]),
    hairColor: pick(src.hairColor, HAIR_COLORS, HAIR_COLORS[0]),
    hairStyle: pick(src.hairStyle, HAIR_STYLES, 'short'),
    top: pick(src.top, TOPS, TOPS[0]),
    bottom: pick(src.bottom, BOTTOMS, BOTTOMS[0]),
    hat: pick(src.hat, HATS, 'none'),
    eyebrows: pick(src.eyebrows, EYEBROWS, DEFAULTS.eyebrows),
    eyes: pick(src.eyes, EYES, DEFAULTS.eyes),
    mouth: pick(src.mouth, MOUTHS, DEFAULTS.mouth),
    face: pick(src.face, FACES, DEFAULTS.face),
    body: pick(src.body, BODIES, DEFAULTS.body),
    height: pick(src.height, HEIGHTS, DEFAULTS.height),
    glasses: pick(src.glasses, GLASSES, DEFAULTS.glasses),
    earrings: pick(src.earrings, EARRINGS, DEFAULTS.earrings),
    chain: pick(src.chain, CHAINS, DEFAULTS.chain),
    backpack: pick(src.backpack, BACKPACKS, DEFAULTS.backpack),
  };
}

// ---------------------------------------------------------------------------
// Shared geometry / material caches (one per THREE instance).
// ---------------------------------------------------------------------------

const caches = new WeakMap(); // THREE -> { geos: Map, mats: Map }

function cacheFor(THREE) {
  let c = caches.get(THREE);
  if (!c) { c = { geos: new Map(), mats: new Map() }; caches.set(THREE, c); }
  return c;
}

function cachedGeo(THREE, key, make) {
  const { geos } = cacheFor(THREE);
  let g = geos.get(key);
  if (!g) { g = make(); geos.set(key, g); }
  return g;
}

function cachedMat(THREE, color) {
  const { mats } = cacheFor(THREE);
  let m = mats.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0 });
    mats.set(color, m);
  }
  return m;
}

// Geometry helpers — each size is built once and shared by all characters.
function boxGeo(THREE, w, h, d) {
  return cachedGeo(THREE, `box ${w} ${h} ${d}`, () => new THREE.BoxGeometry(w, h, d));
}
function sphGeo(THREE, r, ws = 16, hs = 12, phiStart = 0, phiLength = Math.PI * 2, thetaStart = 0, thetaLength = Math.PI) {
  return cachedGeo(THREE, `sph ${r} ${ws} ${hs} ${phiStart} ${phiLength} ${thetaStart} ${thetaLength}`,
    () => new THREE.SphereGeometry(r, ws, hs, phiStart, phiLength, thetaStart, thetaLength));
}
function capGeo(THREE, r, len) {
  return cachedGeo(THREE, `cap ${r} ${len}`, () => new THREE.CapsuleGeometry(r, len, 4, 10));
}
function cylGeo(THREE, rt, rb, h, seg = 12) {
  return cachedGeo(THREE, `cyl ${rt} ${rb} ${h} ${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
}
function coneGeo(THREE, r, h, seg = 12) {
  return cachedGeo(THREE, `cone ${r} ${h} ${seg}`, () => new THREE.ConeGeometry(r, h, seg));
}
function torGeo(THREE, r, tube, arc = Math.PI * 2) {
  return cachedGeo(THREE, `tor ${r} ${tube} ${arc}`, () => new THREE.TorusGeometry(r, tube, 8, 20, arc));
}

function mesh(THREE, geometry, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  return m;
}

// ---------------------------------------------------------------------------
// Hands — low-poly, built from cheap shared cached boxes in the skin
// material. Hand-local space: the palm faces +z, fingers hang down -y,
// the thumb sits on +x for the right hand and -x for the left (mirrored
// by `side`: +1 right, -1 left), so each thumb ends up on the correct
// (forward) side once the wrist pivot turns the palm inward.
// ---------------------------------------------------------------------------

// name, x offset (× side; index sits on the thumb side), seg1 len, seg2 len, width
const FINGER_DEFS = [
  ['index', 0.055, 0.088, 0.072, 0.036],
  ['middle', 0.019, 0.096, 0.078, 0.037],
  ['ring', -0.019, 0.09, 0.074, 0.035],
  ['pinky', -0.055, 0.07, 0.056, 0.03],
];
const FINGER_NAMES = ['index', 'middle', 'ring', 'pinky', 'thumb'];

function buildHand(THREE, skin, side, hs) {
  // Wrist pivot: rotation.y turns the palm inward (toward the thigh) so
  // the thumb ends up on the forward side for both hands.
  const pivot = new THREE.Group();
  pivot.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
  // Gesture rotations (wrist wiggle, palms-up roll) go on this inner
  // group so the base inward turn above is never disturbed.
  const pose = new THREE.Group();
  pivot.add(pose);

  // Palm: small box centred on the arm axis, just below the wrist.
  pose.add(mesh(THREE, boxGeo(THREE, 0.17 * hs, 0.19 * hs, 0.075 * hs), skin, 0, -0.085 * hs, 0));

  // Four fingers: two segments each, pivoted at the knuckle so they curl.
  const fingers = [];
  for (const [name, bx, l1, l2, w] of FINGER_DEFS) {
    const seg1 = new THREE.Group();
    seg1.position.set(side * bx * hs, -0.175 * hs, 0.005 * hs);
    seg1.add(mesh(THREE, boxGeo(THREE, w * hs, l1 * hs, 0.034 * hs), skin, 0, (-l1 * hs) / 2, 0));
    const seg2 = new THREE.Group();
    seg2.position.set(0, -l1 * hs, 0);
    seg2.add(mesh(THREE, boxGeo(THREE, w * 0.9 * hs, l2 * hs, 0.03 * hs), skin, 0, (-l2 * hs) / 2, 0));
    seg1.add(seg2);
    pose.add(seg1);
    fingers.push({ name, seg1, seg2 });
  }

  // Thumb: two segments on the front-side edge of the palm, splayed out.
  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(side * 0.085 * hs, -0.06 * hs, 0.025 * hs);
  thumbPivot.rotation.z = side * 0.65; // splay outward
  thumbPivot.rotation.x = -0.25; // rest slightly forward of the palm
  const tSeg1 = new THREE.Group();
  tSeg1.add(mesh(THREE, boxGeo(THREE, 0.034 * hs, 0.08 * hs, 0.034 * hs), skin, 0, -0.04 * hs, 0));
  const tSeg2 = new THREE.Group();
  tSeg2.position.set(0, -0.08 * hs, 0);
  tSeg2.add(mesh(THREE, boxGeo(THREE, 0.03 * hs, 0.06 * hs, 0.03 * hs), skin, 0, -0.03 * hs, 0));
  tSeg1.add(tSeg2);
  thumbPivot.add(tSeg1);
  pose.add(thumbPivot);

  // Per-hand state, hung on the pivot group so animateCharacter and
  // gestures can find it (hand.fingers / hand.thumb / hand.pose).
  pivot.pose = pose;
  pivot.fingers = fingers;
  pivot.thumb = { pivot: thumbPivot, seg1: tSeg1, seg2: tSeg2 };
  pivot.side = side;
  pivot._curls = { index: 0, middle: 0, ring: 0, pinky: 0, thumb: 0 };
  pivot._targets = { index: 0, middle: 0, ring: 0, pinky: 0, thumb: 0 };
  pivot._thumbUp = 0; // 0 = resting, 1 = extended up (thumbs-up)
  pivot._thumbUpTarget = 0;
  pivot._thumbBaseX = -0.25;
  return pivot;
}

// Curl one finger: 0 = straight, 1 = fully curled into the palm.
// Segment 1 folds at the knuckle, segment 2 folds further at the joint.
function applyFingerCurl(f, curl) {
  f.seg1.rotation.x = -curl * 1.05;
  f.seg2.rotation.x = -curl * 1.25;
}

// Apply a hand's current (smoothed) curl values to its segment groups.
function applyHandCurl(hand) {
  if (!hand || !hand.fingers) return;
  for (const f of hand.fingers) applyFingerCurl(f, hand._curls[f.name]);
  applyFingerCurl(hand.thumb, hand._curls.thumb);
  // Thumb-up rotates the whole thumb pivot up out of the fist.
  hand.thumb.pivot.rotation.x = hand._thumbBaseX - hand._thumbUp * 2.0;
}

// Set the curl target (0..1) for each finger of a hand; omitted fingers
// keep their current target. Used by gestures to pose individual fingers.
export function setFingerCurls(hand, curls = {}) {
  if (!hand || !hand._targets) return;
  for (const name of FINGER_NAMES) {
    if (curls[name] !== undefined) {
      hand._targets[name] = Math.max(0, Math.min(1, curls[name]));
    }
  }
}

// Set every finger of a hand to the same curl (0 = open, 1 = fist).
export function setHandCurl(hand, v) {
  if (!hand || !hand._targets) return;
  const c = Math.max(0, Math.min(1, v));
  for (const name of FINGER_NAMES) hand._targets[name] = c;
}

// Ease a hand's curls (and thumb-up) toward their targets, then apply.
function updateHandCurl(hand, dt) {
  if (!hand || !hand._curls) return;
  const k = 1 - Math.exp(-dt * 14);
  for (const name of FINGER_NAMES) {
    hand._curls[name] += (hand._targets[name] - hand._curls[name]) * k;
  }
  hand._thumbUp += (hand._thumbUpTarget - hand._thumbUp) * k;
  applyHandCurl(hand);
}

// ---------------------------------------------------------------------------
// makeCharacter
// ---------------------------------------------------------------------------

export function makeCharacter(THREE, look) {
  const lk = cleanLook(look);
  const female = lk.gender === 'female';
  const g = new THREE.Group();

  // Height: scale the whole character.
  const heightScale = lk.height === 'short' ? 0.9 : lk.height === 'tall' ? 1.1 : 1.0;
  g.scale.setScalar(heightScale);

  // Body build: torso width + limb thickness.
  const bodyScaleX = lk.body === 'slim' ? 0.8 : lk.body === 'heavy' ? 1.25 : 1.0;
  const limbScale = lk.body === 'slim' ? 0.8 : lk.body === 'heavy' ? 1.3 : 1.0;

  const skin = cachedMat(THREE, lk.skin);
  const hair = cachedMat(THREE, lk.hairColor);
  const top = cachedMat(THREE, lk.top);
  const bottom = cachedMat(THREE, lk.bottom);
  const dark = cachedMat(THREE, '#222222'); // eyes / mouth
  const shoeMat = cachedMat(THREE, '#26221f'); // shoes
  const white = cachedMat(THREE, '#ffffff'); // teeth
  const blushMat = cachedMat(THREE, '#f28a8a'); // cheeks

  const torsoW = (female ? 0.74 : 0.92) * bodyScaleX;
  const torsoD = female ? 0.42 : 0.46;

  // ---- torso ----
  g.add(mesh(THREE, boxGeo(THREE, torsoW, 0.82, torsoD), top, 0, female ? 1.25 : 1.23, 0));
  if (!female) {
    // Broad shoulders: a wider bar across the top of the torso.
    g.add(mesh(THREE, boxGeo(THREE, 1.04 * bodyScaleX, 0.16, 0.48), top, 0, 1.58, 0));
  }
  if (lk.body === 'heavy') {
    // Belly: a slightly larger capsule bulging out of the front of the torso.
    const belly = mesh(THREE, sphGeo(THREE, 0.34, 14, 10), top, 0, 1.18, 0.1);
    belly.scale.set(1.15, 0.95, 0.7);
    g.add(belly);
  }

  // ---- legs / skirt (pivots at the hips so the walk swing is about the hip) ----
  const hipX = (female ? 0.16 : 0.2) * bodyScaleX;
  const hipY = female ? 0.85 : 0.82;
  const legL = new THREE.Group(); legL.position.set(-hipX, hipY, 0); g.add(legL);
  const legR = new THREE.Group(); legR.position.set(hipX, hipY, 0); g.add(legR);
  if (female) {
    // Flared skirt, then slim shins + shoes peeking out below the hem.
    g.add(mesh(THREE, cylGeo(THREE, 0.34 * bodyScaleX, 0.62 * bodyScaleX, 0.78, 14), bottom, 0, 0.5, 0));
    for (const leg of [legL, legR]) {
      leg.add(mesh(THREE, cylGeo(THREE, 0.1 * limbScale, 0.09 * limbScale, 0.72, 10), skin, 0, -0.42, 0));
      leg.add(mesh(THREE, boxGeo(THREE, 0.24, 0.1, 0.34), shoeMat, 0, -0.8, 0.04));
    }
  } else {
    for (const leg of [legL, legR]) {
      leg.add(mesh(THREE, boxGeo(THREE, 0.24 * limbScale, 0.78, 0.26 * limbScale), bottom, 0, -0.41, 0));
      leg.add(mesh(THREE, boxGeo(THREE, 0.26, 0.12, 0.38), shoeMat, 0, -0.76, 0.05));
    }
  }

  // ---- backpack (behind the torso, before the arms so it sits under them) ----
  if (lk.backpack === 'pack') {
    g.add(mesh(THREE, boxGeo(THREE, 0.52, 0.62, 0.2), bottom, 0, 1.28, -0.32));
    // Flap / pocket on the back of the pack.
    g.add(mesh(THREE, boxGeo(THREE, 0.4, 0.2, 0.06), top, 0, 1.48, -0.44));
  }

  // ---- neck + head ----
  g.add(mesh(THREE, cylGeo(THREE, 0.11, 0.12, 0.2, 10), skin, 0, 1.7, 0));
  g.add(mesh(THREE, sphGeo(THREE, 0.37), skin, 0, 2.08, 0));

  // ---- chain (torus around the neck) ----
  if (lk.chain !== 'none') {
    const chainMat = cachedMat(THREE, lk.chain === 'gold' ? '#d4af37' : '#c0c0c0');
    const chain = mesh(THREE, torGeo(THREE, 0.19, 0.022), chainMat, 0, 1.7, 0.02, false);
    chain.rotation.x = Math.PI / 2 - 0.12; // lying flat, tilted to hug the neck
    g.add(chain);
  }

  // ---- eyes ----
  const eyeY = 2.1;
  const eyeZ = 0.33;
  const roundEye = (s) => mesh(THREE, sphGeo(THREE, 0.055, 8, 8), dark, s * 0.14, eyeY, eyeZ, false);
  if (lk.eyes === 'round') {
    for (const s of [-1, 1]) g.add(roundEye(s));
  } else if (lk.eyes === 'happy') {
    // Upward arcs: half-torus, open side down (a ∩ shape).
    for (const s of [-1, 1]) {
      g.add(mesh(THREE, torGeo(THREE, 0.05, 0.014, Math.PI), dark, s * 0.14, eyeY, eyeZ, false));
    }
  } else if (lk.eyes === 'wink') {
    g.add(roundEye(-1));
    // One closed eye: a thin horizontal line.
    g.add(mesh(THREE, boxGeo(THREE, 0.11, 0.018, 0.02), dark, 0.14, eyeY, eyeZ, false));
  } else { // sleepy
    for (const s of [-1, 1]) {
      g.add(roundEye(s));
      // Skin-coloured lid over the top half of the eye.
      g.add(mesh(THREE, boxGeo(THREE, 0.13, 0.06, 0.03), skin, s * 0.14, eyeY + 0.035, eyeZ + 0.01, false));
    }
  }

  // ---- eyebrows (small boxes above the eyes, in hair colour) ----
  const browY = 2.24;
  const browZ = 0.33;
  const browDims = lk.eyebrows === 'bold' ? [0.18, 0.05, 0.02]
    : lk.eyebrows === 'straight' ? [0.16, 0.025, 0.02]
    : [0.12, 0.03, 0.02]; // soft / arched share the soft size
  for (const s of [-1, 1]) {
    const brow = mesh(THREE, boxGeo(THREE, ...browDims), hair, s * 0.14, browY, browZ, false);
    if (lk.eyebrows === 'arched') brow.rotation.z = -s * 0.28; // tilted, inner end up
    g.add(brow);
  }

  // ---- mouth ----
  const mouthY = 1.92;
  const mouthZ = 0.35;
  if (lk.mouth === 'smile') {
    // Small dark arc, open side up (a ∪ shape).
    const smile = mesh(THREE, torGeo(THREE, 0.06, 0.012, Math.PI), dark, 0, mouthY, mouthZ, false);
    smile.rotation.z = Math.PI;
    g.add(smile);
  } else if (lk.mouth === 'grin') {
    // Wider white teeth box with a dark backing so it reads as a grin.
    g.add(mesh(THREE, boxGeo(THREE, 0.2, 0.1, 0.02), dark, 0, mouthY, mouthZ - 0.005, false));
    g.add(mesh(THREE, boxGeo(THREE, 0.17, 0.07, 0.02), white, 0, mouthY, mouthZ, false));
  } else if (lk.mouth === 'flat') {
    g.add(mesh(THREE, boxGeo(THREE, 0.14, 0.02, 0.02), dark, 0, mouthY, mouthZ, false));
  } else { // open
    const open = mesh(THREE, sphGeo(THREE, 0.07, 10, 8), dark, 0, mouthY, mouthZ, false);
    open.scale.set(1, 1.25, 0.3);
    g.add(open);
  }

  // ---- face extras ----
  if (lk.face === 'blush') {
    for (const s of [-1, 1]) {
      const cheek = mesh(THREE, sphGeo(THREE, 0.05, 8, 8), blushMat, s * 0.23, 1.98, 0.3, false);
      cheek.scale.set(1, 1, 0.4);
      g.add(cheek);
    }
  } else if (lk.face === 'freckles') {
    for (const s of [-1, 1]) {
      for (const [dx, dy] of [[-0.04, 0.02], [0.03, 0], [0, -0.03]]) {
        g.add(mesh(THREE, sphGeo(THREE, 0.015, 6, 6), dark, s * 0.22 + dx, 1.99 + dy, 0.31, false));
      }
    }
  }

  // ---- glasses ----
  if (lk.glasses === 'round') {
    for (const s of [-1, 1]) {
      g.add(mesh(THREE, torGeo(THREE, 0.09, 0.012), dark, s * 0.14, eyeY, eyeZ + 0.03, false));
    }
    // Bridge across the nose.
    g.add(mesh(THREE, boxGeo(THREE, 0.1, 0.015, 0.015), dark, 0, eyeY + 0.02, eyeZ + 0.03, false));
  } else if (lk.glasses === 'shades') {
    g.add(mesh(THREE, boxGeo(THREE, 0.42, 0.12, 0.04), dark, 0, eyeY, eyeZ + 0.03, false));
  }

  // ---- earrings ----
  // Long/ponytail side strands reach x 0.375, so the earrings sit further
  // out on those hairstyles instead of hiding inside the hair.
  const earX = (lk.hairStyle === 'long' || lk.hairStyle === 'ponytail') ? 0.4 : 0.37;
  if (lk.earrings === 'stud') {
    const gold = cachedMat(THREE, '#d4af37');
    for (const s of [-1, 1]) {
      g.add(mesh(THREE, sphGeo(THREE, 0.03, 8, 8), gold, s * earX, 2.05, 0, false));
    }
  } else if (lk.earrings === 'hoop') {
    const gold = cachedMat(THREE, '#d4af37');
    for (const s of [-1, 1]) {
      g.add(mesh(THREE, torGeo(THREE, 0.05, 0.012), gold, s * earX, 2.0, 0, false));
    }
  }

  // ---- hair ----
  // The cap is a sphere with a wedge left open at the front (phi centred on
  // +z), so the face and eyes stay on skin while the hair frames the face.
  const hairCap = (thetaLength, radius = 0.4) => mesh(
    THREE,
    sphGeo(THREE, radius, 18, 12, Math.PI / 2 + 0.5, Math.PI * 2 - 1.0, 0, thetaLength),
    hair, 0, 2.1, -0.02,
  );
  if (lk.hairStyle === 'short') {
    g.add(hairCap(Math.PI * 0.55));
  } else if (lk.hairStyle === 'long') {
    g.add(hairCap(Math.PI * 0.6));
    // Back hair falling to the shoulders, plus strands framing the face.
    g.add(mesh(THREE, boxGeo(THREE, 0.62, 0.95, 0.16), hair, 0, 1.58, -0.3));
    for (const s of [-1, 1]) {
      g.add(mesh(THREE, boxGeo(THREE, 0.13, 0.62, 0.15), hair, s * 0.31, 1.76, 0.06));
    }
  } else if (lk.hairStyle === 'bun') {
    g.add(hairCap(Math.PI * 0.5));
    g.add(mesh(THREE, sphGeo(THREE, 0.19, 12, 10), hair, 0, 2.5, -0.08));
  } else if (lk.hairStyle === 'curly') {
    g.add(hairCap(Math.PI * 0.55));
    // A cluster of small spheres across the top of the head.
    for (const [x, y, z, r] of [
      [-0.2, 2.42, 0.05, 0.13], [0, 2.48, 0.05, 0.14], [0.2, 2.42, 0.05, 0.13],
      [-0.28, 2.3, -0.1, 0.12], [0.28, 2.3, -0.1, 0.12], [0, 2.4, -0.22, 0.13],
    ]) {
      g.add(mesh(THREE, sphGeo(THREE, r, 10, 8), hair, x, y, z));
    }
  } else if (lk.hairStyle === 'mohawk') {
    g.add(hairCap(Math.PI * 0.4));
    // Thin vertical strip running front to back along the crown.
    // Shorter under a cap/beanie so the tips don't poke through the hat.
    const stripH = (lk.hat === 'cap' || lk.hat === 'beanie') ? 0.24 : 0.28;
    g.add(mesh(THREE, boxGeo(THREE, 0.09, stripH, 0.52), hair, 0, 2.52, -0.02));
  } else if (lk.hairStyle === 'ponytail') {
    g.add(hairCap(Math.PI * 0.6));
    g.add(mesh(THREE, boxGeo(THREE, 0.62, 0.95, 0.16), hair, 0, 1.58, -0.3));
    // Tail gathered at the back of the head, falling down the back.
    g.add(mesh(THREE, sphGeo(THREE, 0.12, 10, 8), hair, 0, 2.32, -0.38));
    g.add(mesh(THREE, boxGeo(THREE, 0.16, 0.62, 0.14), hair, 0, 1.95, -0.4));
  } else if (lk.hairStyle === 'buzz') {
    // Very thin hair cap hugging the skull.
    g.add(hairCap(Math.PI * 0.35, 0.385));
  } else { // spiky
    g.add(hairCap(Math.PI * 0.45));
    // Small cones poking up all over the crown.
    for (const [x, z, tilt] of [
      [-0.18, 0.05, 0.3], [0, 0.12, 0], [0.18, 0.05, -0.3],
      [-0.12, -0.18, 0.2], [0.12, -0.18, -0.2],
    ]) {
      const spike = mesh(THREE, coneGeo(THREE, 0.07, 0.22, 8), hair, x, 2.5, z);
      spike.rotation.z = tilt;
      g.add(spike);
    }
  }

  // ---- hat ----
  if (lk.hat === 'cap') {
    g.add(mesh(THREE, sphGeo(THREE, 0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      cachedMat(THREE, '#143e32'), 0, 2.3, 0));
    // Brim sticking out over the forehead.
    g.add(mesh(THREE, boxGeo(THREE, 0.52, 0.05, 0.34), cachedMat(THREE, '#143e32'), 0, 2.32, 0.36));
  } else if (lk.hat === 'party') {
    const cone = mesh(THREE, coneGeo(THREE, 0.3, 0.68, 12), cachedMat(THREE, '#f2c14e'), 0, 2.66, 0);
    cone.rotation.z = 0.18; // jaunty tilt
    g.add(cone);
    g.add(mesh(THREE, sphGeo(THREE, 0.08, 10, 8), cachedMat(THREE, '#d84a6a'), -0.06, 2.99, 0, false));
  } else if (lk.hat === 'beanie') {
    // Coloured half-sphere cap in the top colour, with a rolled brim.
    g.add(mesh(THREE, sphGeo(THREE, 0.42, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), top, 0, 2.28, 0));
    g.add(mesh(THREE, cylGeo(THREE, 0.42, 0.43, 0.09, 16), top, 0, 2.3, 0));
  } else if (lk.hat === 'headphones') {
    // Band arcing over the head + a cup over each ear. With a bun the band
    // would pass through the bun, so it sits wider and higher on that hair.
    const isBun = lk.hairStyle === 'bun';
    const band = mesh(THREE, torGeo(THREE, isBun ? 0.46 : 0.42, 0.03, Math.PI), dark, 0, isBun ? 2.2 : 2.1, 0);
    g.add(band);
    for (const s of [-1, 1]) {
      const cup = mesh(THREE, cylGeo(THREE, 0.1, 0.1, 0.07, 12), dark, s * (isBun ? 0.46 : 0.39), 2.08, 0);
      cup.rotation.z = Math.PI / 2;
      g.add(cup);
    }
  }

  // ---- arms (pivots at the shoulders) ----
  const armX = (female ? 0.47 : 0.57) * bodyScaleX;
  const armR0 = (female ? 0.115 : 0.13) * limbScale; // capsule radius
  const armLen = female ? 0.48 : 0.5; // capsule cylinder length
  const armDrop = female ? 0.34 : 0.36; // pivot -> capsule centre
  const armL = new THREE.Group(); armL.position.set(-armX, 1.56, 0); g.add(armL);
  const armR = new THREE.Group(); armR.position.set(armX, 1.56, 0); g.add(armR);
  for (const arm of [armL, armR]) {
    arm.add(mesh(THREE, capGeo(THREE, armR0, armLen), skin, 0, -armDrop, 0));
  }
  // Hands: wrist pivots at the end of each arm capsule. Slim hands are
  // slightly smaller, heavy slightly bigger, female slightly slimmer.
  // The pivot sits on the arm axis, so the palm clears the torso while
  // the arms hang or swing.
  const handScale = limbScale * (female ? 0.88 : 1);
  const wristY = -(armDrop + armLen / 2 + armR0);
  const handL = buildHand(THREE, skin, -1, handScale);
  handL.position.set(0, wristY, 0);
  armL.add(handL);
  const handR = buildHand(THREE, skin, 1, handScale);
  handR.position.set(0, wristY, 0);
  armR.add(handR);

  // ---- name label: canvas sprite floating above the head ----
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  const spriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.scale.set(2.4, 0.6, 1);
  // Name label must clear the tallest thing on the head: party hat tip
  // (3.07), cap (2.72), beanie (2.70), bun (2.69), mohawk (2.66). The
  // label is 0.6 tall, so its centre sits 0.35 above the topmost point.
  let topY = 2.45; // bare head
  if (lk.hairStyle === 'bun') topY = Math.max(topY, 2.69);
  else if (lk.hairStyle === 'mohawk') topY = Math.max(topY, 2.66);
  else if (lk.hairStyle === 'curly') topY = Math.max(topY, 2.62);
  else if (lk.hairStyle === 'spiky') topY = Math.max(topY, 2.61);
  if (lk.hat === 'party') topY = Math.max(topY, 3.07);
  else if (lk.hat === 'cap') topY = Math.max(topY, 2.72);
  else if (lk.hat === 'beanie') topY = Math.max(topY, 2.7);
  else if (lk.hat === 'headphones') topY = Math.max(topY, 2.52);
  sprite.position.y = Math.max(2.9, topY + 0.35);
  g.add(sprite);

  function setName(name) {
    const text = String(name ?? '').trim();
    sprite.visible = text.length > 0;
    ctx.clearRect(0, 0, 256, 64);
    if (!text) { tex.needsUpdate = true; return; }
    ctx.fillStyle = 'rgba(20,62,50,.85)';
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath(); ctx.roundRect(28, 8, 200, 44, 22); ctx.fill();
    } else {
      ctx.fillRect(28, 8, 200, 44);
    }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 26;
    ctx.font = `bold ${size}px system-ui, sans-serif`;
    if (ctx.measureText(text).width > 180) {
      size = Math.max(13, Math.floor((26 * 180) / ctx.measureText(text).width));
      ctx.font = `bold ${size}px system-ui, sans-serif`;
    }
    ctx.fillText(text, 128, 33);
    tex.needsUpdate = true;
  }

  function dispose() {
    // Remove from the scene (if attached). Shared geometries / materials are
    // cached and stay alive for other characters; only the per-character
    // name label is freed here.
    if (g.parent) g.parent.remove(g);
    tex.dispose();
    spriteMat.dispose();
  }

  const ch = {
    group: g,
    armL, armR, legL, legR, handL, handR,
    // Female shins barely show under the skirt, so swing them less.
    legSwing: female ? 0.22 : 0.5,
    walkPhase: Math.random() * Math.PI * 2,
    waving: 0,
    spinning: 0, // the caller rotates group.y while this is > 0
    gesture: '', // active gesture id (see GESTURES), '' = none
    gestureT: 0, // seconds left on the active gesture
    setName,
    dispose,
  };
  // Bound gesture trigger, so callers can do c.playGesture('wave').
  ch.playGesture = (id) => playGesture(ch, id);
  return ch;
}

// ---------------------------------------------------------------------------
// playGesture — start a gesture pose on a character. Unknown ids are a
// no-op. The pose runs for its duration in animateCharacter, then the
// character returns to walk / idle posing.
// ---------------------------------------------------------------------------

export function playGesture(c, gestureId) {
  if (!c || !GESTURE_DURATIONS[gestureId]) return;
  c.gesture = gestureId;
  c.gestureT = GESTURE_DURATIONS[gestureId];
  if (gestureId === 'wave') c.waving = c.gestureT; // keep the alias in sync
}

const OPEN = { index: 0, middle: 0, ring: 0, pinky: 0, thumb: 0 };
const FIST = { index: 1, middle: 1, ring: 1, pinky: 1, thumb: 1 };

// Pose the arms / hands / fingers for the character's active gesture.
// `t` is seconds since the gesture started. Arm rotations are set here
// and override the walk swing for the gesturing arm(s); the other arm
// keeps walking. Hands are only touched when the character has them
// (older fallback characters don't), but the arm poses still apply.
function poseGesture(c, dt) {
  const id = c.gesture;
  const total = GESTURE_DURATIONS[id] || 2;
  const t = total - c.gestureT;
  const L = c.armL, R = c.armR, hL = c.handL, hR = c.handR;
  const wig = (f, a) => Math.sin(t * f) * a;
  switch (id) {
    case 'wave':
      // Right arm raised beside the head, hand open, wrist wiggling.
      R.rotation.x = 0;
      R.rotation.z = -2.4 + wig(14, 0.22);
      if (hR) { hR.pose.rotation.z = wig(14, 0.35); setFingerCurls(hR, OPEN); hR._thumbUpTarget = 0; }
      if (hL) { setFingerCurls(hL, OPEN); hL._thumbUpTarget = 0; }
      break;
    case 'thumbs-up':
      // Right arm bent forward, fist, thumb extended up.
      R.rotation.x = -1.15;
      R.rotation.z = -0.35;
      if (hR) { setFingerCurls(hR, FIST); hR._targets.thumb = 0.3; hR._thumbUpTarget = 1; }
      break;
    case 'peace':
      // Right arm at chest height, index + middle up, rest curled.
      R.rotation.x = -0.9;
      R.rotation.z = -0.4;
      if (hR) {
        setFingerCurls(hR, { index: 0, middle: 0, ring: 1, pinky: 1, thumb: 1 });
        hR._thumbUpTarget = 0;
      }
      break;
    case 'heart':
      // Both arms bent inward, hands together over the chest; index
      // fingers and thumbs meet at the tips, the rest curled.
      L.rotation.x = -0.7; L.rotation.z = 0.95;
      R.rotation.x = -0.7; R.rotation.z = -0.95;
      for (const h of [hL, hR]) {
        if (!h) continue;
        h.pose.rotation.y = h.side > 0 ? -0.45 : 0.45;
        setFingerCurls(h, { index: 0.25, middle: 1, ring: 1, pinky: 1, thumb: 0.35 });
        h._thumbUpTarget = 0;
      }
      break;
    case 'point':
      // Right arm extended forward horizontal, index out, rest curled.
      R.rotation.x = -Math.PI / 2;
      R.rotation.z = -0.15;
      if (hR) {
        setFingerCurls(hR, { index: 0, middle: 1, ring: 1, pinky: 1, thumb: 1 });
        hR._thumbUpTarget = 0;
      }
      break;
    case 'clap': {
      // Both arms forward, hands meeting on a beat (~1.6 claps / second).
      const beat = (Math.sin(t * 10) + 1) / 2; // 0 apart .. 1 together
      L.rotation.x = -1.0; R.rotation.x = -1.0;
      L.rotation.z = 0.55 - beat * 0.45;
      R.rotation.z = -0.55 + beat * 0.45;
      for (const h of [hL, hR]) {
        if (!h) continue;
        setFingerCurls(h, { index: 0.15, middle: 0.15, ring: 0.15, pinky: 0.15, thumb: 0.2 });
        h._thumbUpTarget = 0;
      }
      break;
    }
    case 'dance':
      // Both arms up, swaying side to side, hands open with a wiggle.
      L.rotation.x = -0.2; R.rotation.x = -0.2;
      L.rotation.z = 2.6 + wig(6, 0.25);
      R.rotation.z = -2.6 - wig(6, 0.25);
      if (hL) { hL.pose.rotation.z = wig(10, 0.3); setFingerCurls(hL, OPEN); hL._thumbUpTarget = 0; }
      if (hR) { hR.pose.rotation.z = -wig(10, 0.3); setFingerCurls(hR, OPEN); hR._thumbUpTarget = 0; }
      break;
    case 'shrug':
      // Both arms out to the sides, slightly up, palms rolled up.
      L.rotation.x = -0.15; R.rotation.x = -0.15;
      L.rotation.z = -1.75; R.rotation.z = 1.75;
      for (const h of [hL, hR]) {
        if (!h) continue;
        h.pose.rotation.x = h.side * 2.8; // roll the palm up
        setFingerCurls(h, { index: 0.3, middle: 0.3, ring: 0.3, pinky: 0.3, thumb: 0.3 });
        h._thumbUpTarget = 0;
      }
      break;
    default:
      break;
  }
  updateHandCurl(hL, dt);
  updateHandCurl(hR, dt);
}

// Relax both hands back to neutral: pose rotations decay to the base
// inward turn and the fingers ease open.
function relaxHands(c, decay, dt) {
  for (const h of [c.handL, c.handR]) {
    if (!h) continue;
    h.pose.rotation.x *= decay;
    h.pose.rotation.y *= decay;
    h.pose.rotation.z *= decay;
    setHandCurl(h, 0);
    h._thumbUpTarget = 0;
    updateHandCurl(h, dt);
  }
}

// ---------------------------------------------------------------------------
// animateCharacter — optional per-frame helper.
//
// Advances walkPhase and poses the limbs for a walking character, bobs the
// body, and raises armR while c.waving > 0 (counting it down). The main
// game may use this or drive the fields directly — the pose it produces is
// the same one the game loop in index.html drives by hand. It does NOT
// touch spinning / group.y: the caller owns the spin rotation.
//
// Gestures: while c.gesture is set, the gesturing arm(s) and hands are
// posed by poseGesture() and the timer counts down; when it reaches 0 the
// character eases back to walk / idle. c.waving is an alias for the wave
// gesture (the game sets it on wave events), so both paths share one pose.
// ---------------------------------------------------------------------------

export function animateCharacter(c, dt, moving) {
  const decay = Math.max(0, 1 - dt * 8);
  // Fold the waving alias into the gesture system.
  if (c.waving > 0 && !c.gesture) { c.gesture = 'wave'; c.gestureT = c.waving; }
  let gesturing = !!c.gesture;
  if (gesturing) {
    c.gestureT = Math.max(0, c.gestureT - dt);
    if (c.gesture === 'wave') c.waving = c.gestureT;
    if (c.gestureT <= 0) { c.gesture = ''; c.gestureT = 0; c.waving = 0; gesturing = false; }
  }

  if (moving) {
    c.walkPhase += dt * 10;
    const s = Math.sin(c.walkPhase);
    c.group.position.y = Math.abs(s) * 0.08;
    c.armL.rotation.x = s * 0.6;
    c.armR.rotation.x = -s * 0.6;
    c.armL.rotation.z *= decay;
    c.armR.rotation.z *= decay;
    c.legL.rotation.x = -s * c.legSwing;
    c.legR.rotation.x = s * c.legSwing;
  } else {
    c.group.position.y *= decay;
    c.armL.rotation.x *= decay;
    c.armR.rotation.x *= decay;
    c.armL.rotation.z *= decay;
    c.armR.rotation.z *= decay;
    c.legL.rotation.x *= decay;
    c.legR.rotation.x *= decay;
  }

  if (gesturing) {
    poseGesture(c, dt);
  } else {
    relaxHands(c, decay, dt);
  }
}
