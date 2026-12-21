import { vegkop } from './vegkop.js?v=vegkop1984';
import { infoClose } from './info-close.js';
// 3D replicas of landmarks, drawn on the map when the viewer zooms in close (owner, 4 Dec 2026).
//
// These are illustrations, not surveys. Each is built from published measurements (cited below and
// shown to the viewer), and, where OpenStreetMap has it, the landmark's real outline
// (geo/footprints.geojson, © OpenStreetMap contributors, ODbL). three.js (vendor/three, MIT) is only
// loaded the first time a replica comes into view, so the map stays light for everyone else.
//
// Coordinates: each model is built in metres around its origin, x = east, y = up, z = south.

import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';

const vegId = 'site-vegkop-monument';
const MIN_ZOOM = 9.4;
// Replicas are enlarged when the map is zoomed out, so a monument can be seen without zooming right in (owner,
// 8 Dec 2026: "they don't need to be according to scale, they must be visible"). Each keeps at least about
// MIN_PX pixels across, up to MAX_SCALE times its real size, and returns to true scale close up. CORE is the size
// of the building itself in metres (without its grounds).
const MIN_PX = 48, MAX_SCALE = 60;
const CORE = { 'site-slagtersnek-monument': 4.9, 'site-fort-amiel': 9.1, 'site-big-hole-kimberley': 460, 'site-voortrekker-monument': 40, 'site-union-buildings': 285, 'site-castle-of-good-hope': 230,
  'site-vrouemonument': 40, 'site-paardekraal-monument': 16, 'site-fort-harlech': 10, 'site-danie-theron-gedenksuil': 24.84 };
const CAP = { 'site-big-hole-kimberley': 1.5 };
function enlarge(model) {
  if (!map) return 1;
  const mPerPx = 78271.517 * Math.cos(model.lat * Math.PI / 180) / 2 ** map.getZoom();
  if (model.id === vegId) {
    const px = Math.min(124,44 * 2 ** ((map.getZoom()-5)/6));
    return Math.max(1,px * mPerPx / 30.7);
  }
  if (model.id === lighthouseId) {
    const height = Math.min(174, 52 * 2 ** ((map.getZoom()-5)/7));
    return Math.max(1, height * mPerPx / 33);
  }
  return Math.min(CAP[model.id] ?? MAX_SCALE, Math.max(1, MIN_PX * mPerPx / (CORE[model.id] ?? 50)));
}
let T = null;                 // three.js, once loaded
let map = null, layerAdded = false, loading = null, footprints = null;
let chip = null, pop = null, lang = 'en', tt = (k, fb) => fb, getTime = () => Infinity;
const built = new Map();      // id → { group, matrix }

// ------------------------------------------------------------------ the landmarks
// facts: what the replica is built from, with the source the viewer can open.
const lighthouseId = 'Q7538646';
let riseStart = null;
export const MODELS = [
  {id:vegId, lng:27.91405556, lat:-27.47766667, radius:16, from:1984+9/12,
    build:()=>vegkop(T), title:'Vegkop Monument',title_af:'Vegkop-monument',
    facts:[['Steynberg monument, 10 October 1984. The dimensions and patina are estimated from photographs.','Steynberg-monument, 10 Oktober 1984. Afmetings en patina is uit foto’s beraam.','https://epub.ub.uni-muenchen.de/75609/1/10.1515_9783110668797.pdf#page=111']]},
  {id:lighthouseId,lng:18.31926,lat:-34.14849,radius:6,from:1919,build:()=>buildSlangkop(),
   title:'Slangkop Lighthouse',title_af:'Slangkop-vuurtoring',
   facts:[['33 m cast-iron tower of 272 plates, commissioned on 4 March 1919. Tilted for legibility on flat maps.',
   'Gietystertoring van 33 m uit 272 plate, op 4 Maart 1919 in gebruik geneem. Skuins vertoon op plat kaarte.',
   'https://lighthousessouthafrica.com/uploads/1/3/7/1/137110215/slangkop_point_lighthouse.pdf']]},
  {id:'site-slagtersnek-monument',lng:25.81,lat:-32.74,radius:9,from:1916+68/366,build:buildSlagtersnek,title:'Slagtersnek Monument',title_af:'Slagtersnek-monument',facts:[['Photo-based reconstruction; dimensions and position approximate.','Foto-gebaseerde rekonstruksie; afmetings en ligging benaderd.','https://www.karooheartland.com/listings/slagtersnek-monument/']]},
  { id: 'site-fort-amiel', lng: 29.9215, lat: -27.7466, radius: 18, from: 1876, build: buildFortAmiel, title: 'Fort Amiel', title_af: 'Fort Amiel', facts: [['Photo-based exterior reconstruction: dimensions and compass orientation are approximate.', 'Foto-gebaseerde buitekantrekonstruksie: afmetings en kompasoriëntasie is benaderd.', 'https://newcastle.gov.za/venues/museum/']] },
  { id: 'site-danie-theron-gedenksuil', lng: 27.437186, lat: -26.451703, radius: 40, from: 1950 + 8/12, build: buildTheronMemorial,
    title: 'Danie Theron Gedenksuil', title_af: 'Danie Theron-gedenksuil',
    facts: [
      ['A 19.96 m rectangular pillar (1.37 × 0.76 m), a separate column of 50 concrete segments, and a copper flame rising 4.88 m above the pillar; total 24.84 m. The folded ribbon and raised lettering follow three supplied photographs; base, orientation and exact metal dimensions remain approximate.',
       '\'n Reghoekige suil van 19,96 m (1,37 × 0,76 m), n afsonderlike kolom van 50 betonsegmente, en n kopervlam wat 4,88 m bo die suil uitstyg; totaal 24,84 m. Die gevoude lint en verhewe letters volg drie verskafte foto\'s; basis, oriëntasie en presiese metaalafmetings bly benaderd.',
       'https://afrikanergeskiedenis.co.za/danie-theron-monument-gatsrand/'],
      ['Unveiled 9 September 1950, about 50 m from the reported place of Theron’s death.', 'Op 9 September 1950 onthul, sowat 50 m van Theron se gerapporteerde sterfplek.', 'https://es.org.za/danie-theron-gedenksuil/']
    ] },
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
      ['Proportions measured from Gerard Moerdijk\'s 1938 elevation and section (University of Pretoria): a 27.5 m square tower on a podium whose walls flare out at the foot, a band of chevrons at 26 m, faces that curve back above 30 m, and a 15.8 m parapet round the top. Open "Explore the 3D model" on the card to turn it, cut it open and see the sunbeam of 16 December.',
        'Verhoudings afgemeet van Gerard Moerdijk se aansig en deursnee van 1938 (Universiteit van Pretoria): \'n toring van 27,5 m in die vierkant op \'n podium waarvan die mure onder uitswaai, \'n band chevrons op 26 m, kante wat bo 30 m terugbuig, en \'n borswering van 15,8 m bo-op. Kies "Verken die 3D-model" op die kaart om dit te draai, oop te sny en die sonstraal van 16 Desember te sien.',
        'https://repository.up.ac.za/items/1532bc8a-f1fb-4060-a372-a8b561cfbcd8'],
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
  { id: 'site-castle-of-good-hope', lng: 18.427584, lat: -33.925809, radius: 200, from: 1679 + 115 / 365, build: buildCastle,
    title: 'Castle of Good Hope', title_af: 'Kasteel die Goeie Hoop',
    facts: [
      ['A five-bastioned stone fort, built 1666–1679, drawn as it stands today on its OpenStreetMap outline: about 145 m from bastion point to bastion point (planned as 150 m), curtain walls about 10 m high with Leerdam and Oranje built higher, and a moat 25 m wide, with water where the photographs show it. Open "Explore the 3D model" on the card for the detailed model.',
        '\'n Klipfort met vyf bastions, gebou 1666–1679, geteken soos dit vandag staan op sy OpenStreetMap-buitelyn: sowat 145 m van bastionpunt tot bastionpunt (as 150 m beplan), kortinamure sowat 10 m hoog met Leerdam en Oranje hoër gebou, en \'n grag 25 m breed, met water waar die foto\'s dit wys. Kies "Verken die 3D-model" op die kaart vir die gedetailleerde model.',
        'https://sahris.sahra.org.za/sites/920180056'],
      ['The gateway and bell tower of 1682–1684 in klompjes brick with a stone portal; the Kat, a cross wall 12 m high from Katzenellenbogen to the middle of the Leerdam–Oranje curtain, with the Kat balcony of 1786–1790; the Dolphin Pool court behind it. Heights inside are read off the Zamani Project\'s elevation (2011); other sizes are estimated from the owner\'s photographs.',
        'Die poort en kloktoring van 1682–1684 in klompiesteen met \'n klipportaal; die Kat, \'n dwarsmuur 12 m hoog van Katzenellenbogen tot die middel van die Leerdam–Oranje-kortina, met die Katbalkon van 1786–1790; die Dolfynpoel-binnehof daaragter. Hoogtes binne is van die Zamani-projek se aansig (2011) afgelees; ander afmetings is uit die eienaar se foto\'s beraam.',
        'https://www.gatewayguides.co.za/Downloads/TheCastle.pdf'],
    ] },
  { id: 'site-vrouemonument', lng: 26.208357, lat: -29.141603, radius: 60, from: 1913 + 349/365, build: buildVrouemonument,
    title: 'National Women\'s Monument', title_af: 'Nasionale Vrouemonument',
    facts: [
      ['A 36.5 m needle of Kroonstad sandstone over Anton van Wouw\'s bronze group, between inscribed wing walls with two bronze reliefs, on a round raised courtyard. Other dimensions are measured from photographs; the north-facing stair is approximate.',
        '\'n Naald van 36,5 m in Kroonstadse sandsteen bo Anton van Wouw se bronsgroep, tussen ingegraveerde vleuelmure met twee bronsreliëfs, op \'n ronde verhoogde binneplein. Ander afmetings is uit foto\'s gemeet; die noordwaartse trap is benaderd.',
        'https://en.wikipedia.org/wiki/National_Women%27s_Monument'],
      ['Inscribed "Aan onze heldinnen en lieve kinderen – Uw wil geschiede", in memory of the 26 370 women and children who died in the concentration camps. Unveiled on 16 December 1913.',
        'Met die opskrif "Aan onze heldinnen en lieve kinderen – Uw wil geschiede", ter nagedagtenis aan die 26 370 vroue en kinders wat in die konsentrasiekampe gesterf het. Op 16 Desember 1913 onthul.',
        'https://vrouemonument.co.za/index.php/en/history'],
    ] },
  { id: 'site-paardekraal-monument', lng: 27.778764, lat: -26.093598, radius: 40, from: 1891 + 11/12, build: buildPaardekraal,
    title: 'Paardekraal Monument', title_af: 'Paardekraalmonument',
    facts: [
      ['18.29 m tall; photo-derived tapered shaft, gated lancet arches, stone corbels and white ornamental railing. Other dimensions and orientation are approximate.',
        '18,29 m hoog; foto-gebaseerde taps toelopende suil, tralieboë, klipstutte en wit siertraliewerk. Ander afmetings en oriëntasie is benaderd.',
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
  const g = buildVTM({ interior: false, laagerR: laagerRadius(model) }).group;
  return g;
}

/** The laager's radius from OpenStreetMap's wall lines (about 54 m), or 52 m without them. */
function laagerRadius(model) {
  const d = [];
  for (const f of footprints?.features ?? []) {
    if (f.properties.target !== model.id || f.properties.role !== 'wall' || f.geometry.type !== 'LineString') continue;
    for (const [lng, lat] of f.geometry.coordinates) { const [x, y] = local(model, lng, lat); const r = Math.hypot(x, y); if (r > 35 && r < 80) d.push(r); }
  }
  d.sort((a, b) => a - b);
  return d.length >= 10 ? d[Math.floor(d.length / 2)] : 54;
}

// ------------------------------------------------------------------ Voortrekker Monument, after Moerdijk's drawings
// Proportions are measured from Gerard Moerdijk's elevation and section of 1938 (drawing no. 15, "aansig" and
// "deursny", scale 1/8 inch to the foot; University of Pretoria repository), scaled so the monument stands
// 40 m from the foot of its podium, which matches the published 40 m on a 40 m × 40 m base. Where the built
// monument differs from the drawing in a way photographs show (the buffalo head over the door, the four corner
// statues), the as-built form is used. Everything is in metres: x east, y up, z south; the entrance faces north.
export const VTM = {
  podiumTop: 8.0, half: 13.75, wall: 1.2, hallHalf: 12.55, bandY: [26.0, 27.0], shoulder: [29.9, 37.6], shoulderTop: 10.2,
  capHalf: 7.9, top: 40.0, lowerFloor: 1.9, openingR: 3.1, domeSpring: 26.8, domeOpenY: 34.3, domeOpenR: 4.6,
  winHalf: 6.05, winSill: 11.8, winSpring: 17.2, archOuter: 8.0, archInner: 6.4, doorHalf: 1.2, doorTop: 11.4,
};

function chevronTex() {
  return canvasTex('chevron', 256, (g, S) => {
    speckle(g, S, '#b9a587', ['#a18d70', '#cdbb9d'], 6000, 0.6, 1.4, 43);
    g.strokeStyle = 'rgba(60,45,28,0.75)'; g.lineWidth = S / 22;
    for (const yy of [0.3, 0.7]) { g.beginPath(); for (let i = 0; i <= 4; i++) g.lineTo(i * S / 4, S * (yy + (i % 2 ? -0.16 : 0.16))); g.stroke(); }
  });
}
function friezeTex() {
  // a pattern standing in for the marble frieze: figures, wagons and horses in low relief (not the actual panels)
  return canvasTex('frieze', 512, (g, S) => {
    g.fillStyle = '#e8e1d3'; g.fillRect(0, 0, S, S); const rand = rng(47);
    for (let i = 0; i < 26; i++) {
      const x = rand() * S, h = S * (0.45 + rand() * 0.35), w = S * 0.05, y = S * 0.92 - h;
      g.fillStyle = `rgba(150,135,110,${0.35 + rand() * 0.3})`;
      g.beginPath(); g.ellipse(x, y, w * 0.45, w * 0.55, 0, 0, Math.PI * 2); g.fill();
      g.fillRect(x - w / 2, y + w * 0.5, w, h - w * 0.5);
      if (rand() < 0.25) { g.fillStyle = 'rgba(130,115,92,0.4)'; g.fillRect(x, S * 0.6, S * 0.22, S * 0.22); g.beginPath(); g.arc(x + S * 0.05, S * 0.85, S * 0.05, 0, Math.PI * 2); g.arc(x + S * 0.17, S * 0.85, S * 0.05, 0, Math.PI * 2); g.fill(); }
    }
    g.strokeStyle = 'rgba(90,80,60,0.5)'; g.lineWidth = 4; g.strokeRect(0, 2, S, S - 4);
  });
}

/** A square shell (no caps) from half-width a at y0 to half-width b at y1, for curved shoulders and skirts. */
function squareShell(a, b, y0, y1) {
  const g = new T.CylinderGeometry(b * Math.SQRT2, a * Math.SQRT2, y1 - y0, 4, 1, true, Math.PI / 4);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
/** A flat square ring (outer half-width a, inner half-width b, or a circular hole of radius r) at y, thickness h. */
function squareRing(a, b, y, h, round = false) {
  const outer = [[-a, -a], [a, -a], [a, a], [-a, a]];
  const hole = round ? Array.from({ length: 48 }, (_, i) => [Math.cos(-i / 48 * Math.PI * 2) * b, Math.sin(-i / 48 * Math.PI * 2) * b])
    : [[-b, -b], [-b, b], [b, b], [b, -b]];
  return prism(outer, h, y - h, [hole]);
}

function buildVTM({ interior = true, laagerR = 54, grounds = true } = {}) {
  const M = materials(), V = VTM;
  if (!M.chevron) {
    const std = (o) => new T.MeshStandardMaterial({ roughness: 0.92, metalness: 0, side: T.DoubleSide, ...o });
    Object.assign(M, { chevron: std({ map: chevronTex() }), frieze: std({ map: friezeTex(), roughness: 0.6 }),
      marble: std({ color: '#ddd5c6', roughness: 0.5 }), redGranite: std({ color: '#7c3b2c', roughness: 0.45, metalness: 0.05 }),
      lattice: std({ map: canvasTex('lattice', 128, (g, S) => { g.fillStyle = '#4a3a28'; g.fillRect(0, 0, S, S); g.strokeStyle = '#b9a587'; g.lineWidth = S / 10;
        for (let i = -S; i <= 2 * S; i += S / 2) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); g.beginPath(); g.moveTo(i, S); g.lineTo(i + S, 0); g.stroke(); } }) }),
      beam: new T.MeshBasicMaterial({ color: '#ffe9a6', transparent: true, opacity: 0.55, depthWrite: false }),
      glow: new T.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0.8, depthWrite: false }) });
  }
  const root = new T.Group(), building = new T.Group(), inside = new T.Group(), site = new T.Group(), beam = new T.Group();
  root.add(site, building, inside, beam); beam.visible = false; root.userData.site = site;
  const add = (grp, geo, mat, x = 0, y = 0, z = 0, sc = 4) => { const m = mesh(geo, mat, x, y, z, sc); grp.add(m); return m; };
  const W = (t) => V.shoulderTop + (V.half - V.shoulderTop) * (1 - Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)));   // concave quarter-ellipse

  // ---- podium: a concave skirt from 20.2 m to 18.6 m half-width (0–6.2 m), then three steps to the terrace at 8 m
  const SK = 8;
  for (let i = 0; i < SK; i++) {
    const t0 = i / SK, t1 = (i + 1) / SK, f = (t) => 18.6 + (20.2 - 18.6) * (1 - Math.sqrt(1 - (1 - t) ** 2));
    add(building, squareShell(f(t0), f(t1), t0 * 6.2, t1 * 6.2), M.granite);
  }
  for (const [a, y0, y1] of [[18.6, 6.2, 6.9], [18.0, 6.9, 7.5], [17.4, 7.5, 8.0]]) {
    add(building, squareShell(a, a, y0, y1), M.granite);
    add(building, squareRing(a, a - 0.6, y1, 0.05), M.granite);
  }
  add(building, squareRing(16.8, V.hallHalf, V.podiumTop, 0.5), M.paving);                 // the terrace round the building
  add(building, squareRing(V.hallHalf, V.openingR, V.podiumTop, 0.5, true), M.marble);    // Hall of Heroes floor with its opening
  // the north stair up the podium, with the black wildebeest reliefs on the walls either side
  const N = 30, run = 13.4, z0 = -(17.4 + run);
  for (let i = 0; i < N; i++) add(building, box(7, (i + 1) * V.podiumTop / N, run / N), M.granite, 0, (i + 1) * V.podiumTop / N / 2, z0 + (i + 0.5) * run / N, 2);
  for (const s of [-1, 1]) {
    add(building, box(1.2, V.podiumTop + 0.9, run), M.granite, s * 4.1, (V.podiumTop + 0.9) / 2, z0 + run / 2);
    for (const k of [0, 1]) add(building, box(2.9, 1.9, 0.25), M.darkGlass, s * (4.5 + k * 3.1 + 1.45), 6.0, -18.75, 2);
  }
  // Anton van Wouw's Voortrekker mother and children, at the foot of the stair as Moerdijk drew it
  add(building, box(3.2, 1.2, 2.6), M.granite, 0, 0.6, z0 - 2.2);
  const mother = figure(M.bronze, 4.2); mother.position.set(0, 1.2, z0 - 2.2); building.add(mother);
  for (const s of [-1, 1]) { const c = figure(M.bronze, 1.8); c.position.set(s * 0.9, 1.2, z0 - 2.6); building.add(c); }

  // ---- the walls: four faces, each with its great arched window (yellow glass), and the door on the north face
  for (let f = 0; f < 4; f++) {
    const north = f === 2, full = f % 2 === 0, u = full ? V.half : V.hallHalf;
    const shape = new T.Shape([new T.Vector2(-u, V.podiumTop), new T.Vector2(u, V.podiumTop), new T.Vector2(u, V.shoulder[0]), new T.Vector2(-u, V.shoulder[0])]);
    const win = new T.Path(); win.moveTo(-V.winHalf, V.winSill); win.lineTo(V.winHalf, V.winSill); win.lineTo(V.winHalf, V.winSpring);
    win.absarc(0, V.winSpring, V.winHalf, 0, Math.PI, false); win.lineTo(-V.winHalf, V.winSill); shape.holes.push(win);
    if (north) { const d = new T.Path(); d.moveTo(-V.doorHalf, V.podiumTop); d.lineTo(V.doorHalf, V.podiumTop); d.lineTo(V.doorHalf, V.doorTop); d.lineTo(-V.doorHalf, V.doorTop); d.lineTo(-V.doorHalf, V.podiumTop); shape.holes.push(d); }
    const face = new T.Group(); face.rotation.y = f * Math.PI / 2; building.add(face);
    const geo = new T.ExtrudeGeometry(shape, { depth: V.wall, bevelEnabled: false, curveSegments: 32 }); geo.translate(0, 0, V.half - V.wall);
    add(face, geo, M.granite);
    // the stone arch round the window
    const ring = new T.Shape(); ring.absarc(0, V.winSpring, V.archOuter, 0, Math.PI, false); ring.lineTo(-V.archInner, V.winSpring); ring.absarc(0, V.winSpring, V.archInner, Math.PI, 0, true); ring.lineTo(V.archOuter, V.winSpring);
    const rg = new T.ExtrudeGeometry(ring, { depth: 0.18, bevelEnabled: false, curveSegments: 32 }); rg.translate(0, 0, V.half); add(face, rg, M.granite, 0, 0, 0, 2);
    // glass, set back in the opening, with mullions and transoms
    const glass = new T.Shape(); glass.moveTo(-V.winHalf, V.winSill); glass.lineTo(V.winHalf, V.winSill); glass.lineTo(V.winHalf, V.winSpring); glass.absarc(0, V.winSpring, V.winHalf, 0, Math.PI, false);
    const gg = new T.ShapeGeometry(glass, 32); gg.translate(0, 0, V.half - 0.45); add(face, gg, M.amberGlass, 0, 0, 0, 2);
    for (const x of [-3.6, -1.2, 1.2, 3.6]) { const top = V.winSpring + Math.sqrt(V.winHalf ** 2 - x * x); add(face, box(0.22, top - V.winSill, 0.3), M.granite, x, (top + V.winSill) / 2, V.half - 0.4, 2); }
    for (let y = V.winSill + 1.55; y < V.winSpring + V.winHalf - 0.3; y += 1.55) {
      const hw = y <= V.winSpring ? V.winHalf : Math.sqrt(Math.max(0, V.winHalf ** 2 - (y - V.winSpring) ** 2));
      add(face, box(hw * 2, 0.14, 0.24), M.granite, 0, y, V.half - 0.4, 2);
    }
    // slit windows on the corner piers and the small arched niches near the top
    for (const s of [-1, 1]) {
      for (const y of [10.3, 14.2, 17.9, 21.6, 25.4]) add(face, box(0.4, 1.0, 0.06), M.darkGlass, s * 11.3, y, V.half + 0.02, 2);
      add(face, box(1.3, 1.8, 0.06), M.darkGlass, s * 11.0, 28.9, V.half + 0.02, 2);
      const nich = new T.Mesh(metric(new T.CircleGeometry(0.65, 12, 0, Math.PI), 2), M.darkGlass); nich.position.set(s * 11.0, 29.8, V.half + 0.03); face.add(nich);
    }
    if (north) {
      add(face, box(V.doorHalf * 2, V.doorTop - V.podiumTop, 0.15), M.bronze, 0, (V.doorTop + V.podiumTop) / 2, V.half - 0.6, 2);
      // the buffalo head above the entrance (illustrative shape)
      add(face, box(1.4, 1.1, 0.5), M.bronze, 0, V.doorTop + 0.9, V.half + 0.25, 2);
      const horns = new T.Mesh(metric(new T.TorusGeometry(0.9, 0.12, 6, 16, Math.PI), 2), M.bronze); horns.position.set(0, V.doorTop + 1.2, V.half + 0.3); face.add(horns);
    }
    // the inner face of the hall: marble lining with the frieze band (2.3 m high) all round
    const lin = new T.ShapeGeometry(shape, 24); lin.translate(0, 0, V.hallHalf - 0.02); add(face, lin, M.marble, 0, 0, 0, 2);
    if (interior) {
      const fz = add(face, box(V.hallHalf * 2 - 1.6, 2.3, 0.12), M.frieze, 0, V.podiumTop + 0.9 + 1.15, -(V.hallHalf - 0.1), 2.3);
      fz.userData.frieze = true;
    }
  }
  // the band of chevrons round the building at 26–27 m
  add(building, squareRing(V.half + 0.25, V.half - 0.2, V.bandY[1], V.bandY[1] - V.bandY[0]), M.chevron, 0, 0, 0, 1);
  // the shoulders: each face curves back from 13.75 m to 10.2 m half-width (29.9–37.6 m), outer and inner skin
  const SH = 14;
  for (let i = 0; i < SH; i++) {
    const t0 = i / SH, t1 = (i + 1) / SH, y0 = V.shoulder[0] + t0 * (V.shoulder[1] - V.shoulder[0]), y1 = V.shoulder[0] + t1 * (V.shoulder[1] - V.shoulder[0]);
    add(building, squareShell(W(t0), W(t1), y0, y1), M.granite);
    add(building, squareShell(W(t0) - V.wall, W(t1) - V.wall, y0, y1), M.granite);
  }
  // seven lattice windows on each face of the shoulders (29.7–35.2 m)
  for (let f = 0; f < 4; f++) {
    const face = new T.Group(); face.rotation.y = f * Math.PI / 2; building.add(face);
    for (let k = -3; k <= 3; k++) for (let j = 0; j < 6; j++) {
      const ya = 29.9 + j * 0.88, yb = ya + 0.88, ym = (ya + yb) / 2, tt2 = (ym - V.shoulder[0]) / (V.shoulder[1] - V.shoulder[0]);
      const tA = (ya - V.shoulder[0]) / (V.shoulder[1] - V.shoulder[0]), tB = (yb - V.shoulder[0]) / (V.shoulder[1] - V.shoulder[0]);
      const p = add(face, box(1.2, Math.hypot(0.88, W(tA) - W(tB)), 0.08), M.lattice, k * 2.55, ym, W(tt2) + 0.03, 0.6);
      p.rotation.x = -Math.atan2(W(tA) - W(tB), 0.88);
    }
  }
  // the roof: a flat ring at 37.6 m, the parapet round the top (to 40 m) and the shallow outer dome with its aperture
  add(building, squareRing(V.shoulderTop, V.capHalf, V.shoulder[1] + 0.3, 0.3), M.granite);
  add(building, squareRing(V.capHalf, V.capHalf - 0.6, V.top, V.top - V.shoulder[1]), M.granite);
  add(building, squareShell(V.capHalf, V.capHalf, V.shoulder[1], V.top), M.granite);
  { const R = (7.3 ** 2 + 1.6 ** 2) / (2 * 1.6), a0 = Math.asin(0.9 / R), a1 = Math.asin(7.3 / R);
    const d = new T.Mesh(metric(new T.SphereGeometry(R, 48, 8, 0, Math.PI * 2, a0, a1 - a0), 4), M.granite); d.position.set(0, 39.6 - R, 0); building.add(d); }

  // ---- inside: the dome over the Hall of Heroes, the gallery, the opening in the floor and the Cenotaph Hall below
  if (interior) {
    const c = 21.46, R = 13.64, th1 = Math.asin(V.domeOpenR / R), th2 = Math.asin(V.hallHalf / R);
    const dome = new T.Mesh(metric(new T.SphereGeometry(R, 64, 18, 0, Math.PI * 2, th1, th2 - th1), 4), M.marble); dome.position.y = c; inside.add(dome);
    add(inside, prism([[-V.hallHalf, -V.hallHalf], [V.hallHalf, -V.hallHalf], [V.hallHalf, V.hallHalf], [-V.hallHalf, V.hallHalf]], 0.3, V.domeSpring - 0.3,   // the pendentives, simplified to a flat ring
     
      [Array.from({ length: 64 }, (_, i) => [Math.cos(-i / 64 * Math.PI * 2) * V.hallHalf, Math.sin(-i / 64 * Math.PI * 2) * V.hallHalf])]), M.marble);
    add(inside, new T.RingGeometry(V.domeOpenR, 7.2, 48).rotateX(-Math.PI / 2), M.paving, 0, V.domeOpenY, 0, 2);       // the dome gallery
    add(inside, new T.CylinderGeometry(V.domeOpenR, V.domeOpenR, 1.1, 48, 1, true), M.iron, 0, V.domeOpenY + 0.55, 0, 1);
    add(inside, new T.CylinderGeometry(V.openingR + 0.15, V.openingR + 0.15, 1.0, 48, 1, true), M.marble, 0, V.podiumTop + 0.5, 0, 1);   // balustrade
    add(inside, box(32, 0.3, 32), M.paving, 0, V.lowerFloor - 0.15, 0);                                       // Cenotaph Hall floor
    for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [0, -9], [0, 9], [-9, 0], [9, 0]]) add(inside, box(1.4, V.podiumTop - 0.5 - V.lowerFloor, 1.4), M.granite, x, (V.podiumTop - 0.5 + V.lowerFloor) / 2, z);
    add(inside, box(4.4, 0.25, 2.6), M.granite, 0, V.lowerFloor + 0.125, 0, 2);
    add(inside, box(3.9, 0.25, 2.1), M.granite, 0, V.lowerFloor + 0.375, 0, 2);
    add(inside, box(3.2, 0.9, 1.4), M.redGranite, 0, V.lowerFloor + 0.95, 0, 2);                               // the Cenotaph
    // the sunbeam of 16 December at noon, from the aperture to the Cenotaph (drawn straight down; the sun then
    // stands about 2.5 degrees from the zenith at Pretoria)
    const bh = 39.6 - (V.lowerFloor + 1.4);
    beam.add(mesh(new T.CylinderGeometry(0.42, 0.42, bh, 24, 1, true), M.beam, 0, V.lowerFloor + 1.4 + bh / 2, 0, 1));
    beam.add(mesh(new T.CircleGeometry(0.6, 24).rotateX(-Math.PI / 2), M.glow, 0, V.lowerFloor + 1.41, 0, 1));
  }

  // ---- the site: terrace and the laager of 64 granite wagons with its gate on the north side
  if (grounds) {
    add(site, new T.CylinderGeometry(laagerR + 2, laagerR + 3, 0.4, 96), M.paving, 0, -0.2, 0, 4);
    const wheel = new T.CylinderGeometry(0.85, 0.85, 0.25, 14).rotateZ(Math.PI / 2);
    const gate = 0.11;
    for (let i = 0; i < 64; i++) {
      const a = -Math.PI / 2 + gate / 2 + (i + 0.5) * (Math.PI * 2 - gate) / 64;
      const wg = new T.Group(); wg.position.set(Math.cos(a) * laagerR, 0, Math.sin(a) * laagerR); wg.rotation.y = -a - Math.PI / 2;
      const len = (Math.PI * 2 - gate) * laagerR / 64 * 0.96;
      wg.add(mesh(box(len, 1.5, 1.3), M.granite, 0, 1.15, 0, 2));
      const hood = new T.Mesh(metric(new T.CylinderGeometry(0.75, 0.75, len * 0.86, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), 2), M.granite);
      hood.position.set(0, 1.9, 0); wg.add(hood);
      for (const sx of [-1, 1]) for (const fz of [-1, 1]) { const w = new T.Mesh(metric(wheel.clone(), 2), M.granite); w.position.set(sx * len * 0.3, 0.85, fz * 0.72); w.rotation.y = Math.PI / 2; wg.add(w); }
      site.add(wg);
    }
    for (let i = -6; i <= 6; i++) add(site, box(0.12, 2.6, 0.12), M.iron, i * 0.45, 1.3, -laagerR, 1);
  }
  // the four corner statues (Retief, Pretorius, Potgieter and the unknown leader), stand-in figures
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    add(building, box(2.2, 1.4, 2.2), M.granite, sx * 15.3, V.podiumTop + 0.7, sz * 15.3);
    const fig = figure(M.granite, 4.6, { hat: true }); fig.position.set(sx * 15.3, V.podiumTop + 1.4, sz * 15.3); fig.rotation.y = Math.atan2(sx, sz); building.add(fig);
  }
  return { group: root, parts: { building, inside, site, beam } };
}

// ------------------------------------------------------------------ wagon laagers in 3D (battle cards)
// The laagers of the Great Trek drawn wagon by wagon for the 3D viewer (owner, 9 Dec 2026: "I'd like the ox wagon
// laagers to be a bit more detailed and visual"). Each wagon: bed with side boards, canvas tent on hoops, big rear and
// small front wheels with spokes, and the draught pole (disselboom) run in under the wagon ahead; then what closed
// the gaps (Ncome: movable wooden barriers and ladders fastened between the wheels; Vegkop: thorn branches under and
// between the wagons), the guns, the animals inside and, outside, the attacking regiments. Sizes of the wagons follow
// typical trek wagons (about 4.5 m long, 1.4 m wide); the ring, the number of wagons and what stood where follow the
// battle's sources; the rest is illustration. x east, y up, z south.
export const LAAGERS = {
  'laager-ncome': { n: 64, r: (a) => (Math.sin(a) > 0.5 ? 30 : 34), gate: -Math.PI / 2, closers: 'barriers', cattle: 70,
    guns: [[-24, -22], [33, 4], [0, -36]], river: true, donga: true, attackers: { n: 520, r0: 60, r1: 120, a0: -0.4, a1: 3.6 } },
  'laager-vegkop': { n: 46, r: () => 27, gate: null, closers: 'thorn', cattle: 0, shelter: true,
    attackers: { n: 600, r0: 40, r1: 95, a0: 0, a1: Math.PI * 2 }, hill: true },
};

const placeAt = (m, x, y, z) => { m.position.set(x, y, z); return m; };

function buildLaager(cfg) {
  const M = materials();
  const std = (o) => new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  const wood = std({ color: '#7a5230' }), darkWood = std({ color: '#4a3019' }), canvas = std({ color: '#efe5cc', side: T.DoubleSide, roughness: 0.95 }),
    iron = std({ color: '#2d2d2d', metalness: 0.4, roughness: 0.6 }), thorn = std({ color: '#5b6230', roughness: 1 }), hide = std({ color: '#8a5a32', side: T.DoubleSide }),
    grass = std({ color: '#9aa45e', roughness: 1 }), water = std({ color: '#4f86a8', roughness: 0.3, metalness: 0.1 }), earth = std({ color: '#6d5236', roughness: 1 }),
    skin = std({ color: '#5a3b26' }), shield = std({ color: '#e9e2cf', side: T.DoubleSide }), shieldDark = std({ color: '#3b2a1c', side: T.DoubleSide }), coat = std({ color: '#3d4f6b' });
  const root = new T.Group(), building = new T.Group(), inside = new T.Group(), site = new T.Group(), beam = new T.Group();
  root.add(site, building, inside, beam); root.userData.site = site;
  const L = 4.5, W = 1.4;
  // positions round the ring, spaced evenly by length, leaving a gate where there is one
  const pt = (a) => [Math.cos(a) * cfg.r(a), Math.sin(a) * cfg.r(a)];
  const N = 1440, ring = Array.from({ length: N + 1 }, (_, i) => pt(i / N * Math.PI * 2));
  const seg = ring.slice(0, -1).map((p, i) => Math.hypot(ring[i + 1][0] - p[0], ring[i + 1][1] - p[1])), per = seg.reduce((a, b) => a + b, 0);
  const at = (d) => { d = ((d % per) + per) % per; let acc = 0; for (let i = 0; i < N; i++) { if (acc + seg[i] >= d) return (i + (d - acc) / seg[i]) / N * Math.PI * 2; acc += seg[i]; } return 0; };
  const slots = cfg.n + (cfg.gate != null ? 1.4 : 0);
  let gd = 0; if (cfg.gate != null) { const ga = ((cfg.gate % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); for (let i = 0; i < Math.floor(ga / (Math.PI * 2) * N); i++) gd += seg[i]; }
  const len = Math.min(L, per / slots * 1.04);
  const wagons = [];
  for (let k = 0; k < cfg.n; k++) {
    const d = cfg.gate != null ? gd + (1.2 + k) * per / slots : (k + 0.5) * per / cfg.n;
    const a = at(d), [x, z] = pt(a), [x2, z2] = pt(a + 0.002);
    wagons.push({ x, z, yaw: Math.atan2(-(z2 - z), x2 - x) });
  }
  // instanced parts (hundreds of wheels and spokes stay light)
  const inst = (geo, mat, count) => { const m = new T.InstancedMesh(geo, mat, count); m.castShadow = true; m.receiveShadow = true; building.add(m); return m; };
  const bed = inst(new T.BoxGeometry(len, 0.5, W), wood, cfg.n), sideL = inst(new T.BoxGeometry(len, 0.35, 0.06), darkWood, cfg.n * 2);
  const tentGeo = new T.CylinderGeometry(W * 0.56, W * 0.56, len * 0.66, 16, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2);
  const tent = inst(tentGeo, canvas, cfg.n);
  const rimR = inst(new T.TorusGeometry(0.72, 0.05, 6, 20), darkWood, cfg.n * 2), rimF = inst(new T.TorusGeometry(0.5, 0.045, 6, 18), darkWood, cfg.n * 2);
  const spR = inst(new T.BoxGeometry(1.4, 0.05, 0.05), darkWood, cfg.n * 6), spF = inst(new T.BoxGeometry(0.96, 0.045, 0.045), darkWood, cfg.n * 6);
  const hub = inst(new T.CylinderGeometry(0.11, 0.11, 0.3, 8).rotateX(Math.PI / 2), iron, cfg.n * 4);
  const pole = inst(new T.BoxGeometry(2.6, 0.09, 0.09), darkWood, cfg.n);
  const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  const set = (im, i, x, y, z, rx, ry, rz) => { e.set(rx, ry, rz, 'YXZ'); q.setFromEuler(e); m4.compose(v.set(x, y, z), q, one); im.setMatrixAt(i, m4); };
  wagons.forEach((w, i) => {
    const c = Math.cos(w.yaw), s2 = Math.sin(w.yaw);
    const P = (lx, lz) => [w.x + lx * c + lz * s2, w.z - lx * s2 + lz * c];    // wagon-local (x along, z across) to world
    let [x, z] = P(0, 0); set(bed, i, x, 1.05, z, 0, w.yaw, 0);
    [[x, z] = P(0, -W / 2)]; set(sideL, 2 * i, x, 1.45, z, 0, w.yaw, 0); [x, z] = P(0, W / 2); set(sideL, 2 * i + 1, x, 1.45, z, 0, w.yaw, 0);
    [x, z] = P(-len * 0.12, 0); set(tent, i, x, 1.3, z, 0, w.yaw, 0);
    let j = 0;
    for (const sd of [-1, 1]) {
      [x, z] = P(-len * 0.32, sd * (W / 2 + 0.12)); set(rimR, 2 * i + (sd > 0), x, 0.72, z, 0, w.yaw, 0); set(hub, 4 * i + j++, x, 0.72, z, 0, w.yaw, 0);
      for (let k2 = 0; k2 < 3; k2++) set(spR, 6 * i + (sd > 0 ? 3 : 0) + k2, x, 0.72, z, 0, w.yaw, k2 * Math.PI / 3);
      [x, z] = P(len * 0.32, sd * (W / 2 + 0.1)); set(rimF, 2 * i + (sd > 0), x, 0.5, z, 0, w.yaw, 0); set(hub, 4 * i + j++, x, 0.5, z, 0, w.yaw, 0);
      for (let k2 = 0; k2 < 3; k2++) set(spF, 6 * i + (sd > 0 ? 3 : 0) + k2, x, 0.5, z, 0, w.yaw, k2 * Math.PI / 3);
    }
    [x, z] = P(len / 2 + 1.0, 0); set(pole, i, x, 0.62, z, 0, w.yaw, -0.12);
  });
  for (const im of [bed, sideL, tent, rimR, rimF, spR, spF, hub, pole]) im.instanceMatrix.needsUpdate = true;
  // what closed the gaps
  const outerAt = (w, off) => { const a = Math.atan2(w.z, w.x), r = Math.hypot(w.x, w.z) + off; return [Math.cos(a) * r, Math.sin(a) * r]; };
  if (cfg.closers === 'barriers') {
    const panel = inst(new T.BoxGeometry(len * 0.85, 0.85, 0.07), darkWood, cfg.n), lad = inst(new T.BoxGeometry(0.9, 1.6, 0.07), wood, cfg.n);
    wagons.forEach((w, i) => {
      const [x, z] = outerAt(w, W / 2 + 0.25); set(panel, i, x, 0.48, z, 0, w.yaw, 0);
      const nx = wagons[(i + 1) % cfg.n]; if (cfg.gate != null && i === cfg.n - 1) { set(lad, i, 0, -9, 0, 0, 0, 0); return; }
      set(lad, i, (w.x + nx.x) / 2 + Math.cos(w.yaw) * 0, 0.85, (w.z + nx.z) / 2, 0, w.yaw, 0.18);
    });
    panel.instanceMatrix.needsUpdate = true; lad.instanceMatrix.needsUpdate = true;
  } else if (cfg.closers === 'thorn') {
    const bush = inst(new T.IcosahedronGeometry(0.75, 0).scale(1.4, 0.75, 1), thorn, cfg.n * 3);
    wagons.forEach((w, i) => {
      const nx = wagons[(i + 1) % cfg.n];
      set(bush, 3 * i, (w.x + nx.x) / 2, 0.55, (w.z + nx.z) / 2, 0, w.yaw + 0.5, 0);
      const [x, z] = outerAt(w, 0.1); set(bush, 3 * i + 1, x, 0.42, z, 0, w.yaw, 0);
      const [x2, z2] = outerAt(w, -0.2); set(bush, 3 * i + 2, x2 + Math.cos(w.yaw) * 1.2, 0.4, z2 - Math.sin(w.yaw) * 1.2, 0, w.yaw + 1, 0);
    });
    bush.instanceMatrix.needsUpdate = true;
  }
  // the four wagons drawn up as a square in the middle at Vegkop, covered with hides and planks for the women and children
  if (cfg.shelter) {
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2, g = new T.Group(); g.position.set(Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2); g.rotation.y = -a + Math.PI / 2;
      g.add(placeAt(new T.Mesh(new T.BoxGeometry(len, 0.5, W), wood), 0, 1.05, 0));
      for (const sd of [-1, 1]) for (const lx of [-1.4, 1.4]) { const wh = new T.Mesh(new T.TorusGeometry(lx < 0 ? 0.72 : 0.5, 0.05, 6, 18), darkWood); wh.position.set(lx, lx < 0 ? 0.72 : 0.5, sd * (W / 2 + 0.1)); g.add(wh); }
      building.add(g);
    }
    const roof = new T.Mesh(new T.PlaneGeometry(8, 8, 6, 6).rotateX(-Math.PI / 2), hide); roof.position.y = 2.1; roof.castShadow = true; building.add(roof);
  }
  // the guns
  for (const [gx, gz] of cfg.guns ?? []) {
    const g = new T.Group(); g.position.set(gx, 0, gz); g.rotation.y = -Math.atan2(gz, gx);
    g.add(placeAt(new T.Mesh(new T.CylinderGeometry(0.13, 0.17, 1.7, 12).rotateZ(Math.PI / 2), iron), 0.35, 0.95, 0));
    g.add(placeAt(new T.Mesh(new T.BoxGeometry(1.4, 0.3, 0.5), wood), -0.1, 0.62, 0));
    for (const sd of [-1, 1]) g.add(placeAt(new T.Mesh(new T.TorusGeometry(0.42, 0.05, 6, 16), darkWood), 0, 0.45, sd * 0.36));
    building.add(g);
  }
  // horses and oxen inside the ring
  if (cfg.cattle) {
    const body = inst(new T.BoxGeometry(1.7, 0.75, 0.6), skin, cfg.cattle), head = inst(new T.BoxGeometry(0.45, 0.4, 0.35), skin, cfg.cattle);
    for (let i = 0; i < cfg.cattle; i++) {
      const a = i * 2.39996, rr = Math.sqrt((i + 0.5) / cfg.cattle) * cfg.r(a) * 0.62, x = Math.cos(a) * rr, z = Math.sin(a) * rr, yaw = a * 3.1;
      set(body, i, x, 1.0, z, 0, yaw, 0); set(head, i, x + Math.cos(yaw) * 1.0, 1.25, z - Math.sin(yaw) * 1.0, 0, yaw, 0);
    }
    body.instanceMatrix.needsUpdate = true; head.instanceMatrix.needsUpdate = true;
  }
  // the defenders at the wagons (a few, as stand-in figures)
  { const n = Math.round(cfg.n * 0.8), bd = inst(new T.CylinderGeometry(0.2, 0.25, 1.2, 8), coat, n), hd = inst(new T.SphereGeometry(0.17, 8, 6), skin, n);
    for (let i = 0; i < n; i++) { const w = wagons[Math.floor(i * cfg.n / n)]; const [x, z] = outerAt(w, -W / 2 - 0.7); set(bd, i, x, 0.6, z, 0, 0, 0); set(hd, i, x, 1.35, z, 0, 0, 0); }
    bd.instanceMatrix.needsUpdate = true; hd.instanceMatrix.needsUpdate = true; }
  // the attacking regiments outside, with shields (stand-in figures)
  if (cfg.attackers) {
    const A = cfg.attackers, bd = new T.InstancedMesh(new T.CylinderGeometry(0.2, 0.24, 1.25, 7), skin, A.n), hd = new T.InstancedMesh(new T.SphereGeometry(0.16, 7, 5), skin, A.n),
      sh = new T.InstancedMesh(new T.CircleGeometry(0.55, 10).scale(0.55, 1, 1), shield, A.n), sh2 = new T.InstancedMesh(new T.CircleGeometry(0.56, 10).scale(0.56, 1, 1), shieldDark, A.n);
    const rand = rng(91);
    for (let i = 0; i < A.n; i++) {
      const a = A.a0 + (A.a1 - A.a0) * rand(), r = A.r0 + (A.r1 - A.r0) * Math.pow(rand(), 0.7), x = Math.cos(a) * r, z = Math.sin(a) * r, face = Math.atan2(-z, x) + Math.PI;
      set(bd, i, x, 0.62, z, 0, 0, 0); set(hd, i, x, 1.38, z, 0, 0, 0);
      const fx = x - Math.cos(a) * 0.35, fz = z - Math.sin(a) * 0.35;
      set(i % 2 ? sh : sh2, i, fx, 0.9, fz, 0, face + Math.PI / 2, 0); set(i % 2 ? sh2 : sh, i, 0, -20, 0, 0, 0, 0);
    }
    for (const im of [bd, hd, sh, sh2]) { im.instanceMatrix.needsUpdate = true; im.castShadow = true; site.add(im); }
  }
  // the ground round the laager
  if (cfg.river) {
    const riv = new T.Mesh(new T.PlaneGeometry(26, 500).rotateX(-Math.PI / 2), water); riv.position.set(58, -0.35, 0); site.add(riv);
    const pool = new T.Mesh(new T.CircleGeometry(16, 32).rotateX(-Math.PI / 2), water); pool.position.set(48, -0.34, -26); site.add(pool);
    const bank = new T.Mesh(new T.BoxGeometry(4, 8, 120), earth); bank.position.set(44, -3.6, -20); site.add(bank);
  }
  if (cfg.donga) { const dg = new T.Mesh(new T.BoxGeometry(180, 0.6, 9), earth); dg.position.set(-30, -0.25, 52); dg.rotation.y = 0.12; site.add(dg); }
  if (cfg.hill) { const h = new T.Mesh(new T.SphereGeometry(140, 48, 12, 0, Math.PI * 2, 0, 0.32), grass); h.position.y = -140; site.add(h); }
  return { group: root, parts: { building, inside, site, beam } };
}

/** Load three.js and build a replica for the 3D viewer (Voortrekker Monument for now). */
export async function buildViewerModel(id) {
  if (!T) T = await import('../vendor/three/three.min.mjs');
  if (id === vegId) return {T,...vegkop(T,true)};
  if (LAAGERS[id]) return { T, ...buildLaager(LAAGERS[id]) };
  if (!footprints) { try { footprints = await (await fetch(new URL('../geo/footprints.geojson', import.meta.url))).json(); } catch { footprints = null; } }
  const m = MODELS.find(x => x.id === id);
  if (id === 'site-slagtersnek-monument' && m) return {T,...buildSlagtersnek({viewer:true})};
  if (id === 'site-paardekraal-monument' && m) return { T, ...buildPaardekraal({viewer:true}) };
  if (id === 'site-vrouemonument' && m) return { T, ...buildVrouemonument({ viewer: true }) };
  if (id === 'site-castle-of-good-hope' && m) return { T, ...buildCastle({ viewer: true }) };
  if (id === lighthouseId) return { T, ...buildSlangkop({ viewer: true }) };
  if (id === 'site-fort-amiel' && m) return { T, ...buildFortAmiel({ viewer: true }) };
  if (id === 'site-danie-theron-gedenksuil' && m) return { T, ...buildTheronMemorial({ viewer: true }) };
  if (id !== 'site-voortrekker-monument' || !m) return null;
  return { T, ...buildVTM({ interior: true, laagerR: laagerRadius(m) }) };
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
// Owner, 21 Dec 2026: rebuild in the Paardekraal standard, on the map and in the viewer, from 14 supplied pictures
// (photographs of the gate, bell tower and walls, two aerial views, a museum model, and Zamani Project renders and an
// elevation of 2011). Published: built 1666–1679; curtain walls about 10 m high, Leerdam and Oranje higher than the
// seaward bastions; the gateway and bell tower of 1682–1684 in klompjes brick with a stone portal bearing the arms of
// the United Netherlands; the Kat cross-wall 116 m × 12 m × 3.5 m from Katzenellenbogen to the middle of the
// Leerdam–Oranje curtain; the Kat balcony of 1695, rebuilt 1786–1790 (Thibault, Anreith); a moat 25 m wide; the
// Dolphin Pool (uncovered 1981, restored in the 1980s). The plan is OpenStreetMap's outline (relation 57263) and its
// block around the Dolphin Pool court (© OpenStreetMap contributors, ODbL), in metres from the model's origin, x east,
// y north. Heights inside (eaves about 7.3 m above the courtyard, the inner gate gable about 10.3 m, the bell tower's
// dome about 14 m) are read off Zamani's elevation of the entrance block; everything else is estimated from the
// photographs. Not traced from any plan. Local axes: x east, y up, z south; one merged mesh per material.
const COGH = {
  // outer foot of the walls, OpenStreetMap (the small projection at the gate smoothed out); clockwise from Oranje's point
  out: [[-34.6, -120.8], [-36.0, -114.2], [-43.1, -80.3], [-31.2, -73.2], [-65.8, -17.7], [-77.0, -24.6], [-110.9, 1.2], [-74.8, 22.6], [-64.4, 13.7],
    [-21.1, 62.6], [-31.6, 72.0], [-18.5, 107.8], [-17.1, 111.6], [13.2, 83.1], [7.9, 70.3], [68.7, 45.2], [74.5, 59.6], [116.8, 57.5], [115.0, 53.5],
    [99.6, 18.6], [85.9, 19.6], [81.1, -46.0], [94.8, -46.7], [105.5, -87.1], [74.0, -83.7], [63.9, -82.6], [60.8, -69.8], [-3.3, -84.8], [-0.1, -98.0]],
  // the curtain walls between the bastions' flanks
  curtains: { LB: [[-64.4, 13.7], [-21.1, 62.6]], BC: [[7.9, 70.3], [68.7, 45.2]], CN: [[85.9, 19.6], [81.1, -46.0]], NO: [[60.8, -69.8], [-3.3, -84.8]], OL: [[-31.2, -73.2], [-65.8, -17.7]] },
  // bastions: point, left shoulder, right shoulder (looking out), and the outline's indices from flank to flank
  bastions: {
    L: { name: 'Leerdam', tip: [-110.9, 1.2], sh: [[-77.0, -24.6], [-74.8, 22.6]], idx: [4, 8], raised: true },
    B: { name: 'Buuren', tip: [-17.1, 111.6], sh: [[-31.6, 72.0], [13.2, 83.1]], idx: [9, 14] },
    C: { name: 'Katzenellenbogen', tip: [116.8, 57.5], sh: [[74.5, 59.6], [99.6, 18.6]], idx: [15, 20] },
    N: { name: 'Nassau', tip: [105.5, -87.1], sh: [[94.8, -46.7], [63.9, -82.6]], idx: [21, 26] },
    O: { name: 'Oranje', tip: [-34.6, -120.8], sh: [[-0.1, -98.0], [-43.1, -80.3]], idx: [27, 3], raised: true },
  },
  // U-shaped block round the Dolphin Pool court, open to the north-west (OpenStreetMap)
  dolphin: [[-21.5, -49.7], [-16.2, -46.7], [-14.4, -49.8], [-15.7, -50.5], [-8.1, -63.5], [10.9, -52.5], [3.3, -39.6], [2.2, -40.3], [0.4, -37.2], [4.3, -34.9],
    [14.6, -28.5], [29.4, -60.1], [17.3, -62.8], [15.6, -59.0], [4.2, -65.6], [3.2, -63.9], [-9.1, -71.0], [-12.1, -65.8], [-13.7, -63.0], [-15.1, -63.8], [-16.9, -60.9], [-15.5, -60.0]],
  court: [[-15.7, -50.5], [-8.1, -63.5], [10.9, -52.5], [3.3, -39.6]],
  posts: [[-100.3, 52.1], [-102.6, 58.0]],          // the outer entrance's lion posts (OpenStreetMap)
  sentries: [[-52.6, 40.3], [-49.0, 44.3]],         // sentry boxes before the gate (OpenStreetMap)
  gateT: 0.47,                                       // the gate's place along the Leerdam–Buuren curtain (OpenStreetMap)
  G: 1.5, wall: 10, cav: 12.5, par: 1.15, batter: 1 / 6, moat: 25, depth: 10, eave: 8.3, wallTop: 4,
};
const cgV = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1]], add: (a, b) => [a[0] + b[0], a[1] + b[1]], mul: (a, k) => [a[0] * k, a[1] * k],
  len: (a) => Math.hypot(a[0], a[1]), norm: (a) => { const l = Math.hypot(a[0], a[1]) || 1; return [a[0] / l, a[1] / l]; },
  lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
  cross: (a, b) => a[0] * b[1] - a[1] * b[0], dot: (a, b) => a[0] * b[0] + a[1] * b[1],
};
function cgMeet(a, b, c, d) {
  const r = cgV.sub(b, a), s = cgV.sub(d, c), den = cgV.cross(r, s);
  if (Math.abs(den) < 1e-9) return cgV.lerp(b, c, .5);
  return cgV.add(a, cgV.mul(r, cgV.cross(cgV.sub(c, a), s) / den));
}
/** Move every edge of a counter-clockwise ring (x, north) d metres inwards and join the new lines. */
function cgInset(ring, d) {
  const n = ring.length, lines = [];
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], t = cgV.norm(cgV.sub(b, a)), l = [-t[1], t[0]];
    lines.push([cgV.add(a, cgV.mul(l, d)), cgV.add(b, cgV.mul(l, d))]);
  }
  return ring.map((_, i) => cgMeet(...lines[(i + n - 1) % n], ...lines[i]));
}

function buildCastle({ viewer = false } = {}) {
  const C = COGH, V = cgV, rand = rng(1666), V3 = (...p) => new T.Vector3(...p);
  const root = new T.Group(), building = new T.Group(), site = new T.Group(), inside = new T.Group(), beam = new T.Group();
  root.add(building, site, inside, beam); root.userData.site = site; inside.visible = beam.visible = false;
  const std = (o) => new T.MeshStandardMaterial({ roughness: .9, metalness: 0, side: T.DoubleSide, ...o });
  // ---- merged geometry: one mesh per material and group
  const bins = new Map();
  function put(mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], uv = 4, to = building) {
    geo.applyMatrix4(new T.Matrix4().compose(V3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r, 'YXZ')), V3(...s)));
    const g = uv ? metric(geo, uv) : (geo.index ? geo.toNonIndexed() : geo);
    if (!g.attributes.normal) g.computeVertexNormals();
    const key = (to === site ? 's' : 'b') + mat.uuid;
    if (!bins.has(key)) bins.set(key, { mat, to, list: [] });
    bins.get(key).list.push(g);
  }
  function flush() {
    for (const { mat, to, list } of bins.values()) {
      const out = new T.BufferGeometry();
      for (const name of ['position', 'normal', 'uv']) {
        if (!list.every(g => g.attributes[name])) continue;
        const arr = new Float32Array(list.reduce((n, g) => n + g.attributes[name].count * g.attributes[name].itemSize, 0));
        let o = 0; for (const g of list) { const a = g.attributes[name]; arr.set(a.array.subarray(0, a.count * a.itemSize), o); o += a.count * a.itemSize; }
        out.setAttribute(name, new T.BufferAttribute(arr, list[0].attributes[name].itemSize));
      }
      out.computeBoundingSphere(); to.add(new T.Mesh(out, mat));
    }
    bins.clear();
  }
  const P3 = ([x, n], y) => [x, y, -n];
  /** A quad through four 3D points with explicit texture coordinates. */
  function quad(a, b, c, d, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array([...a, ...b, ...c, ...a, ...c, ...d]), 3));
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array([...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]]), 2));
    g.computeVertexNormals(); return g;
  }
  /** A vertical wall face from plan point a to b, y0..y1, textured u = metres along / su, v = height / sv. */
  function face(mat, a, b, y0, y1, su, sv, u0 = 0, to = building, vy0 = y0) {
    const L = V.len(V.sub(b, a)), u1 = u0 + L / su;
    put(mat, quad(P3(a, y0), P3(b, y0), P3(b, y1), P3(a, y1), [[u0, (y0 - vy0) / sv], [u1, (y0 - vy0) / sv], [u1, (y1 - vy0) / sv], [u0, (y1 - vy0) / sv]]), undefined, undefined, undefined, 0, to);
  }
  function cap(ring, holes, y, mat, s = 4, to = building) {
    const sh = new T.Shape(ring.map(([x, n]) => new T.Vector2(x, n)));
    for (const h of holes) sh.holes.push(new T.Path(h.map(([x, n]) => new T.Vector2(x, n))));
    const g = new T.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    put(mat, g, undefined, undefined, undefined, s, to);
  }
  /** A frame at plan point o with unit direction a (x, north); w points to a's right. Boxes built in it turn by ry. */
  const frame = (o, a) => ({ o, a, w: [a[1], -a[0]], ry: Math.atan2(a[1], a[0]) });
  const at = (f, u, w) => V.add(f.o, V.add(V.mul(f.a, u), V.mul(f.w, w)));
  const putF = (mat, geo, f, u, y, w, uv = 4, to = building, rx = 0) => { const [x, n] = at(f, u, w); put(mat, geo, [x, y, -n], [rx, f.ry, 0], [1, 1, 1], uv, to); };

  // ---- textures, drawn in code (every one tiles in metres)
  const tex = (key, w, h, draw, opt = {}) => {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    t.wrapS = opt.clampU ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.wrapT = opt.clampV ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    return (texCache[key] = t);
  };
  // random rubble of blue Robben Island slate and brown Signal Hill stone in shell-lime mortar (6 m square)
  const rubble = tex('cogh-rubble', 512, 512, (g, W, H) => {
    const r = rng(1679); g.fillStyle = '#a49c89'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) { g.fillStyle = r() < .5 ? 'rgba(90,84,70,.25)' : 'rgba(230,222,200,.2)'; g.fillRect(r() * W, r() * H, 1.5, 1.5); }
    const tones = ['#5d5c62', '#6b6a70', '#4f4e55', '#7b6a58', '#8d7556', '#a28a63', '#77736d', '#93806a', '#62605f', '#ad9670'];
    let y = 0;
    while (y < H) {
      const rh = 18 + r() * 26; let x = -r() * 40;
      while (x < W) {
        const w = 26 + r() * 62, cx = x + w / 2, cy = y + rh / 2;
        const np = 6 + Math.floor(r() * 3), pts = Array.from({ length: np }, (_, k) => { const q = k / np * Math.PI * 2 + r() * .4; return [cx + Math.cos(q) * w * (.4 + r() * .1), cy + Math.sin(q) * rh * (.42 + r() * .1)]; });
        for (const [ox, oy] of [[0, 0], [W, 0], [-W, 0], [0, H], [0, -H]]) {
          g.beginPath(); pts.forEach(([px, py], k) => k ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)); g.closePath();
          const t = tones[Math.floor(r() * tones.length)]; g.fillStyle = t; g.fill();
          g.strokeStyle = 'rgba(40,36,30,.35)'; g.lineWidth = 1.2; g.stroke();
        }
        x += w + 2 + r() * 4;
      }
      y += rh + 2;
    }
    for (let i = 0; i < 14000; i++) { g.fillStyle = r() < .5 ? 'rgba(20,18,15,.14)' : 'rgba(255,250,235,.1)'; g.fillRect(r() * W, r() * H, 1, 1); }
    for (let i = 0; i < 40; i++) { const x = r() * W, gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(40,40,35,.0)'); gr.addColorStop(1, 'rgba(40,40,35,.12)'); g.fillStyle = gr; g.fillRect(x, 0, 3 + r() * 8, H); }
  });
  const bricks = (key, tones, mortar, seed) => tex(key, 256, 256, (g, W, H) => {
    const r = rng(seed); g.fillStyle = mortar; g.fillRect(0, 0, W, H);
    for (let j = 0; j < 28; j++) for (let i = -1; i < 10; i++) { g.fillStyle = tones[Math.floor(r() * tones.length)]; g.fillRect(i * 28 + (j % 2) * 14 + 1, j * 9.14 + 1, 26, 7.4); }
    for (let i = 0; i < 6000; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.12)' : 'rgba(255,240,220,.08)'; g.fillRect(r() * W, r() * H, 1, 1); }
  });
  const brickT = bricks('cogh-brick', ['#7b4231', '#6a3627', '#874b36', '#5f3024', '#71402f'], '#8b7e6e', 31);      // the dark parapets (2 m)
  const klompT = bricks('cogh-klompjes', ['#caa35a', '#b98f4b', '#d6b46c', '#a98140', '#c49a52'], '#d2c6a8', 37); // klompjes of the bell tower (2 m)
  const plasterT = tex('cogh-plaster', 256, 256, (g, W, H) => { speckle(g, W, '#e3be55', ['#d9b24c', '#eac865', '#d0a845', '#efd27a'], 9000, .8, 2, 43); });
  const blueT = tex('cogh-blue', 256, 256, (g, W, H) => { speckle(g, W, '#8d969a', ['#7f888d', '#9ba3a7', '#737c81', '#a8b0b3'], 12000, .6, 1.6, 47); const r = rng(48); blocks(g, W, 4, 2, 'rgba(40,44,48,.35)', .02, r); });
  const roofT = tex('cogh-roof', 256, 256, (g, W, H) => {   // square terracotta tiles on the flat roofs (2 m)
    const r = rng(53); g.fillStyle = '#8f6a5a'; g.fillRect(0, 0, W, H);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) { const v = r(); g.fillStyle = v < .3 ? '#b8644c' : v < .6 ? '#a95a46' : v < .85 ? '#c27257' : '#9a5040'; g.fillRect(i * 36.6 + 1.5, j * 36.6 + 1.5, 33.6, 33.6); }
    for (let i = 0; i < 5000; i++) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,.1)' : 'rgba(255,230,210,.1)'; g.fillRect(r() * W, r() * H, 1.5, 1.5); }
  });
  const lawnT = tex('cogh-lawn', 256, 256, (g, W) => speckle(g, W, '#7a9346', ['#6b8439', '#8ca553', '#5f7733', '#9ab45f'], 11000, .8, 2.2, 59));
  const cobT = tex('cogh-cobbles', 256, 256, (g, W, H) => {
    const r = rng(61); g.fillStyle = '#857b6d'; g.fillRect(0, 0, W, H);
    for (let j = 0; j < 16; j++) for (let i = -1; i < 17; i++) { const v = 110 + r() * 60; g.fillStyle = `rgb(${v + 12},${v + 4},${v - 10})`; g.beginPath(); g.ellipse(i * 16 + (j % 2) * 8 + 8, j * 16 + 8, 6.5 + r() * 1.2, 6 + r(), r() * 3, 0, Math.PI * 2); g.fill(); }
  });
  // facades: one bay (4 m) of yellow plaster with white sash windows of small panes and green shutters
  const sash = (g, x, y, w, h, shutters) => {
    if (shutters) { g.fillStyle = '#2f5a3c'; g.fillRect(x - w * .46, y, w * .44, h); g.fillRect(x + w * 1.02, y, w * .44, h); g.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 1; k < 6; k++) { g.fillRect(x - w * .46, y + h * k / 6, w * .44, 1.5); g.fillRect(x + w * 1.02, y + h * k / 6, w * .44, 1.5); } }
    g.fillStyle = '#f4f1e8'; g.fillRect(x - 5, y - 5, w + 10, h + 10);
    g.fillStyle = '#2c3438'; g.fillRect(x, y, w, h);
    g.fillStyle = '#4b5a60'; g.fillRect(x + 2, y + 2, w * .45, h * .4);
    g.fillStyle = '#f4f1e8'; for (let k = 1; k < 3; k++) g.fillRect(x + w * k / 3 - 1.5, y, 3, h); for (let k = 1; k < 4; k++) g.fillRect(x, y + h * k / 4 - 1.5, w, 3);
    g.fillRect(x, y + h / 2 - 3, w, 6);
    g.fillStyle = '#d8d2c2'; g.fillRect(x - 8, y + h + 4, w + 16, 7);
  };
  const wallBase = (g, W, H, seed) => {
    const r = rng(seed); g.fillStyle = '#e1bc52'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < W * H / 9; i++) { const v = r(); g.fillStyle = v < .35 ? 'rgba(170,120,30,.10)' : v < .7 ? 'rgba(255,240,180,.12)' : 'rgba(120,90,40,.07)'; g.fillRect(r() * W, r() * H, 1 + r() * 2, 1 + r() * 2); }
    for (let i = 0; i < 8; i++) { const x = r() * W, gr = g.createLinearGradient(0, H * .2, 0, H); gr.addColorStop(0, 'rgba(120,90,40,0)'); gr.addColorStop(1, 'rgba(120,90,40,.12)'); g.fillStyle = gr; g.fillRect(x, H * .2, 4 + r() * 16, H); }
    g.fillStyle = 'rgba(120,96,60,.35)'; g.fillRect(0, H - 22, W, 22);       // the dark plinth
  };
  const PX = 64;   // pixels per metre on the facades
  const facade = (key, Hm, rows, seed) => tex(key, 4 * PX, Math.round(Hm * PX), (g, W, H) => {
    wallBase(g, W, H, seed);
    g.fillStyle = '#f1e6c4'; g.fillRect(0, 0, W, 10); g.fillStyle = 'rgba(90,70,40,.3)'; g.fillRect(0, 10, W, 3);   // coping at the top
    for (const [kind, sill, h, w] of rows) {
      const y = H - (sill + h) * PX, x = W / 2 - w * PX / 2;
      if (kind === 'door') {
        g.fillStyle = '#f4f1e8'; g.fillRect(x - 6, y - 6, w * PX + 12, h * PX + 6);
        g.fillStyle = '#28432f'; g.fillRect(x, y + h * PX * .22, w * PX, h * PX * .78);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + w * PX / 2 - 1, y + h * PX * .22, 2, h * PX * .78);
        g.fillStyle = '#2c3438'; g.fillRect(x, y, w * PX, h * PX * .2);
        g.fillStyle = '#f4f1e8'; for (let k = 1; k < 4; k++) g.fillRect(x + w * PX * k / 4 - 1, y, 2, h * PX * .2);
      } else if (kind === 'arch') {
        g.fillStyle = '#f1e6c4'; g.beginPath(); g.moveTo(x - 10, H - sill * PX); g.lineTo(x - 10, y + w * PX / 2); g.arc(W / 2, y + w * PX / 2, w * PX / 2 + 10, Math.PI, 0); g.lineTo(x + w * PX + 10, H - sill * PX); g.fill();
        g.fillStyle = '#3a3a35'; g.beginPath(); g.moveTo(x, H - sill * PX); g.lineTo(x, y + w * PX / 2); g.arc(W / 2, y + w * PX / 2, w * PX / 2, Math.PI, 0); g.lineTo(x + w * PX, H - sill * PX); g.fill();
      } else sash(g, x, y, w * PX, h * PX, kind === 'shut');
    }
  }, { clampV: true });
  const range = [['sash', .9, 2.1, 1.25], ['shut', 5.0, 1.75, 1.1]];
  const facT = facade('cogh-facade', C.eave, range, 71);
  const facDoorT = facade('cogh-facade-door', C.eave, [['door', 0, 2.7, 1.5], ['shut', 5.0, 1.75, 1.1]], 73);
  const arcadeT = facade('cogh-arcade', C.eave, [['arch', 0, 3.3, 2.6], ['shut', 5.0, 1.75, 1.1]], 79);
  const katH = 11.4;
  const katT = facade('cogh-kat', katH, [['sash', 1.2, 2.9, 1.35], ['sash', 6.2, 2.6, 1.25]], 83);
  const katDoorT = facade('cogh-kat-door', katH, [['door', 0, 3.2, 1.6], ['sash', 6.2, 2.6, 1.25]], 89);
  const M = {
    rubble: std({ map: rubble }), brick: std({ map: brickT }), klomp: std({ map: klompT }), plaster: std({ map: plasterT }),
    blue: std({ map: blueT }), blueLight: std({ map: blueT, color: '#d9dde0' }), roof: std({ map: roofT, roughness: .85 }), lawn: std({ map: lawnT, roughness: 1 }),
    cob: std({ map: cobT }), coping: std({ color: '#eee2c2' }), white: std({ color: '#f2efe6' }), yellow: std({ map: plasterT, color: '#fff4cf' }),
    fac: std({ map: facT }), facDoor: std({ map: facDoorT }), arcade: std({ map: arcadeT }), kat: std({ map: katT }), katDoor: std({ map: katDoorT }),
    void: std({ color: '#1d1b18', roughness: 1 }), iron: std({ color: '#22201d', metalness: .55, roughness: .5 }), brass: std({ color: '#a58740', metalness: .7, roughness: .35 }),
    bronze: std({ color: '#7a5a2c', metalness: .6, roughness: .4 }), wood: std({ color: '#5b4330' }), woodLight: std({ color: '#8a6a48' }), green: std({ color: '#2f5a3c' }),
    water: std({ color: '#4f7377', roughness: .18, metalness: .2 }), mud: std({ color: '#6d6a4c', roughness: 1 }), dome: std({ color: '#aaa69c', roughness: .8 }),
    stone: std({ color: '#d9d2c2' }), trunk: std({ color: '#6c5a45' }), palm: std({ color: '#55753a' }), leaf: std({ color: '#5f7d3c' }), leaf2: std({ color: '#718f47' }),
  };

  // ---- the plan
  const G = C.G, WALL = C.wall, CAV = C.cav, PAR = C.par;
  const out = C.out.slice().reverse();                     // counter-clockwise: the inside is on the left of every edge
  const N = out.length, ix = (i) => N - 1 - i;              // index in `out` of the original index i
  const top = cgInset(out, WALL * C.batter);                // the top of the battered faces
  const cl = (k) => C.curtains[k];
  // the pentagon of the curtain lines, and the courtyard face 4 m inside it
  const pk = { L: cgMeet(...cl('OL'), ...cl('LB')), B: cgMeet(...cl('LB'), ...cl('BC')), C: cgMeet(...cl('BC'), ...cl('CN')), N: cgMeet(...cl('CN'), ...cl('NO')), O: cgMeet(...cl('NO'), ...cl('OL')) };
  const pent = ['O', 'N', 'C', 'B', 'L'].map(k => pk[k]);  // counter-clockwise
  const Q = cgInset(pent, C.wallTop), Qk = { O: Q[0], N: Q[1], C: Q[2], B: Q[3], L: Q[4] };
  const Qi = cgInset(Q, C.depth), Qik = { O: Qi[0], N: Qi[1], C: Qi[2], B: Qi[3], L: Qi[4] };   // the courtyard faces of the ranges
  const centre = Q.reduce((s, p) => V.add(s, V.mul(p, .2)), [0, 0]);
  const raisedEdge = new Set();
  for (const b of Object.values(C.bastions)) if (b.raised) { let i = b.idx[0]; while (i !== b.idx[1]) { raisedEdge.add(i); i = (i + 1) % N; } }
  const edgeH = (i) => raisedEdge.has(i) ? CAV : WALL;      // edge i (original order) runs from point i to i + 1

  // ---- the walls: battered faces of rubble from the moat floor, a grassed terreplein, the brick parapet
  let u0 = 0;
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, a = C.out[i], b = C.out[j], h = edgeH(i);
    const ta = top[ix(i)], tb = top[ix(j)], L = V.len(V.sub(b, a)), k = h / WALL;
    const tA = V.lerp(a, ta, k), tB = V.lerp(b, tb, k);
    put(M.rubble, quad(P3(a, 0), P3(b, 0), P3(tB, h), P3(tA, h), [[u0 / 6, 0], [(u0 + L) / 6, 0], [(u0 + L) / 6, h / 6], [u0 / 6, h / 6]]), undefined, undefined, undefined, 0);
    // the parapet, its outer face flush with the wall
    const d = V.norm(V.sub(tB, tA)), inw = [d[1], -d[0]], Lt = V.len(V.sub(tB, tA)), m = V.add(V.lerp(tA, tB, .5), V.mul(inw, .33));
    put(M.brick, box(Lt + .5, PAR, .66), [m[0], h + PAR / 2, -m[1]], [0, Math.atan2(d[1], d[0]), 0], undefined, 2);
    put(M.coping, box(Lt + .5, .1, .76), [m[0], h + PAR + .05, -m[1]], [0, Math.atan2(d[1], d[0]), 0], undefined, 2);
    u0 += L;
  }
  cap(top, [Q], WALL, M.lawn, 4);
  for (const [key, b] of Object.entries(C.bastions)) {
    if (!b.raised) continue;
    const ring = []; let i = b.idx[0];
    while (true) { ring.push(V.lerp(C.out[i], top[ix(i)], CAV / WALL)); if (i === b.idx[1]) break; i = (i + 1) % N; }
    const q = Qk[key];
    cap([...ring, q].reverse(), [], CAV, M.lawn, 4);
    face(M.rubble, ring.at(-1), q, WALL, CAV, 6, 6); face(M.rubble, q, ring[0], WALL, CAV, 6, 6);
  }
  // the inner faces of the walls above the ranges' roofs
  for (let i = 0; i < 5; i++) face(M.plaster, Q[i], Q[(i + 1) % 5], G + C.eave - .2, WALL, 4, 4);

  // ---- the courtyard and the ranges along the curtains (two storeys, flat roofs of red tiles)
  cap(Qi, [], G, M.lawn, 4);
  const eave = G + C.eave;
  cap(Q, [Qi], eave, M.roof, 2);
  const gateO = V.lerp(...cl('LB'), C.gateT), gDir = V.norm(V.sub(cl('LB')[1], cl('LB')[0])), gIn = [-gDir[1], gDir[0]];
  const gateIn = cgMeet(gateO, V.add(gateO, gIn), Qik.L, Qik.B);   // where the passage comes out in the courtyard
  for (let i = 0; i < 5; i++) {
    const a = Qi[i], b = Qi[(i + 1) % 5], d = V.norm(V.sub(b, a)), L = V.len(V.sub(b, a)), bays = Math.max(1, Math.round(L / 4)), bw = L / bays;
    for (let k = 0; k < bays; k++) {
      const p = V.add(a, V.mul(d, k * bw)), q = V.add(a, V.mul(d, (k + 1) * bw));
      const mat = (k % 5 === 2) ? M.facDoor : (i === 1 && k % 3 === 1) ? M.arcade : M.fac;
      face(mat, p, q, G, eave, bw, C.eave);
    }
    // the courtyard parapet and its coping
    const m = V.add(V.lerp(a, b, .5), V.mul([-d[1], d[0]], -.15)), ry = Math.atan2(d[1], d[0]);
    put(M.yellow, box(L, .55, .3), [m[0], eave + .27, -m[1]], [0, ry, 0], undefined, 2);
    put(M.coping, box(L + .1, .08, .4), [m[0], eave + .58, -m[1]], [0, ry, 0], undefined, 2);
    // chimneys against the wall side: brick stacks and the yellow ones with curved caps
    const qa = Q[i], qb = Q[(i + 1) % 5], qd = V.norm(V.sub(qb, qa)), qL = V.len(V.sub(qb, qa)), inw = [-qd[1], qd[0]];
    for (let s = 9; s < qL - 9; s += 11 + rand() * 5) {
      const c = V.add(V.add(qa, V.mul(qd, s)), V.mul(inw, 2.2)), ry2 = Math.atan2(qd[1], qd[0]);
      if (rand() < .55) { put(M.brick, box(1.0, 2.4, .7), [c[0], eave + 1.2, -c[1]], [0, ry2, 0], undefined, 2); put(M.coping, box(1.15, .12, .85), [c[0], eave + 2.42, -c[1]], [0, ry2, 0], undefined, 2); }
      else { put(M.yellow, box(.95, 2.1, .75), [c[0], eave + 1.05, -c[1]], [0, ry2, 0], undefined, 2); put(M.yellow, new T.SphereGeometry(.55, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), [c[0], eave + 2.1, -c[1]], [0, ry2, 0], [1, 1.2, .8], 2); }
    }
  }

  // ---- the main gate (1682–1684): stone portal with the arms of the United Netherlands, klompjes arch, bell tower over it
  const fG = frame(gateO, [-gDir[0], -gDir[1]]);           // u along the wall, w outwards (the frame's right)
  // the portal, standing slightly proud of the battered wall
  const pw = 6.4, pd = 2.6, pf = .6;                        // width, depth into the wall, projection in front of the wall's foot
  putF(M.klomp, box(pw - .4, 7.2, pd), fG, 0, G + 3.6 - 1.2, pf - pd / 2);
  for (const s of [-1, 1]) for (const off of [2.9, 2.2]) {
    putF(M.blue, box(.62, 5.0, .5), fG, s * off, G + 2.5, pf + .15);                         // pilasters
    putF(M.blueLight, box(.8, .3, .62), fG, s * off, G + .15, pf + .15);                     // their bases
    putF(M.blueLight, box(.82, .32, .64), fG, s * off, G + 5.15, pf + .15);                  // capitals
  }
  putF(M.blue, box(pw, .55, .75), fG, 0, G + 5.6, pf + .2);                                  // architrave with the six chambers' arms
  putF(M.blueLight, box(pw + .3, .5, .85), fG, 0, G + 6.12, pf + .22);                       // cornice
  const shield = tex('cogh-arms', 256, 256, (g, W, H) => {   // a crowned lion holding arrows on a shield: a relief impression, not a copy
    g.fillStyle = '#6f777b'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#5b6266'; g.beginPath(); g.moveTo(W * .2, H * .25); g.lineTo(W * .8, H * .25); g.lineTo(W * .8, H * .6); g.quadraticCurveTo(W * .5, H * .95, W * .2, H * .6); g.closePath(); g.fill();
    g.fillStyle = '#8b9397'; g.beginPath(); g.ellipse(W * .5, H * .55, W * .12, H * .17, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(W * .5, H * .36, W * .07, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#8b9397'; g.lineWidth = 4; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(W * .5, H * .5); g.lineTo(W * (.5 + k * .045), H * .3); g.stroke(); }
    g.fillStyle = '#8b9397'; g.fillRect(W * .38, H * .1, W * .24, H * .08); for (let k = 0; k < 4; k++) g.fillRect(W * (.39 + k * .065), H * .05, W * .035, H * .07);
    for (let k = 0; k < 2; k++) { g.beginPath(); g.ellipse(W * (.16 + k * .68), H * .7, W * .09, H * .07, 0, 0, Math.PI * 2); g.fill(); }
  }, { clampU: true, clampV: true });
  const pedG = new T.Shape([new T.Vector2(-pw / 2 - .1, 0), new T.Vector2(pw / 2 + .1, 0), new T.Vector2(0, 2.1)]);
  const ped = new T.ExtrudeGeometry(pedG, { depth: .7, bevelEnabled: false }); ped.translate(0, 0, -.35);
  putF(M.blue, ped, fG, 0, G + 6.37, pf + .2);
  putF(std({ map: shield }), new T.PlaneGeometry(1.6, 1.4), fG, 0, G + 7.05, pf + .56, 0);
  for (let k = 0; k < 6; k++) putF(M.blueLight, new T.CylinderGeometry(.2, .2, .1, 12).rotateX(Math.PI / 2), fG, -2.5 + k, G + 5.6, pf + .6, 0);
  putF(M.blueLight, new T.SphereGeometry(.35, 10, 8), fG, 0, G + 8.75, pf + .2, 0);            // the crown's orb
  // the arch: a dark passage behind klompjes voussoirs
  const archSh = new T.Shape(); archSh.moveTo(-1.5, 0); archSh.lineTo(-1.5, 2.7); archSh.absarc(0, 2.7, 1.5, Math.PI, 0, true); archSh.lineTo(1.5, 0); archSh.lineTo(-1.5, 0);
  putF(M.void, new T.ShapeGeometry(archSh), fG, 0, G, pf + .02, 0);
  const vous = new T.Shape(); vous.moveTo(-1.85, 2.7); vous.absarc(0, 2.7, 1.85, Math.PI, 0, true); vous.lineTo(1.5, 2.7); vous.absarc(0, 2.7, 1.5, 0, Math.PI, false); vous.lineTo(-1.85, 2.7);
  putF(M.klomp, new T.ShapeGeometry(vous), fG, 0, G, pf + .03, 1);
  // the bell tower (1684): a square stage and an octagon of klompjes with eight arched openings, a stone dome and a vane
  const bt = at(fG, 0, -5.5), btY0 = G + C.eave, sq = 4.4;
  put(M.klomp, box(sq, 2.4, sq), [bt[0], btY0 + 1.2, -bt[1]], [0, fG.ry, 0], undefined, 2);
  put(M.blueLight, box(sq + .3, .28, sq + .3), [bt[0], btY0 + 2.4, -bt[1]], [0, fG.ry, 0], undefined, 2);
  const oR = 1.95, oY0 = btY0 + 2.54, oH = 2.3;
  for (let k = 0; k < 8; k++) {
    const q = (k + .5) / 8 * Math.PI * 2 + fG.ry, side = 2 * oR * Math.tan(Math.PI / 8) * Math.cos(Math.PI / 8), rr = oR * Math.cos(Math.PI / 8);
    const pane = new T.Shape(); pane.moveTo(-side / 2, 0); pane.lineTo(side / 2, 0); pane.lineTo(side / 2, oH); pane.lineTo(-side / 2, oH); pane.lineTo(-side / 2, 0);
    const hole = new T.Path(); hole.moveTo(-.42, .25); hole.lineTo(.42, .25); hole.lineTo(.42, 1.4); hole.absarc(0, 1.4, .42, 0, Math.PI, false); hole.lineTo(-.42, .25); pane.holes.push(hole);
    const pg = new T.ExtrudeGeometry(pane, { depth: .42, bevelEnabled: false }); pg.translate(0, 0, -.21);
    put(M.klomp, pg, [bt[0] + Math.sin(q) * rr, oY0, -bt[1] + Math.cos(q) * rr], [0, q, 0], undefined, 2);
  }
  put(M.blueLight, new T.CylinderGeometry(oR + .25, oR + .1, .3, 8, 1, false, fG.ry), [bt[0], oY0 + oH + .15, -bt[1]], undefined, undefined, 0);
  put(M.dome, new T.SphereGeometry(oR + .05, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), [bt[0], oY0 + oH + .3, -bt[1]], undefined, [1, .55, 1], 0);
  put(M.dome, new T.SphereGeometry(.28, 12, 8), [bt[0], oY0 + oH + .3 + oR * .55 + .2, -bt[1]], undefined, undefined, 0);
  put(M.iron, new T.CylinderGeometry(.04, .04, 1.6, 6), [bt[0], oY0 + oH + .3 + oR * .55 + 1.1, -bt[1]], undefined, undefined, 0);
  put(M.iron, box(.9, .45, .03), [bt[0] + .4, oY0 + oH + .3 + oR * .55 + 1.55, -bt[1]], [0, .6, 0], undefined, 0);
  put(M.iron, box(.06, .7, .06), [bt[0], oY0 + oH + .3 + oR * .55 + 1.25, -bt[1]], undefined, undefined, 0);
  put(M.iron, box(.5, .06, .06), [bt[0], oY0 + oH + .3 + oR * .55 + 1.4, -bt[1]], undefined, undefined, 0);
  // the bell of 1697 on its timber beam
  put(M.wood, box(3.2, .3, .3), [bt[0], oY0 + 2.0, -bt[1]], [0, fG.ry, 0], undefined, 0);
  const bellP = [[0, 0], [.42, 0], [.44, .06], [.36, .22], [.3, .55], [.25, .72], [.16, .8], [0, .82]].map(([x, y]) => new T.Vector2(x, y));
  put(M.bronze, new T.LatheGeometry(bellP, 20), [bt[0], oY0 + 1.05, -bt[1]], undefined, [1.15, 1.15, 1.15], 0);
  // the inner face of the gate: an arch with iron gates and a frontispiece whose gable carries two reclining figures
  const fI = frame(gateIn, [gDir[0], gDir[1]]);            // w points into the courtyard
  const gy = G + 7.5;
  putF(M.yellow, box(7.4, 7.5, .7), fI, 0, G + 3.75, .35);
  putF(M.void, new T.ShapeGeometry(archSh), fI, 0, G, .72, 0);
  putF(M.white, new T.ShapeGeometry(vous), fI, 0, G, .73, 0);
  for (const s of [-1, 1]) putF(M.white, box(.6, 6.4, .3), fI, s * 3.0, G + 3.2, .85);
  putF(M.white, box(7.6, .5, .45), fI, 0, G + 6.6, .82);
  const gable = new T.Shape(); gable.moveTo(-3.2, 0); gable.lineTo(3.2, 0); gable.quadraticCurveTo(2.6, 1.6, .9, 2.0); gable.quadraticCurveTo(0, 2.8, -.9, 2.0); gable.quadraticCurveTo(-2.6, 1.6, -3.2, 0);
  const gg = new T.ExtrudeGeometry(gable, { depth: .5, bevelEnabled: false }); gg.translate(0, 0, -.25);
  putF(M.white, gg, fI, 0, gy, .55);
  for (const s of [-1, 1]) {   // Neptune and Mercury reclining on the gable: simple forms, not portraits
    const body = new T.CapsuleGeometry(.32, 1.5, 4, 10); body.rotateZ(Math.PI / 2 - s * .25);
    putF(M.stone, body, fI, s * 1.7, gy + .95, .65, 0);
    putF(M.stone, new T.SphereGeometry(.26, 10, 8), fI, s * 1.0, gy + 1.45, .65, 0);
  }
  for (let k = -5; k <= 5; k++) putF(M.iron, box(.05, 3.6, .05), fI, k * .27, G + 1.8, .8, 0);
  putF(M.cob, box(4.2, .05, 30), fI, 0, G + .025, 15.7, 4);

  // ---- the Kat: the cross wall from Katzenellenbogen to the middle of the Leerdam–Oranje curtain, with the
  // Governor's house and the Kat balcony facing the front courtyard
  const kB = V.lerp(Qk.O, Qk.L, .5), kd = V.norm(V.sub(kB, Qk.C)), kA = V.add(Qk.C, V.mul(kd, 14)), kL = V.len(V.sub(kB, kA)), kn = [-kd[1], kd[0]];   // kn: to the south-east
  const katTop = G + katH;
  const kRing = [V.add(kA, V.mul(kn, -1.75)), V.add(kB, V.mul(kn, -1.75)), V.add(kB, V.mul(kn, 15)), V.add(kA, V.mul(kn, 15))];
  // walls, roof and parapets
  cap(kRing, [], katTop, M.roof, 2);
  const kBays = Math.round(kL / 4), kbw = kL / kBays, balU = V.dot(V.sub(gateIn, kRing[0]), kd), archU = balU + 15;
  face(M.plaster, kRing[3], kRing[0], G, katTop, 4, 4); face(M.plaster, kRing[1], kRing[2], G, katTop, 4, 4);
  // plain plaster 5 cm behind both long faces, so no gap shows between the window bays and the balcony and archway
  face(M.plaster, V.add(kRing[1], V.mul(kn, .05)), V.add(kRing[0], V.mul(kn, .05)), G, katTop, 4, 4); face(M.plaster, V.add(kRing[3], V.mul(kn, -.05)), V.add(kRing[2], V.mul(kn, -.05)), G, katTop, 4, 4);
  for (let k = 0; k < kBays; k++) {
    const u = (k + .5) * kbw, p = V.add(kRing[0], V.mul(kd, k * kbw)), q = V.add(kRing[0], V.mul(kd, (k + 1) * kbw));
    if (Math.abs(u - balU) < 6 || Math.abs(u - archU) < 2.5) continue;
    face(k % 6 === 3 ? M.katDoor : M.kat, q, p, G, katTop, kbw, katH, 0, building, G);
    const p2 = V.add(kRing[3], V.mul(kd, k * kbw)), q2 = V.add(kRing[3], V.mul(kd, (k + 1) * kbw));
    face(k % 7 === 2 ? M.katDoor : M.kat, p2, q2, G, katTop, kbw, katH, 0, building, G);
  }
  // the bays behind the balcony and the archway: plain wall, then the features in front
  for (const [u0b, u1b] of [[balU - 6, balU + 6], [archU - 2.5, archU + 2.5]]) {
    const p = V.add(kRing[0], V.mul(kd, u0b)), q = V.add(kRing[0], V.mul(kd, u1b));
    face(M.plaster, q, p, G, katTop, 4, 4);
  }
  for (const [a, b] of [[kRing[0], kRing[1]], [kRing[3], kRing[2]]]) {
    const d = V.norm(V.sub(b, a)), m = V.lerp(a, b, .5), ry = Math.atan2(d[1], d[0]), L = V.len(V.sub(b, a));
    const side = a === kRing[0] ? .15 : -.15, mm = V.add(m, V.mul(kn, side));
    put(M.yellow, box(L, .6, .3), [mm[0], katTop + .3, -mm[1]], [0, ry, 0], undefined, 2);
    put(M.coping, box(L, .08, .4), [mm[0], katTop + .64, -mm[1]], [0, ry, 0], undefined, 2);
  }
  // the inner archway through the Kat to the back courtyard
  const fA = frame(V.add(kRing[0], V.mul(kd, archU)), kd);   // w: towards the front courtyard
  putF(M.void, new T.ShapeGeometry(archSh), fA, 0, G, .02, 0);
  putF(M.white, new T.ShapeGeometry(vous), fA, 0, G, .03, 0);
  for (const s of [-1, 1]) putF(M.white, box(.55, 5.6, .25), fA, s * 2.45, G + 2.8, .12);
  putF(M.white, box(5.6, .45, .35), fA, 0, G + 5.8, .15);
  // the Kat balcony: a raised stoep, four fluted columns, an entablature with a balustrade, urns and Anreith's
  // sculpture, and curved stairs with wrought-iron railings on both sides (proportions from the Zamani render)
  const fB = frame(V.add(kRing[0], V.mul(kd, balU)), kd);
  const sto = G + 1.75, bw2 = 5.4, bdp = 3.4, colTop = G + 7.4;
  putF(M.white, box(bw2 * 2, sto - G, bdp), fB, 0, (sto + G) / 2, bdp / 2);
  putF(M.blueLight, box(bw2 * 2 + .2, .12, bdp + .2), fB, 0, sto + .06, bdp / 2);
  const fl = new T.CylinderGeometry(.27, .3, colTop - sto - .9, 24, 1);
  { const p = fl.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.atan2(z, x), f = 1 - .05 * Math.max(0, Math.cos(q * 12)); p.setX(i, x * f); p.setZ(i, z * f); } fl.computeVertexNormals(); }
  for (const u of [-4.7, -1.7, 1.7, 4.7]) {
    putF(M.white, fl.clone(), fB, u, sto + .45 + (colTop - sto - .9) / 2, bdp - .45, 0);
    putF(M.white, box(.75, .45, .75), fB, u, sto + .22 + .12, bdp - .45);
    putF(M.white, box(.82, .45, .82), fB, u, colTop - .22, bdp - .45);
    putF(M.yellow, box(.6, colTop - sto, .25), fB, u, (colTop + sto) / 2, .15);                // pilasters on the wall
  }
  putF(M.white, box(bw2 * 2 + .3, .55, bdp + .1), fB, 0, colTop + .27, bdp / 2);               // architrave and frieze
  putF(M.white, box(bw2 * 2 + .7, .22, bdp + .5), fB, 0, colTop + .66, bdp / 2);               // cornice
  // balustrade with turned balusters, corner pedestals with urns, and the sculpture in the middle
  const balP = [[0, 0], [.09, 0], [.09, .05], [.05, .1], [.11, .32], [.05, .55], [.08, .62], [.08, .68], [0, .68]].map(([x, y]) => new T.Vector2(x, y));
  const baluster = new T.LatheGeometry(balP, 8), byB = colTop + .77;
  for (let u = -5.3; u <= 5.3; u += .3) if (Math.abs(u) > 1.6 && Math.abs(Math.abs(u) - 4.7) > .35) putF(M.white, baluster.clone(), fB, u, byB, bdp - .1, 0);
  for (let u = -5.3; u <= 5.3; u += .3) if (Math.abs(Math.abs(u) - 4.7) > .35) putF(M.white, baluster.clone(), fB, u, byB, .4, 0);
  for (const s of [-1, 1]) for (let w = .7; w < bdp - .3; w += .3) putF(M.white, baluster.clone(), fB, s * 5.45, byB, w, 0);
  putF(M.white, box(bw2 * 2 + .3, .1, .3), fB, 0, byB + .74, bdp - .1);
  for (const s of [-1, 1]) {
    putF(M.white, box(.32, .1, bdp), fB, s * 5.45, byB + .74, bdp / 2);
    for (const u of [4.7, 1.6]) putF(M.white, box(.6, .85, .6), fB, s * u, byB + .42, bdp - .1);
  }
  const urnP = [[0, 0], [.18, 0], [.12, .08], [.12, .14], [.28, .3], [.3, .45], [.2, .62], [.1, .66], [.14, .72], [.05, .8], [0, .86]].map(([x, y]) => new T.Vector2(x, y));
  for (const u of [-4.7, -1.6, 1.6, 4.7]) putF(M.white, new T.LatheGeometry(urnP, 14), fB, u, byB + .85, bdp - .1, 0);
  // Anreith's group over the middle: a cartouche with the arms and two reclining figures (an impression)
  putF(M.white, box(2.9, .5, .9), fB, 0, byB + .25, bdp - .4);
  const cart = new T.Shape(); cart.moveTo(-.85, 0); cart.lineTo(.85, 0); cart.quadraticCurveTo(1.05, .9, .6, 1.6); cart.quadraticCurveTo(0, 2.05, -.6, 1.6); cart.quadraticCurveTo(-1.05, .9, -.85, 0);
  const cg2 = new T.ExtrudeGeometry(cart, { depth: .35, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 2 }); cg2.translate(0, 0, -.17);
  putF(M.white, cg2, fB, 0, byB + .5, bdp - .4, 0);
  for (const s of [-1, 1]) {
    const body = new T.CapsuleGeometry(.24, 1.1, 4, 10); body.rotateZ(Math.PI / 2 - s * .32);
    putF(M.white, body, fB, s * 1.05, byB + .95, bdp - .35, 0);
    putF(M.white, new T.SphereGeometry(.2, 10, 8), fB, s * .55, byB + 1.35, bdp - .35, 0);
  }
  // the door with its carved fanlight, and the windows of the upper floor behind
  putF(M.green, box(1.7, 3.1, .12), fB, 0, sto + 1.55, .06);
  const fan = new T.Shape(); fan.absarc(0, 0, .85, 0, Math.PI, false); fan.lineTo(.85, 0);
  putF(M.white, new T.ShapeGeometry(fan), fB, 0, sto + 3.15, .07, 0);
  for (const u of [-3.2, 3.2]) { putF(M.void, box(1.2, 2.6, .06), fB, u, sto + 1.6, .05); putF(M.white, box(1.36, .1, .1), fB, u, sto + 2.95, .08); }
  for (const u of [-4.2, -1.4, 1.4, 4.2]) putF(M.void, box(1.1, 2.0, .06), fB, u, colTop + 2.1, .05);
  // the curved stairs, nine steps each, down from the ends of the stoep, with iron railings and brass knobs
  for (const s of [-1, 1]) {
    const uc = s * bw2, wc = bdp, R0 = 2.0, n = 9, cw = 1.25, rise = (sto - G) / (n + 1), rail = [];
    for (let k = 0; k < n; k++) {
      const q = (k + .5) / n * Math.PI / 2, u = uc + s * R0 * Math.sin(q), w = wc - R0 * Math.cos(q), h = (n - k) * rise, ang = Math.atan2(-Math.sin(q), s * Math.cos(q));
      const st = new T.BoxGeometry(.62, h, cw); st.rotateY(ang);
      putF(M.white, st, fB, u, G + h / 2, w, 2);
      const tr = new T.BoxGeometry(.66, .05, cw + .06); tr.rotateY(ang);
      putF(M.blueLight, tr, fB, u, G + h + .025, w, 2);
      const ro = R0 + cw / 2 - .05, [px, pn] = at(fB, uc + s * ro * Math.sin(q), wc - ro * Math.cos(q));
      rail.push(V3(px, G + h + .95, -pn));
    }
    put(M.iron, new T.TubeGeometry(new T.CatmullRomCurve3(rail), 24, .035, 5, false), undefined, undefined, undefined, 0);
    for (const p of rail) put(M.iron, new T.CylinderGeometry(.018, .018, .95, 4), [p.x, p.y - .48, p.z], undefined, undefined, 0);
    put(M.brass, new T.SphereGeometry(.07, 8, 6), [rail.at(-1).x, rail.at(-1).y + .05, rail.at(-1).z], undefined, undefined, 0);
  }
  // the wrought-iron railing along the front of the stoep
  putF(M.iron, box(bw2 * 2, .05, .05), fB, 0, sto + 1.0, bdp - .05, 0);
  for (let u = -bw2 + .1; u <= bw2 - .1; u += .16) if (Math.abs(Math.abs(u) - 1.7) > .35 && Math.abs(Math.abs(u) - 4.7) > .35) putF(M.iron, box(.025, 1.0, .025), fB, u, sto + .5, bdp - .05, 0);
  putF(M.cob, box(5, .05, 40), fB, 0, G + .025, 22, 4);    // the paved walk from the stoep across the front courtyard

  // ---- the Dolphin Pool court behind the Kat: the U-shaped block, the colonnade, the pool and its fountain
  const dRing = ccw(C.dolphin);
  const arcM = V.lerp(C.court[1], C.court[2], .5);
  for (let i = 0; i < dRing.length; i++) { const a = dRing[i], b = dRing[(i + 1) % dRing.length], L = V.len(V.sub(b, a)); if (L > 3 && V.len(V.sub(V.lerp(a, b, .5), arcM)) > 1) face(M.fac, a, b, G, eave, L / Math.max(1, Math.round(L / 4)), C.eave); }
  cap(dRing, [], eave, M.roof, 2);
  const ct = C.court;           // court corners: SW, SE, NE and NW of the pool
  face(M.arcade, ct[1], ct[2], G, eave, V.len(V.sub(ct[2], ct[1])) / 5, C.eave);
  const colA = ct[3], colB = ct[0], cdir = V.norm(V.sub(colB, colA)), cL = V.len(V.sub(colB, colA));
  for (let k = 0; k <= 6; k++) { const p = V.add(colA, V.mul(cdir, k * cL / 6)); put(M.yellow, box(.6, 3.8, .6), [p[0], G + 1.9, -p[1]], [0, Math.atan2(cdir[1], cdir[0]), 0], undefined, 2); }
  { const m = V.lerp(colA, colB, .5); put(M.yellow, box(cL + .6, .7, 1.2), [m[0], G + 4.15, -m[1]], [0, Math.atan2(cdir[1], cdir[0]), 0], undefined, 2); put(M.roof, box(cL + .6, .1, 4.4), [m[0] + 1.6 * cdir[1], G + 4.5, -(m[1] - 1.6 * cdir[0])], [0, Math.atan2(cdir[1], cdir[0]), 0], undefined, 2); }
  const cc = ct.reduce((s, p) => V.add(s, V.mul(p, .25)), [0, 0]), cdA = V.norm(V.sub(ct[2], ct[1]));
  const fP = frame(cc, cdA);
  putF(M.cob, box(21, .06, 14), fP, 0, G + .03, 0, 4);
  putF(M.blueLight, box(17.4, .5, 10.4), fP, 0, G + .2, 0);
  putF(M.water, box(16, .1, 9), fP, 0, G + .42, 0);
  putF(M.blueLight, new T.CylinderGeometry(1.4, 1.5, .6, 24), fP, 0, G + .55, 0, 0);
  putF(M.water, new T.CylinderGeometry(1.25, 1.25, .1, 24), fP, 0, G + .82, 0, 0);
  const dol = new T.TubeGeometry(new T.CatmullRomCurve3([V3(0, 0, 0), V3(.25, .6, 0), V3(.1, 1.2, 0), V3(-.35, 1.45, 0), V3(-.55, 1.2, 0)]), 16, .16, 8, false);
  putF(M.bronze, dol, fP, 0, G + .85, 0, 0);

  // ---- the Captain's Tower between Leerdam and Oranje: the only lookout left (its form is interpretive)
  const ctp = V.add(V.lerp(Qk.O, Qk.L, .5 + 9 / V.len(V.sub(Qk.L, Qk.O))), V.mul(V.norm([Qk.L[1] - Qk.O[1], -(Qk.L[0] - Qk.O[0])]), 5));
  const ctRy = Math.atan2(Qk.L[1] - Qk.O[1], Qk.L[0] - Qk.O[0]);
  put(M.plaster, box(5, 5.2, 5), [ctp[0], eave + 2.6, -ctp[1]], [0, ctRy, 0], undefined, 2);
  put(M.coping, box(5.4, .25, 5.4), [ctp[0], eave + 5.3, -ctp[1]], [0, ctRy, 0], undefined, 2);
  put(M.yellow, box(5.2, .7, 5.2), [ctp[0], eave + 5.75, -ctp[1]], [0, ctRy, 0], undefined, 2);
  for (let k = 0; k < 4; k++) { const q = ctRy + k * Math.PI / 2; put(M.void, box(.9, 1.4, .05), [ctp[0] + Math.sin(q) * 2.52, eave + 3.3, -ctp[1] + Math.cos(q) * 2.52], [0, q, 0], undefined, 0); }

  // ---- the Waterpoort (1678), the first main entrance on the sea-facing curtain, now the Military Museum's door
  { const [a, b] = cl('BC'), d = V.norm(V.sub(b, a)), fW = frame(V.lerp(a, b, .5), [-d[0], -d[1]]);
    putF(M.blue, box(4.6, 5.4, 1.4), fW, 0, G + 2.7 - .4, .1);
    putF(M.blueLight, box(5.0, .35, 1.6), fW, 0, G + 4.75, .15);
    const pp = new T.Shape([new T.Vector2(-2.5, 0), new T.Vector2(2.5, 0), new T.Vector2(0, 1.3)]), pg = new T.ExtrudeGeometry(pp, { depth: .5, bevelEnabled: false }); pg.translate(0, 0, -.25);
    putF(M.blue, pg, fW, 0, G + 4.92, .3);
    putF(M.void, new T.ShapeGeometry(archSh).scale(.85, .95, 1), fW, 0, G - .4, .81, 0); }

  // ---- guns on the bastions (illustrative: iron barrels on timber carriages)
  for (const [key, b] of Object.entries(C.bastions)) {
    const h = b.raised ? CAV : WALL;
    for (const s of [0, 1]) {
      const sh = b.sh[s], dir = V.norm(V.sub(b.tip, sh)), p = V.lerp(sh, b.tip, .45), inw = V.norm(V.sub(centre, p)), side = [-dir[1], dir[0]];
      const nrm = V.dot(side, inw) > 0 ? side : V.mul(side, -1), gp = V.add(p, V.mul(nrm, 3.2)), ry = Math.atan2(-nrm[1], -nrm[0]);
      const f = frame(gp, [-nrm[1], nrm[0]]);
      put(M.wood, box(1.6, .5, 1.0), [gp[0], h + .45, -gp[1]], [0, ry, 0], undefined, 2);
      put(M.iron, new T.CylinderGeometry(.13, .2, 2.6, 12).rotateZ(Math.PI / 2), [gp[0] - nrm[0] * .6, h + .9, -(gp[1] - nrm[1] * .6)], [0, ry, 0], undefined, 0);
      for (const w of [-.55, .55]) { const wp = at(f, w, 0); put(M.wood, new T.CylinderGeometry(.34, .34, .12, 14).rotateX(Math.PI / 2), [wp[0], h + .34, -wp[1]], [0, ry, 0], undefined, 0); }
    }
  }

  // ---- the grounds: the front terrace with the sentry boxes, the moat (water on the restored north-west and
  // north-east sides), the counterscarp, the bridge to the outer entrance with its lion posts, palms
  const bast = C.bastions, offFace = (a, b) => { const d = V.norm(V.sub(b, a)); let nn = [-d[1], d[0]]; if (V.dot(nn, V.sub(V.lerp(a, b, .5), centre)) < 0) nn = V.mul(nn, -1); return [V.add(a, V.mul(nn, C.moat)), V.add(b, V.mul(nn, C.moat))]; };
  const faceL = {}; for (const [k, b] of Object.entries(bast)) faceL[k] = [offFace(b.tip, b.sh[0]), offFace(b.tip, b.sh[1])];
  const tipC = (k) => cgMeet(...faceL[k][0], ...faceL[k][1]), reC = (k1, k2) => cgMeet(...faceL[k1][1], ...faceL[k2][0]);
  const scarp = [tipC('L'), reC('L', 'B'), tipC('B'), reC('B', 'C'), tipC('C'), reC('C', 'N'), tipC('N'), reC('N', 'O'), tipC('O'), reC('O', 'L')];
  const scarpCcw = ccw(scarp);
  // the ground outside, with the moat cut out of it
  // in the viewer the ground runs to the horizon; on the map only a 12 m apron round the counterscarp
  const disc = viewer ? Array.from({ length: 96 }, (_, i) => { const q = i / 96 * Math.PI * 2; return [centre[0] + Math.cos(q) * 1150, centre[1] + Math.sin(q) * 1150]; }) : cgInset(scarpCcw, -12);
  cap(ccw(disc), [scarpCcw], G, M.lawn, 4, site);
  if (!viewer) for (let i = 0; i < disc.length; i++) face(M.rubble, disc[i], disc[(i + 1) % disc.length], 0, G, 6, 6, 0, site);
  // the ditch: water from Leerdam round by Buuren to Katzenellenbogen, grass elsewhere
  cap(ccw([centre, scarp[0], scarp[1], scarp[2], scarp[3], scarp[4]]), [], .55, M.water, 4, site);
  cap(ccw([centre, scarp[4], scarp[5], scarp[6], scarp[7], scarp[8], scarp[9], scarp[0]]), [], .5, M.lawn, 4, site);
  for (let i = 0; i < scarp.length; i++) face(M.rubble, scarp[(i + 1) % scarp.length], scarp[i], 0, G, 6, 6, 0, site);
  // the terrace in front of the gate, between the flanks of Leerdam and Buuren, faced with stone
  const tA = bast.L.sh[1], tB = bast.B.sh[0], apex = at(fG, 0, 24);
  const terr = [cl('LB')[0], tA, apex, tB, cl('LB')[1]];
  cap(ccw(terr), [], G, M.lawn, 4, site);
  face(M.rubble, tA, apex, 0, G + .3, 6, 6, 0, site); face(M.rubble, apex, tB, 0, G + .3, 6, 6, 0, site);
  for (const [a, b] of [[tA, apex], [apex, tB]]) { const d = V.norm(V.sub(b, a)), m = V.lerp(a, b, .5); put(M.coping, box(V.len(V.sub(b, a)), .12, .5), [m[0], G + .3, -m[1]], [0, Math.atan2(d[1], d[0]), 0], undefined, 2, site); }
  putF(M.cob, box(4.2, .06, 24.6), fG, 0, G + .03, 12.3 + pf, 4, site);           // the cobbled walk to the gate
  for (const p of C.sentries) {   // yellow sentry boxes with curved roofs
    put(M.yellow, box(1.3, 2.2, 1.3), [p[0], G + 1.1, -p[1]], [0, fG.ry, 0], undefined, 2, site);
    put(M.yellow, new T.CylinderGeometry(.72, .72, 1.4, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), [p[0], G + 2.2, -p[1]], [0, fG.ry, 0], [1, .6, 1], 0, site);
    put(M.void, box(.8, 1.7, .05), [p[0] + fG.w[0] * .66, G + .95, -(p[1] + fG.w[1] * .66)], [0, fG.ry, 0], undefined, 0, site);
  }
  // the bridge from the terrace across the moat, and the walk to the outer entrance
  const bridgeA = at(fG, 0, 24), bridgeB = scarp[1], bd = V.norm(V.sub(bridgeB, bridgeA)), bL = V.len(V.sub(bridgeB, bridgeA)) + 2, bm = V.lerp(bridgeA, bridgeB, .5);
  const fBr = frame(bm, bd);
  putF(M.woodLight, box(bL, .25, 3.4), fBr, 0, G - .1, 0, 2, site);
  for (const s of [-1, 1]) { putF(M.wood, box(bL, .1, .1), fBr, 0, G + 1.0, s * 1.65, 2, site); for (let u = -bL / 2; u <= bL / 2; u += 1.5) putF(M.wood, box(.12, 1.0, .12), fBr, u, G + .5, s * 1.65, 2, site); }
  for (let u = -bL / 2 + 1; u < bL / 2; u += 3) for (const s of [-1, 1]) putF(M.wood, box(.3, G, .3), fBr, u, G / 2, s * 1.4, 2, site);
  const postsM = V.lerp(...C.posts, .5), wd = V.norm(V.sub(postsM, bridgeB)), wL = V.len(V.sub(postsM, bridgeB));
  putF(M.cob, box(wL + 2, .06, 4.2), frame(V.lerp(bridgeB, postsM, .5), wd), 0, G + .03, 0, 4, site);
  for (const p of C.posts) {   // the lion posts (the lions after Anreith, as simple forms)
    put(M.white, box(2.0, 2.6, 2.0), [p[0], G + 1.3, -p[1]], [0, Math.atan2(wd[1], wd[0]), 0], undefined, 2, site);
    put(M.coping, box(2.3, .2, 2.3), [p[0], G + 2.7, -p[1]], [0, Math.atan2(wd[1], wd[0]), 0], undefined, 2, site);
    const ry = Math.atan2(-wd[1], -wd[0]);
    const lb = new T.CapsuleGeometry(.38, 1.0, 4, 10); lb.rotateZ(Math.PI / 2);
    put(M.stone, lb, [p[0], G + 3.2, -p[1]], [0, ry, 0], undefined, 0, site);
    put(M.stone, new T.SphereGeometry(.42, 12, 10), [p[0] + wd[0] * -.75, G + 3.55, -(p[1] + wd[1] * -.75)], [0, ry, 0], undefined, 0, site);
    put(M.stone, new T.SphereGeometry(.3, 10, 8), [p[0] + wd[0] * -1.05, G + 3.5, -(p[1] + wd[1] * -1.05)], [0, ry, 0], undefined, 0, site);
  }
  // palms and trees on the lawns by the moat and in the courtyards (illustrative)
  const palm = (p, h) => {
    put(M.trunk, new T.CylinderGeometry(.22, .32, h, 8), [p[0], G + h / 2, -p[1]], undefined, undefined, 0, site);
    for (let k = 0; k < 9; k++) { const q = k / 9 * Math.PI * 2, fr = new T.ConeGeometry(.5, 3.6, 4); fr.rotateZ(-Math.PI / 2 - .5); fr.translate(1.6, 0, 0); fr.scale(1, .25, 1); put(M.palm, fr, [p[0], G + h, -p[1]], [0, q, 0], undefined, 0, site); }
  };
  const tree = (p, r) => { put(M.trunk, new T.CylinderGeometry(.18, .25, 2.4, 6), [p[0], G + 1.2, -p[1]], undefined, undefined, 0, site); put(rand() < .5 ? M.leaf : M.leaf2, new T.IcosahedronGeometry(r, 1), [p[0], G + 2.2 + r * .8, -p[1]], undefined, [1, .85, 1], 0, site); };
  for (const t of [.15, .3, .7, .85]) palm(V.add(V.lerp(scarp[1], scarp[2], t), V.mul(V.norm(V.sub(V.lerp(scarp[1], scarp[2], t), centre)), 6)), 9 + rand() * 3);
  for (const t of [.2, .5, .8]) palm(V.add(V.lerp(scarp[0], scarp[1], t), V.mul(V.norm(V.sub(V.lerp(scarp[0], scarp[1], t), centre)), 6)), 8 + rand() * 3);
  for (const s of [-1, 1]) for (const w of [10, 22, 34]) tree(at(fB, s * 6, w), 2.2);
  flush();
  return viewer ? { group: root, parts: { building, inside, site, beam } } : root;
}

// ------------------------------------------------------------------ National Women's Monument, Bloemfontein
// Owner, 18 Dec 2026: "a very detailed version of the monument similar to the Paardekraal monument", built from 15
// supplied photographs. Published: the 36.5 m needle of Kroonstad sandstone, unveiled 16 December 1913, and the
// inscriptions, which are copied as cut in the stone. Everything else is measured off the photographs against that
// height (a near-frontal telephoto view, a frontal close view and an aerial view): needle 3.9 m square at the foot,
// pedestal 2.4 m wide, wing walls 3.6 × 3.0 m, courtyard about 33 m across with 13 steps up. The stair faces north,
// towards the museum (approximate). Local axes: x east, y up, z south. Geometry is merged per material.
function paint(key, w, h, draw, srgb = true) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return (texCache[key] = t);
}
/** Cream Kroonstad sandstone with coursed joints. courses: [top, bottom, [vertical joints]] as fractions. */
function ashlarFace(g, W, H, courses, seed) {
  const r = rng(seed), tones = ['#d2ba92', '#e6d3b0', '#cbb088', '#eddcbd', '#c4a67c'];
  g.fillStyle = '#dcc6a0'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < W * H / 8; i++) { g.fillStyle = tones[Math.floor(r() * 5)]; const d = .6 + r() * 1.1; g.fillRect(r() * W, r() * H, d, d); }
  for (const [t, b, joints] of courses) {
    const xs = [0, ...joints, 1];
    for (let i = 0; i < xs.length - 1; i++) {
      const v = r();
      g.fillStyle = v < .35 ? `rgba(255,250,236,${.08 + v * .2})` : v < .7 ? `rgba(190,130,72,${.03 + v * .06})` : `rgba(110,85,55,${.02 + v * .04})`;
      g.fillRect(xs[i] * W, t * H, (xs[i + 1] - xs[i]) * W, (b - t) * H);
      // the soft cross-bedding of the stone
      for (let k = 0; k < 3; k++) { g.fillStyle = `rgba(150,110,70,${.03 + r() * .04})`; g.fillRect(xs[i] * W, (t + (b - t) * r()) * H, (xs[i + 1] - xs[i]) * W, 1 + r() * 3); }
    }
    g.fillStyle = 'rgba(112,88,58,.55)'; g.fillRect(0, t * H, W, 2);
    for (const j of joints) g.fillRect(j * W - 1, t * H, 2, (b - t) * H);
  }
}
function incise(g, txt, x, y, px, gap, maxW, color = '#2a231b') {
  g.font = `600 ${px}px "DejaVu Sans", "Liberation Sans", Arial, sans-serif`;
  try { g.letterSpacing = gap + 'px'; } catch {}
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,247,228,.8)'; g.fillText(txt, x + 1, y + 1.5, maxW);
  g.fillStyle = color; g.fillText(txt, x, y, maxW);
}
/** A bronze relief: a patinated colour map lit from the upper left, and a matching bump map. */
function reliefTex(key, draw) {
  const W = 1024, H = 560, shapes = [];
  draw((path, lvl = 1, line = false) => shapes.push({ path, lvl, line }), W, H);
  const map = paint(key + '-c', W, H, (g) => {
    g.fillStyle = '#4b5a50'; g.fillRect(0, 0, W, H);
    const r = rng(key.length * 977);
    for (let i = 0; i < 7000; i++) { g.fillStyle = r() < .5 ? 'rgba(120,160,135,.10)' : 'rgba(20,28,24,.12)'; g.fillRect(r() * W, r() * H, 2 + r() * 5, 2 + r() * 5); }
    for (const s of shapes) {
      if (s.line) { g.strokeStyle = 'rgba(20,28,22,.55)'; g.lineWidth = 2; g.stroke(s.path); continue; }
      g.save(); g.translate(5, 6); g.fillStyle = 'rgba(14,20,16,.55)'; g.fill(s.path); g.restore();
      g.save(); g.translate(-2, -2); g.fillStyle = 'rgba(170,200,178,.55)'; g.fill(s.path); g.restore();
      const v = Math.min(1, .35 + .28 * s.lvl);
      g.fillStyle = `rgb(${78 + 46 * v},${94 + 50 * v},${84 + 44 * v})`; g.fill(s.path);
    }
    // verdigris washes running down from the top edge and the raised parts
    for (let i = 0; i < 160; i++) { const x = r() * W, y = r() * H; const gr = g.createLinearGradient(x, y, x, y + 40 + r() * 120);
      gr.addColorStop(0, 'rgba(130,175,150,.22)'); gr.addColorStop(1, 'rgba(130,175,150,0)'); g.fillStyle = gr; g.fillRect(x, y, 3 + r() * 10, 160); }
    g.strokeStyle = '#26302a'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10);
  });
  const bump = paint(key + '-b', W, H, (g) => {
    g.fillStyle = '#303030'; g.fillRect(0, 0, W, H);
    g.filter = 'blur(3px)';
    for (const s of shapes) {
      if (s.line) { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; g.stroke(s.path); continue; }
      const v = Math.min(255, 70 + 120 * s.lvl); g.fillStyle = `rgb(${v},${v},${v})`; g.fill(s.path);
    }
    g.filter = 'none';
  }, false);
  return { map, bump };
}
/** Relief figures: a woman in a kappie and long dress, or a child. Heights in pixels; x is the centre, b the feet. */
function reliefWoman(add, x, b, h, o = {}) {
  const u = h / 100, P = () => new Path2D(), f = o.face ?? 0;
  const dress = P(); dress.moveTo(x - 10 * u, b - 60 * u); dress.lineTo(x + 10 * u, b - 60 * u); dress.quadraticCurveTo(x + 17 * u, b - 20 * u, x + 19 * u, b);
  dress.lineTo(x - 19 * u, b); dress.quadraticCurveTo(x - 17 * u, b - 20 * u, x - 10 * u, b - 60 * u); add(dress, 1);
  for (let i = -2; i <= 2; i++) { const l = P(); l.moveTo(x + i * 5 * u, b - 52 * u); l.lineTo(x + i * 7.5 * u, b - 2 * u); add(l, 0, true); }
  const body = P(); body.ellipse(x, b - 70 * u, 10 * u, 14 * u, 0, 0, 7); add(body, 1.1);
  if (o.apron) { const a = P(); a.moveTo(x - 8 * u, b - 58 * u); a.lineTo(x + 8 * u, b - 58 * u); a.lineTo(x + 10 * u, b - 18 * u); a.lineTo(x - 10 * u, b - 18 * u); add(a, 1.18); }
  if (o.baby) { const a = P(); a.ellipse(x + o.baby * 6 * u, b - 70 * u, 7.5 * u, 11 * u, o.baby * .5, 0, 7); add(a, 1.5);
    const hd = P(); hd.arc(x + o.baby * 9 * u, b - 80 * u, 4 * u, 0, 7); add(hd, 1.65); }
  else if (o.bundle) { const a = P(); a.ellipse(x + 4 * u, b - 58 * u, 10 * u, 8 * u, 0, 0, 7); add(a, 1.5); }
  else { const a = P(); a.ellipse(x - 11 * u, b - 58 * u, 3.6 * u, 15 * u, .12, 0, 7); a.ellipse(x + 11 * u, b - 58 * u, 3.6 * u, 15 * u, -.12, 0, 7); add(a, 1.25); }
  if (o.staff) { const s = P(); s.rect(x + 13 * u, b - 92 * u, 2.2 * u, 92 * u); add(s, 1.3); }
  if (o.load) { const l = P(); l.ellipse(x, b - 103 * u, 12 * u, 6 * u, 0, 0, 7); add(l, 1.4); }
  const k = P(); k.ellipse(x + f * 2 * u, b - 89 * u, 9.5 * u, 11 * u, 0, 0, 7); k.moveTo(x - 9 * u, b - 88 * u);
  k.lineTo(x + 9 * u, b - 88 * u); k.lineTo(x + 11 * u, b - 76 * u); k.lineTo(x - 11 * u, b - 76 * u); k.closePath(); add(k, 1.3);
  const face = P(); face.ellipse(x + f * 3.5 * u, b - 87 * u, 4.6 * u, 6 * u, 0, 0, 7); add(face, 1.55);
}
function reliefChild(add, x, b, h, o = {}) {
  const u = h / 100, P = () => new Path2D();
  const d = P(); d.moveTo(x - 12 * u, b - 62 * u); d.lineTo(x + 12 * u, b - 62 * u); d.lineTo(x + 18 * u, b - 22 * u); d.lineTo(x - 18 * u, b - 22 * u); d.closePath(); add(d, 1.1);
  const legs = P(); legs.rect(x - 8 * u, b - 24 * u, 5 * u, 24 * u); legs.rect(x + 3 * u, b - 24 * u, 5 * u, 24 * u); add(legs, 1);
  const body = P(); body.ellipse(x, b - 66 * u, 12 * u, 13 * u, 0, 0, 7); add(body, 1.15);
  const hd = P(); hd.arc(x, b - 86 * u, 10 * u, 0, 7); add(hd, 1.45);
  if (o.hat) { const ht = P(); ht.ellipse(x, b - 93 * u, 15 * u, 6 * u, 0, 0, 7); add(ht, 1.5); }
}

/** Shared drawn surfaces: cream coursed sandstone (0.7 m courses at 5.6 m a tile), flagstones, red paving brick. */
function ashlarDraw(g, S) {
  speckle(g, S, '#dcc6a0', ['#d2ba92', '#e6d3b0', '#cbb088', '#eddcbd', '#c4a67c'], 30000, .6, 1.7, 1913);
  const r = rng(1899); blocks(g, S, 8, 3, 'rgba(112,88,58,.5)', .02, r, v => v < .35 ? `rgba(255,250,236,${.08 + v * .2})` : v < .7 ? `rgba(190,130,72,${.03 + v * .06})` : `rgba(110,85,55,${.02 + v * .04})`);
}
function flagsDraw(g, S) {
  speckle(g, S, '#d3c6ab', ['#c8baa0', '#ddd1b9', '#bfb096', '#e3d8c2'], 20000, .6, 1.5, 61);
  const r = rng(62); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,250,240' : '120,100,70'},${r() * .08})`; g.fillRect(i * S / 4, j * S / 4, S / 4, S / 4); }
  g.fillStyle = 'rgba(95,82,62,.45)'; for (let k = 0; k < 4; k++) { g.fillRect(0, k * S / 4, S, 2); g.fillRect(k * S / 4, 0, 2, S); }
}
function brickDraw(g, S) {
  g.fillStyle = '#6a4334'; g.fillRect(0, 0, S, S); const r = rng(71), cols = ['#8e5640', '#9b6249', '#83503b', '#a36a50', '#7d4a37', '#94604a'];
  for (let j = 0; j < 20; j++) for (let i = -1; i < 10; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(i * 51.2 + (j % 2) * 25.6 + 2, j * 25.6 + 2, 47, 21.6); }
  speckle(g, S, 'rgba(0,0,0,0)', ['rgba(40,20,10,.25)', 'rgba(220,170,140,.18)'], 9000, .6, 1.4, 72);
}
function buildVrouemonument({ viewer = false } = {}) {
  const root = new T.Group(), building = new T.Group(), site = new T.Group(), inside = new T.Group(), beam = new T.Group();
  root.add(building, site, inside, beam); root.userData.site = site;
  const rand = rng(1913), V = (...p) => new T.Vector3(...p);
  const std = (o) => new T.MeshStandardMaterial({ roughness: .9, metalness: 0, side: T.DoubleSide, ...o });
  // ---- merged geometry, one draw call per material
  const bins = new Map();
  function put(mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], uv = 5.6) {
    geo.applyMatrix4(new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r, 'YXZ')), V(...s)));
    const g = uv ? metric(geo, uv) : (geo.index ? geo.toNonIndexed() : geo);
    if (!bins.has(mat)) bins.set(mat, []);
    bins.get(mat).push(g);
  }
  function flush(parent) {
    for (const [mat, list] of bins) {
      const out = new T.BufferGeometry();
      for (const name of ['position', 'normal', 'uv', 'color']) {
        if (!list.every(g => g.attributes[name])) continue;
        const arr = new Float32Array(list.reduce((n, g) => n + g.attributes[name].count * g.attributes[name].itemSize, 0));
        let o = 0; for (const g of list) { const a = g.attributes[name]; for (let i = 0; i < a.count * a.itemSize; i++) arr[o++] = a.array[i]; }
        out.setAttribute(name, new T.BufferAttribute(arr, list[0].attributes[name].itemSize));
      }
      out.computeBoundingSphere();
      parent.add(new T.Mesh(out, mat));
    }
    bins.clear();
  }
  const B = (mat, w, h, d, x, y, z, ry = 0, uv) => put(mat, box(w, h, d), [x, y, z], [0, ry, 0], [1, 1, 1], uv);
  // ---- materials
  const ashlar = canvasTex('vroue-ashlar', 512, ashlarDraw);
  const stone = std({ map: ashlar }), trim = std({ map: ashlar, color: '#fff9ee' }), shade = std({ map: ashlar, color: '#efe4d0' });
  const flags = std({ map: canvasTex('vroue-flags', 512, flagsDraw) });
  const brick = std({ map: canvasTex('vroue-brick', 512, brickDraw) });
  const lawn = std({ map: canvasTex('vroue-lawn', 256, (g, S) => speckle(g, S, '#7c9346', ['#6b8239', '#8ea456', '#5d7432', '#9ab560'], 11000, .8, 2.2, 81)), roughness: 1 });
  const veld = std({ map: canvasTex('vroue-veld', 256, (g, S) => speckle(g, S, '#a29257', ['#8d8150', '#b9a66b', '#9a8c55', '#7c7a4a', '#6f7a42'], 13000, .8, 2.4, 83)), roughness: 1 });
  const bronzeV = std({ vertexColors: true, metalness: .42, roughness: .52 });
  const plaqueM = std({ color: '#3d4f45', metalness: .45, roughness: .5 }), darkPlate = std({ color: '#4a3c38', metalness: .2, roughness: .55 });
  const rockM = std({ color: '#8b7a63' }), trunk = std({ color: '#5a4836' }), leafA = std({ color: '#55703a' }), leafB = std({ color: '#6c8546' }), leafC = std({ color: '#7d8c5a' });

  // ---- levels (metres): outer plaza 0, courtyard 2.2 (13 risers), stylobate 2.83, needle to 36.5 above the courtyard
  const yc = 2.2, ys = yc + .63, top = yc + 36.5, cz = -16.85, Ri = 15.9, Ro = 16.5, wallTop = 3.5;
  // ---- the needle: a plinth section 3.9 m square, a small weathering, the tapered shaft and the pyramidion
  B(stone, 3.9, 3.25, 3.9, 0, ys + 1.625, 0);
  put(trim, frustum(3.9, 3.9, 3.62, 3.62, ys + 3.25, ys + 3.42), undefined, undefined, undefined, 5.6);
  put(stone, frustum(3.6, 3.6, 2.26, 2.26, ys + 3.42, yc + 32.9), undefined, undefined, undefined, 5.6);
  put(stone, frustum(2.26, 2.26, .32, .32, yc + 32.9, top - .42), undefined, undefined, undefined, 2.5);
  put(plaqueM, frustum(.34, .34, .01, .01, top - .44, top), undefined, undefined, undefined, 1);

  // ---- the pedestal in front of the needle, with the inscription as cut in the stone
  const pedTex = paint('vroue-pedestal', 512, 960, (g, W, H) => {
    ashlarFace(g, W, H, [[0, .112, [.327, .673]], [.112, .251, [.513]], [.251, .426, [.327, .673]], [.426, .605, [.513]], [.605, .78, [.327, .673]], [.78, 1, [.513]]], 77);
    const L = (t, y, px, gap = 3) => incise(g, t, W / 2, y * H, px, gap, W * .92);
    const bar = (y, half = .17) => { g.fillStyle = '#2a231b'; g.fillRect(W * (.5 - half), y * H, W * (half - .012), 3); g.fillRect(W * .512, y * H, W * (half - .012), 3); };
    L('AAN ONZE', .049, 34, 5); L('HELDINNEN', .089, 34, 4); L('EN LIEVE KINDEREN', .134, 33, 3);
    bar(.163); L('\u201CUW WIL GESCHIEDE\u201D', .194, 31, 3); bar(.226);
    for (const [t, y] of [['DIT NATIONAAL MONUMENT', .322], ['IS OPGERICHT', .36], ['TER NAGEDACHTENIS AAN DE', .396], ['26370 VROUWEN EN KINDEREN', .447],
      ['DIE IN DE CONCENTRATIEKAMPEN', .481], ['ZYN OMGEKOMEN', .514], ['EN AAN DE ANDERE', .548], ['VROUWEN EN KINDEREN', .582],
      ['DIE ELDERS TENGEVOLGE', .618], ['VAN DEN OORLOG 1899-1902', .653], ['ZYN BEZWEKEN', .688]]) L(t, y, 20, 3);
    bar(.712, .2); L('ONTHULD 16 DECEMBER 1913', .735, 21, 3); bar(.756, .2);
    // Emily Hobhouse's bronze plaque, and the names of sculptor and architect
    const x0 = W * .363, y0 = H * .766, pw = W * .283, ph = H * .1;
    g.fillStyle = '#26332d'; g.fillRect(x0 - 3, y0 - 3, pw + 6, ph + 6); g.fillStyle = '#4c6658'; g.fillRect(x0, y0, pw, ph);
    g.strokeStyle = '#86a896'; g.lineWidth = 2; g.strokeRect(x0 + 6, y0 + 6, pw - 12, ph - 12);
    for (const [t, f, px] of [['HIER RUS', .27, 12], ['EMILY HOBHOUSE', .5, 14], ['27 OKT 1926', .78, 11]]) incise(g, t, W / 2, y0 + ph * f, px, 1, pw - 16, '#c3dacb');
    incise(g, 'A. VAN WOUW', W * .14, H * .875, 11, 1, W * .25); incise(g, 'BEELDHOUWER', W * .14, H * .889, 8, 1, W * .25);
    incise(g, 'FRANS SOFF', W * .86, H * .875, 11, 1, W * .25); incise(g, 'ARCHITECT', W * .86, H * .889, 8, 1, W * .25);
  });
  const pedFace = std({ map: pedTex });
  const pz0 = -1.95, pz1 = -3.55, pzc = (pz0 + pz1) / 2, ph = 4.5;
  B(trim, 2.56, .26, 1.78, 0, ys + .13, pzc - .08);
  B(stone, 2.4, ph - .26, 1.6, 0, ys + .26 + (ph - .26) / 2, pzc);
  put(pedFace, new T.PlaneGeometry(2.4, ph - .26 - .34), [0, ys + .26 + (ph - .6) / 2, pz1 - .006], [0, Math.PI, 0], [1, 1, 1], 0);
  B(trim, 2.62, .16, 1.76, 0, ys + ph - .26, pzc - .08);       // cornice: a fillet, a projecting cap and the bronze plate
  B(trim, 2.78, .2, 1.86, 0, ys + ph - .08, pzc - .13);
  B(trim, 1.5, .3, .4, 0, yc + .63, pz1 - .25);                 // the low ledge for wreaths

  // ---- the wing walls with their inscriptions and bronze reliefs (east wall to the viewer's left)
  const wingFace = (key, quote, px) => paint(key, 1024, 840, (g, W, H) => {
    ashlarFace(g, W, H, [[0, .15, [.34, .66]], [.15, .68, [.065, .935]], [.68, .92, [.33, .67]], [.92, 1, [.5]]], key.length * 31);
    g.fillStyle = 'rgba(40,30,20,.65)'; g.fillRect(W * .108, H * .152, W * .784, H * .53);
    incise(g, quote, W / 2, H * .085, px, 4, W * .92);
  });
  const reliefs = {
    east: reliefTex('vroue-relief-camp', (add, W, H) => {
      // a camp of bell tents behind, a draped tent flap, a child lying on the ground, women standing by
      for (const [x, w, h] of [[.2, .16, .5], [.33, .15, .46], [.52, .2, .5], [.7, .14, .44]]) { const t = new Path2D(); t.moveTo(W * (x - w / 2), H * .68); t.lineTo(W * x, H * (.68 - h)); t.lineTo(W * (x + w / 2), H * .68); t.closePath(); add(t, .45); }
      const flap = new Path2D(); flap.moveTo(W * .43, H * .5); flap.quadraticCurveTo(W * .55, H * .36, W * .645, H * .16); flap.lineTo(W * .66, H * .52); flap.quadraticCurveTo(W * .57, H * .62, W * .45, H * .58); flap.closePath(); add(flap, .8);
      for (let i = 0; i < 6; i++) { const l = new Path2D(); l.moveTo(W * (.45 + i * .03), H * .56); l.lineTo(W * (.6 + i * .01), H * .22); add(l, 0, true); }
      const child = new Path2D(); child.ellipse(W * .56, H * .74, W * .07, H * .035, -.08, 0, 7); child.arc(W * .495, H * .735, H * .035, 0, 7); add(child, 1.3);
      const kneel = new Path2D(); kneel.ellipse(W * .6, H * .66, W * .03, H * .1, -.4, 0, 7); kneel.arc(W * .585, H * .55, H * .04, 0, 7); add(kneel, 1.2);
      reliefWoman(add, W * .1, H * .93, H * .82, { face: 1 });
      const crate = new Path2D(); crate.rect(W * .07, H * .75, W * .06, H * .18); add(crate, .9);
      reliefWoman(add, W * .225, H * .66, H * .48, {}); reliefWoman(add, W * .27, H * .66, H * .5, { face: 1 });
      reliefWoman(add, W * .35, H * .62, H * .45, { baby: 1 }); reliefChild(add, W * .32, H * .64, H * .32);
      reliefWoman(add, W * .4, H * .88, H * .66, { face: 1 }); reliefChild(add, W * .445, H * .88, H * .4);
      reliefWoman(add, W * .7, H * .8, H * .62, { face: -1, apron: true });
      reliefWoman(add, W * .82, H * .92, H * .86, { face: -1, baby: -1 }); reliefChild(add, W * .9, H * .94, H * .52);
    }),
    west: reliefTex('vroue-relief-trek', (add, W, H) => {
      // women and children walking, some with babies and bundles
      const row = [['w', .06, .86, { baby: 1 }], ['c', .135, .58, {}], ['w', .19, .82, { face: 1 }], ['c', .235, .66, { hat: true }],
        ['w', .31, .8, { load: true, bundle: true }], ['w', .44, .86, { apron: true }], ['c', .5, .46, { hat: true }], ['w', .56, .84, { baby: 1 }],
        ['c', .615, .5, {}], ['w', .655, .86, { face: -1 }], ['w', .74, .84, { apron: true }], ['w', .815, .86, { baby: -1 }], ['w', .905, .88, { staff: true, face: -1 }]];
      for (const [k, x, h, o] of row) (k === 'w' ? reliefWoman : reliefChild)(add, W * x, H * .95, H * h, o);
    }),
  };
  for (const s of [1, -1]) {
    const x = s * 3.75, side = s > 0 ? 'east' : 'west';
    B(stone, 3.6, 2.95, 1.0, x, ys + 1.475, -1.45);
    const face = s > 0 ? wingFace('vroue-wing-e', '\u201CIK ZAL U NIET BEGEVEN IK ZAL U NIET VERLATEN\u201D', 27) : wingFace('vroue-wing-w', '\u201CVOOR VRYHEID VOLK EN VADERLAND\u201D', 31);
    put(std({ map: face }), new T.PlaneGeometry(3.6, 2.95), [x, ys + 1.475, -1.956], [0, Math.PI, 0], [1, 1, 1], 0);
    put(std({ map: reliefs[side].map, bumpMap: reliefs[side].bump, bumpScale: 4, metalness: .35, roughness: .55 }), new T.PlaneGeometry(2.77, 1.52), [x, ys + 1.72, -1.966], [0, Math.PI, 0], [1, 1, 1], 0);
  }
  // ---- the stylobate: a platform under wings and pedestal, three steps at each end, a two-tier podium in front
  B(stone, 11.1, .63, 2.0, 0, yc + .315, -1.95);
  B(stone, 2.8, .63, .7, 0, yc + .315, -3.25);
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) B(trim, .32, .21 * (3 - i), 2.0, s * (5.71 + i * .32), yc + .105 * (3 - i), -1.95);
  B(trim, 3.9, .48, .95, 0, yc + .24, -4.07);
  B(trim, 5.0, .25, .6, 0, yc + .125, -4.85);

  // ---- the raised round courtyard: retaining wall, coping, inner seat, flagged floor, 13 steps and two cheek blocks
  const thB = .357, thF = .428;
  const sector = (r0, r1, a0, a1, n = 48) => {
    const ring = [];
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; ring.push([r1 * Math.sin(a), -(cz + r1 * Math.cos(a))]); }
    for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; ring.push([r0 * Math.sin(a), -(cz + r0 * Math.cos(a))]); }
    return ring;
  };
  for (const [a0, a1] of [[thB, Math.PI - thF], [Math.PI + thF, 2 * Math.PI - thB]]) {
    put(stone, prism(sector(Ri, Ro, a0, a1), wallTop - .16, 0), undefined, undefined, undefined, 5.6);
    put(trim, prism(sector(Ri - .06, Ro + .07, a0, a1), .16, wallTop - .16), undefined, undefined, undefined, 5.6);
    put(shade, prism(sector(Ri - .5, Ri, a0, a1), .45, yc), undefined, undefined, undefined, 5.6);
    put(trim, prism(sector(Ri - .55, Ri - .4, a0, a1), .07, yc + .45), undefined, undefined, undefined, 5.6);
  }
  put(flags, new T.CircleGeometry(Ri, 96).rotateX(-Math.PI / 2), [0, yc, cz], [0, 0, 0], [1, 1, 1], 4.8);
  put(shade, new T.CylinderGeometry(Ri - .02, Ri - .02, yc - .02, 96, 1, true), [0, yc / 2, cz], [0, 0, 0], [1, 1, 1], 5.6);
  const stairW = 10.3, run = .34, rise = yc / 13, zTop = cz - Ro + .1;
  B(stone, stairW + 3.4, yc - .02, 1.4, 0, (yc - .02) / 2, zTop + .7);
  B(flags, stairW + 3.4, .02, 1.4, 0, yc - .01, zTop + .7, 0, 4.8);
  for (let i = 0; i < 12; i++) {
    const z0 = zTop - (12 - i) * run, h = (i + 1) * rise;
    B(stone, stairW, h, zTop + .2 - z0, 0, h / 2, (z0 + zTop + .2) / 2, 0, 2);
    B(trim, stairW, .03, .05, 0, h + .012, z0 + .02, 0, 2);
  }
  for (const s of [1, -1]) {
    const x = s * (stairW / 2 + .85), z0 = zTop - 12 * run - .15, z1 = cz - Ro + 1.3;
    B(stone, 1.7, wallTop - .16, z1 - z0, x, (wallTop - .16) / 2, (z0 + z1) / 2);
    B(trim, 1.84, .16, z1 - z0 + .14, x, wallTop - .08, (z0 + z1) / 2 - .07);
    if (s > 0) put(plaqueM, new T.CylinderGeometry(.26, .26, .04, 32).rotateZ(Math.PI / 2), [x - .87, 1.75, zTop - 2.4], [0, 0, 0], [1, 1, 1], 0);
    else for (const dz of [0, .8]) B(darkPlate, .04, .7, .55, x + .87, 1.8, zTop - 2.0 - dz, 0, 1);
  }
  // ---- graves at the foot of the needle (as seen from the air; names are not placed on individual slabs)
  for (const [x, z] of [[0, -7.0], [-9.3, cz + .3], [9.3, cz + .6]]) {
    B(trim, 2.3, .28, 1.15, x, yc + .14, z, 0, 2);
    B(plaqueM, 1.5, .04, .6, x, yc + .3, z, 0, 1);
  }

  // ---- the bronze group: a seated woman with a dying child across her lap, and a hooded woman standing behind,
  // looking up and east. Built life-size, then scaled to the 3.3 m group on the pedestal. Patina in vertex colours.
  const K = 1.85, GM = new T.Matrix4().compose(V(0, ys + ph + .34, pzc + .05), new T.Quaternion(), V(K, K, K));
  const dark = new T.Color('#222c27'), mid = new T.Color('#3a4b41'), green = new T.Color('#7c9a89'), seg = viewer ? 24 : 12;
  function cast(geo, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], M = null) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.applyMatrix4(new T.Matrix4().compose(V(...p), new T.Quaternion().setFromEuler(new T.Euler(...r, 'YXZ')), V(...s)));
    if (M) geo.applyMatrix4(M);
    geo.applyMatrix4(GM);
    const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv');
    const P = g.attributes.position, N = g.attributes.normal, col = new Float32Array(P.count * 3), c = new T.Color();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), ny = N.getY(i);
      // verdigris settles on upward faces and runs down in streaks; recesses stay dark
      let t = .34 + .4 * ny + .12 * Math.sin(x * 23 + y * 9) + .1 * Math.sin(z * 37 - y * 19) + .07 * Math.sin(x * 91 + z * 67);
      if (ny < .3) t += .14 * Math.max(0, Math.sin(x * 47 + z * 31)) * Math.sin(y * 5 + x * 3);
      t = Math.min(1, Math.max(0, t));
      if (t < .5) c.copy(dark).lerp(mid, t * 2); else c.copy(mid).lerp(green, (t - .5) * 2);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    if (!bins.has(bronzeV)) bins.set(bronzeV, []);
    bins.get(bronzeV).push(g);
  }
  const ball = (p, s, r, M) => cast(new T.SphereGeometry(1, seg, Math.ceil(seg * .7)), p, s, r, M);
  /** Turn faces outward so the patina reads normals the right way round. */
  function outward(g, inside) {
    g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, k = Math.floor(P.count / 3);
    const d = (P.getX(k) - inside.x) * N.getX(k) + (P.getY(k) - inside.y) * N.getY(k) + (P.getZ(k) - inside.z) * N.getZ(k);
    if (d < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; g.index.needsUpdate = true; g.computeVertexNormals(); }
    return g;
  }
  /** A tube swept along a path of [x, y, z, half-width, half-depth] nodes: limbs, sleeves, torsos, laps and drapes. */
  function sweep(nodes, fold = .02, cap = true) {
    const n = seg + 4, p = [], idx = [], m = nodes.length, up0 = V(0, 1, 0);
    for (let j = 0; j < m; j++) {
      const a = nodes[Math.max(0, j - 1)], b = nodes[Math.min(m - 1, j + 1)];
      const t = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      let side = V().crossVectors(t, up0); if (side.lengthSq() < 1e-4) side = V(1, 0, 0); side.normalize();
      const up = V().crossVectors(side, t).normalize(), [x, y, z, rx, ry] = nodes[j];
      for (let i = 0; i < n; i++) {
        const q = 2 * Math.PI * i / n, f = 1 + fold * (Math.sin(q * 7 + j * 1.3) + .5 * Math.cos(q * 11 - j * .7));
        p.push(x + (side.x * Math.cos(q) * rx + up.x * Math.sin(q) * ry) * f, y + (side.y * Math.cos(q) * rx + up.y * Math.sin(q) * ry) * f, z + (side.z * Math.cos(q) * rx + up.z * Math.sin(q) * ry) * f);
        if (j) { const k = j * n + i, l = j * n + (i + 1) % n; idx.push(k - n, l - n, k, l - n, l, k); }
      }
    }
    if (cap) { const c0 = p.length / 3; p.push(...nodes[0].slice(0, 3), ...nodes[m - 1].slice(0, 3));
      for (let i = 0; i < n; i++) { const l = (i + 1) % n; idx.push(c0, l, i, c0 + 1, (m - 1) * n + i, (m - 1) * n + l); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx);
    const mid = nodes[Math.floor(m / 2)]; cast(outward(g, V(mid[0], mid[1], mid[2])));
  }
  /** Vertical drapery lofted through horizontal ellipses [y, x, z, half-width, half-depth], bottom to top. */
  const form = (rows, fold = .04) => sweep(rows.map(([y, x, z, w, d]) => [x, y, z, w, d]), fold);
  function head(c, pitch, yaw, o = {}) {
    const M = new T.Matrix4().compose(V(...c), new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ')), V(1, 1, 1));
    ball([0, 0, 0], [.078, .105, .094], [0, 0, 0], M);
    ball([0, -.008, -.088], [.011, .027, .019], [0, 0, 0], M);           // nose
    ball([0, -.072, -.064], [.03, .026, .028], [0, 0, 0], M);           // chin
    ball([0, -.047, -.08], [.02, .006, .008], [0, 0, 0], M);            // lips
    for (const s of [-1, 1]) ball([s * .032, .018, -.07], [.022, .009, .012], [0, 0, -s * .15], M);   // brow ridges over the eyes
    if (o.hair) { ball([0, .028, .02], [.085, .09, .092], [0, 0, 0], M); ball([0, .0, .1], [.048, .046, .042], [0, 0, 0], M);
      for (const s of [-1, 1]) ball([s * .062, .0, .01], [.03, .07, .06], [0, 0, s * .15], M); }
    if (o.hood) {
      // a deep kappie: a shell open to the front, its stiff brim standing proud of the face
      const h = new T.SphereGeometry(1, seg, seg, 0, 2 * Math.PI, .85, Math.PI - .85).rotateX(-Math.PI / 2);
      cast(h, [0, .02, .035], [.14, .165, .175], [0, 0, 0], M);
      cast(new T.CylinderGeometry(1, 1.06, .055, seg, 1, true).rotateX(Math.PI / 2), [0, .02, -.085], [.108, .128, 1], [0, 0, 0], M);
      cast(new T.SphereGeometry(1, seg, seg, 0, 2 * Math.PI, 0, Math.PI / 2), [0, -.1, .1], [.17, .12, .13], [-.3, 0, 0], M);   // the curtain over the neck
    }
  }
  const XW = .24, ZW = -.02, XS = -.27, ZS = .17;
  cast(new T.BoxGeometry(1.3, .12, .86), [0, -.06, .02]);
  // the seated woman (east): a full skirt falling from her lap to the ground, a gathered blouse with puffed sleeves
  form([[0, XW, ZW - .13, .35, .43], [.22, XW, ZW - .08, .33, .37], [.42, XW, ZW - .02, .3, .3], [.55, XW, ZW + .04, .26, .2]], .06);
  sweep([[XW, .02, ZW - .55, .31, .12], [XW, .22, ZW - .52, .29, .13], [XW, .44, ZW - .47, .27, .12], [XW, .55, ZW - .37, .28, .1], [XW, .59, ZW - .16, .29, .11], [XW, .57, ZW + .06, .29, .12]], .07);
  for (const [dx, dz] of [[-.09, -.6], [.1, -.58]]) ball([XW + dx, .035, ZW + dz], [.045, .035, .08]);
  form([[.52, XW, ZW + .07, .19, .13], [.68, XW, ZW + .07, .155, .11], [.84, XW, ZW + .06, .175, .11], [.98, XW, ZW + .07, .2, .1], [1.06, XW, ZW + .08, .13, .08]], .05);
  for (const s of [-1, 1]) ball([XW + s * .17, 1.01, ZW + .07], [.08, .07, .08]);
  sweep([[XW, 1.04, ZW + .07, .052, .05], [XW, 1.15, ZW + .05, .048, .046]], 0);
  head([XW, 1.24, ZW + .03], .32, .22, { hair: true });
  sweep([[XW + .19, 1.01, ZW + .07, .07, .07], [XW + .27, .9, ZW + .05, .085, .08], [XW + .3, .8, ZW + .01, .06, .06], [XW + .29, .74, ZW - .12, .046, .046], [XW + .28, .72, ZW - .26, .036, .034]], .06);
  ball([XW + .27, .715, ZW - .32], [.036, .022, .062], [0, .15, 0]);
  sweep([[XW - .19, 1.01, ZW + .07, .07, .07], [XW - .26, .9, ZW + .04, .085, .08], [XW - .28, .8, ZW - .02, .06, .06], [XW - .21, .85, ZW - .14, .046, .046], [XW - .14, .87, ZW - .2, .036, .034]], .06);
  // the child, limp across her lap: head against her breast, an arm hanging, bare legs over her right knee
  ball([XW - .13, .955, ZW - .19], [.072, .084, .078], [-.5, .4, .2]); ball([XW - .12, .975, ZW - .17], [.075, .068, .074]);
  sweep([[XW - .09, .91, ZW - .2, .05, .045], [XW - .03, .86, ZW - .22, .09, .07], [XW + .07, .79, ZW - .25, .095, .075], [XW + .16, .75, ZW - .28, .09, .07]], .05);
  for (const [k, a] of [[ZW - .34, 0], [ZW - .25, .04]]) {
    sweep([[XW + .15, .74, k + .04, .055, .05], [XW + .27, .73, k, .048, .045], [XW + .34 + a, .66, k - .02, .04, .04], [XW + .36 + a, .4, k - .04, .03, .03]], 0);
    ball([XW + .36 + a, .37, k - .07], [.025, .045, .05], [-.3, 0, 0]);
  }
  sweep([[XW + .01, .85, ZW - .32, .035, .035], [XW + .04, .77, ZW - .42, .03, .03], [XW + .05, .73, ZW - .5, .025, .025]], 0);
  ball([XW + .06, .725, ZW - .55], [.026, .02, .05]);
  // the standing woman (west, behind): hooded, a cape to the ground, her right hand on a book at her waist
  form([[0, XS, ZS - .02, .3, .27], [.25, XS, ZS - .02, .28, .25], [.55, XS, ZS - .01, .24, .21], [.85, XS, ZS, .2, .16], [1.0, XS, ZS, .17, .13]], .08);
  form([[1.0, XS, ZS, .17, .13], [1.18, XS, ZS - .02, .17, .13], [1.32, XS, ZS - .01, .19, .12], [1.42, XS, ZS, .2, .11], [1.48, XS, ZS + .01, .11, .08]], .05);
  const cape = new T.LatheGeometry([[.31, .3], [.3, .7], [.29, 1.0], [.275, 1.2], [.255, 1.36], [.22, 1.46], [.15, 1.53], [.08, 1.58]].map(([r, y]) => new T.Vector2(r, y)), seg + 4, Math.PI + .8, 2 * Math.PI - 1.6);
  cast(cape, [XS, 0, ZS + .02], [1, 1, .8]);
  ball([XS + .06, .03, ZS - .3], [.05, .035, .09]);
  head([XS, 1.585, ZS - .02], .3, -.5, { hood: true });
  sweep([[XS + .19, 1.38, ZS, .065, .065], [XS + .23, 1.25, ZS - .03, .07, .065], [XS + .22, 1.13, ZS - .1, .055, .05], [XS + .12, 1.14, ZS - .17, .045, .042], [XS + .03, 1.15, ZS - .19, .036, .034]], .05);
  ball([XS - .02, 1.15, ZS - .2], [.06, .025, .035], [0, 0, .2]);
  cast(new T.BoxGeometry(.12, .16, .035), [XS - .06, 1.08, ZS - .19], [1, 1, 1], [.15, .1, 0]);
  sweep([[XS - .19, 1.38, ZS, .065, .065], [XS - .25, 1.2, ZS + .01, .065, .06], [XS - .27, 1.02, ZS - .01, .05, .05], [XS - .25, .86, ZS - .05, .04, .04]], .05);
  ball([XS - .25, .8, ZS - .06], [.035, .06, .025]);
  flush(building);

  // ---- the grounds: red-brick plaza and the long approach from the museum, lined by the 44 camp stones
  if (viewer) {   // lawns and the koppie only in the viewer: on the map the base map is the ground
    put(lawn, new T.CircleGeometry(52, 72).rotateX(-Math.PI / 2), [0, -.03, cz - 8], [0, 0, 0], [1, 1, 1], 3);
    put(lawn, new T.PlaneGeometry(30, 150).rotateX(-Math.PI / 2), [0, -.03, cz - 130], [0, 0, 0], [1, 1, 1], 3);
  }
  put(brick, new T.CircleGeometry(25, 72).rotateX(-Math.PI / 2), [0, 0, cz - 2], [0, 0, 0], [1, 1, 1], 2);
  put(brick, new T.PlaneGeometry(7, 150).rotateX(-Math.PI / 2), [0, 0, cz - 26 - 73], [0, 0, 0], [1, 1, 1], 2);
  for (let i = 0; i < 44; i++) {
    const s = i % 2 ? -1 : 1, z = cz - 31 - Math.floor(i / 2) * 5.6, x = s * 4.4;
    B(trim, .95, .3, .62, x, .15, z, 0, 2);
    put(darkPlate, box(.78, .05, .48), [x, .31, z], [0, 0, s * .08], [1, 1, 1], 1);
  }
  // the koppie behind, scrub and trees
  const HX = -40, HZ = 88, HR = [38, 17, 26];
  if (viewer) {   // the koppie behind, with rocks
    const hill = new T.SphereGeometry(1, 56, 18, 0, 2 * Math.PI, 0, Math.PI / 2), hp = hill.attributes.position;
    for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), k = 1 + .07 * Math.sin(x * 7 + z * 5) + .05 * Math.sin(z * 13 - x * 3);
      hp.setXYZ(i, HX + x * k * HR[0], -.4 + y * HR[1] * (.9 + .6 * (k - 1)), HZ + z * k * HR[2]); }
    hill.computeVertexNormals();
    const huv = new Float32Array(hp.count * 2); for (let i = 0; i < hp.count; i++) { huv[i * 2] = hp.getX(i) / 4; huv[i * 2 + 1] = hp.getZ(i) / 4; }
    hill.setAttribute('uv', new T.BufferAttribute(huv, 2));
    put(veld, hill, undefined, undefined, undefined, 0);
    const rock = new T.DodecahedronGeometry(1, 0);
    for (let i = 0; i < 70; i++) {
      const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * .85, x = Math.cos(a) * r, z = Math.sin(a) * r, y = Math.sqrt(Math.max(0, 1 - r * r)) * HR[1] * .88;
      const px = HX + x * HR[0], pz = HZ + z * HR[2], sc = .4 + rand() * 1.1;
      put(rockM, rock.clone(), [px, y - .5, pz], [rand() * 3, rand() * 6, 0], [sc * 1.4, sc * .7, sc], 2);
    }
  }
  const crown = new T.IcosahedronGeometry(1, 1);
  const tree = (x, z, h, y0 = 0) => {
    put(trunk, new T.CylinderGeometry(.12 * h / 5, .2 * h / 5, h * .5, 7), [x, y0 + h * .25, z], [0, 0, 0], [1, 1, 1], 2);
    const mats = [leafA, leafB, leafC];
    for (let k = 0; k < 3; k++) put(mats[Math.floor(rand() * 3)], crown.clone(), [x + (rand() - .5) * h * .35, y0 + h * (.62 + rand() * .2), z + (rand() - .5) * h * .35], [0, rand() * 6, 0], [h * (.28 + rand() * .12), h * (.2 + rand() * .08), h * (.28 + rand() * .12)], 3);
  };
  for (const [x, z, h] of [[-24, 4, 7], [-30, -6, 6], [-34, 14, 8], [22, 6, 7], [28, -4, 6], [33, 16, 7], [-12, 16, 6], [12, 18, 6.5], [0, 26, 7], [-40, -24, 6], [40, -26, 6.5],
    [-20, 30, 7], [18, 34, 6], [-38, 36, 7], [36, 40, 6], [-14, -60, 7], [16, -64, 8], [-14, -92, 6], [15, -100, 7], [-15, -130, 7], [16, -138, 6], [-16, -160, 8], [15, -168, 7]]) tree(x, z, h);
  if (viewer) for (let i = 0; i < 16; i++) { const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * .8; tree(HX + Math.cos(a) * r * HR[0], HZ + Math.sin(a) * r * HR[2], 3.5 + rand() * 3, Math.sqrt(1 - r * r) * HR[1] * .85 - .6); }
  flush(site);
  inside.visible = false; beam.visible = false;
  return viewer ? { group: root, parts: { building, inside, site, beam } } : root;
}

// ------------------------------------------------------------------ Paardekraal Monument
function buildPaardekraal({viewer=false}={}) {
  // Published total height 18.29 m; other dimensions estimated from owner photographs.
  const root=new T.Group(), building=new T.Group(), site=new T.Group(), inside=new T.Group(), beam=new T.Group();
  root.add(building,site,inside,beam);root.userData.site=site;
  const rand=rng(1891), mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.91,...extra});
  const tex=canvasTex('paardekraal-ashlar',512,(g,S)=>{
    speckle(g,S,'#c4a078',['#aa845e','#d5b48b','#b69772','#ddc09b','#93795e'],32000,.6,2.1,91);
    const rr=rng(1890);blocks(g,S,8,4,'rgba(75,53,34,.33)',.03,rr,v=>v<.5?'rgba(80,52,28,.06)':'rgba(255,238,201,.08)');
  });
  const stone=mat('#e4d1b5',{map:tex,side:T.DoubleSide}), trim=mat('#cba77b'), pale=mat('#f3eee0'), iron=mat('#292a28',{metalness:.3}), white=mat('#f3f1e8',{metalness:.18,roughness:.58});
  const rockMats=['#8a6b4d','#b58b5d','#c5a17a','#78654f','#a78055'].map(c=>mat(c));
  function B(g,ma,w,h,d,x,y,z){let o=mesh(box(w,h,d),ma,x,y,z,2);g.add(o);return o;}
  function rod(g,ma,a,b,r=.025){let A=new T.Vector3(...a),C=new T.Vector3(...b),d=C.clone().sub(A);let o=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),8),ma);o.position.copy(A).add(C).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());g.add(o);return o;}
  function taper(w0,w1,y0,y1,ma){const p=[],idx=[];for(const [w,y] of [[w0,y0],[w1,y1]])for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])p.push(x*w/2,y,z*w/2);for(let i=0;i<4;i++){let j=(i+1)%4;idx.push(i,i+4,j,j,i+4,j+4);}idx.push(4,7,5,5,7,6,0,1,3,1,2,3);const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);return mesh(g,ma,0,0,0,2);}
  const baseW=6.15,topW=4.45,baseH=3.85,archW=1.92,archH=3.12;
  // True hollow chamber: opposite pointed arches in battered masonry walls.
  const edgeAt=y=>baseW/2-(baseW-topW)*y/(2*baseH);
  const halfAt=y=>archW*Math.sqrt(Math.max(0,1-y/archH));
  const archY=x=>archH*(1-(x/archW)**2);
  // Pointed lancet approximated with two curved sides meeting at an apex.
  const lancetX=y=>archW*(1-(y/archH)**2)*Math.sqrt(Math.max(0,1-y/archH))**.22;
  const lancetY=x=>{let a=0,b=archH;for(let i=0;i<20;i++){let m=(a+b)/2;if(lancetX(m)>Math.abs(x))a=m;else b=m;}return (a+b)/2;};
  for(let f=0;f<4;f++){
    const wall=new T.Group();wall.rotation.y=f*Math.PI/2;building.add(wall);
    const open=f%2===0, rows=38, pos=[],ix=[];
    function strip(y0,y1,l0,r0,l1,r1,offset){
      const n=pos.length/3;
      pos.push(l0,y0,edgeAt(y0)-offset,r0,y0,edgeAt(y0)-offset,l1,y1,edgeAt(y1)-offset,r1,y1,edgeAt(y1)-offset);
      ix.push(n,n+1,n+2,n+1,n+3,n+2);
    }
    for(let j=0;j<rows;j++){
      let y0=j*baseH/rows,y1=(j+1)*baseH/rows, a0=open&&y0<archH?lancetX(y0):0,a1=open&&y1<archH?lancetX(y1):0;
      for(const offset of [0,.55]){
        let e0=edgeAt(y0)-offset,e1=edgeAt(y1)-offset;
        if(open&&a0>0){strip(y0,y1,-e0,-a0,-e1,-a1,offset);strip(y0,y1,a0,e0,a1,e1,offset);}
        else strip(y0,y1,-e0,e0,-e1,e1,offset);
      }
      if(open&&a0>0)for(const s of [-1,1]){
        const n=pos.length/3;pos.push(s*a0,y0,edgeAt(y0),s*a0,y0,edgeAt(y0)-.55,s*a1,y1,edgeAt(y1),s*a1,y1,edgeAt(y1)-.55);ix.push(n,n+1,n+2,n+1,n+3,n+2);
      }
    }
    let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);wall.add(mesh(g,stone,0,0,0,2));
    if(open){
      // Voussoir border and straight black gate bars, set back from the opening.
      for(let j=0;j<22;j++){let y0=j*archH/22,y1=(j+1)*archH/22;for(const s of [-1,1]){
        const x0=s*lancetX(y0),x1=s*lancetX(y1),z0=edgeAt(y0)+.025,z1=edgeAt(y1)+.025;
        rod(wall,trim,[x0,y0,z0],[x1,y1,z1],.085);
      }}
      const z=baseW/2-.65;
      for(let x=-1.83;x<=1.84;x+=.16){let y=lancetY(x)-.08;if(y>.12)rod(wall,iron,[x,.08,z],[x,y,z],.023);}
      for(const y of [.27,1.35,2.46]){let w=lancetX(y)-.08;rod(wall,iron,[-w,y,z],[w,y,z],.032);}
      for(const x of [-.48,.48])rod(wall,iron,[x,.13,z+.025],[x,1.50,z+.025],.035);
      rod(wall,iron,[-.48,1.50,z+.025],[.48,1.50,z+.025],.035);
    }
  }
  const rockGeo=new T.DodecahedronGeometry(1,0);
  function rock(g,x,y,z,s){let o=new T.Mesh(rockGeo,rockMats[Math.floor(rand()*rockMats.length)]);o.position.set(x,y,z);o.scale.set(s*(1+rand()*.65),s*(.5+rand()*.3),s*(.8+rand()*.4));o.rotation.set(rand()*3,rand()*6,rand()*2);g.add(o);}
  // Visible cairn behind the bars; no claim that the geometry represents individual original stones.
  for(let i=0;i<65;i++){let a=rand()*Math.PI*2,r=Math.sqrt(rand())*1.55,s=.10+rand()*.35;rock(building,Math.cos(a)*r,.12+(1-r/1.65)*rand()*.6,Math.sin(a)*r,s);}
  B(building,stone,4.5,.22,4.5,0,3.76,0);
  // Projecting square balcony and curved stone corbels on four sides.
  const deckY=4.15,deckW=7.05;
  B(building,trim,deckW,.24,deckW,0,deckY,0);
  for(let f=0;f<4;f++){
    const side=new T.Group();side.rotation.y=f*Math.PI/2;building.add(side);
    for(let i=0;i<7;i++){
      const sh=new T.Shape();sh.moveTo(2.15,3.28);sh.lineTo(2.15,4.03);sh.lineTo(3.48,4.03);sh.quadraticCurveTo(3.32,3.91,3.14,3.63);sh.quadraticCurveTo(2.9,3.32,2.50,3.28);sh.closePath();
      let g=new T.ExtrudeGeometry(sh,{depth:.23,bevelEnabled:false,curveSegments:9});g.rotateY(-Math.PI/2);g.translate(-2.8+i*.93,0,0);side.add(mesh(g,trim,0,0,0,2));
    }
  }
  // Square inscribed pedestal with dressed corner blocks and cream cornice.
  B(building,stone,3.45,2.15,3.45,0,5.34,0);
  B(building,trim,3.65,.18,3.65,0,6.41,0);B(building,pale,3.95,.14,3.95,0,6.57,0);
  for(let f=0;f<4;f++){
    let q=new T.Group();q.rotation.y=f*Math.PI/2;building.add(q);
    B(q,pale,2.86,1.43,.035,0,5.52,1.746);
    // Actual inscription text is not legible in all photographs: subtle engraved line pattern only.
    for(let i=0;i<8;i++)B(q,mat('#8d8270'),(1.8+rand()*.65),.012,.008,0,5.98-i*.105,1.769);
    for(const s of [-1,1])for(let j=0;j<4;j++)B(q,trim,.30,.48,.055,s*1.56,4.57+j*.5,1.75);
  }
  building.add(taper(2.76,.86,6.64,18.14,stone));B(building,trim,.90,.15,.90,0,18.215,0);
  rod(building,iron,[0,18.29,0],[0,18.76,0],.018);
  // White ornamental railing: five panels per side, wheels, wreaths and winged hourglass.
  const y0=4.28,y1=5.14,span=6.75,z=3.43;
  function ring(g,x,y,r,t=.025){let o=new T.Mesh(new T.TorusGeometry(r,t,8,32),white);o.position.set(x,y,z);g.add(o);}
  function plate(g,points){let sh=new T.Shape(points.map(p=>new T.Vector2(...p)));let o=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:.025,bevelEnabled:false}),white);o.position.z=z-.012;g.add(o);}
  for(let f=0;f<4;f++){
    let q=new T.Group();q.rotation.y=f*Math.PI/2;building.add(q);
    B(q,white,span,.095,.12,0,y1,z);B(q,white,span,.065,.09,0,y0,z);
    for(let i=0;i<=5;i++){
      let x=-span/2+i*span/5;rod(q,white,[x,y0,z],[x,y1,z],.042);
      for(const y of [y0+.10,(y0+y1)/2,y1-.10]){let o=new T.Mesh(new T.SphereGeometry(.065,8,6),white);o.position.set(x,y,z);q.add(o);}
    }
    for(let i=0;i<5;i++){
      let x=-span/2+(i+.5)*span/5,y=(y0+y1)/2;
      if(i===1||i===3){
        ring(q,x,y,.30,.035);
        for(let k=0;k<24;k++){let a=k*Math.PI/12;let o=new T.Mesh(new T.SphereGeometry(.052,7,5),white);o.scale.set(.65,1.5,.45);o.rotation.z=a-.4;o.position.set(x+Math.cos(a)*.30,y+Math.sin(a)*.30,z+.01);q.add(o);}
      }else if(i===2){
        plate(q,[[x-.17,y+.31],[x+.17,y+.31],[x+.12,y+.13],[x+.03,y],[x+.12,y-.14],[x+.17,y-.31],[x-.17,y-.31],[x-.12,y-.14],[x-.03,y],[x-.12,y+.13]]);
        for(const s of [-1,1])plate(q,[[x+s*.21,y+.31],[x+s*.40,y+.28],[x+s*.50,y+.04],[x+s*.53,y-.29],[x+s*.36,y-.19],[x+s*.24,y+.04]]);
      }else{
        ring(q,x,y-.10,.235,.028);
        for(let k=0;k<10;k++){let a=k*Math.PI/5;rod(q,white,[x,y-.10,z],[x+.22*Math.cos(a),y-.10+.22*Math.sin(a),z],.016);}
        // Decorative cannon silhouette as seen in the historic balustrade.
        const s=i===0?1:-1;rod(q,white,[x-s*.23,y+.15,z],[x+s*.42,y+.08,z],.055);
        rod(q,white,[x,y-.10,z],[x-s*.35,y-.34,z],.035);
      }
    }
  }
  // Immediate rocky setting and later memorial walls, toggled as grounds.
  const grass=mat('#a59c6e',{map:canvasTex('paardekraal-veld',256,(g,S)=>speckle(g,S,'#b4a678',['#8c8259','#c6b68a','#a39769'],14000,.7,2.2,93))});
  B(site,grass,35,.11,30,0,-.055,0);
  for(let i=0;i<95;i++){let a=rand()*Math.PI*2,r=3.4+rand()*5;rock(site,Math.cos(a)*r,-.02,Math.sin(a)*r,.16+rand()*.48);}
  for(const s of [-1,1]){
    const wall=new T.Group();site.add(wall);
    for(let i=0;i<12;i++){
      const x=s*(4.7+i*.83),z=-4.3-.025*(i*.83)**2;
      let o=B(wall,stone,.86,2.25,.48,x,1.125,z);o.rotation.y=s*Math.atan(.05*i*.83);
      let cap=B(wall,trim,.87,.13,.58,x,2.31,z);cap.rotation.y=o.rotation.y;
      for(let j=0;j<3;j++){let p=B(wall,iron,.68,.48,.045,x,.75+j*.52,z-.26);p.rotation.y=o.rotation.y;}
    }
    rod(site,mat('#b9bdba',{metalness:.65}),[s*13,0,-5],[s*13,9,-5],.045);
  }
  for(let i=0;i<6;i++)B(site,trim,1.25,.18*(i+1),.38,-3.65,.09*(i+1),-1.6-i*.38);
  inside.visible=false;beam.visible=false;
  return viewer?{group:root,parts:{building,inside,site,beam}}:root;
}

// ------------------------------------------------------------------ Slangkop Lighthouse, Kommetjie
// Rebuilt in the atlas's standard replica style, at the Paardekraal Monument's level of detail (owner, 18 Dec 2026:
// "standardise the 3D models"). Published: a 33 m cast-iron tower of 272 plates (17 tiers of 16), 139 steps and five
// landings, a first-order optic giving four white flashes. Other dimensions are photographic estimates, kept from the
// earlier model; the grounds are interpretive.
function buildSlangkop({ viewer = false } = {}) {
  const root = new T.Group(), building = new T.Group(), site = new T.Group(), inside = new T.Group(), beam = new T.Group();
  root.add(building, site, inside, beam); root.userData.site = site;
  const rand = rng(1919), mat = (color, extra = {}) => new T.MeshStandardMaterial({ color, roughness: .91, ...extra });
  const TIERS = 17, PLATES = 16, TIER_H = 1.45, Y0 = 1, Y1 = Y0 + TIERS * TIER_H, LEAN = .052;   // shaft 1 → 25.65 m
  const R = y => 2.92 - (y - Y0) * LEAN;
  const { sin, cos, PI } = Math;
  // Painted cast iron: one canvas for the whole shaft, plate seams staggered by half a plate on each tier.
  const plates = canvasTex('slangkop-plates', 1024, (g, S) => {
    speckle(g, S, '#f3f0e6', ['#ebe6d8', '#f9f7f0', '#e2dccb', '#efeadc', '#f6f3ea'], 70000, .6, 2.2, 1919);
    const rr = rng(272), h = S / TIERS, w = S / PLATES;
    for (let j = 0; j < TIERS; j++) {
      const off = (j % 2) * w / 2, y = S - (j + 1) * h;
      for (let i = -1; i <= PLATES; i++) {
        const x = i * w + off;
        g.fillStyle = `rgba(118,108,88,${.02 + rr() * .05})`; g.fillRect(x + 3, y + 3, w - 6, h - 6);
        for (let k = 0; k < 2; k++) if (rr() < .3) { g.fillStyle = 'rgba(139,96,58,.09)'; g.fillRect(x + 4 + rr() * (w - 8), y + h * .12, 1.3, h * (.25 + rr() * .55)); }
        g.fillStyle = 'rgba(72,68,60,.5)'; g.fillRect(x, y, 2, h); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + 2, y, 1, h);
        for (let b = 0; b < 6; b++) { g.fillStyle = 'rgba(84,78,66,.55)'; g.fillRect(x - 2, y + (b + .5) * h / 6 - 1.5, 5, 3); }
      }
      g.fillStyle = 'rgba(62,60,54,.55)'; g.fillRect(0, y, S, 2.5); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(0, y + 2.5, S, 1);
    }
  });
  const concrete = canvasTex('slangkop-concrete', 256, (g, S) => speckle(g, S, '#c8ccc6', ['#b4b9b3', '#d6d9d2', '#a9aea7', '#bfc4bd'], 16000, .6, 2, 1913));
  const paint = mat('#f5f2e9', { map: plates, roughness: .62 }), white = mat('#f3f0e6', { roughness: .66 }), shade = mat('#e3dfd2', { roughness: .7 });
  const silver = mat('#bec9c9', { metalness: .35, roughness: .55 }), dark = mat('#24383e', { roughness: .6 }), teal = mat('#47716e', { roughness: .8 });
  const brass = mat('#c99853', { metalness: .7, roughness: .35 }), base = mat('#cfd2cc', { map: concrete });
  const glass = new T.MeshStandardMaterial({ color: '#62a5b4', roughness: .08, metalness: .1, transparent: true, opacity: .23, depthWrite: false, side: T.DoubleSide });
  const pane = mat('#2b4249', { metalness: .3, roughness: .2 }), prism = new T.MeshStandardMaterial({ color: '#9fd0da', roughness: .05, metalness: .15, transparent: true, opacity: .62 });
  const cyl = (g, ma, r0, r1, y, h, n = 64, open = false) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r0, h, n, 1, open), ma); o.position.y = y + h / 2; g.add(o); return o; };
  const ring = (g, ma, r, y, t, n = 96) => { const o = new T.Mesh(new T.TorusGeometry(r, t, 8, n), ma); o.rotation.x = PI / 2; o.position.y = y; g.add(o); return o; };
  const B = (g, ma, w, h, d, x, y, z) => { const o = mesh(box(w, h, d), ma, x, y, z, 2); g.add(o); return o; };
  const rod = (g, ma, a, b, r = .025) => { const A = new T.Vector3(...a), C = new T.Vector3(...b), d = C.clone().sub(A); const o = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 8), ma); o.position.copy(A).add(C).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); g.add(o); return o; };
  const at = (a, r, y) => [sin(a) * r, y, cos(a) * r];
  const facing = (g, a, r, y, tilt = 0) => { const q = new T.Group(); q.position.set(...at(a, r, y)); q.rotation.y = a; q.rotateX(-tilt); g.add(q); return q; };

  // ---- footing: concrete plinth, painted base ring and the flared iron skirt with gussets
  cyl(building, base, 3.51, 3.51, 0, .16); cyl(building, white, 3.42, 3.42, .16, .73); cyl(building, shade, 3.42, 2.92, .89, .16);
  for (let i = 0; i < 40; i++) {
    const a = i * PI / 20; if (cos(a) > .96) continue;          // none across the entrance
    const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(.47, 0); sh.quadraticCurveTo(.12, .12, 0, .53); sh.closePath();
    const gz = new T.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: false, curveSegments: 6 }); gz.translate(0, 0, -.035); gz.rotateY(-PI / 2);
    const q = facing(building, a, 2.86, .9); q.add(mesh(gz, white, 0, 0, 0, 2));
  }
  // ---- the shaft: 272 painted plates, their tier flanges and staggered vertical seams in relief
  const shaft = new T.Mesh(new T.CylinderGeometry(R(Y1), R(Y0), Y1 - Y0, 128, TIERS, true), paint); shaft.position.y = (Y0 + Y1) / 2; building.add(shaft);
  const lining = new T.Mesh(new T.CylinderGeometry(R(Y1) - .05, R(Y0) - .05, Y1 - Y0, 64, 1, true), mat('#ece7da', { side: T.BackSide, roughness: .8 })); lining.position.y = shaft.position.y; inside.add(lining);
  for (let j = 0; j <= TIERS; j++) ring(building, shade, R(Y0 + j * TIER_H) + .015, Y0 + j * TIER_H, j === 0 || j === TIERS ? .055 : .032);
  const ribs = new T.InstancedMesh(new T.BoxGeometry(.055, TIER_H - .06, .05), shade, TIERS * PLATES), m4 = new T.Matrix4(), qn = new T.Quaternion(), e = new T.Euler();
  for (let j = 0, n = 0; j < TIERS; j++) for (let i = 0; i < PLATES; i++, n++) {
    const a = (i + (j % 2) / 2) * 2 * PI / PLATES, y = Y0 + (j + .5) * TIER_H;
    e.set(-Math.atan(LEAN), a, 0, 'YXZ'); qn.setFromEuler(e);
    m4.compose(new T.Vector3(...at(a, R(y) + .018, y)), qn, new T.Vector3(1, 1, 1)); ribs.setMatrixAt(n, m4);
  }
  building.add(ribs);
  // ---- twelve windows lighting the stair, with reveals, glazing bars, sills and hood mouldings
  for (const [y, a] of [[4.4, -.61], [6.98, .69], [9.97, .72], [12.8, 2], [15.9, -2.4], [18.8, -.55], [20.38, .85], [22, -.49], [23.6, 2.6], [5.8, 3.2], [11.5, -1.9], [17.4, 2.9]]) {
    const q = facing(building, a, R(y), y, Math.atan(LEAN));
    B(q, white, .5, .76, .13, 0, 0, .02); B(q, pane, .34, .56, .02, 0, 0, .09); B(q, white, .03, .56, .025, 0, 0, .1); B(q, white, .34, .03, .025, 0, .05, .1);
    B(q, shade, .58, .055, .17, 0, -.41, .05); B(q, white, .58, .07, .12, 0, .42, .05);
  }
  // ---- the entrance: doorcase, panelled door with its two lights, hood, "1914" and the stepped approach
  B(building, white, 1.24, 2.14, .28, 0, 2.23, 2.85); B(building, dark, .96, 1.99, .09, 0, 2.18, 3);
  for (const y of [1.68, 2.65]) { B(building, pane, .76, .79, .04, 0, y, 3.06); B(building, dark, .03, .79, .05, 0, y, 3.07); }
  for (const y of [1.36, 2.98]) B(building, dark, .9, .05, .05, 0, y, 3.07);
  const knob = new T.Mesh(new T.SphereGeometry(.035, 10, 8), brass); knob.position.set(.36, 2.08, 3.08); building.add(knob);
  B(building, white, 1.43, .1, .54, 0, 3.32, 2.95); B(building, shade, 1.5, .05, .6, 0, 3.39, 2.95);
  ['010010010010010', '111101111001111', '010110010010111', '101101111001001'].forEach((s2, i) => [...s2].forEach((v, j) => { if (+v) B(building, dark, .042, .042, .038, (i - 1.5) * .165 + (j % 3 - 1) * .04, 3.61 - Math.floor(j / 3) * .04, 2.814); }));
  for (let i = 0; i < 8; i++) B(building, teal, 1.51, 1.2 - i * .15, .32, 0, .6 - i * .075, 3.17 + i * .31);
  for (const x of [-.85, .85]) {
    for (let i = 0; i < 8; i++) B(building, white, .21, 1.65 - i * .15, .32, x, .825 - i * .075, 3.17 + i * .31);
    const rail = B(building, white, .26, .11, 2.76, x, 1.13, 4.25); rail.rotation.x = .45;
  }
  // ---- watch room, gallery and lantern gallery on curved consoles, with three-rail balustrades
  cyl(building, white, 1.64, 1.64, 25.58, 1.45); cyl(building, shade, 1.64, 2.05, 27, .33);
  for (const a of [-1.5, .5, 1.9, 3.7]) {
    const q = facing(building, a, 1.64, 26.3); B(q, silver, .5, 1.1, .08, 0, 0, .02); B(q, dark, .36, .9, .03, 0, 0, .06); B(q, white, .58, .07, .12, 0, .6, .03);
  }
  for (const [y, r, inner, drop] of [[25.58, 2.33, R(Y1) - .02, .95], [27.32, 2.15, 1.62, .42]]) {
    cyl(building, silver, r, r, y, .1, 96); ring(building, shade, r, y + .07, .03);
    for (let i = 0; i < 24; i++) {
      const a = i * PI / 12, q = facing(building, a, 0, 0);
      const sh = new T.Shape(); sh.moveTo(inner, y - drop); sh.lineTo(inner, y); sh.lineTo(r - .05, y); sh.quadraticCurveTo(r - .15, y - drop * .35, inner + .12, y - drop);
      sh.closePath(); const gz = new T.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false, curveSegments: 8 }); gz.translate(0, 0, -.03); gz.rotateY(-PI / 2);
      q.add(new T.Mesh(gz, white));
      rod(building, silver, at(a, r - .03, y + .1), at(a, r - .03, y + 1.13), .022);
      const k = new T.Mesh(new T.SphereGeometry(.035, 8, 6), silver); k.position.set(...at(a, r - .03, y + 1.15)); building.add(k);
    }
    for (const h of [.34, .66, 1.02]) ring(building, dark, r - .03, y + .1 + h, .018);
  }
  // ---- the lantern: glazing in sixteen panes, astragals, bands, and the outside ladder
  cyl(building, glass, 1.78, 1.78, 27.42, 2.63, 16, true);
  for (let i = 0; i < 16; i++) { const a = (i + .5) * PI / 8; rod(building, silver, at(a, 1.79, 27.42), at(a, 1.79, 30.05), .035); }
  for (const y of [27.47, 28.78, 30.04]) ring(building, white, 1.79, y, .04);
  for (const x of [-.17, .17]) rod(building, mat('#92684c', { metalness: .4, roughness: .5 }), [x, 27.4, -1.86], [x, 30.24, -1.86], .022);
  for (let i = 0; i < 11; i++) B(building, silver, .38, .03, .04, 0, 27.55 + i * .24, -1.86);
  // ---- the first-order optic on its pedestal: 31 prism rings in brass frames around the lamp
  cyl(building, dark, .67, .67, 27.42, .26); cyl(building, brass, .39, .39, 27.68, .49); cyl(building, dark, .82, .82, 28.1, .11);
  const lamp = new T.MeshStandardMaterial({ color: '#ffe7ac', emissive: '#ffd77a', emissiveIntensity: .25, roughness: .4 });
  cyl(building, lamp, .29, .29, 28.21, 1.3, 24);
  for (let i = 0; i < 31; i++) ring(building, i % 5 ? prism : brass, .81 - .0011 * (i - 15) ** 2, 28.23 + i * .045, .026, 64);
  for (let i = 0; i < 8; i++) { const a = i * PI / 4; rod(building, brass, at(a, .83, 28.17), at(a, .83, 29.62), .028); }
  cyl(building, brass, .79, .79, 29.62, .1);
  // ---- roof: dome, ventilator, cowl, finial and wind vane
  cyl(building, silver, 1.93, 1.93, 30.05, .1, 96);
  const dome = new T.Mesh(new T.SphereGeometry(1.88, 64, 24, 0, PI * 2, 0, PI / 2), white); dome.scale.y = .8; dome.position.y = 30.15; building.add(dome);
  for (let i = 0; i < 16; i++) { const a = i * PI / 8; const rib = new T.Mesh(new T.TorusGeometry(1.885, .02, 6, 24, PI / 2), shade); rib.scale.y = .8; rib.position.y = 30.15; rib.rotation.set(0, a, 0); building.add(rib); }
  cyl(building, white, .72, .72, 31.47, .46, 48); ring(building, silver, .72, 31.91, .046); cyl(building, white, .79, .13, 31.94, .25, 48);
  for (let i = 0; i < 12; i++) { const a = i * PI / 6; B(facing(building, a, .73, 31.7), dark, .1, .22, .02, 0, 0, 0); }
  rod(building, dark, [0, 32.16, 0], [0, 33, 0], .035); B(building, silver, 1.34, .044, .044, 0, 32.65, 0); B(building, silver, .43, .27, .043, .48, 32.65, 0);
  const ball = new T.Mesh(new T.SphereGeometry(.09, 12, 8), brass); ball.position.y = 33.02; building.add(ball);

  // ---- inside (seen with "Cut away"): the spiral stair of 139 steps round a newel, with five landings
  const STEPS = 139, PER_TURN = 15, landingsAt = new Set([24, 48, 72, 96, 120]);
  const rise = (25.2 - Y0) / (STEPS + landingsAt.size);
  const steps = new T.InstancedMesh(new T.BoxGeometry(1, .05, .42), mat('#8f9b9c', { metalness: .3, roughness: .6 }), STEPS);
  cyl(inside, mat('#8a9697', { metalness: .3, roughness: .55 }), .12, .12, Y0, 25.4 - Y0, 16);
  let y = Y0 + rise, a = 0;
  const rail = [];
  for (let i = 0; i < STEPS; i++) {
    if (landingsAt.has(i)) {
      const land = new T.Mesh(new T.CylinderGeometry(R(y) - .07, R(y) - .07, .06, 48), mat('#6b7779', { metalness: .35, roughness: .6 })); land.position.y = y; inside.add(land);
      y += rise;
    }
    const len = R(y) - .2;
    e.set(0, a, 0); qn.setFromEuler(e); m4.compose(new T.Vector3(sin(a + PI / 2) * (len / 2 + .12), y, cos(a + PI / 2) * (len / 2 + .12)), qn, new T.Vector3(len, 1, 1));
    steps.setMatrixAt(i, m4); rail.push(new T.Vector3(...at(a + PI / 2, len * .55 + .1, y + .9)));
    y += rise; a += 2 * PI / PER_TURN;
  }
  inside.add(steps);
  inside.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(rail), 600, .02, 6), mat('#2e3335', { metalness: .5, roughness: .45 })));

  // ---- the light (the viewer's "Light on"): the lamp glows and the optic's four panels throw four beams
  const glow = new T.Mesh(new T.SphereGeometry(.42, 24, 16), new T.MeshBasicMaterial({ color: '#fff3c4' })); glow.position.y = 28.9; beam.add(glow);
  for (let i = 0; i < 4; i++) {
    const cone = new T.Mesh(new T.ConeGeometry(2.4, 46, 32, 1, true), new T.MeshBasicMaterial({ color: '#fff6d8', transparent: true, opacity: .11, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    cone.geometry.translate(0, -23, 0); cone.position.y = 28.9; cone.rotation.set(PI / 2, 0, 0); cone.rotateOnWorldAxis(new T.Vector3(0, 1, 0), .35 + i * PI / 2); beam.add(cone);
  }

  // ---- grounds (interpretive): fynbos and sand, Kommetjie granite boulders, a low whitewashed wall and the path
  const veld = mat('#9c9a72', { map: canvasTex('slangkop-fynbos', 256, (g, S) => speckle(g, S, '#a8a47a', ['#7f8a5c', '#c2b78c', '#8f9467', '#b8ad86', '#6f7a52'], 16000, .7, 2.4, 34)) });
  B(site, veld, 44, .11, 40, 0, -.055, 0);
  B(site, mat('#d8d2bf', { map: concrete }), 1.6, .06, 10, 0, .03, 9.6);
  const granite = ['#8f8a84', '#a39d95', '#77726c', '#b3ada4', '#6c6761'].map(c => mat(c)), rockGeo = new T.DodecahedronGeometry(1, 1);
  for (let i = 0; i < 90; i++) {
    const ang = PI * .55 + rand() * PI * 1.6, r = 7.5 + rand() * 12, s2 = .25 + rand() * (r > 13 ? 1.4 : .7);
    const o = new T.Mesh(rockGeo, granite[Math.floor(rand() * granite.length)]); o.position.set(sin(ang) * r, s2 * .25, cos(ang) * r);
    o.scale.set(s2 * (1 + rand() * .6), s2 * (.45 + rand() * .3), s2 * (.8 + rand() * .4)); o.rotation.set(rand() * 3, rand() * 6, rand() * 2); site.add(o);
  }
  for (let i = 0; i < 28; i++) {
    const a2 = i * PI / 14 + PI / 28; if (cos(a2) > .985) continue;
    const q = facing(site, a2, 7.2, 0); B(q, white, 1.55, .62, .3, 0, .31, 0); B(q, shade, 1.6, .06, .36, 0, .65, 0);
  }
  inside.visible = false; beam.visible = false;
  return viewer ? { group: root, parts: { building, inside, site, beam } } : root;
}

// ------------------------------------------------------------------ Danie Theron Gedenksuil
// Revised from three owner-supplied photographs of the actual monument (10 Dec 2026).
// Heights from the published architectural description; other profiles and orientation are visual estimates.
function buildTheronMemorial({ viewer = false } = {}) {
  const root = new T.Group(), building = new T.Group(), inside = new T.Group(), site = new T.Group(), beam = new T.Group();
  root.add(building, inside, site, beam);
  const tex = canvasTex('theron-weathered-concrete', 512, (g, S) => {
    speckle(g,S,'#ad9275',['#bda286','#a0866b','#c4ab8d','#927b62'],20000,0.4,2.0,54);
    const rand = rng(77);
    for (let i=0;i<80;i++) {
      const x=rand()*S,w=2+rand()*13;
      const shade=g.createLinearGradient(x,0,x+w,0);
      shade.addColorStop(0,'rgba(65,49,32,0)'); shade.addColorStop(0.5,'rgba(65,49,32,0.08)'); shade.addColorStop(1,'rgba(65,49,32,0)');
      g.fillStyle=shade;g.fillRect(x,0,w,S);
    }
  });
  const concrete = new T.MeshStandardMaterial({ map:tex, roughness:0.96 });
  const joint = new T.MeshStandardMaterial({ color:'#99816b', roughness:0.97 });
  const copper = new T.MeshStandardMaterial({ color:'#899f98', metalness:0.48, roughness:0.57, side:T.DoubleSide });
  const lettering = new T.MeshStandardMaterial({ color:'#b2bdb4', metalness:0.48, roughness:0.55 });
  // Main tall rectangular shaft: exact published 1.37 x 0.76 x 19.96 m.
  // Front is +z for the standalone viewer; actual compass bearing is not surveyed.
  building.add(mesh(box(3.0,0.20,2.8),joint,0,0.10,0));
  building.add(mesh(box(1.37,19.96,0.76),concrete,0,9.98,-0.38));
  // Lower adjoining shaft: subtly rounded front shoulders, not a detached circular pillar.
  // Fifty cast horizontal segments at 360 mm pitch. Thin recessed seams, continuous concrete core.
  const w=0.685, back=-0.035, front=0.98, r=0.17;
  const profile=new T.Shape();
  profile.moveTo(-w, -back); profile.lineTo(w,-back);
  profile.lineTo(w,-front+r); profile.quadraticCurveTo(w,-front,w-r,-front);
  profile.lineTo(-w+r,-front); profile.quadraticCurveTo(-w,-front,-w,-front+r);
  profile.lineTo(-w,-back);
  const segment = new T.ExtrudeGeometry(profile,{depth:0.354,bevelEnabled:false,curveSegments:8}).rotateX(-Math.PI/2);
  building.add(mesh(box(1.18,18,0.80),joint,0,9,0.43));
  for(let i=0;i<50;i++){
    const m=mesh(segment.clone(),concrete,0,i*0.36,0,1.5);
    building.add(m);
  }
  // Copper is a genuine broad rectangular ribbon bent in space, not a flame-shaped solid.
  // Photo-derived side profile: projecting lower lip, return bend, vertical facing,
  // open C curl, short fold, then long subtly bent upright with a flat cut-off tip.
  const curves=[];
  const V=(y,z)=>new T.Vector3(0,y,z);
  const C=(a,b,c,d)=>curves.push(new T.CubicBezierCurve3(V(...a),V(...b),V(...c),V(...d)));
  C([18.63,1.77],[18.63,1.43],[18.51,1.10],[18.20,0.99]);
  C([18.20,0.99],[17.96,0.87],[18.05,0.62],[18.67,0.59]);
  C([18.67,0.59],[19.20,0.56],[19.72,0.54],[20.20,0.53]);
  C([20.20,0.53],[20.48,0.52],[19.70,0.37],[19.99,0.05]);
  C([19.99,0.05],[20.20,-0.33],[20.82,-0.27],[20.97,0.10]);
  C([20.97,0.10],[21.00,0.22],[20.98,0.34],[21.04,0.38]);
  C([21.04,0.38],[21.22,0.21],[21.45,-0.37],[21.77,-0.32]);
  C([21.77,-0.32],[22.66,-0.23],[23.36,0.06],[24.17,-0.03]);
  C([24.17,-0.03],[24.44,-0.06],[24.64,-0.13],[24.84,-0.13]);
  const points=[];
  curves.forEach((c,i)=>{const a=c.getPoints(20);points.push(...(i?a.slice(1):a));});
  // Sweep a wide, thin rectangular cross section along the centreline.
  const width=0.76, thickness=0.045, pos=[], indices=[];
  for(let i=0;i<points.length;i++){
    const q=points[i], a=points[Math.max(i-1,0)], b=points[Math.min(i+1,points.length-1)];
    const dy=b.y-a.y,dz=b.z-a.z,len=Math.hypot(dy,dz)||1,ny=-dz/len,nz=dy/len;
    const yOffset=i===points.length-1?0:ny*thickness/2;
    for(const [x,s] of [[-width/2,-1],[width/2,-1],[width/2,1],[-width/2,1]])pos.push(x,q.y+yOffset*s,q.z+nz*thickness*s/2);
    if(i>0) for(let j=0;j<4;j++){
      const k=(i-1)*4+j,l=(i-1)*4+(j+1)%4,m=i*4+j,n=i*4+(j+1)%4;
      indices.push(k,l,m,l,n,m);
    }
  }
  const last=(points.length-1)*4;indices.push(0,2,1,0,3,2,last,last+1,last+2,last,last+2,last+3);
  const ribbon=new T.BufferGeometry();ribbon.setAttribute('position',new T.Float32BufferAttribute(pos,3));ribbon.setIndex(indices);ribbon.computeVertexNormals();
  building.add(new T.Mesh(ribbon,copper));
  // Real extruded lettering: bold angular capitals, two centred rows, no billboard.
  // Shapes are interpretive approximations of the original metal letterforms.
  const glyphs={
    A:{o:[[0,0],[.34,1],[.66,1],[1,0],[.76,0],[.68,.26],[.32,.26],[.24,0]],h:[[[.39,.46],[.5,.80],[.61,.46]]]},
    D:{o:[[0,0],[0,1],[.65,1],[1,.78],[1,.22],[.65,0]],h:[[[.24,.20],[.56,.20],[.76,.34],[.76,.66],[.56,.80],[.24,.80]]]},
    E:{o:[[0,0],[0,1],[1,1],[1,.8],[.25,.8],[.25,.60],[.83,.60],[.83,.40],[.25,.40],[.25,.20],[1,.20],[1,0]]},
    H:{o:[[0,0],[0,1],[.25,1],[.25,.61],[.75,.61],[.75,1],[1,1],[1,0],[.75,0],[.75,.39],[.25,.39],[.25,0]]},
    I:{o:[[.32,0],[.32,1],[.68,1],[.68,0]]},
    N:{o:[[0,0],[0,1],[.24,1],[.76,.39],[.76,1],[1,1],[1,0],[.76,0],[.24,.61],[.24,0]]},
    O:{o:[[.22,0],[0,.22],[0,.78],[.22,1],[.78,1],[1,.78],[1,.22],[.78,0]],h:[[[.24,.28],[.34,.20],[.66,.20],[.76,.28],[.76,.72],[.66,.80],[.34,.80],[.24,.72]]]},
    R:{o:[[0,0],[0,1],[.76,1],[1,.78],[1,.54],[.77,.35],[1,0],[.72,0],[.44,.35],[.25,.35],[.25,0]],h:[[[.25,.55],[.66,.55],[.76,.64],[.76,.73],[.66,.80],[.25,.80]]]},
    T:{o:[[0,1],[1,1],[1,.78],[.625,.78],[.625,0],[.375,0],[.375,.78],[0,.78]]}
  };
  const trace=(shape,pts,ww,hh)=>{pts.forEach(([x,y],i)=>i?shape.lineTo(x*ww,y*hh):shape.moveTo(x*ww,y*hh));shape.closePath();};
  for(const [word,y,ww,hh] of [['DANIE',17.43,.196,.31],['THERON',16.88,.175,.31]]){
    const gap=.034, total=word.length*ww+(word.length-1)*gap;
    [...word].forEach((ch,i)=>{
      const def=glyphs[ch],shape=new T.Shape();trace(shape,def.o,ww,hh);
      for(const hole of def.h??[]){const path=new T.Path();trace(path,hole,ww,hh);shape.holes.push(path);}
      const letter=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.045,bevelEnabled:false}),lettering);
      letter.position.set(-total/2+i*(ww+gap),y,0.991);building.add(letter);
    });
  }
  // Approximate low commemorative stone; no fabricated inscription.
  site.add(mesh(box(1.05,.35,.65),joint,0,.175,2.1));
  inside.visible=false;beam.visible=false;
  return viewer?{group:root,parts:{building,inside,site,beam}}:root;
}


// Fort Amiel: exterior interpretation from the owner's photographs, not a measured survey.
// Front faces +z. Roof ridge runs along x; walls join the two gable ends.
function buildFortAmiel({ viewer = false } = {}) {
  const root = new T.Group(), building = new T.Group(), site = new T.Group(), inside = new T.Group(), beam = new T.Group();
  root.add(building, site, inside, beam); root.userData.site = site;
  const random = rng(1876);
  const mat = (color, extra={}) => new T.MeshStandardMaterial({color, roughness:.91, ...extra});
  const white = mat('#e9e8df', {map: canvasTex('amiel-limewash',512,(g,S)=>{
    speckle(g,S,'#f4f3ed',['#dcdcd3','#eeeeea','#ffffff','#e4e3da'],24000,.6,2.4,1876);
    const rand=rng(78); for(let y=0;y<S;y+=22){g.fillStyle='rgba(110,105,91,.07)';g.fillRect(0,y,S,1);for(let x=(y%44?20:0);x<S;x+=48){g.fillRect(x,y,1,22);}}
    for(let i=0;i<95;i++){g.fillStyle='rgba(105,104,88,.045)';g.fillRect(rand()*S,rand()*S,2+rand()*16,2+rand()*9);}
  })});
  const edge=mat('#e5e4dc'), dark=mat('#20221f'), timber=mat('#242522'), roof=mat('#888d90',{metalness:.28,roughness:.72});
  const roofRib=mat('#a3a8aa',{metalness:.3,roughness:.76}), reveal=mat('#a6a49a'), interior=mat('#181a18'), sill=mat('#8b8170');
  const W=9.1,D=5.4,H=3.65,R=2.15,Z=D/2;
  function cube(g,ma,w,h,d,x,y,z){const o=mesh(box(w,h,d),ma,x,y,z,2);g.add(o);return o;}
  function bar(g,ma,a,b,w=.10,d=w){const A=new T.Vector3(...a), B=new T.Vector3(...b), delta=B.clone().sub(A);const o=mesh(box(w,delta.length(),d),ma);o.position.copy(A).add(B).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());g.add(o);return o;}
  // Wall geometry is genuinely interrupted by apertures, not opaque boxes covering the door.
  function facade(z, holes) {
    const xs=[-W/2,W/2], ys=[0,H];
    for(const q of holes){xs.push(q.x-q.w/2,q.x+q.w/2);ys.push(q.y,q.y+q.h);}
    xs.sort((a,b)=>a-b);ys.sort((a,b)=>a-b);
    for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
      const x=(xs[i]+xs[i+1])/2,y=(ys[j]+ys[j+1])/2;
      if(xs[i+1]-xs[i]<.0001||ys[j+1]-ys[j]<.0001||holes.some(q=>Math.abs(x-q.x)<q.w/2&&y>q.y&&y<q.y+q.h))continue;
      cube(building,white,xs[i+1]-xs[i],ys[j+1]-ys[j],.34,x,y,z);
    }
    for(const q of holes)cube(building,interior,q.w,q.h,.04,q.x,q.y+q.h/2,z-Math.sign(z)*.20);
  }
  const frontHoles=[{x:-2.36,y:0,w:1.15,h:2.9},{x:1.25,y:.91,w:1.02,h:1.25},...[-3.72,-.84,.18,2.65,3.77].map(x=>({x,y:1.53,w:.085,h:.28}))];
  facade(Z-.17,frontHoles);
  facade(-Z+.17,[-3.6,-2.1,-.6,.9,2.4,3.7].map(x=>({x,y:1.53,w:.085,h:.28})));
  // Gable ends, with circular vents and recessed narrow openings.
  for(const side of [-1,1]){
    const x=side*(W/2-.17);
    const shape=new T.Shape([new T.Vector2(-Z,0),new T.Vector2(Z,0),new T.Vector2(Z,H),new T.Vector2(0,H+R+.12),new T.Vector2(-Z,H)]);
    const vent=new T.Path();vent.absarc(0,H+R*.59,.135,0,Math.PI*2,true);shape.holes.push(vent);
    for(const z of [-1.72,-.55,.55,1.72]){const p=new T.Path();p.moveTo(z-.045,1.52);p.lineTo(z+.045,1.52);p.lineTo(z+.045,1.81);p.lineTo(z-.045,1.81);p.closePath();shape.holes.push(p);}
    const geo=new T.ExtrudeGeometry(shape,{depth:.34,bevelEnabled:false});geo.rotateY(Math.PI/2);geo.translate(x-.17,0,0);building.add(mesh(geo,white));
    for(const z of [-1.72,-.55,.55,1.72])cube(building,interior,.04,.29,.09,x-side*.19,1.665,z);
    const disk=new T.Mesh(new T.CircleGeometry(.14,24),interior);disk.rotation.y=side*Math.PI/2;disk.position.set(x-side*.19,H+R*.59,0);building.add(disk);
    for(const s of [-1,1])bar(building,edge,[side*(W/2-.08),H+.07,s*(Z+.02)],[side*(W/2-.08),H+R+.19,0],.18,.20);
  }
  // Front doorway and barred transom; black window frame and stone sill.
  const f=Z+.025, dx=-2.36, wx=1.25;
  for(const x of [dx-.57,dx+.57])cube(building,timber,.095,2.9,.12,x,1.45,f);
  cube(building,timber,1.15,.11,.12,dx,2.13,f);cube(building,timber,1.15,.11,.12,dx,2.88,f);
  for(let i=0;i<8;i++)cube(building,dark,.055,.70,.10,dx-.48+i*.137,2.50,f+.018);
  for(const x of [wx-.51,wx+.51])cube(building,dark,.075,1.25,.09,x,1.535,f);
  for(const y of [.91,1.52,2.16])cube(building,dark,1.02,.07,.09,wx,y,f);
  for(let i=0;i<5;i++)cube(building,dark,.045,1.2,.10,wx-.40+i*.20,1.535,f+.014);
  cube(building,sill,1.14,.10,.31,wx,.85,Z+.09);
  cube(building,sill,1.26,.10,1.25,dx,.05,Z+.55);
  // Galvanised corrugated sheets: ridge-to-eave ribs run down each slope.
  const pitch=Math.atan2(R,Z), slope=Math.hypot(Z+.16,R+.12);
  for(const s of [-1,1]){
    const panel=cube(building,roof,W-.30,.065,slope,0,H+R/2,s*Z/2);panel.rotation.x=s*pitch;
    for(let x=-W/2+.23;x<W/2-.20;x+=.115)bar(building,roofRib,[x,H+R+.045,0],[x,H-.08,s*(Z+.15)],.026,.026);
  }
  bar(building,roofRib,[-W/2+.13,H+R+.07,0],[W/2-.13,H+R+.07,0],.10,.10);
  // Black timber lookout: open square railings, exposed joists and diagonal braces.
  const px=.20, deckY=H+R+.78, ax=1.38, az=1.10;
  for(let i=0;i<13;i++)cube(building,timber,.21,.10,2.34,px-1.26+i*.21,deckY,0);
  for(const x of [px-1.02,px+1.02])for(const z of [-.82,.82]){
    const base=H+R*(1-Math.abs(z)/Z)-.10;
    bar(building,timber,[x,base,z],[x,deckY+.04,z],.19,.19);
    bar(building,timber,[x,base+.15,z],[x+(x<px?-.42:.42),deckY-.10,z],.12,.12);
    bar(building,timber,[x,base+.20,z],[x,deckY-.09,z+Math.sign(z)*.48],.12,.12);
  }
  for(let i=0;i<6;i++){const x=px-1.35+i*.54;bar(building,timber,[x,deckY-.13,-1.53],[x,deckY-.13,1.53],.13,.15);}
  for(const z of [-az,az])bar(building,timber,[px-1.68,deckY-.24,z],[px+1.68,deckY-.24,z],.16,.17);
  const top=deckY+1.10,mid=deckY+.48;
  for(const z of [-az,az]){
    for(const x of [px-ax,px,px+ax])bar(building,timber,[x,deckY,z],[x,top,z],.085);
    bar(building,timber,[px-ax,top,z],[px+ax,top,z],.085);
    bar(building,timber,[px-ax,mid,z],[px+ax,mid,z],.065);
    for(const s of [-1,1])bar(building,timber,[px+s*ax,deckY+.09,z],[px,mid,z],.065);
  }
  for(const x of [px-ax,px+ax]){
    bar(building,timber,[x,top,-az],[x,top,az],.085);
    bar(building,timber,[x,mid,-az],[x,mid,az],.065);
    bar(building,timber,[x,deckY,0],[x,top,0],.075);
    for(const s of [-1,1])bar(building,timber,[x,deckY+.04,s*az],[x,mid,0],.065);
  }
  // External ladder follows the photographed front roof slope to the deck.
  const lx=px+.73, a=[lx,H+.16,Z-.04], b=[lx,deckY+.34,az-.03];
  for(const s of [-1,1])bar(building,timber,[a[0]+s*.23,a[1],a[2]],[b[0]+s*.23,b[1],b[2]],.09,.10);
  for(let i=0;i<10;i++){const t=.045+i*.095,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;bar(building,timber,[lx-.25,y,z],[lx+.25,y,z],.07,.08);}
  // Individually shaped, irregular dry-stone masonry, adjoining the gable ends.
  const stoneMats=['#6b5140','#8b6c50','#a0876b','#665b4d','#4e4539','#907d65','#78634b'].map(c=>mat(c));
  const stoneGeos=Array.from({length:7},(_,k)=>{const g=new T.IcosahedronGeometry(1,1);const p=g.attributes.position;const rand=rng(500+k);for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const f=.87+.13*Math.sin(x*11+y*7+z*13+k);p.setXYZ(i,x*f,y*f,z*f);}g.computeVertexNormals();return g;});
  function wall(x0,z0,x1,z1,height=1.20){
    const len=Math.hypot(x1-x0,z1-z0),angle=Math.atan2(z1-z0,x1-x0),rows=4;
    for(let row=0;row<rows;row++){let along=-.15*(row%2);while(along<len){const w=.36+random()*.30,at=Math.min(len-.12,Math.max(.12,along+w/2));const rock=new T.Mesh(stoneGeos[Math.floor(random()*7)],stoneMats[Math.floor(random()*7)]);rock.scale.set(w*.68,height/rows*.70,.29+random()*.08);rock.position.set(x0+Math.cos(angle)*at,(row+.5)*height/rows+(random()-.5)*.05,z0+Math.sin(angle)*at);rock.rotation.set((random()-.5)*.28,-angle+(random()-.5)*.45,(random()-.5)*.22);site.add(rock);along+=w*.88;}}
  }
  wall(-W/2,0,-14,0);wall(W/2,0,13,0);
  const grass=mat('#777b4f',{map:canvasTex('amiel-grass',256,(g,S)=>speckle(g,S,'#b7b28a',['#8f925f','#a3a06b','#c4bb91','#777c50'],10000,.6,2,71))});
  cube(site,grass,31,.10,15,0,-.045,0);
  inside.visible=false;beam.visible=false;
  return viewer ? {group:root,parts:{building,inside,site,beam}} : root;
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

// ------------------------------------------------------------------ map models from specs (data/model-specs.json)
// Owner, 18 Dec 2026: every monument and heritage site gets a mini model on the map, shown from its unveiling or
// building date at its real position, and a detailed model in the viewer once photographs are supplied. The specs are
// researched in batches (docs/queue, docs/model-specs.md); this builder turns one into a map model in the atlas style.
// A hand-built model with the same id always wins.
export const SPEC_TYPES = ['obelisk', 'column', 'statue', 'bust', 'equestrian', 'cross', 'cairn', 'wall', 'arch', 'tower', 'blockhouse', 'fort',
  'church', 'house', 'building', 'lighthouse', 'tablet', 'grave', 'gateway', 'bridge', 'sculpture', 'dam', 'ruin', 'shelter', 'laager', 'tree', 'pit', 'pyramid'];
const SPEC_WORDS = {
  obelisk: ['Obelisk', 'Naald'], column: ['Column', 'Suil'], statue: ['Statue on a pedestal', 'Standbeeld op \'n voetstuk'], bust: ['Bust', 'Borsbeeld'],
  equestrian: ['Equestrian statue', 'Ruiterstandbeeld'], cross: ['Cross', 'Kruis'], cairn: ['Cairn', 'Klipstapel'], wall: ['Memorial wall', 'Gedenkmuur'],
  arch: ['Arch', 'Boog'], tower: ['Tower', 'Toring'], blockhouse: ['Blockhouse', 'Blokhuis'], fort: ['Fort', 'Fort'], church: ['Church', 'Kerk'],
  house: ['House', 'Huis'], building: ['Building', 'Gebou'], lighthouse: ['Lighthouse', 'Vuurtoring'], tablet: ['Memorial stone', 'Gedenksteen'],
  grave: ['Grave site', 'Grafterrein'], gateway: ['Gateway', 'Poort'], bridge: ['Bridge', 'Brug'], sculpture: ['Sculpture', 'Beeldhouwerk'],
  dam: ['Dam wall', 'Damwal'], ruin: ['Stone ruins', 'Klipruïnes'], shelter: ['Rock shelter', 'Rotsskuiling'],
  laager: ['Laager of wagons', 'Waenlaer'], tree: ['Heritage tree', 'Erfenisboom'], pit: ['Open pit', 'Oop put'], pyramid: ['Pyramid', 'Piramide'] };
const STUFF = { sandstone: ['sandstone', 'sandsteen'], granite: ['granite', 'graniet'], marble: ['marble', 'marmer'], bronze: ['bronze', 'brons'],
  brick: ['brick', 'baksteen'], concrete: ['concrete', 'beton'], whitewash: ['whitewashed walls', 'witgekalkte mure'], stone: ['stone', 'klip'],
  iron: ['iron', 'yster'], steel: ['steel', 'staal'], wood: ['wood', 'hout'] };
export function decimalYear(d) {
  if (!d) return null;
  const [y, m, day] = String(d).split('-').map(Number);
  if (!m) return y; if (!day) return y + (m - 1) / 12;
  return y + (Date.UTC(y, m - 1, day) - Date.UTC(y, 0, 1)) / 864e5 / 365;
}
function specFact(s, lang) {
  const i = lang === 'af' ? 1 : 0, n = (v) => lang === 'af' ? String(v).replace('.', ',') : v;
  const what = [SPEC_WORDS[s.type][i], s.height_m ? `${n(s.height_m)} m` : null, STUFF[s.material]?.[i]].filter(Boolean).join(', ');
  const when = !s.built && !s.unveiled && s.known_by ? (i ? ` Gewys vanaf ${s.known_by}, toe dit eerste aangeteken is; wanneer dit gebou is, is nog nie bekend nie.` : ` Shown from ${s.known_by}, when it was first recorded; when it was built is not yet known.`) : '';
  return what + (i ? '. \'n Eenvoudige kaartmodel uit die nagevorsde afmetings; die gedetailleerde model volg wanneer foto\'s verskaf word.'
    : '. A simple map model from the researched dimensions; the detailed model follows when photographs are supplied.') + when;
}
let specsLoading = null;
function loadSpecs() {
  specsLoading ??= fetch(new URL('../data/model-specs.json', import.meta.url)).then(r => (r.ok ? r.json() : [])).catch(() => []).then(list => {
    for (const s of list) {
      if (MODELS.some(m => m.id === s.id) || !SPEC_WORDS[s.type] || !(s.lat < 0)) continue;
      const big = Math.max(s.height_m || 3, s.width_m || 2, s.depth_m || 2);
      CORE[s.id] = big;
      MODELS.push({ id: s.id, lng: s.lng, lat: s.lat, radius: big / 2 + 6, from: decimalYear(s.unveiled || s.built || s.known_by), to: decimalYear(s.removed),
        build: () => buildSpec(s), title: s.name, title_af: s.name_af || s.name,
        facts: [[specFact(s, 'en'), specFact(s, 'af'), s.sources?.[0] ?? '']] });
    }
    if (map) { ensure(); updateChip(); map.triggerRepaint(); }
    return list;
  });
  return specsLoading;
}
const SPEC_MAT = {};
function specMat(name) {
  if (SPEC_MAT[name]) return SPEC_MAT[name];
  const M = materials(), std = (o) => new T.MeshStandardMaterial({ roughness: .9, metalness: 0, side: T.DoubleSide, ...o });
  const made = {
    sandstone: () => std({ map: canvasTex('vroue-ashlar', 512, ashlarDraw) }),
    granite: () => M.granite, marble: () => M.whiteStone, stone: () => M.rubble, iron: () => M.iron, tile: () => M.roof, slate: () => M.slate,
    bronze: () => std({ color: '#4a5f53', metalness: .42, roughness: .5 }),
    brick: () => std({ map: canvasTex('vroue-brick', 512, brickDraw) }),
    concrete: () => std({ map: canvasTex('spec-concrete', 256, (g, S) => speckle(g, S, '#b9b4aa', ['#aaa59b', '#c6c1b7', '#9f9a90'], 9000, .6, 1.6, 97)) }),
    whitewash: () => std({ map: canvasTex('spec-lime', 256, (g, S) => speckle(g, S, '#efece4', ['#e4e0d6', '#f6f4ee', '#dcd7cb'], 7000, .8, 2, 98)) }),
    thatch: () => std({ map: canvasTex('spec-thatch', 256, (g, S) => { speckle(g, S, '#8f7a52', ['#7a6643', '#a58e62', '#6c5a3b'], 9000, .5, 1.2, 99); g.fillStyle = 'rgba(60,45,25,.25)'; for (let y = 0; y < S; y += 16) g.fillRect(0, y, S, 2); }) }),
    steel: () => std({ color: '#7d8287', metalness: .6, roughness: .45 }), wood: () => std({ color: '#6b4f35' }), leaf: () => std({ color: '#55703a' }),
    paving: () => std({ map: canvasTex('vroue-flags', 512, flagsDraw) }),
  };
  return (SPEC_MAT[name] = (made[name] ?? made.sandstone)());
}
/** A generic bronze or stone figure for a statue (not a likeness): a man in a coat, a woman in a long dress. */
function specFigure(mat, h, kind = 'man') {
  const g = new T.Group(), k = h / 1.8, add = (geo, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x * k, y * k, z * k); g.add(m); return m; };
  const lathe = (pts) => add(new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r * k, y * k)), 16), 0, 0, 0);
  if (kind === 'woman') lathe([[.3, 0], [.27, .4], [.19, .9], [.15, 1.05], [.18, 1.3], [.2, 1.42], [.07, 1.52]]);
  else { for (const s of [-1, 1]) add(new T.CylinderGeometry(.07 * k, .08 * k, .8 * k, 10), s * .1, .4, 0); lathe([[.23, .6], [.21, .95], [.16, 1.07], [.19, 1.3], [.22, 1.42], [.07, 1.53]]); }
  add(new T.SphereGeometry(.105 * k, 14, 10), 0, 1.64, 0);
  for (const s of [-1, 1]) { const a = add(new T.CylinderGeometry(.05 * k, .06 * k, .62 * k, 8), s * .25, 1.15, 0); a.rotation.z = s * .12; }
  return g;
}
/** For tests and previews: a spec's map model with three.js loaded. */
export async function previewSpec(s) { if (!T) T = await import('../vendor/three/three.min.mjs'); return { T, group: buildSpec(s) }; }
function buildSpec(s) {
  const root = new T.Group(), b = new T.Group(), site = new T.Group(); root.add(b, site); root.userData.site = site;
  const H = s.height_m || 4, W = s.width_m || Math.max(1.2, H * .3), D = s.depth_m || W, rand = rng([...s.id].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7));
  const main = specMat(s.material), trim = specMat(s.trim || s.material), bronze = specMat('bronze'), metal = specMat(s.figure_material || 'bronze');
  const B = (m, w, h, d, x, y, z, g = b) => { const o = mesh(box(w, h, d), m, x, y, z, 2); g.add(o); return o; };
  const F = (m, w0, w1, y0, y1, d0 = w0, d1 = w1) => { const o = mesh(frustum(w0, d0, w1, d1, y0, y1), m, 0, 0, 0, 2); b.add(o); return o; };
  const C = (m, r0, r1, h, x, y, z, n = 20) => { const o = mesh(new T.CylinderGeometry(r1, r0, h, n), m, x, y, z, 2); b.add(o); return o; };
  const plinth = (w, d, h) => { B(trim, w * 1.25, h * .18, d * 1.25, 0, h * .09, 0); B(main, w, h * .66, d, 0, h * .18 + h * .33, 0); B(trim, w * 1.12, h * .16, d * 1.12, 0, h * .92, 0); return h; };
  const plaque = (y, w = Math.min(1.2, W * .6), h = .7) => B(bronze, w, h, .04, 0, y, -D / 2 - .02);
  const rod = (m, a, c, th) => { const v = new T.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]), o = mesh(box(v.length(), th, th), m, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, 2);
    o.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), v.normalize()); b.add(o); return o; };
  switch (s.type) {
    case 'obelisk': { const p = plinth(W * 1.5, W * 1.5, H * .18); F(main, W, W * .62, p, H * .9); F(main, W * .62, .02, H * .9, H); plaque(p * .55); break; }
    case 'column': { const p = plinth(W * 1.3, W * 1.3, H * .2); C(main, W * .45, W * .38, H * .62, 0, p + H * .31, 0); B(trim, W * 1.05, H * .05, W * 1.05, 0, p + H * .645, 0);
      if (s.figure) { const f = specFigure(metal, H * .13, s.figure); f.position.y = p + H * .67; b.add(f); } else C(trim, W * .3, W * .1, H * .12, 0, p + H * .73, 0); break; }
    case 'statue': case 'bust': {
      const P = s.pedestal_m || H * (s.type === 'bust' ? .68 : .45); plinth(W, D, P); plaque(P * .5);
      if (s.type === 'bust') { const sh = new T.Mesh(new T.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), metal); sh.scale.set(W * .42, (H - P) * .45, D * .3); sh.position.y = P; b.add(sh);
        const hd = new T.Mesh(new T.SphereGeometry(1, 16, 12), metal); hd.scale.set((H - P) * .2, (H - P) * .27, (H - P) * .23); hd.position.y = P + (H - P) * .68; b.add(hd); }
      else { const f = specFigure(metal, H - P, s.figure || 'man'); f.position.y = P; b.add(f); } break; }
    case 'equestrian': { const P = s.pedestal_m || H * .4; plinth(W * .55, D, P); plaque(P * .5); const h = H - P, g = new T.Group(); g.position.y = P; b.add(g);
      const body = new T.Mesh(new T.SphereGeometry(1, 16, 10), metal); body.scale.set(h * .16, h * .17, h * .4); body.position.y = h * .48; g.add(body);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = new T.Mesh(new T.CylinderGeometry(h * .03, h * .035, h * .42, 8), metal); l.position.set(x * h * .08, h * .21, z * h * .26); g.add(l); }
      const neck = new T.Mesh(new T.CylinderGeometry(h * .07, h * .1, h * .34, 10), metal); neck.position.set(0, h * .68, -h * .36); neck.rotation.x = -.6; g.add(neck);
      const head = new T.Mesh(new T.BoxGeometry(h * .1, h * .12, h * .24), metal); head.position.set(0, h * .82, -h * .5); head.rotation.x = .5; g.add(head);
      const r = specFigure(metal, h * .62, 'man'); r.position.set(0, h * .3, 0); r.scale.y = .8; g.add(r); break; }
    case 'cross': { for (let i = 0; i < 3; i++) B(trim, W * (1.6 - i * .35), H * .05, W * (1.6 - i * .35), 0, H * (.025 + i * .05), 0);
      B(main, W * .22, H * .85, W * .22, 0, H * .15 + H * .425, 0); B(main, W * .75, W * .22, W * .22, 0, H * .78, 0); break; }
    case 'cairn': { const geo = new T.DodecahedronGeometry(1, 0);
      for (let i = 0; i < 160; i++) { const t = Math.pow(rand(), 1.3), a = rand() * Math.PI * 2, r = (1 - t) * W / 2 * Math.sqrt(rand()), sz = .12 + rand() * .3 * (1 - t * .5);
        const o = mesh(geo.clone(), main, Math.cos(a) * r, t * H, Math.sin(a) * r, 2); o.scale.set(sz * 1.3, sz, sz); o.rotation.set(rand() * 3, rand() * 6, 0); b.add(o); } break; }
    case 'wall': { B(main, W, H, D, 0, H / 2, 0); B(trim, W + .1, .15, D + .12, 0, H + .07, 0); const n = Math.max(1, Math.round(W / 3));
      for (let i = 0; i < n; i++) { const o = B(bronze, Math.min(1.6, W / n * .7), H * .4, .04, -W / 2 + (i + .5) * W / n, H * .55, -D / 2 - .02); } break; }
    case 'arch': { const sh = new T.Shape([[-W / 2, 0], [W / 2, 0], [W / 2, H], [-W / 2, H]].map(p => new T.Vector2(...p))), r = W * .28, hole = new T.Path();
      hole.moveTo(-r, 0); hole.lineTo(-r, H * .55); hole.absarc(0, H * .55, r, Math.PI, 0, true); hole.lineTo(r, 0); hole.lineTo(-r, 0); sh.holes.push(hole);
      const g = new T.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false }); g.translate(0, 0, -D / 2); b.add(mesh(g, main, 0, 0, 0, 2)); B(trim, W + .3, H * .06, D + .3, 0, H, 0); break; }
    case 'tower': case 'lighthouse': {
      if (s.type === 'lighthouse' || s.shape === 'round') { C(main, W / 2, W * .36, H * .84, 0, H * .42, 0, 24); C(trim, W * .48, W * .48, .25, 0, H * .84, 0, 24);
        if (s.type === 'lighthouse') { C(specMat('steel'), W * .26, W * .26, H * .08, 0, H * .89, 0, 16); const d = mesh(new T.SphereGeometry(W * .27, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), specMat(s.trim || 'iron'), 0, H * .93, 0, 2); b.add(d);
          if (s.bands) for (let i = 0; i < s.bands; i++) { const y0 = H * .84 * (i * 2 + 1) / (s.bands * 2 + 1); const k = .5 - .14 * y0 / (H * .84); b.add(mesh(new T.CylinderGeometry(W * (k - .002), W * (k + .002), H * .84 / (s.bands * 2 + 1), 24, 1, true), specMat(s.band_material || 'brick'), 0, y0 + H * .84 / (s.bands * 2 + 1) / 2, 0, 2)); } } }
      else { F(main, W, W * .9, 0, H * .9, D, D * .9); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; B(trim, W * .2, H * .06, W * .2, Math.cos(a) * W * .4, H * .93, Math.sin(a) * D * .4); } }
      break; }
    case 'blockhouse': { const g = buildBlockhouse(); g.scale.setScalar(H / 9.4); b.add(g); break; }
    case 'fort': { const t = 1.4; for (const [w, d, x, z] of [[W, t, 0, -D / 2], [W, t, 0, D / 2], [t, D, -W / 2, 0], [t, D, W / 2, 0]]) B(main, w, H, d, x, H / 2, z);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const o = B(main, W * .14, H * 1.05, W * .14, x * W / 2, H * .525, z * D / 2); o.rotation.y = Math.PI / 4; }
      B(specMat('wood'), W * .08, H * .6, .1, 0, H * .3, -D / 2 - .72); break; }
    case 'church': case 'house': case 'building': {
      // walls, then a gable roof along the depth (church nave), along the front (house) or a hipped roof (building)
      const tall = s.type === 'church' && s.tower !== false, ridge = tall ? H * .62 : H, wallH = s.type === 'building' ? H * .75 : tall ? H * .35 : H * .55, nave = tall ? W * .6 : W;
      B(main, nave, wallH, D, 0, wallH / 2, 0);
      const roof = specMat(s.roof || (s.type === 'house' ? 'thatch' : 'tile'));
      if (s.type === 'building') F(roof, nave * 1.04, nave * .5, wallH, H, D * 1.04, D * .7);
      else if (s.type === 'church') { const sh = new T.Shape([new T.Vector2(-nave / 2 - .2, 0), new T.Vector2(nave / 2 + .2, 0), new T.Vector2(0, ridge - wallH)]);
        const g = new T.ExtrudeGeometry(sh, { depth: D + .4, bevelEnabled: false }); g.translate(0, wallH, -D / 2 - .2); b.add(mesh(g, roof, 0, 0, 0, 2));
        if (s.tower !== false) { const tw = W * .3, tz = -D / 2 - tw / 2; B(main, tw, H * .72, tw, 0, H * .36, tz); const sp = F(roof, tw * 1.05, .04, H * .72, H, tw * 1.05, .04); sp.position.z = tz; } }
      else { const sh = new T.Shape([new T.Vector2(-D / 2 - .3, 0), new T.Vector2(D / 2 + .3, 0), new T.Vector2(0, H - wallH)]);
        const g = new T.ExtrudeGeometry(sh, { depth: W + .4, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(-W / 2 - .2, wallH, 0); b.add(mesh(g, roof, 0, 0, 0, 2));
        if (s.style === 'cape-dutch') { const gw = Math.min(W * .32, 4), gh = (H - wallH) * .95, gs = new T.Shape(); gs.moveTo(-gw / 2, 0); gs.lineTo(gw / 2, 0);
          gs.bezierCurveTo(gw * .62, gh * .45, gw * .2, gh * .55, gw * .22, gh * .8); gs.quadraticCurveTo(gw * .2, gh, 0, gh * 1.05); gs.quadraticCurveTo(-gw * .2, gh, -gw * .22, gh * .8);
          gs.bezierCurveTo(-gw * .2, gh * .55, -gw * .62, gh * .45, -gw / 2, 0);
          const gg = new T.ExtrudeGeometry(gs, { depth: .4, bevelEnabled: false }); gg.translate(0, wallH, -D / 2 - .25); b.add(mesh(gg, main, 0, 0, 0, 2)); } }
      const win = materials().darkGlass, n = Math.max(1, Math.floor((s.type === 'house' ? W : D) / 3));
      if (s.type === 'house') for (let i = 0; i < n; i++) { const x = -W / 2 + (i + .5) * W / n; if (Math.abs(x) > .9) B(win, .9, wallH * .4, .05, x, wallH * .5, -D / 2 - .02); }
      else for (let i = 0; i < n; i++) for (const sx of [-1, 1]) B(win, .05, wallH * .4, .9, sx * (nave / 2 + .02), wallH * .5, -D / 2 + (i + .5) * D / n);
      B(specMat('wood'), Math.min(1.4, nave * .25), Math.min(2.4, wallH * .7), .06, 0, Math.min(2.4, wallH * .7) / 2, -D / 2 - .03); break; }
    case 'tablet': { B(trim, W * 1.15, H * .15, D * 1.3, 0, H * .075, 0); const o = B(main, W, H * .85, D, 0, H * .15 + H * .425, 0); B(bronze, W * .7, H * .45, .04, 0, H * .58, -D / 2 - .02); break; }
    case 'grave': { const t = .4, h = Math.min(1, H * .3); for (const [w, d, x, z] of [[W, t, 0, -D / 2], [W, t, 0, D / 2], [t, D, -W / 2, 0], [t, D, W / 2, 0]]) B(trim, w, h, d, x, h / 2, z);
      const n = Math.min(80, Math.max(1, s.graves || Math.round(W * D / 12))); for (let i = 0; i < n; i++) { const x = (rand() - .5) * (W - 2), z = (rand() - .5) * (D - 2);
        B(main, .7, H * (.6 + rand() * .4), .18, x, H * .4, z); B(trim, .8, .15, 1.9, x, .075, z + 1); } break; }
    case 'gateway': { for (const sx of [-1, 1]) { B(main, W * .16, H, W * .16, sx * W * .42, H / 2, 0); B(trim, W * .2, H * .06, W * .2, sx * W * .42, H * 1.03, 0); }
      B(specMat('iron'), W * .68, H * .7, .05, 0, H * .35, 0); break; }
    case 'bridge': { const t = Math.min(H * .14, 4), p = Math.min(H * .12, 1.2);   // deck and parapets keep real sizes on very high bridges
      B(main, W, t, D, 0, H - t / 2, 0); B(trim, W, p, .3, 0, H + p / 2, -D / 2 + .15); B(trim, W, p, .3, 0, H + p / 2, D / 2 - .15);
      const L = W * .6, archY = (x) => (H - t) * (1 - (2 * x / L) ** 2), steel = specMat('steel');   // arch below: springs from the ground, crown under the deck
      const n = Math.max(1, s.spans || Math.round(W / 25)), pw = Math.min(H > 40 ? 8 : 3, W / n * .15);
      for (let i = 1; i < n; i++) { const x = -W / 2 + i * W / n, y0 = s.arch === 'below' && Math.abs(x) < L / 2 ? archY(x) : 0; if (H - t - y0 > .5) B(main, pw, H - t - y0, D * (H > 40 ? .7 : 1), x, y0 + (H - t - y0) / 2, 0); }
      if (s.arch === 'below') { const th = Math.max(2, H * .035);
        for (const z of [-D * .3, D * .3]) for (let i = 0; i < 24; i++) { const x0 = -L / 2 + L * i / 24, x1 = x0 + L / 24; rod(main, [x0, archY(x0), z], [x1, archY(x1), z], th); }
        for (let i = 1; i < 12; i++) { const x = -L / 2 + L * i / 12, y = archY(x); if (H - t - y > 1) B(main, th * .6, H - t - y, D * .66, x, y + (H - t - y) / 2, 0); } }
      if (s.arch === 'above') { const r = s.arch_rise_m || W * .17, A = W * .48, ay = (x) => H + r * (1 - (x / A) ** 2), th = Math.max(.8, r * .04);
        for (const z of [-D / 2, D / 2]) { for (let i = 0; i < 24; i++) { const x0 = -A + 2 * A * i / 24, x1 = x0 + 2 * A / 24; rod(trim, [x0, ay(x0), z], [x1, ay(x1), z], th); }
          for (let i = 1; i < 16; i++) { const x = -A + 2 * A * i / 16; rod(steel, [x, H, z], [x, ay(x), z], .12); } }
        for (let i = 1; i < 8; i++) { const x = -A * .6 + A * 1.2 * i / 8; rod(trim, [x, ay(x), -D / 2], [x, ay(x), D / 2], th * .6); } }
      if (s.pylon_m) { const px = -W * .22, top = [px + s.pylon_m * .26, H + s.pylon_m, 0];   // a single inclined pylon with a fan of stays
        rod(main, [px, H - t, 0], top, Math.max(1.2, s.pylon_m * .03));
        for (let i = 0; i < 9; i++) { const x = px + 8 + (W / 2 - px - 10) * i / 8; rod(steel, top, [x, H, 0], .1); }
        for (let i = 0; i < 4; i++) { const x = -W / 2 + 6 + (px - 14 + W / 2) * i / 4; rod(steel, top, [x, H, 0], .1); } }
      break; }
    case 'pyramid': { B(trim, W * 1.1, .4, D * 1.1, 0, .2, 0); F(main, W, .02, .4, H, D, .02); plaque(1.2); break; }
    case 'dam': { const R = W * .62, a = Math.asin(Math.min(1, W / 2 / R)), t = D || H * .35, ring = [];   // a curved wall, convex upstream (−z)
      for (let i = 0; i <= 32; i++) { const q = -a + 2 * a * i / 32; ring.push([R * Math.sin(q), R * Math.cos(q) - R]); }
      for (let i = 32; i >= 0; i--) { const q = -a + 2 * a * i / 32; ring.push([(R - t) * Math.sin(q), (R - t) * Math.cos(q) - R]); }
      b.add(mesh(prism(ring, H, 0), main, 0, 0, 0, 4)); b.add(mesh(prism(ring.map(([x, n]) => [x, n]), .3, H), trim, 0, 0, 0, 4)); break; }
    case 'ruin': { const n = 26; for (let i = 0; i < n; i++) { if (rand() < .18) continue; const q = i / n * Math.PI * 2, h = H * (.35 + rand() * .65);
        const o = B(main, W * Math.PI / n * 1.02, h, Math.max(.8, H * .5), Math.sin(q) * W / 2, h / 2, Math.cos(q) * D / 2); o.rotation.y = q; } break; }
    case 'shelter': { const geo = new T.DodecahedronGeometry(1, 1);
      for (let i = 0; i < 9; i++) { const o = mesh(geo.clone(), main, (rand() - .5) * W * .8, H * (.3 + rand() * .4), (i < 3 ? .1 : rand() * .5) * D, 4);
        o.scale.set(W * (.2 + rand() * .2), H * (.25 + rand() * .2), D * (.25 + rand() * .2)); o.rotation.set(rand(), rand() * 6, rand() * .5); b.add(o); }
      const roof = mesh(geo.clone(), main, 0, H * .82, -D * .12, 4); roof.scale.set(W * .55, H * .16, D * .45); b.add(roof); break; }
    case 'laager': { const R = W / 2, n = s.wagons || 64, gate = .11, wheel = new T.CylinderGeometry(.75, .75, .2, 12).rotateZ(Math.PI / 2);   // wagons in a ring, the gate to the north
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + gate / 2 + (i + .5) * (Math.PI * 2 - gate) / n, len = Math.min(5, (Math.PI * 2 - gate) * R / n * .96);
        const g = new T.Group(); g.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.rotation.y = -a - Math.PI / 2; b.add(g);
        g.add(mesh(box(len, 1.2, 1.3), main, 0, 1.15, 0, 2)); const hood = mesh(new T.CylinderGeometry(.7, .7, len * .8, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), main, 0, 1.75, 0, 2); g.add(hood);
        for (const sx of [-1, 1]) for (const fz of [-1, 1]) { const w = mesh(wheel.clone(), main, sx * len * .3, .75, fz * .7, 2); w.rotation.y = Math.PI / 2; g.add(w); } }
      if (s.centre === 'cairn') { const geo = new T.DodecahedronGeometry(1, 0); for (let i = 0; i < 40; i++) { const t = rand(), a = rand() * 6.3, r = (1 - t) * 1.6;
        const o = mesh(geo.clone(), specMat('stone'), Math.cos(a) * r, t * 2.2, Math.sin(a) * r, 2); o.scale.setScalar(.25 + rand() * .25); b.add(o); } }
      break; }
    case 'tree': { C(specMat('wood'), W * .08, W * .05, H * .45, 0, H * .225, 0, 10); const geo = new T.IcosahedronGeometry(1, 1), leaf = specMat('leaf');
      for (let i = 0; i < 6; i++) { const o = mesh(geo.clone(), leaf, (rand() - .5) * W * .5, H * (.55 + rand() * .3), (rand() - .5) * D * .5, 3); o.scale.set(W * (.22 + rand() * .1), H * (.18 + rand() * .08), D * (.22 + rand() * .1)); b.add(o); }
      break; }
    case 'pit': { const depth = s.depth_below_m || H; b.add(mesh(new T.CylinderGeometry(W / 2, W / 2 * .35, depth, 48, 1, true), main, 0, -depth / 2, 0, 6));
      b.add(mesh(new T.RingGeometry(W / 2, W / 2 + 3, 48).rotateX(-Math.PI / 2), trim, 0, .05, 0, 4)); break; }
    default: { const p = plinth(W, D, H * .3); F(main, W * .8, W * .2, p, H, D * .8, D * .2); }
  }
  if (!['dam', 'ruin', 'shelter', 'bridge', 'cairn', 'tree', 'pit', 'laager', 'grave'].includes(s.type)) B(specMat(s.ground || 'paving'), Math.max(W, 2) + 3, .06, Math.max(D, 2) + 3, 0, .03, 0, site);
  root.rotation.y = -(s.facing_deg || 0) * Math.PI / 180;
  return root;
}

// ------------------------------------------------------------------ the map layer
function matrixFor(model) {
  const mc = maplibregl.MercatorCoordinate.fromLngLat([model.lng, model.lat], 0);
  const s = mc.meterInMercatorCoordinateUnits();
  return new T.Matrix4().makeTranslation(mc.x, mc.y, mc.z).scale(new T.Vector3(s, -s, s)).multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
}

function visibleModels() {
  if (!map) return [];
  const b = map.getBounds();
  const pad = 0.02;
  return MODELS.filter(m => (m.id === vegId || m.id === lighthouseId || map.getZoom() >= MIN_ZOOM) && (m.from == null || getTime() >= m.from) && (m.to == null || getTime() < m.to) && m.lng > b.getWest() - pad && m.lng < b.getEast() + pad && m.lat > b.getSouth() - pad && m.lat < b.getNorth() + pad);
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
        try { const group = model.build(model); const scene = new T.Scene(); scene.add(group); scene.add(this.lights.clone()); b = { scene, matrix: matrixFor(model), site: group.userData.site ?? null }; }
        catch (e) { console.warn('replica', model.id, e); b = { scene: null }; }
        built.set(model.id, b);
      }
      if (!b.scene) continue;
      let f = enlarge(model);
      let placement = b.matrix;
      if (model.id === lighthouseId) {
        const now = performance.now();
        riseStart ??= now;
        const u = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1,(now-riseStart)/760);
        if (u < 1) {
          f *= Math.max(.001,1 + 2.4*(u-1)**3 + 1.4*(u-1)**2);
          map.triggerRepaint();
        }
        // Rotate about the footing. Return to vertical at an oblique camera pitch.
        const tilt = Math.max(0,65-map.getPitch())*Math.PI/180;
        const bearing = map.getBearing()*Math.PI/180;
        placement = b.matrix.clone().multiply(new T.Matrix4().makeRotationY(bearing))
          .multiply(new T.Matrix4().makeRotationX(-tilt))
          .multiply(new T.Matrix4().makeRotationY(-bearing+.25));
      }
      if (model.id === vegId) {
        // Oblique projection on a flat atlas. Keep the footprint on the ground.
        const tilt = Math.max(0,1-map.getPitch()/48)*Math.min(1, Math.max(0,(f-1)/2));
        const bearing = map.getBearing()*Math.PI/180;
        placement=b.matrix.clone().multiply(new T.Matrix4().makeShear(0,0,.78*tilt*Math.sin(bearing),-.78*tilt*Math.cos(bearing),0,0));
      }
      if (b.site) b.site.visible = f < 2.5;          // the grounds (laager, terraces) only near true scale
      this.camera.projectionMatrix = mvp.clone().multiply(placement).multiply(new T.Matrix4().makeScale(f, f, f));
      if (model.id === vegId) b.inverse = this.camera.projectionMatrix.clone().invert();
      this.renderer.render(b.scene, this.camera);
    }
  },
};

function updateChip() {
  const vis = visibleModels();
  if (!chip) return;
  chip.hidden = !vis.length;
  if (!vis.length) { if (pop) pop.hidden = true; chip.querySelector('.rc-how').setAttribute('aria-expanded','false'); return; }
  const names = vis.map(m => { const f = enlarge(m); return (lang === 'af' ? m.title_af : m.title) + (f > 1.3 ? ` (×${Math.round(f)})` : ''); }).join(' · ');
  chip.querySelector('.rc-names').textContent = names;
  if (pop && !pop.hidden) renderPop(vis);
}
function renderPop(vis = visibleModels()) {
  const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const restoreCloseFocus = pop.contains(document.activeElement);
  pop.innerHTML = `<div class="rc-heading">${infoClose(lang)}<h4>${esc(tt('replica.how', 'How these replicas are made'))}</h4></div><p class="rc-note">${esc(tt('replica.note', 'Illustrations built from published measurements and, where available, real outlines from OpenStreetMap. Details are simplified; statues are stand-in figures, not portraits.'))}</p>` +
    vis.map(m => `<div class="rc-model"><b>${esc(lang === 'af' ? m.title_af : m.title)}</b><ul>${m.facts.map(f => `<li>${esc(lang === 'af' ? f[1] : f[0])} <a href="${esc(f[2])}" target="_blank" rel="noopener">${esc(tt('replica.source', 'source'))}</a></li>`).join('')}</ul></div>`).join('') +
    `<p class="rc-osm">${esc(tt('replica.osm', 'Outlines © OpenStreetMap contributors (ODbL)'))}</p>`;
  if (restoreCloseFocus) pop.querySelector('.atlas-info-close').focus({preventScroll:true});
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
export function initReplicas(m, stage, { t, getLang, getT } = {}) {
  if (getT) getTime = getT;
  map = m; if (t) tt = t; lang = getLang?.() ?? 'en';
  chip = document.createElement('div');
  chip.className = 'replica-chip'; chip.hidden = true;
  chip.innerHTML = `<span class="rc-badge">3D</span> <span class="rc-label"></span> <span class="rc-names"></span> <button type="button" class="rc-how" aria-expanded="false"></button>`;
  pop = document.createElement('div'); pop.className = 'replica-pop'; pop.hidden = true;
  stage.append(chip, pop);
  const how = chip.querySelector('.rc-how');
  const dismiss = () => {
    pop.hidden = true;
    how.setAttribute('aria-expanded', 'false');
    how.focus({ preventScroll: true });
  };
  pop.addEventListener('click', e => {
    if (!e.target.closest('.atlas-info-close')) return;
    e.stopPropagation();
    dismiss();
  });
  stage.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !pop.hidden && (pop.contains(e.target) || e.target === how)) {
      e.stopPropagation();
      dismiss();
    }
  });
  const relabel = () => { chip.querySelector('.rc-label').textContent = tt('replica.label', 'Replica (illustration):'); chip.querySelector('.rc-how').textContent = tt('replica.how_short', 'How it\'s made'); };
  relabel();
  chip.querySelector('.rc-how').addEventListener('click', () => { pop.hidden = !pop.hidden; chip.querySelector('.rc-how').setAttribute('aria-expanded', String(!pop.hidden)); if (!pop.hidden) { renderPop(); pop.scrollTop = 0; pop.querySelector(".atlas-info-close").focus({preventScroll:true}); } });
  const tick = () => { if (getTime() < 1919) riseStart = null; ensure(); updateChip(); };
  loadSpecs();
  map.on('moveend', tick); map.on('zoomend', tick);
  tick();
  return { relabel: (l) => { lang = l; relabel(); updateChip(); }, refresh: () => { tick(); map.triggerRepaint(); } };
}

/** The replica (if any) for a site record, so the record's card can offer "View in 3D". */
// Ray in model metres, using the same projection as the rendered frame.
export function vegkopAt(point) {
  const b=built.get(vegId);
  if (!b?.inverse || !visibleModels().some(m=>m.id===vegId)) return null;
  const canvas=map.getCanvas();
  const project=z=>new T.Vector3(2*point.x/canvas.clientWidth-1,1-2*point.y/canvas.clientHeight,z).applyMatrix4(b.inverse);
  const origin=project(-1),dir=project(0).sub(origin).normalize();
  return new T.Raycaster(origin,dir).intersectObject(b.scene,true).length ? vegId : null;
}
export function replicaFor(id) { return MODELS.find(m => m.id === id) ?? null; }

/** Fly to a replica with a good oblique view. */
export function viewReplica(id) {
  const m = replicaFor(id); if (!m || !map) return;
  const zoom = m.radius > 250 ? 15.6 : m.radius > 150 ? 16.4 : m.radius > 80 ? 17 : 17.8;
  map.flyTo({ center: [m.lng, m.lat], zoom, pitch: 58, bearing: -20, duration: 2200, essential: true });
}


function buildSlagtersnek({viewer=false}={}) {
 const root=new T.Group(),building=new T.Group(),site=new T.Group(),inside=new T.Group(),beam=new T.Group();
 root.add(building,site,inside,beam);root.userData.site=site;
 const rand=rng(1916), mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.9,...extra});
 const grain=(key,base,colors)=>canvasTex(key,512,(g,S)=>speckle(g,S,base,colors,42000,.5,2.4,1916));
 const rough=mat('#e2d4b6',{map:grain('sn-rough','#bdb09a',['#9c907c','#d6cbb4','#b4a68c'])});
 const pale=mat('#eeeae0',{map:grain('sn-pale','#c5c0b5',['#8a887e','#e9e3d9','#a9a59c'])});
 const grey=mat('#c5c8cd',{map:grain('sn-grey','#93979c',['#555a60','#d5d9da','#777a80']),roughness:.55});
 const black=mat('#777c84',{map:grain('sn-black','#252a30',['#555960','#11161b','#777b80']),roughness:.38});
 const iron=mat('#8d8b80',{metalness:.45}),rust=mat('#59493b',{metalness:.25});
 function B(g,ma,w,h,d,x,y,z){const o=mesh(box(w,h,d),ma,x,y,z,2);g.add(o);return o;}
 function rod(g,ma,a,b,r=.016){const A=new T.Vector3(...a),C=new T.Vector3(...b),d=C.clone().sub(A);const o=new T.Mesh(new T.CylinderGeometry(r,r,d.length(),8),ma);o.position.copy(A).add(C).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());g.add(o);}
 function frustum(g,ma,b,t,h,y){const geo=new T.CylinderGeometry(t/Math.SQRT2,b/Math.SQRT2,h,4,1);geo.rotateY(Math.PI/4);g.add(mesh(geo,ma,0,y+h/2,0,2));}
 // Ratios from supplied photographs; absolute scale is an estimate.
 let y=0;
 for(const [w,h] of [[2.30,.27],[1.98,.32],[1.61,.30]]){
   B(building,rough,w,h,w,0,y+h/2,0);
   // Shallow irregular rock-face facets, without disturbing dressed edges.
   for(let side=0;side<4;side++){const q=new T.Group();q.rotation.y=side*Math.PI/2;building.add(q);for(let i=0;i<22;i++){const o=new T.Mesh(new T.IcosahedronGeometry(1,0),rough);o.scale.set(.055+rand()*.10,.035+rand()*.045,.012+rand()*.025);o.position.set((rand()-.5)*(w-.12),y+.06+rand()*(h-.12),w/2-.005);o.rotation.z=rand()*3;q.add(o);}}
   y+=h;
 }
 for(const [w,h] of [[1.30,.30],[1.12,.30]]){B(building,pale,w,h,w,0,y+h/2,0);y+=h;}
 const plinthY=y;B(building,black,.94,.49,.94,0,y+.245,0);y+=.49;
 const shaftY=y;B(building,black,.72,1.12,.72,0,y+.56,0);y+=1.12;
 frustum(building,pale,.74,.91,.075,y);y+=.075;
 B(building,grey,.91,.12,.91,0,y+.06,0);y+=.12;
 frustum(building,grey,.91,.61,.14,y);y+=.14;
 B(building,pale,.61,.045,.61,0,y+.0225,0);y+=.045;
 frustum(building,grey,.48,.29,1.73,y);y+=1.73;frustum(building,grey,.29,0,.14,y);
 // Inscription transcribed from the supplied close-up, on the front only.
 function inscription(key,lines,w,h,z,cy){
   const c=document.createElement('canvas');c.width=1024;c.height=1024;const ctx=c.getContext('2d');ctx.clearRect(0,0,1024,1024);ctx.fillStyle='#d5d4cc';ctx.textAlign='center';ctx.textBaseline='middle';
   const gap=880/lines.length;
   lines.forEach((line,i)=>{ctx.font=''+Math.min(66,gap*.80)+'px serif';ctx.fillText(line,512,72+gap*(i+.5),950);});
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
   const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:t,transparent:true,depthWrite:false,roughness:.65}));o.position.set(0,cy,z);building.add(o);
 }
 inscription('sn-shaft',['TER GEDAGTENIS','AAN','FREDERICK BEZUIDENHOUT','GESNEUWEL TE','BAVIAANSRIVIER 10.10.1815','JAN BEZUIDENHOUT','GESNEUWEL 29.11.1815','EN','HENDRIK PRINSLOO 32 JAAR','STEPHANUS BOTHMA 42','ABRAHAM C. BOTHMA 28','CORNELIS FABER 59','THEUNIS DE KLERK 29'],.68,1.06,.362,shaftY+.56);
 // Lettered stone and fence sign require one full image, independent of world-scale stone UVs.
 const silver=mat('#c5c9cc',{metalness:.23,roughness:.42});
 function plaque(parent,key,w,h,x,y,z,lines,serif){
   const texture=canvasTex(key,1536,(g,S)=>{
     const H=Math.round(S*h/w);
     g.canvas.height=H;
     const noise=rng(1816);
     g.fillStyle=serif?'#191a20':'#161215';g.fillRect(0,0,S,H);
     for(let i=0;i<85000;i++){
       g.fillStyle=noise()<.5?'rgba(224,223,219,.11)':'rgba(0,0,0,.28)';
       g.fillRect(noise()*S,noise()*H,1+noise()*3,1+noise()*3);
     }
     g.font=serif?'bold 160px Georgia, "Times New Roman", serif':'120px "Arial Narrow", Arial, "DejaVu Sans", sans-serif';
     g.textAlign='left';g.textBaseline='alphabetic';
     for(const [line,centre,width,height] of lines){
       const glyphs=Array.from(line),gap=serif?7:4;
       const advance=glyphs.map(ch=>g.measureText(ch).width);
       const total=advance.reduce((a,b)=>a+b,0)+gap*(glyphs.length-1);
       const cap=g.measureText('H').actualBoundingBoxAscent || (serif?110:84);
       g.save();g.translate(S*(1-width)/2,H*(centre+height/2));
       g.scale(S*width/total,H*height/cap);
       for(let i=0;i<glyphs.length;i++){
         g.fillStyle='#060609';g.fillText(glyphs[i],2,3);
         // Neutral glyph mask inherits the frame’s silver colour and lighting.
         g.fillStyle='rgb(255,255,255)';g.fillText(glyphs[i],0,0);
         g.translate(advance[i]+gap,0);
       }
       g.restore();
     }
   });
   texture.wrapS=texture.wrapT=T.ClampToEdgeWrapping;
   const finish=silver.clone(); finish.map=texture;
   const face=new T.Mesh(new T.PlaneGeometry(w,h),finish);
   face.name=key;face.position.set(x,y,z);parent.add(face);
 }
 plaque(building,'sn-base',.938,.488,0,plinthY+.245,.471,[
   ['ALHIER GERIG OP 9 MAART 1816.',.20,.94,.122],
   ['IN VERBAND MET DIE',.47,.59,.109],
   ['SLAGTERSNEK — GESKIEDENIS',.735,.92,.115]
 ],false);
 const earth=mat('#b7aa7c',{map:grain('sn-veld','#b3a578',['#877c53','#d0bd87','#9b9b68'])});
 B(site,earth,12,.08,10,0,-.04,0);
 function fence(a,b){const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),N=Math.ceil(len/.22);for(let i=0;i<=N;i++){let t=i/N,x=a[0]+dx*t,z=a[1]+dz*t;rod(site,i%5===0?rust:iron,[x,.04,z],[x,1.02,z],i%5===0?.022:.010);}for(const y of [.22,.79])rod(site,iron,[a[0],y,a[1]],[b[0],y,b[1]],.012);}
 fence([-5,-4],[5,-4]);fence([-5,-4],[-5,4]);fence([5,-4],[5,4]);fence([-5,4],[-2,4]);fence([-.95,4],[5,4]);fence([-2,4],[-2.65,3.18]);
 for(const x of [-2,-.95])rod(site,rust,[x,0,4],[x,1.17,4],.03);

 // Scale the complete assembly about the hooks on the existing upper fence rail.
 const signGroup=new T.Group();
 signGroup.name='sn-fence-sign';
 signGroup.scale.setScalar(.57);
 signGroup.position.set(1.2,.79,4);
 site.add(signGroup);
 const sx=0,sy=-.415;
 B(signGroup,silver,1.43,.74,.048,sx,sy,.05);
 for(const side of [-1,1]){
   B(signGroup,silver,1.43,.085,.025,sx,sy+side*.3275,.082);
   B(signGroup,silver,.09,.57,.025,sx+side*.67,sy,.082);
   B(signGroup,silver,.075,.09,.018,sx+side*.414,-.016,.048);
   B(signGroup,silver,.075,.016,.105,sx+side*.414,.031,.012);
   B(signGroup,silver,.075,.085,.016,sx+side*.414,-.012,-.031);
 }
 plaque(signGroup,'sn-sign',1.25,.57,sx,sy,.076,[
   ['SLAGTERSNEK',.26,.865,.201],['MONUMENT',.734,.735,.20]
 ],true);
 // Sparse grass tufts, instanced to keep the map lightweight.
 if(viewer){const geo=new T.ConeGeometry(.023,.26,3);const grass=new T.InstancedMesh(geo,mat('#a39b66'),380),o=new T.Object3D();for(let i=0;i<380;i++){let x=(rand()-.5)*11.5,z=(rand()-.5)*9.5;if(Math.abs(x)<1.3&&Math.abs(z)<1.3)x+=2.8;o.position.set(x,.09,z);o.rotation.set((rand()-.5)*.4,rand()*6,(rand()-.5)*.5);o.scale.set(.5+rand(),.45+rand(),.5+rand());o.updateMatrix();grass.setMatrixAt(i,o.matrix);}site.add(grass);}
 inside.visible=false;beam.visible=false;
 return viewer?{group:root,parts:{building,site,inside,beam}}:root;
}
