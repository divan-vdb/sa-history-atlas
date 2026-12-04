// 3D replicas of landmarks, drawn on the map when the viewer zooms in close (owner, 4 Dec 2026).
//
// These are illustrations, not surveys. Each is built from published measurements (cited below and
// shown to the viewer), and, where OpenStreetMap has it, the landmark's real outline
// (geo/footprints.geojson, © OpenStreetMap contributors, ODbL). three.js (vendor/three, MIT) is only
// loaded the first time a replica comes into view, so the map stays light for everyone else.
//
// Coordinates: each model is built in metres around its origin, x = east, y = up, z = south.

import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';

const MIN_ZOOM = 12.2;
let T = null;                 // three.js, once loaded
let map = null, layerAdded = false, loading = null, footprints = null;
let chip = null, pop = null, lang = 'en', tt = (k, fb) => fb;
const built = new Map();      // id → { group, matrix }

// ------------------------------------------------------------------ the landmarks
// facts: what the replica is built from, with the source the viewer can open.
export const MODELS = [
  { id: 'site-big-hole-kimberley', lng: 24.758263, lat: -28.738769, radius: 300, build: buildBigHole,
    title: 'The Big Hole', title_af: 'Die Groot Gat',
    facts: [
      ['463 m wide and about 17 ha at the surface; dug to 240 m, partly filled to about 215 m, with some 40 m of water, so about 175 m of the hole is visible.',
        '463 m breed en sowat 17 ha aan die oppervlak; tot 240 m gegrawe, deels opgevul tot sowat 215 m, met sowat 40 m water, sodat sowat 175 m van die gat sigbaar is.',
        'https://en.wikipedia.org/wiki/Big_Hole'],
      ['Its outline comes from OpenStreetMap; the terraces and rock colours are drawn to suggest the layers seen in photographs.',
        'Die buitelyn kom van OpenStreetMap; die terrasse en rotskleure is geteken om die lae op foto\'s na te boots.',
        'https://www.openstreetmap.org/copyright'],
    ] },
  { id: 'site-voortrekker-monument', lng: 28.175778, lat: -25.776271, radius: 120, build: buildVoortrekker,
    title: 'Voortrekker Monument', title_af: 'Voortrekkermonument',
    facts: [
      ['Built 40 m high on a 40 m × 40 m base (most sources; some give 62 m, which the atlas notes as a discrepancy).',
        'Gebou 40 m hoog op \'n basis van 40 m × 40 m (meeste bronne; sommige noem 62 m, wat die atlas as \'n teenstrydigheid aanteken).',
        'https://kids.britannica.com/students/article/Voortrekker-Monument/610210'],
      ['Ringed by a granite laager wall of 64 ox-wagons; statues of Retief, Pretorius, Potgieter and an "unknown leader" stand at the corners, and Anton van Wouw\'s Voortrekker woman and children at the foot.',
        'Omring deur \'n granietlaer van 64 ossewaens; standbeelde van Retief, Pretorius, Potgieter en \'n "onbekende leier" staan op die hoeke, en Anton van Wouw se Voortrekkervrou en kinders aan die voet.',
        'https://en.wikipedia.org/wiki/Voortrekker_Monument'],
    ] },
  { id: 'site-union-buildings', lng: 28.211905, lat: -25.740478, radius: 200, build: buildUnionBuildings,
    title: 'Union Buildings', title_af: 'Uniegebou',
    facts: [
      ['285 m long in three sections of about 95 m: two office wings joined by a semicircular colonnade around the amphitheatre, with domed towers 60 m high.',
        '285 m lank in drie dele van sowat 95 m: twee kantoorvleuels verbind deur \'n halfsirkelvormige suilegang om die amfiteater, met koepeltorings 60 m hoog.',
        'https://en.wikipedia.org/wiki/Union_Buildings'],
      ['Designed by Herbert Baker in light sandstone; Atlas statues stand on the towers, and a 9 m bronze statue of Nelson Mandela (2013) in the gardens.',
        'Ontwerp deur Herbert Baker in ligte sandsteen; Atlas-beelde staan op die torings, en \'n 9 m-bronsbeeld van Nelson Mandela (2013) in die tuine.',
        'https://en.wikipedia.org/wiki/Union_Buildings'],
    ] },
  { id: 'site-castle-of-good-hope', lng: 18.427584, lat: -33.925809, radius: 170, build: buildCastle,
    title: 'Castle of Good Hope', title_af: 'Kasteel die Goeie Hoop',
    facts: [
      ['A pentagon with five bastions, about 180 m apart, and curtain walls about 10 m high; a cross wall, the Kat, 116 m long and 12 m high, divides the courtyard.',
        '\'n Vyfhoek met vyf bastions, sowat 180 m uitmekaar, en kortinamure sowat 10 m hoog; \'n dwarsmuur, die Kat, 116 m lank en 12 m hoog, verdeel die binneplein.',
        'https://www.gatewayguides.co.za/Downloads/TheCastle.pdf'],
      ['Bastions, west then clockwise: Leerdam, Buuren, Katzenellenbogen, Nassau, Oranje (named 26 April 1679). Outline from OpenStreetMap.',
        'Bastions, wes en dan kloksgewys: Leerdam, Buuren, Katzenellenbogen, Nassau, Oranje (benoem 26 April 1679). Buitelyn van OpenStreetMap.',
        'https://www.castleofgoodhope.co.za/'],
    ] },
  { id: 'site-vrouemonument', lng: 26.208357, lat: -29.141603, radius: 60, build: buildVrouemonument,
    title: 'National Women\'s Monument', title_af: 'Nasionale Vrouemonument',
    facts: [
      ['A sandstone obelisk about 35 m high with low semicircular walls on two sides and Anton van Wouw\'s bronze group in front (some sources give 36.5 m).',
        '\'n Sandsteennaald sowat 35 m hoog met lae halfsirkelmure aan twee kante en Anton van Wouw se bronsgroep voor (sommige bronne noem 36,5 m).',
        'https://en.wikipedia.org/wiki/National_Women%27s_Monument'],
    ] },
  { id: 'site-paardekraal-monument', lng: 27.778764, lat: -26.093598, radius: 40, build: buildPaardekraal,
    title: 'Paardekraal Monument', title_af: 'Paardekraalmonument',
    facts: [
      ['Built in white local stone in 1890–1891 over the 1880 cairn, about 60 ft (18 m) high; opened by Paul Kruger on 16 December 1891. The shape is simplified.',
        'In 1890–1891 in wit plaaslike klip oor die klipstapel van 1880 gebou, sowat 60 voet (18 m) hoog; op 16 Desember 1891 deur Paul Kruger ingewy. Die vorm is vereenvoudig.',
        'https://en.wikipedia.org/wiki/Paardekraal_Monument'],
    ] },
  { id: 'site-fort-harlech', lng: 27.78871, lat: -26.09693, radius: 20, build: buildBlockhouse,
    title: 'Fort Harlech blockhouse', title_af: 'Fort Harlech-blokhuis',
    facts: [
      ['A stone blockhouse of the Anglo-Boer War; drawn as a typical two-storey Rice-pattern-era stone blockhouse, not to measured drawings.',
        '\'n Klipblokhuis uit die Anglo-Boereoorlog; geteken as \'n tipiese klipblokhuis van twee verdiepings, nie volgens gemete planne nie.',
        'https://samilitaryhistory.org/vol063rm.html'],
    ] },
];

// ------------------------------------------------------------------ geometry helpers
const M_PER_DEG_LAT = 110540;
const local = (o, lng, lat) => [(lng - o.lng) * 111320 * Math.cos(o.lat * Math.PI / 180), (lat - o.lat) * M_PER_DEG_LAT];
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Give a geometry flat normals and UVs in metres (divided by `s`), so textures tile at real scale. */
function metric(geo, s = 4) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 3) {
    let nx = 0, ny = 0, nz = 0;
    for (let k = 0; k < 3; k++) { nx += Math.abs(n.getX(i + k)); ny += Math.abs(n.getY(i + k)); nz += Math.abs(n.getZ(i + k)); }
    for (let k = 0; k < 3; k++) {
      const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k);
      let u, v;
      if (ny >= nx && ny >= nz) { u = x; v = z; } else if (nx >= nz) { u = z; v = y; } else { u = x; v = y; }
      uv[(i + k) * 2] = u / s; uv[(i + k) * 2 + 1] = v / s;
    }
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2));
  return g;
}

/** A mesh from a geometry and material, placed at x, y, z (metres). */
function mesh(geo, mat, x = 0, y = 0, z = 0, s = 4) { const m = new T.Mesh(metric(geo, s), mat); m.position.set(x, y, z); return m; }
const box = (w, h, d) => new T.BoxGeometry(w, h, d);

/** A square frustum (base w0 at y0, top w1 at y1), centred on x/z. */
function frustum(w0, d0, w1, d1, y0, y1, segs = 4) {
  const g = new T.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, segs, 1, false, Math.PI / 4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    p.setX(i, p.getX(i) * Math.SQRT2 * (top ? w1 : w0) / 2 * Math.SQRT2);
    p.setZ(i, p.getZ(i) * Math.SQRT2 * (top ? d1 : d0) / 2 * Math.SQRT2);
    p.setY(i, top ? y1 : y0);
  }
  return g;
}

/** Extrude a ring of [x east, y north] points (with optional holes) to height h, standing on y0. */
function prism(ring, h, y0 = 0, holes = []) {
  const toV = ([x, n]) => new T.Vector2(x, n);
  const shape = new T.Shape(ring.map(toV));
  for (const hole of holes) shape.holes.push(new T.Path(hole.map(toV)));
  const g = new T.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);      // shape x/y → x/−z; extrusion → up
  g.translate(0, y0, 0);
  return g;
}

function ringArea(r) { let a = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; a += x1 * y2 - x2 * y1; } return a / 2; }
function ccw(r) { return ringArea(r) < 0 ? r.slice().reverse() : r; }
function centroid(r) { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1]; } return [x / r.length, y / r.length]; }
/** Resample a closed ring to n points evenly spaced along its length. */
function resample(r, n) {
  const pts = r.slice(); if (pts.length && (pts[0][0] !== pts.at(-1)[0] || pts[0][1] !== pts.at(-1)[1])) pts.push(pts[0]);
  const seg = []; let L = 0;
  for (let i = 0; i < pts.length - 1; i++) { const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(d); L += d; }
  const out = []; let i = 0, acc = 0;
  for (let k = 0; k < n; k++) {
    const t = (k / n) * L;
    while (i < seg.length - 1 && acc + seg[i] < t) { acc += seg[i]; i++; }
    const f = seg[i] ? (t - acc) / seg[i] : 0;
    out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]);
  }
  return out;
}
/** Footprint rings (local metres) for a model, by role. */
function rings(model, role) {
  const out = [];
  for (const f of footprints?.features ?? []) {
    if (f.properties.target !== model.id || (role && f.properties.role !== role)) continue;
    const g = f.geometry; const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const p of polys) out.push({ ring: p[0].map(([lng, lat]) => local(model, lng, lat)), props: f.properties });
  }
  return out;
}
function points(model, role) {
  return (footprints?.features ?? []).filter(f => f.properties.target === model.id && f.properties.role === role && f.geometry.type === 'Point')
    .map(f => ({ at: local(model, ...f.geometry.coordinates), props: f.properties }));
}

// ------------------------------------------------------------------ textures (drawn, seamless, metric)
const texCache = {};
function canvasTex(key, size, draw, repeat = 1) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.set(repeat, repeat);
  return (texCache[key] = t);
}
function speckle(g, S, base, tones, n, r0 = 0.6, r1 = 1.6, seed = 7) {
  const rand = rng(seed); g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) { g.fillStyle = tones[Math.floor(rand() * tones.length)]; const x = rand() * S, y = rand() * S, r = r0 + rand() * (r1 - r0); g.fillRect(x, y, r, r); }
}
function blocks(g, S, rows, cols, line, jitter, rand, tint) {
  const h = S / rows, w = S / cols;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * w / 2;
    for (let i = -1; i <= cols; i++) {
      if (tint) { g.fillStyle = tint(rand()); g.fillRect(i * w + off, j * h, w, h); }
      g.fillStyle = line; g.fillRect(i * w + off, j * h, 1.5, h);
    }
    g.fillRect(0, j * h, S, 1.5);
  }
  if (jitter) for (let k = 0; k < S * 2; k++) { g.fillStyle = `rgba(0,0,0,${rand() * jitter})`; g.fillRect(rand() * S, rand() * S, 1, 1); }
}
const MAT = {};
function materials() {
  if (MAT.granite) return MAT;
  const std = (o) => new T.MeshStandardMaterial({ roughness: 0.92, metalness: 0, side: T.DoubleSide, ...o });
  // granite (Voortrekker Monument, laager): buff stone, speckled, in 1 m courses (texture = 4 m)
  const granite = canvasTex('granite', 512, (g, S) => {
    speckle(g, S, '#b9a587', ['#a18d70', '#cdbb9d', '#8f7c62', '#d9c9ad', '#7a6a55'], 26000, 0.6, 1.8, 11);
    const rand = rng(3); blocks(g, S, 4, 2, 'rgba(70,58,40,0.16)', 0.02, rand, (r) => `rgba(${r < 0.5 ? '255,245,225' : '60,48,30'},${0.02 + r * 0.035})`);
  });
  const sandstone = canvasTex('sandstone', 512, (g, S) => {
    speckle(g, S, '#d6bf93', ['#cbb385', '#e0cba2', '#c2a877', '#e8d6b0'], 18000, 0.6, 1.4, 21);
    const rand = rng(5); blocks(g, S, 8, 4, 'rgba(110,86,52,0.2)', 0.02, rand, (r) => `rgba(${r < 0.5 ? '255,250,235' : '120,90,50'},${0.02 + r * 0.04})`);
  });
  const roof = canvasTex('roof', 256, (g, S) => {
    g.fillStyle = '#a5563b'; g.fillRect(0, 0, S, S); const rand = rng(9);
    for (let j = 0; j < 12; j++) for (let i = 0; i < 16; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? '255,200,170' : '70,30,15'},${rand() * 0.18})`; g.fillRect(i * 16 + (j % 2) * 8, j * 21.3, 15, 20);
    }
    for (let j = 0; j < 12; j++) { g.fillStyle = 'rgba(60,25,10,0.45)'; g.fillRect(0, j * 21.3 + 18, S, 3); }
  });
  const rubble = canvasTex('rubble', 512, (g, S) => {
    g.fillStyle = '#7e7466'; g.fillRect(0, 0, S, S); const rand = rng(13);
    for (let i = 0; i < 900; i++) { const w = 14 + rand() * 30, h = 9 + rand() * 14, x = rand() * S, y = rand() * S; const v = 95 + rand() * 60;
      g.fillStyle = `rgb(${v + 8},${v},${v - 12})`; g.fillRect(x, y, w, h); g.fillRect(x - S, y, w, h); g.fillRect(x, y - S, w, h); }
    speckle(g, S, 'rgba(0,0,0,0)', ['rgba(40,35,28,0.4)', 'rgba(230,220,200,0.25)'], 9000, 0.6, 1.3, 17);
  });
  const plaster = canvasTex('plaster', 256, (g, S) => speckle(g, S, '#dcb64e', ['#d1aa45', '#e6c463', '#c99f3e'], 7000, 0.8, 2, 19));
  const whiteStone = canvasTex('whitestone', 512, (g, S) => {
    speckle(g, S, '#e4ddcf', ['#d6cebd', '#efe9dd', '#c9c0ad'], 16000, 0.6, 1.4, 23);
    const rand = rng(29); blocks(g, S, 6, 3, 'rgba(110,100,85,0.3)', 0.02, rand);
  });
  const grass = canvasTex('grass', 256, (g, S) => speckle(g, S, '#7f9a4c', ['#6f8a40', '#8faa58', '#5f7a36', '#9db866'], 9000, 0.8, 2.2, 31));
  const paving = canvasTex('paving', 256, (g, S) => { speckle(g, S, '#b7ab96', ['#a99d88', '#c4b9a5'], 6000, 0.6, 1.4, 37); const rand = rng(41); blocks(g, S, 4, 4, 'rgba(80,70,55,0.35)', 0.02, rand); });
  Object.assign(MAT, {
    granite: std({ map: granite }), sandstone: std({ map: sandstone }), roof: std({ map: roof, roughness: 0.8 }),
    rubble: std({ map: rubble }), plaster: std({ map: plaster }), whiteStone: std({ map: whiteStone }),
    grass: std({ map: grass, roughness: 1 }), paving: std({ map: paving }),
    bronze: std({ color: '#5a4630', metalness: 0.55, roughness: 0.45 }),
    darkGlass: std({ color: '#3d3020', roughness: 0.35, metalness: 0.2 }),
    amberGlass: std({ color: '#7a5a22', roughness: 0.3, metalness: 0.25, emissive: '#2a1a04' }),
    iron: std({ color: '#26231f', metalness: 0.6, roughness: 0.5 }),
    slate: std({ color: '#55595a', roughness: 0.85 }),
    water: new T.MeshStandardMaterial({ color: '#36665c', roughness: 0.55, metalness: 0 }),
    rock: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: T.FrontSide }),
    occluder: new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide }),
  });
  return MAT;
}

/** A simple standing figure (illustrative, not a portrait): plinth-less, height h. */
function figure(mat, h, opts = {}) {
  const g = new T.Group();
  const body = new T.Mesh(new T.CylinderGeometry(h * 0.11, h * 0.16, h * 0.62, 10), mat); body.position.y = h * 0.31; g.add(body);
  const chest = new T.Mesh(new T.CylinderGeometry(h * 0.13, h * 0.11, h * 0.18, 10), mat); chest.position.y = h * 0.7; g.add(chest);
  const head = new T.Mesh(new T.SphereGeometry(h * 0.085, 12, 10), mat); head.position.y = h * 0.88; g.add(head);
  if (opts.hat) { const hat = new T.Mesh(new T.CylinderGeometry(h * 0.13, h * 0.13, h * 0.02, 12), mat); hat.position.y = h * 0.95; g.add(hat); }
  if (opts.arms === 'open') for (const s of [-1, 1]) { const a = new T.Mesh(new T.CylinderGeometry(h * 0.035, h * 0.035, h * 0.36, 6), mat); a.position.set(s * h * 0.24, h * 0.72, 0); a.rotation.z = s * 1.0; g.add(a); }
  return g;
}

// ------------------------------------------------------------------ the Big Hole
function buildBigHole(model) {
  const M = materials();
  const g = new T.Group();
  let rim = rings(model, 'pit').filter(r => { const [x, y] = centroid(r.ring); return Math.hypot(x, y) < 300; }).sort((a, b) => Math.abs(ringArea(b.ring)) - Math.abs(ringArea(a.ring)))[0]?.ring;
  if (!rim) { rim = []; for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; rim.push([Math.cos(a) * 231, Math.sin(a) * 226]); } } // 463 m wide, ~17 ha
  rim = resample(ccw(rim), 160);
  const [cx, cy] = centroid(rim);
  // The profile: a sloping funnel through the loose upper ground, then steep walls of shale and kimberlite
  // down to the water 175 m below. Key points: [depth below rim, fraction of the way in to the centre].
  const KEY = [[0, 0], [5, 0.03], [12, 0.07], [20, 0.11], [30, 0.15], [45, 0.18], [80, 0.21], [120, 0.235], [175, 0.26]];
  const inAt = (d) => { for (let k = 1; k < KEY.length; k++) if (d <= KEY[k][0]) { const [d0, f0] = KEY[k - 1], [d1, f1] = KEY[k]; return f0 + (f1 - f0) * (d - d0) / (d1 - d0); } return KEY.at(-1)[1]; };
  const rand = rng(1871);
  const jit = rim.map(() => rand());
  const DEPTHS = []; for (let d = 0; d <= 175; d += d < 40 ? 2.5 : 5) DEPTHS.push(d); if (DEPTHS.at(-1) !== 175) DEPTHS.push(175);
  const levels = DEPTHS.map((d, k) => rim.map(([x, y], i) => {
    const wob = k === 0 ? 0 : (jit[i] - 0.5) * 0.01 + Math.sin(i * 0.7 + d * 0.05) * 0.004 + (d > 30 ? Math.sin(d * 0.9 + i * 0.2) * 0.002 : 0);
    const s2 = 1 - inAt(d) - wob;
    return [cx + (x - cx) * s2, -d, -(cy + (y - cy) * s2)];
  }));
  // rock colour by depth: red-brown topsoil, yellow weathered ground, then bands of grey-blue shale and kimberlite
  const bandNoise = DEPTHS.map(() => (rand() - 0.5) * 0.07);
  const colourAt = (d, i, k) => {
    let c;
    if (d < 5) c = [0.56, 0.37, 0.25]; else if (d < 14) c = [0.68, 0.5, 0.31]; else if (d < 30) c = [0.72, 0.6, 0.4];
    else if (d < 55) c = [0.5, 0.48, 0.44]; else c = [0.34, 0.37, 0.4];
    const n = bandNoise[k] + Math.sin(i * 0.31 + d * 0.11) * 0.025 + (rand() - 0.5) * 0.03;
    const shade = 1 - Math.max(0, d - 30) / 175 * 0.35;                       // darker towards the water
    return c.map(v => Math.max(0, Math.min(1, (v + n) * shade)));
  };
  const pos = [], col = [];
  for (let k = 0; k < levels.length - 1; k++) {
    const A = levels[k], B = levels[k + 1], n = A.length;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ca = colourAt(DEPTHS[k], i, k), cb = colourAt(DEPTHS[k + 1], i, k + 1);
      // inner faces (the wall seen from inside the pit)
      const tri = [[A[i], ca], [A[j], ca], [B[i], cb], [A[j], ca], [B[j], cb], [B[i], cb]];
      for (const [v, c] of tri) { pos.push(v[0], v[1], v[2]); col.push(...c); }
    }
  }
  const wall = new T.BufferGeometry();
  wall.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  wall.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  wall.computeVertexNormals();
  const wallMesh = new T.Mesh(wall, M.rock); wallMesh.renderOrder = 1; g.add(wallMesh);
  // the water, 175 m down
  const bottom = levels.at(-1);
  const water = new T.Mesh(prism(bottom.map(([x, , z]) => [x, -z]), 0.5, -175.5), M.water); water.renderOrder = 1; g.add(water);
  // the ground around the hole hides the parts of the pit that the near rim would hide
  const outer = []; for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; outer.push([cx + Math.cos(a) * 1500, cy + Math.sin(a) * 1500]); }
  const occ = new T.Mesh(prism(outer, 0.01, -0.05, [rim.slice().reverse()]), M.occluder); occ.renderOrder = 0; g.add(occ);
  // a low safety fence along the rim
  const fence = [];
  for (let i = 0; i < rim.length; i += 2) fence.push(new T.Vector3(cx + (rim[i][0] - cx) * 1.012, 1.2, -(cy + (rim[i][1] - cy) * 1.012)));
  const curve = new T.CatmullRomCurve3(fence, true);
  g.add(new T.Mesh(new T.TubeGeometry(curve, 400, 0.25, 4, true), M.iron));
  return g;
}

// ------------------------------------------------------------------ Voortrekker Monument
function buildVoortrekker(model) {
  const M = materials();
  const g = new T.Group();
  const laagerR = (() => {
    const d = [];
    for (const f of footprints?.features ?? []) {
      if (f.properties.target !== model.id || f.properties.role !== 'wall' || f.geometry.type !== 'LineString') continue;
      for (const [lng, lat] of f.geometry.coordinates) { const [x, y] = local(model, lng, lat); const r = Math.hypot(x, y); if (r > 35 && r < 80) d.push(r); }
    }
    d.sort((a, b) => a - b);
    return d.length >= 10 ? d[Math.floor(d.length / 2)] : 52;   // OpenStreetMap gives about 54 m
  })();
  // terrace inside the laager and the monument's stepped podium
  g.add(mesh(new T.CylinderGeometry(laagerR + 2, laagerR + 3, 1.5, 96), M.paving, 0, 0.75, 0, 4));
  g.add(mesh(box(50, 1.5, 50), M.granite, 0, 2.25, 0));
  g.add(mesh(box(46, 1.5, 46), M.granite, 0, 3.75, 0));
  // stairs on the north side (the entrance faces north)
  for (let s = 0; s < 5; s++) g.add(mesh(box(16, 0.6, 2), M.granite, 0, 1.5 + s * 0.6, -(25 + 8 - s * 1.6), 2));
  // the body: battered walls, a chevron band, then the rounded crown that gives the monument its profile
  // (40 m in all from the podium's foot)
  const B = 4.5, BODY = 19.5, BAND = 1.2, TOP = 40;
  g.add(mesh(frustum(40, 40, 38.6, 38.6, B, B + BODY), M.granite));
  g.add(mesh(box(39.2, BAND, 39.2), M.granite, 0, B + BODY + BAND / 2, 0));
  const y0 = B + BODY + BAND, H = TOP - 0.6 - y0, STEPS = 12;
  for (let i = 0; i < STEPS; i++) {
    const t0 = i / STEPS, t1 = (i + 1) / STEPS;
    const w = (t) => 22 + (38.6 - 22) * Math.sqrt(Math.max(0, 1 - t * t));   // a quarter-ellipse shoulder
    g.add(mesh(frustum(w(t0), w(t0), w(t1), w(t1), y0 + t0 * H, y0 + t1 * H), M.granite));
  }
  // the dome's oculus ring on top
  g.add(mesh(new T.TorusGeometry(3.2, 0.5, 6, 24).rotateX(Math.PI / 2), M.granite, 0, TOP - 0.4, 0));
  // the great arched window in each face (amber glass in a stone surround)
  const arch = new T.Shape(); const aw = 3.6, ay0 = 0, ay1 = 10;
  arch.moveTo(-aw, ay0); arch.lineTo(aw, ay0); arch.lineTo(aw, ay1); arch.absarc(0, ay1, aw, 0, Math.PI, false); arch.lineTo(-aw, ay0);
  const archGeo = new T.ExtrudeGeometry(arch, { depth: 0.5, bevelEnabled: false });
  for (let f = 0; f < 4; f++) {
    const w = new T.Mesh(metric(archGeo.clone(), 4), M.amberGlass);
    const r = new T.Group(); r.add(w); w.position.set(0, B + 6.5, 19.7);
    r.rotation.y = f * Math.PI / 2; g.add(r);
    // the stone frame around it
    const frame = new T.Mesh(metric(new T.TorusGeometry(aw + 0.6, 0.6, 6, 20, Math.PI), 2), M.granite);
    frame.position.set(0, B + 6.5 + ay1, 19.95); r.add(frame);
  }
  // the four corner statues: Retief, Pretorius, Potgieter and the "unknown leader" (each about 5.5 m)
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    g.add(mesh(box(4, 3.2, 4), M.granite, sx * 21.5, B + 1.6, sz * 21.5));
    const fig = figure(M.granite, 5.5, { hat: true }); fig.position.set(sx * 21.5, B + 3.2, sz * 21.5); fig.rotation.y = Math.atan2(sx, sz); g.add(fig);
  }
  // Anton van Wouw's bronze Voortrekker woman and children at the foot (about 4 m), with the black wildebeest
  // reliefs on either side
  g.add(mesh(box(5, 2.2, 3), M.granite, 0, B + 1.1, -22.2));
  const mother = figure(M.bronze, 4); mother.position.set(0, B + 2.2, -22.2); g.add(mother);
  for (const s of [-1, 1]) { const c = figure(M.bronze, 1.9); c.position.set(s * 1.1, B + 2.2, -22.6); g.add(c); }
  for (const s of [-1, 1]) g.add(mesh(box(7, 3.2, 0.5), M.darkGlass, s * 9, B + 4, -20.3, 2));
  // the laager: 64 granite ox-wagons in a ring, with a gap for the gate on the north side
  const wheel = new T.CylinderGeometry(0.85, 0.85, 0.25, 14).rotateZ(Math.PI / 2);
  const gate = 0.11;
  for (let i = 0; i < 64; i++) {
    const a = -Math.PI / 2 + gate / 2 + (i + 0.5) * (Math.PI * 2 - gate) / 64;
    const x = Math.cos(a) * laagerR, z = Math.sin(a) * laagerR;
    const wg = new T.Group(); wg.position.set(x, 1.5, z); wg.rotation.y = -a - Math.PI / 2;
    const len = (Math.PI * 2 - gate) * laagerR / 64 * 0.96;
    wg.add(mesh(box(len, 1.5, 1.3), M.granite, 0, 1.15, 0, 2));
    const hood = new T.Mesh(metric(new T.CylinderGeometry(0.75, 0.75, len * 0.86, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), 2), M.granite);
    hood.position.set(0, 1.9, 0); wg.add(hood);
    for (const s of [-1, 1]) for (const f of [-1, 1]) { const w = new T.Mesh(metric(wheel.clone(), 2), M.granite); w.position.set(s * len * 0.3, 0.85, f * 0.72); w.rotation.y = Math.PI / 2; wg.add(w); }
    g.add(wg);
  }
  // the wrought-iron gate with its assegai motif
  for (let i = -6; i <= 6; i++) g.add(mesh(box(0.12, 2.6, 0.12), M.iron, i * 0.45, 2.8, -laagerR, 1));
  return g;
}

// ------------------------------------------------------------------ Union Buildings
function buildUnionBuildings(model) {
  const M = materials();
  const g = new T.Group();
  const SEC = 95, HALF = 142.5, R = 46;
  // the long axis follows the building's OSM outline if there is one; otherwise east–west
  const near = (r) => { const [x, y] = centroid(r); return Math.hypot(x, y) < model.radius * 0.6; };
  const fp = rings(model, 'building').map(r => r.ring).filter(near).sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0];
  if (fp) {   // the long axis of the real outline (principal axis of its vertices); OpenStreetMap gives about 13° off east–west
    const [cx, cy] = centroid(fp); let sxx = 0, syy = 0, sxy = 0;
    for (const [x, y] of fp) { sxx += (x - cx) ** 2; syy += (y - cy) ** 2; sxy += (x - cx) * (y - cy); }
    g.rotation.y = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  }
  // wings: basement + three floors, with red-tiled hipped roofs and end pavilions
  for (const s of [-1, 1]) {
    const x0 = s * (SEC / 2), x1 = s * HALF, cx = (x0 + x1) / 2, w = Math.abs(x1 - x0);
    g.add(mesh(box(w, 3, 34), M.sandstone, cx, 1.5, -10));
    g.add(mesh(box(w - 6, 15, 26), M.sandstone, cx, 10.5, -10));
    g.add(mesh(frustum(w - 6, 26, w - 18, 6, 18, 24), M.roof, cx, 0, -10, 2));
    // pavilion at the outer end and where the wing meets the tower
    for (const px of [x1 - s * 9, x0 + s * 9]) {
      g.add(mesh(box(18, 19, 34), M.sandstone, px, 9.5, -10));
      g.add(mesh(frustum(18, 34, 8, 22, 19, 25), M.roof, px, 0, -10, 2));
    }
    // rows of windows (dark) on the south front
    for (let k = 0; k < Math.floor(w / 6); k++) for (const y of [7, 11.5, 16]) g.add(mesh(box(1.6, 2.2, 0.3), M.darkGlass, x0 + s * (6 + k * 6), y, -10 + 13.1, 1));
  }
  // the semicircular colonnade behind the amphitheatre (opening south), with the curved building behind it
  const curved = new T.Mesh(metric(new T.CylinderGeometry(R + 9, R + 9, 16, 48, 1, true, -Math.PI / 2, Math.PI), 4), M.sandstone);
  curved.position.set(0, 8, 0); curved.rotation.y = Math.PI; g.add(curved);
  const curvedRoof = new T.Mesh(metric(new T.RingGeometry(R - 1, R + 10, 48, 1, 0, Math.PI).rotateX(-Math.PI / 2), 2), M.roof);
  curvedRoof.position.y = 16.05; g.add(curvedRoof);
  const ent = new T.Mesh(metric(new T.CylinderGeometry(R, R, 2, 48, 1, true, -Math.PI / 2, Math.PI), 2), M.sandstone);
  ent.position.y = 14; ent.rotation.y = Math.PI; g.add(ent);
  for (let i = 0; i <= 28; i++) {
    const a = Math.PI + (i / 28) * Math.PI;
    const col = new T.Mesh(metric(new T.CylinderGeometry(0.6, 0.7, 10, 10), 2), M.sandstone);
    col.position.set(Math.cos(a) * R, 1 + 6, Math.sin(a) * R); col.scale.y = 1.2; g.add(col);
  }
  const step = new T.Mesh(metric(new T.RingGeometry(R - 2, R + 2, 48, 1, 0, Math.PI).rotateX(-Math.PI / 2), 2), M.sandstone); step.position.y = 1; g.add(step);
  // the twin domed towers (60 m with the Atlas statues), one at each end of the colonnade
  for (const s of [-1, 1]) {
    const x = s * (SEC / 2 - 2), z = 0;
    g.add(mesh(box(13, 30, 13), M.sandstone, x, 15, z));
    g.add(mesh(box(14, 1.2, 14), M.sandstone, x, 30.6, z));
    g.add(mesh(new T.CylinderGeometry(5.4, 5.8, 9, 8), M.sandstone, x, 35.7, z));
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; g.add(mesh(new T.CylinderGeometry(0.35, 0.35, 6, 6), M.sandstone, x + Math.cos(a) * 6.2, 35.5, z + Math.sin(a) * 6.2, 2)); }
    const dome = new T.Mesh(metric(new T.SphereGeometry(5.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 2), M.roof); dome.position.set(x, 40.2, z); dome.scale.y = 1.35; g.add(dome);
    g.add(mesh(new T.CylinderGeometry(1, 1.2, 4.5, 8), M.sandstone, x, 49.5, z, 2));
    g.add(mesh(new T.SphereGeometry(1.4, 12, 10), M.bronze, x, 54.6, z));        // the globe Atlas holds
    const atlas = figure(M.bronze, 4); atlas.position.set(x, 51.8, z); g.add(atlas);
  }
  // the amphitheatre (now the Nelson Mandela Amphitheatre): terraces stepping down inside the colonnade
  for (let k = 0; k < 5; k++) {
    const t = new T.Mesh(metric(new T.RingGeometry(Math.max(0.5, R - 8 - k * 8), R - 2 - k * 8, 40, 1, 0, Math.PI).rotateX(-Math.PI / 2), 3), k % 2 ? M.paving : M.grass);
    t.position.y = 0.9 - k * 0.15; g.add(t);
  }
  // terraced gardens below (south), with the statues the outline data places, or in the usual order
  for (let k = 0; k < 4; k++) {
    g.add(mesh(box(240 - k * 20, 0.8, 28), M.grass, 0, 0.4 - k * 0.12, 40 + k * 30, 4));
    g.add(mesh(box(240 - k * 20, 0.82, 2.4), M.paving, 0, 0.41 - k * 0.12, 26.8 + k * 30, 4));
  }
  g.add(mesh(box(6, 0.85, 120), M.paving, 0, 0.42, 82, 4));
  const statues = points(model, 'statue');
  const mandela = statues.find(s => /mandela/i.test(s.props.name ?? ''));
  const botha = statues.find(s => /botha/i.test(s.props.name ?? ''));
  const place = (s, fallback) => {
    if (!s) return fallback;
    const v = new T.Vector3(s.at[0], 0, -s.at[1]).applyAxisAngle(new T.Vector3(0, 1, 0), -g.rotation.y); return [v.x, v.z];
  };
  const [mx, mz] = place(mandela, [0, 72]);
  g.add(mesh(box(4, 2, 4), M.granite, mx, 1, mz, 2));
  const nm = figure(M.bronze, 9, { arms: 'open' }); nm.position.set(mx, 2, mz); nm.rotation.y = Math.PI; g.add(nm);
  const [bx, bz] = place(botha, [0, 128]);
  g.add(mesh(box(5, 3, 8), M.granite, bx, 1.5, bz, 2));
  const horse = new T.Mesh(new T.BoxGeometry(1.4, 1.8, 4.2), M.bronze); horse.position.set(bx, 4.4, bz); g.add(horse);
  const rider = figure(M.bronze, 2.6); rider.position.set(bx, 5.2, bz); g.add(rider);
  return g;
}

// ------------------------------------------------------------------ Castle of Good Hope
function buildCastle(model) {
  const M = materials();
  const g = new T.Group();
  let outline = rings(model, 'fort').sort((a, b) => Math.abs(ringArea(b.ring)) - Math.abs(ringArea(a.ring)))[0]?.ring;
  const tipsDir = [];
  if (!outline) {   // a regular bastioned pentagon: bastions about 180 m apart, Leerdam to the west
    outline = [];
    const Rb = 180 / (2 * Math.sin(Math.PI / 5)), Rc = Rb * 0.62;
    for (let k = 0; k < 5; k++) {
      const a = Math.PI - k * (2 * Math.PI / 5);    // west, then clockwise
      const p = (r, da) => [Math.cos(a + da) * r, Math.sin(a + da) * r];
      outline.push(p(Rc * 1.02, 0.3), p(Rb * 0.78, 0.24), p(Rb, 0), p(Rb * 0.78, -0.24), p(Rc * 1.02, -0.3));
    }
  }
  outline = ccw(outline);
  const [cx, cy] = centroid(outline);
  const dist = outline.map(([x, y]) => Math.hypot(x - cx, y - cy));
  // bastion tips: the five points farthest out, at least 40° apart
  const order = dist.map((d, i) => i).sort((a, b) => dist[b] - dist[a]);
  for (const i of order) {
    const a = Math.atan2(outline[i][1] - cy, outline[i][0] - cx);
    if (tipsDir.every(t => Math.abs(Math.atan2(Math.sin(a - t), Math.cos(a - t))) > 0.7)) tipsDir.push(a);
    if (tipsDir.length === 5) break;
  }
  const segDist = (px, py, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
  const dmin = Math.min(...outline.map((p, i) => segDist(cx, cy, p, outline[(i + 1) % outline.length])));
  const apothem = Math.max(20, dmin - 14), vr = apothem / Math.cos(Math.PI / 5);
  const sorted = tipsDir.slice().sort((a, b) => a - b);
  const court = sorted.map(a => [cx + Math.cos(a) * vr, cy + Math.sin(a) * vr]);
  // ramparts: stone faces, grassed tops, curtain walls about 10 m high
  const ramp = new T.Mesh(metric(prism(outline, 10, 0, [court.slice().reverse()]), 4), [MAT.grass, MAT.rubble]);
  g.add(ramp);
  // name the bastions: Leerdam is the one nearest west, then clockwise (decreasing angle)
  const west = sorted.reduce((b, a) => Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < Math.abs(Math.atan2(Math.sin(b - Math.PI), Math.cos(b - Math.PI))) ? a : b);
  const cw = sorted.slice().sort((a, b) => ((west - a + 4 * Math.PI) % (2 * Math.PI)) - ((west - b + 4 * Math.PI) % (2 * Math.PI)));
  const tip = (k) => [cx + Math.cos(cw[k]) * vr, cy + Math.sin(cw[k]) * vr];
  // yellow-painted buildings inside along the curtain walls, and the courtyard paving
  g.add(mesh(prism(court, 0.2, 0), MAT.paving));
  for (let k = 0; k < 5; k++) {
    const [ax, ay] = court[k], [bx, by] = court[(k + 1) % 5];
    const mx = (ax + bx) / 2, my = (ay + by) / 2, len = Math.hypot(bx - ax, by - ay) * 0.62, ang = Math.atan2(by - ay, bx - ax);
    const nx = cx - mx, ny = cy - my, nl = Math.hypot(nx, ny);
    const bxp = mx + nx / nl * 6, byp = my + ny / nl * 6;
    const b = mesh(box(len, 8, 10), MAT.plaster, bxp, 4, -byp); b.rotation.y = ang; g.add(b);
    const r = mesh(frustum(len, 10, len - 4, 2, 8, 11), MAT.slate, bxp, 0, -byp, 2); r.rotation.y = ang; g.add(r);
  }
  // the Kat: the cross wall from Katzenellenbogen towards the middle of the Leerdam–Oranje side, 116 m × 12 m × 3.5 m
  const [kx, ky] = tip(2); const [lx, ly] = tip(0), [ox, oy] = tip(4);
  const tx = (lx + ox) / 2 - kx, ty = (ly + oy) / 2 - ky, tl = Math.hypot(tx, ty), L = Math.min(116, tl * 0.92);
  const kat = mesh(box(L, 12, 3.5), MAT.plaster, kx + tx / tl * L / 2, 6, -(ky + ty / tl * L / 2)); kat.rotation.y = Math.atan2(ty, tx); g.add(kat);
  const katRoof = mesh(frustum(L, 7, L - 3, 1, 12, 14), MAT.slate, kx + tx / tl * L / 2, 0, -(ky + ty / tl * L / 2), 2); katRoof.rotation.y = Math.atan2(ty, tx); g.add(katRoof);
  return g;
}

// ------------------------------------------------------------------ National Women's Monument
function buildVrouemonument() {
  const M = materials();
  const g = new T.Group();
  g.add(mesh(box(14, 1, 14), M.sandstone, 0, 0.5, 0));
  g.add(mesh(box(8, 2.5, 8), M.sandstone, 0, 2.25, 0));
  g.add(mesh(frustum(4.2, 4.2, 2.3, 2.3, 3.5, 33), M.sandstone));
  g.add(mesh(frustum(2.3, 2.3, 0.05, 0.05, 33, 35.2), M.sandstone, 0, 0, 0, 2));
  // low semicircular walls on two sides
  for (const s of [-1, 1]) {
    const th = s > 0 ? Math.PI * 0.27 : Math.PI * 1.27, len = Math.PI * 0.46;   // east and west of the obelisk
    const w = new T.Mesh(metric(new T.CylinderGeometry(13, 13, 3, 24, 1, true, th, len), 2), M.sandstone);
    w.position.y = 1.5; g.add(w);
    const cap = new T.Mesh(metric(new T.RingGeometry(12.4, 13.6, 24, 1, th - Math.PI / 2, len).rotateX(-Math.PI / 2), 2), M.sandstone);
    cap.position.y = 3.02; g.add(cap);
  }
  // the bronze group of two women and a dying child, on its plinth in front
  g.add(mesh(box(3, 2.4, 2.2), M.sandstone, 0, 1.2, -6.5));
  const w1 = figure(M.bronze, 2.3); w1.position.set(-0.5, 2.4, -6.5); g.add(w1);
  const w2 = figure(M.bronze, 2.1); w2.position.set(0.6, 2.4, -6.6); g.add(w2);
  return g;
}

// ------------------------------------------------------------------ Paardekraal Monument
function buildPaardekraal() {
  const M = materials();
  const g = new T.Group();
  g.add(mesh(box(12, 1, 12), M.whiteStone, 0, 0.5, 0));
  g.add(mesh(box(8, 5, 8), M.whiteStone, 0, 3.5, 0));
  for (let f = 0; f < 4; f++) {   // the gated chamber over the cairn
    const r = new T.Group(); r.rotation.y = f * Math.PI / 2; g.add(r);
    const arch = new T.Mesh(metric(new T.BoxGeometry(2.4, 3.2, 0.3), 1), M.iron); arch.position.set(0, 2.6, 4.05); r.add(arch);
  }
  g.add(mesh(box(8.6, 0.8, 8.6), M.whiteStone, 0, 6.4, 0));
  g.add(mesh(frustum(4, 4, 2.2, 2.2, 6.8, 16.6), M.whiteStone));
  g.add(mesh(frustum(2.2, 2.2, 0.1, 0.1, 16.6, 18.3), M.whiteStone, 0, 0, 0, 2));
  return g;
}

// ------------------------------------------------------------------ Fort Harlech blockhouse
function buildBlockhouse() {
  const M = materials();
  const g = new T.Group();
  g.add(mesh(box(7, 4, 7), M.rubble, 0, 2, 0, 2));
  g.add(mesh(box(7.4, 3.4, 7.4), M.rubble, 0, 5.7, 0, 2));
  g.add(mesh(frustum(7.8, 7.8, 1, 1, 7.4, 9.4), M.iron, 0, 0, 0, 2));
  for (let f = 0; f < 4; f++) for (let k = -1; k <= 1; k++) {
    const r = new T.Group(); r.rotation.y = f * Math.PI / 2; g.add(r);
    const l = new T.Mesh(new T.BoxGeometry(0.25, 0.7, 0.2), M.darkGlass); l.position.set(k * 1.8, 5.8, 3.72); r.add(l);
  }
  return g;
}

// ------------------------------------------------------------------ the map layer
function matrixFor(model) {
  const mc = maplibregl.MercatorCoordinate.fromLngLat([model.lng, model.lat], 0);
  const s = mc.meterInMercatorCoordinateUnits();
  return new T.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new T.Vector3(s, -s, s)).multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
}

function visibleModels() {
  if (!map || map.getZoom() < MIN_ZOOM) return [];
  const b = map.getBounds();
  const pad = 0.02;
  return MODELS.filter(m => m.lng > b.getWest() - pad && m.lng < b.getEast() + pad && m.lat > b.getSouth() - pad && m.lat < b.getNorth() + pad);
}

const layer = {
  id: 'replicas', type: 'custom', renderingMode: '3d',
  onAdd(m, gl) {
    this.camera = new T.Camera();
    this.renderer = new T.WebGLRenderer({ canvas: m.getCanvas(), context: gl, antialias: true });
    this.renderer.autoClear = false;
    this.lights = new T.Group();
    this.lights.add(new T.HemisphereLight('#fff4dc', '#5d4b2e', 1.6));
    const sun = new T.DirectionalLight('#fff1d6', 2.4); sun.position.set(-0.45, 1, -0.75); this.lights.add(sun);   // a northern, afternoon sun
    const fill = new T.DirectionalLight('#cfe0ff', 0.5); fill.position.set(0.6, 0.5, 0.8); this.lights.add(fill);
  },
  render(gl, args) {
    const vis = visibleModels();
    if (!vis.length) return;
    const mvp = new T.Matrix4().fromArray(args.defaultProjectionData.mainMatrix);
    this.renderer.resetState();
    this.renderer.clearDepth();
    for (const model of vis) {
      let b = built.get(model.id);
      if (!b) {
        try { const group = model.build(model); const scene = new T.Scene(); scene.add(group); scene.add(this.lights.clone()); b = { scene, matrix: matrixFor(model) }; }
        catch (e) { console.warn('replica', model.id, e); b = { scene: null }; }
        built.set(model.id, b);
      }
      if (!b.scene) continue;
      this.camera.projectionMatrix = mvp.clone().multiply(b.matrix);
      this.renderer.render(b.scene, this.camera);
    }
  },
};

function updateChip() {
  const vis = visibleModels();
  if (!chip) return;
  chip.hidden = !vis.length;
  if (!vis.length) { if (pop) pop.hidden = true; return; }
  const names = vis.map(m => lang === 'af' ? m.title_af : m.title).join(' · ');
  chip.querySelector('.rc-names').textContent = names;
  if (pop && !pop.hidden) renderPop(vis);
}
function renderPop(vis = visibleModels()) {
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  pop.innerHTML = `<h4>${esc(tt('replica.how', 'How these replicas are made'))}</h4><p class="rc-note">${esc(tt('replica.note', 'Illustrations built from published measurements and, where available, real outlines from OpenStreetMap. Details are simplified; statues are stand-in figures, not portraits.'))}</p>` +
    vis.map(m => `<div class="rc-model"><b>${esc(lang === 'af' ? m.title_af : m.title)}</b><ul>${m.facts.map(f => `<li>${esc(lang === 'af' ? f[1] : f[0])} <a href="${esc(f[2])}" target="_blank" rel="noopener">${esc(tt('replica.source', 'source'))}</a></li>`).join('')}</ul></div>`).join('') +
    `<p class="rc-osm">${esc(tt('replica.osm', 'Outlines © OpenStreetMap contributors (ODbL)'))}</p>`;
}

async function ensure() {
  if (layerAdded || loading) return loading;
  if (!visibleModels().length) return;
  loading = (async () => {
    T = await import('../vendor/three/three.min.mjs');
    try { footprints = await (await fetch(new URL('../geo/footprints.geojson', import.meta.url))).json(); } catch { footprints = null; }
    const before = ['rec-pins', 'records-pins', 'poi-dots', 'place-labels'].find(id => map.getLayer(id));
    map.addLayer(layer, before);
    layerAdded = true;
    map.triggerRepaint();
  })().catch(e => { console.warn('replicas unavailable', e); loading = null; });
  return loading;
}

/** Start watching the view; replicas load the first time one is in view at close zoom. */
export function initReplicas(m, stage, { t, getLang } = {}) {
  map = m; if (t) tt = t; lang = getLang?.() ?? 'en';
  chip = document.createElement('div');
  chip.className = 'replica-chip'; chip.hidden = true;
  chip.innerHTML = `<span class="rc-badge">3D</span> <span class="rc-label"></span> <span class="rc-names"></span> <button type="button" class="rc-how" aria-expanded="false"></button>`;
  pop = document.createElement('div'); pop.className = 'replica-pop'; pop.hidden = true;
  stage.append(chip, pop);
  const relabel = () => { chip.querySelector('.rc-label').textContent = tt('replica.label', 'Replica (illustration):'); chip.querySelector('.rc-how').textContent = tt('replica.how_short', 'How it\'s made'); };
  relabel();
  chip.querySelector('.rc-how').addEventListener('click', () => { pop.hidden = !pop.hidden; chip.querySelector('.rc-how').setAttribute('aria-expanded', String(!pop.hidden)); if (!pop.hidden) renderPop(); });
  const tick = () => { ensure(); updateChip(); };
  map.on('moveend', tick); map.on('zoomend', tick);
  tick();
  return { relabel: (l) => { lang = l; relabel(); updateChip(); } };
}

/** The replica (if any) for a site record, so the record's card can offer "View in 3D". */
export function replicaFor(id) { return MODELS.find(m => m.id === id) ?? null; }

/** Fly to a replica with a good oblique view. */
export function viewReplica(id) {
  const m = replicaFor(id); if (!m || !map) return;
  const zoom = m.radius > 250 ? 15.6 : m.radius > 150 ? 16.4 : m.radius > 80 ? 17 : 17.8;
  map.flyTo({ center: [m.lng, m.lat], zoom, pitch: 58, bearing: -20, duration: 2200, essential: true });
}
