// The "game board" look (owner's direction, 3 Dec 2026): South Africa, Lesotho and Eswatini
// as a raised, textured slab. Everything here is generated in code (plan D11): the biome
// texture, the trees, the pins. No image files.

export const BOARD_BBOX = [16.2, -35.1, 33.1, -21.9]; // W, S, E, N of the texture

// Biomes of South Africa, Lesotho and Eswatini (after SANBI's Vegetation Map, Mucina &
// Rutherford), approximated by anchor points until the owner supplies the SANBI biome layer.
// Colours are for a summer-green game board; `veg` drives tree density, `tree` the tree kind.
export const BIOMES = {
  desert: { colour: '#dcb173', veg: 0.02, tree: 'shrub' },
  'succulent-karoo': { colour: '#c99d6b', veg: 0.08, tree: 'shrub' },
  'nama-karoo': { colour: '#c9a568', veg: 0.1, tree: 'shrub' },
  fynbos: { colour: '#8e9a5c', veg: 0.35, tree: 'shrub' },
  'albany-thicket': { colour: '#5f7f3b', veg: 0.65, tree: 'tree-round' },
  grassland: { colour: '#a8b75d', veg: 0.12, tree: 'tree-round' },
  'savanna-arid': { colour: '#c2ac63', veg: 0.35, tree: 'tree-acacia' },
  savanna: { colour: '#93a54a', veg: 0.6, tree: 'tree-acacia' },
  'coastal-belt': { colour: '#4f9b3a', veg: 0.8, tree: 'tree-round' },
  forest: { colour: '#2f6f2c', veg: 1.0, tree: 'tree-round' },
};
// [lng, lat, biome, sigma in degrees]
const ANCHORS = [
  [16.9, -28.6, 'desert', 0.9], [18.3, -28.8, 'desert', 0.8],
  [17.4, -29.9, 'succulent-karoo', 1.0], [18.0, -31.0, 'succulent-karoo', 0.9], [18.6, -32.0, 'succulent-karoo', 0.7],
  [19.9, -31.7, 'succulent-karoo', 0.8], [21.4, -33.5, 'succulent-karoo', 0.45], [20.6, -33.55, 'succulent-karoo', 0.4],
  [20.3, -30.3, 'nama-karoo', 1.2], [21.9, -31.3, 'nama-karoo', 1.2], [23.1, -32.3, 'nama-karoo', 1.1], [24.6, -31.5, 'nama-karoo', 1.1],
  [22.6, -29.6, 'nama-karoo', 1.2], [25.6, -30.9, 'nama-karoo', 0.8],
  [18.5, -33.95, 'fynbos', 0.5], [19.4, -34.2, 'fynbos', 0.5], [19.2, -33.3, 'fynbos', 0.5], [19.0, -32.4, 'fynbos', 0.45],
  [21.0, -34.1, 'fynbos', 0.45], [22.4, -33.9, 'fynbos', 0.4], [24.0, -33.95, 'fynbos', 0.4], [25.4, -33.85, 'fynbos', 0.35],
  [23.05, -33.95, 'forest', 0.25], [27.4, -32.6, 'forest', 0.25],
  [25.8, -33.3, 'albany-thicket', 0.45], [26.6, -33.15, 'albany-thicket', 0.45], [24.6, -33.45, 'albany-thicket', 0.35], [27.6, -32.95, 'albany-thicket', 0.35],
  [28.6, -32.4, 'coastal-belt', 0.45], [30.2, -30.7, 'coastal-belt', 0.5], [31.3, -29.3, 'coastal-belt', 0.5], [32.2, -28.0, 'coastal-belt', 0.5], [32.6, -26.9, 'coastal-belt', 0.45],
  [26.6, -28.4, 'grassland', 1.1], [28.0, -26.4, 'grassland', 0.9], [29.8, -26.4, 'grassland', 0.8], [28.4, -29.6, 'grassland', 0.9],
  [29.6, -29.5, 'grassland', 0.7], [27.4, -31.3, 'grassland', 0.9], [26.2, -30.6, 'grassland', 0.8], [30.4, -27.6, 'grassland', 0.6],
  [21.5, -26.6, 'savanna-arid', 1.3], [23.5, -27.4, 'savanna-arid', 1.1], [24.4, -29.2, 'savanna-arid', 0.7],
  [25.5, -25.6, 'savanna', 1.0], [27.8, -24.2, 'savanna', 0.9], [29.5, -23.3, 'savanna', 1.0], [31.3, -24.2, 'savanna', 0.8],
  [31.0, -28.2, 'savanna', 0.45], [31.6, -26.9, 'savanna', 0.5],
];

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BIOME_IDS = Object.keys(BIOMES);
const ANCH = ANCHORS.map(([x, y, biome, sig]) => ({ x, y, sig2: 2 * sig * sig, c: hex(BIOMES[biome].colour), v: BIOMES[biome].veg, bi: BIOME_IDS.indexOf(biome) }));

function mercX(lng) { return (lng + 180) / 360; }
function mercY(lat) { const s = Math.sin((lat * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); }
function invMercY(y) { return (360 / Math.PI) * Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) - 90; }

/** Smoothly interpolated biome colour and vegetation, and the dominant biome, at a point. */
export function biomeAt(lng, lat) {
  let sw = 0, r = 0, g = 0, b = 0, v = 0, best = 0, bi = 0;
  for (const a of ANCH) {
    const w = Math.exp(-((a.x - lng) ** 2 + (a.y - lat) ** 2) / a.sig2) + 1e-12;
    sw += w; r += w * a.c[0]; g += w * a.c[1]; b += w * a.c[2]; v += w * a.v;
    if (w > best) { best = w; bi = a.bi; }
  }
  return { r: r / sw, g: g / sw, b: b / sw, veg: v / sw, biome: BIOME_IDS[bi] };
}

// Small seeded PRNG so the board looks the same on every visit.
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function valueNoise(w, h, cell, rand) {
  const gw = Math.ceil(w / cell) + 2, gh = Math.ceil(h / cell) + 2;
  const grid = new Float32Array(gw * gh);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const gy = y / cell, iy = Math.floor(gy); let fy = gy - iy; fy = fy * fy * (3 - 2 * fy);
    for (let x = 0; x < w; x++) {
      const gx = x / cell, ix = Math.floor(gx); let fx = gx - ix; fx = fx * fx * (3 - 2 * fx);
      const a = grid[iy * gw + ix], b = grid[iy * gw + ix + 1], c = grid[(iy + 1) * gw + ix], d = grid[(iy + 1) * gw + ix + 1];
      out[y * w + x] = (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
    }
  }
  return out;
}

function tracePolygons(ctx, geom, toPx) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  for (const poly of polys) for (const ring of poly) {
    ring.forEach(([lng, lat], i) => { const [px, py] = toPx(lng, lat); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
    ctx.closePath();
  }
}
function geometriesOf(fc) {
  if (fc.type === 'FeatureCollection') return fc.features.map(f => f.geometry);
  if (fc.type === 'GeometryCollection') return fc.geometries;
  return [fc.geometry ?? fc];
}

/** Nearest biome to an RGB colour (used to read biome ids back from a painted canvas). */
const BIOME_RGB = BIOME_IDS.map(id => hex(BIOMES[id].colour));
function nearestBiome(r, g, b) {
  let best = 0, bd = Infinity;
  BIOME_RGB.forEach(([R, G, B], i) => { const d = (R - r) ** 2 + (G - g) ** 2 + (B - b) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
}
function paintBiomes(ctx, biomes, toPx, blur = 0) {
  ctx.save();
  if (blur && 'filter' in ctx) ctx.filter = `blur(${blur}px)`;
  for (const f of biomes.features) {
    const b = BIOMES[f.properties.biome];
    if (!b) continue;
    ctx.beginPath(); tracePolygons(ctx, f.geometry, toPx);
    ctx.fillStyle = b.colour; ctx.fill('evenodd');
  }
  ctx.restore();
}

/**
 * Paint the board's top surface. With `biomes` (geo/biomes.geojson: real boundaries), the colours
 * follow them; without it, they come from the anchor points above. Returns a blob URL for a
 * MapLibre image source, its corner coordinates, and a sampler for decorations.
 */
export async function makeBoardTexture(board, biomes = null, width = 2048) {
  const [W, S, E, N] = BOARD_BBOX;
  const x0 = mercX(W), x1 = mercX(E), y0 = mercY(N), y1 = mercY(S);
  const height = Math.round(width * (y1 - y0) / (x1 - x0));
  const toPx = (lng, lat) => [((mercX(lng) - x0) / (x1 - x0)) * width, ((mercY(lat) - y0) / (y1 - y0)) * height];
  const rand = rng(1652);

  // 1. biome field: a coarse grid of biome ids and vegetation, and the colours at full size
  const cw = biomes ? 320 : 160, ch = Math.round(cw * height / width);
  const coarse = document.createElement('canvas'); coarse.width = cw; coarse.height = ch;
  const cctx = coarse.getContext('2d', { willReadFrequently: true });
  const veg = new Float32Array(cw * ch);
  const dom = new Uint8Array(cw * ch);
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (biomes?.features?.length) {
    const toCoarse = (lng, lat) => { const [px, py] = toPx(lng, lat); return [px * cw / width, py * ch / height]; };
    cctx.fillStyle = BIOMES.grassland.colour; cctx.fillRect(0, 0, cw, ch);
    paintBiomes(cctx, biomes, toCoarse);
    const cd = cctx.getImageData(0, 0, cw, ch).data;
    for (let p = 0; p < cw * ch; p++) { const bi = nearestBiome(cd[p * 4], cd[p * 4 + 1], cd[p * 4 + 2]); dom[p] = bi; veg[p] = BIOMES[BIOME_IDS[bi]].veg; }
    ctx.fillStyle = BIOMES.grassland.colour; ctx.fillRect(0, 0, width, height);
    paintBiomes(ctx, biomes, toPx, Math.round(width / 300)); // soft edges between biomes
  } else {
    const cimg = cctx.createImageData(cw, ch);
    for (let j = 0; j < ch; j++) {
      const lat = invMercY(y0 + ((j + 0.5) / ch) * (y1 - y0));
      for (let i = 0; i < cw; i++) {
        const lng = W + ((i + 0.5) / cw) * (E - W);
        const b = biomeAt(lng, lat);
        const k = (j * cw + i) * 4;
        cimg.data[k] = b.r; cimg.data[k + 1] = b.g; cimg.data[k + 2] = b.b; cimg.data[k + 3] = 255;
        veg[j * cw + i] = b.veg;
        dom[j * cw + i] = BIOME_IDS.indexOf(b.biome);
      }
    }
    cctx.putImageData(cimg, 0, 0);
    ctx.drawImage(coarse, 0, 0, width, height);
  }

  // 2. texture: patches, grain and grass speckle
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  const n1 = valueNoise(width, height, 96, rand), n2 = valueNoise(width, height, 22, rand), n3 = valueNoise(width, height, 5, rand);
  for (let p = 0, k = 0; p < width * height; p++, k += 4) {
    const v = veg[Math.min(ch - 1, Math.floor((Math.floor(p / width) / height) * ch)) * cw + Math.min(cw - 1, Math.floor(((p % width) / width) * cw))];
    const patch = (n1[p] - 0.5) * 0.22 + (n2[p] - 0.5) * 0.14 + (n3[p] - 0.5) * 0.10 + (rand() - 0.5) * 0.06;
    let r = d[k], g = d[k + 1], b = d[k + 2];
    // greener areas get darker grass flecks, drier areas lighter sand ripples
    const lift = 1 + patch;
    r *= lift; g *= lift * (1 + v * 0.04 * Math.sign(patch)); b *= lift;
    if (n3[p] > 0.78 && v > 0.4) { r *= 0.82; g *= 0.9; b *= 0.78; }
    d[k] = r; d[k + 1] = g; d[k + 2] = b;
  }
  ctx.putImageData(img, 0, 0);

  // 3. cut to the board's shape, with a sunlit rim
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  for (const g of geometriesOf(board)) tracePolygons(ctx, g, toPx);
  ctx.fill('evenodd');
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255, 244, 205, 0.55)'; ctx.stroke();

  const mask = ctx.getImageData(0, 0, width, height).data;
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  const url = URL.createObjectURL(blob);

  /** { veg 0..1, biome } at a lng/lat, or null outside the board */
  const sample = (lng, lat) => {
    const [px, py] = toPx(lng, lat);
    const xi = Math.floor(px), yi = Math.floor(py);
    if (xi < 0 || yi < 0 || xi >= width || yi >= height || mask[(yi * width + xi) * 4 + 3] < 200) return null;
    const c = Math.min(ch - 1, Math.floor((yi / height) * ch)) * cw + Math.min(cw - 1, Math.floor((xi / width) * cw));
    return { veg: veg[c], biome: BIOME_IDS[dom[c]] };
  };
  return { url, coordinates: [[W, N], [E, N], [E, S], [W, S]], sample };
}

/** Decorative trees and shrubs, denser where the land is greener (seeded, so stable). */
export function scatterTrees(sample, count = 1400) {
  const [W, S, E, N] = BOARD_BBOX;
  const rand = rng(1838);
  const features = [];
  for (let i = 0; i < count; i++) {
    const lng = W + rand() * (E - W), lat = S + rand() * (N - S);
    const here = sample(lng, lat);
    if (!here) continue;
    if (rand() > 0.04 + here.veg ** 1.3 * 0.6) continue;
    const kind = BIOMES[here.biome].tree;
    features.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { kind, s: 0.75 + rand() * 0.5 } });
  }
  return { type: 'FeatureCollection', features };
}

// ---------------------------------------------------------------- icons
function canvasIcon(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  return { width: w, height: h, data: new Uint8Array(g.getImageData(0, 0, w, h).data.buffer) };
}
function shade(hexc, f) {
  const [r, g, b] = hex(hexc);
  const m = (v) => Math.max(0, Math.min(255, Math.round(f >= 0 ? v + (255 - v) * f : v * (1 + f))));
  return `rgb(${m(r)},${m(g)},${m(b)})`;
}

/** Trees: a rounded crown, a flat-topped acacia and a low shrub, with a soft ground shadow. */
export function addDecorIcons(map) {
  const shadow = (g, cx, cy, rx, ry) => { g.fillStyle = 'rgba(40,30,10,0.22)'; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  map.addImage('tree-round', canvasIcon(36, 40, (g) => {
    shadow(g, 21, 35, 11, 4);
    g.fillStyle = '#5b3d1e'; g.fillRect(16, 22, 4, 13);
    const grad = g.createRadialGradient(14, 11, 2, 18, 16, 14); grad.addColorStop(0, '#7cc24f'); grad.addColorStop(1, '#2f6f22');
    g.fillStyle = grad; g.beginPath(); g.arc(18, 16, 12, 0, Math.PI * 2); g.fill();
  }), { pixelRatio: 2 });
  map.addImage('tree-acacia', canvasIcon(44, 36, (g) => {
    shadow(g, 25, 31, 14, 3.5);
    g.strokeStyle = '#5b3d1e'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(22, 31); g.lineTo(22, 16); g.moveTo(22, 20); g.lineTo(15, 14); g.moveTo(22, 19); g.lineTo(29, 13); g.stroke();
    const grad = g.createLinearGradient(0, 6, 0, 16); grad.addColorStop(0, '#86b84f'); grad.addColorStop(1, '#3f7a28');
    g.fillStyle = grad; g.beginPath(); g.ellipse(22, 11, 18, 6, 0, 0, Math.PI * 2); g.fill();
  }), { pixelRatio: 2 });
  map.addImage('shrub', canvasIcon(24, 18, (g) => {
    shadow(g, 13, 14, 8, 2.5);
    g.fillStyle = '#7d8a3c'; g.beginPath(); g.arc(9, 10, 5, 0, Math.PI * 2); g.arc(15, 9, 5.5, 0, Math.PI * 2); g.fill();
  }), { pixelRatio: 2 });
}

/** Teardrop pins (one per category colour), landmark pins and person tokens. */
export function addPinIcons(map, colours, ink, paper, icons = {}) {
  const pin = (fill, glyph) => canvasIcon(44, 58, (g) => {
    g.fillStyle = 'rgba(30,20,5,0.25)'; g.beginPath(); g.ellipse(22, 54, 8, 3, 0, 0, Math.PI * 2); g.fill();
    const grad = g.createLinearGradient(6, 4, 38, 40); grad.addColorStop(0, shade(fill, 0.35)); grad.addColorStop(1, shade(fill, -0.25));
    g.beginPath(); g.moveTo(22, 54); g.bezierCurveTo(16, 42, 5, 34, 5, 21); g.arc(22, 21, 17, Math.PI, 0); g.bezierCurveTo(39, 34, 28, 42, 22, 54); g.closePath();
    g.fillStyle = grad; g.fill(); g.lineWidth = 2.6; g.strokeStyle = 'rgba(255,232,170,0.95)'; g.stroke();
    g.lineWidth = 1; g.strokeStyle = 'rgba(40,25,5,0.55)'; g.stroke();
    g.fillStyle = 'rgba(255,250,236,0.97)'; g.beginPath(); g.arc(22, 21, 10.5, 0, Math.PI * 2); g.fill();
    glyph(g);
  });
  const dot = (fill) => (g) => { g.fillStyle = shade(fill, -0.1); g.beginPath(); g.arc(22, 21, 5, 0, Math.PI * 2); g.fill(); };
  const monument = (color, broken) => (g) => {
    g.fillStyle = color;
    g.beginPath(); g.moveTo(22, 12); g.lineTo(24.5, 15); g.lineTo(25.3, 25); g.lineTo(18.7, 25); g.lineTo(19.5, 15); g.closePath(); g.fill();
    g.fillRect(16, 25, 12, 3.5);
    if (broken) { g.clearRect(18, 16, 9, 2); }
  };
  // category emblem inside the pin's white disc (falls back to a dot)
  const emblem = (fill, path) => (g) => {
    if (!path || typeof Path2D === 'undefined') { dot(fill)(g); return; }
    g.save(); g.translate(22 - 7.5, 21 - 7.5); g.scale(15 / 24, 15 / 24);
    g.fillStyle = shade(fill, -0.25); g.fill(new Path2D(path)); g.restore();
  };
  for (const [id, c] of Object.entries(colours)) map.addImage(`pin-${id}`, pin(c, emblem(c, icons[id])), { pixelRatio: 2 });
  map.addImage('pin-site', pin('#7a5634', monument(ink)), { pixelRatio: 2 });
  map.addImage('pin-site-scaffold', pin('#a08a6a', (g) => {
    g.strokeStyle = ink; g.lineWidth = 1.4;
    for (let x = 17; x <= 27; x += 3.4) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x, 28); g.stroke(); }
    for (let y = 16; y <= 27; y += 3.6) { g.beginPath(); g.moveTo(15, y); g.lineTo(29, y); g.stroke(); }
  }), { pixelRatio: 2 });
  map.addImage('pin-site-ruin', pin('#9c958a', monument('#7f776b', true)), { pixelRatio: 2 });
  map.addImage('person', canvasIcon(44, 44, (g) => {
    g.fillStyle = 'rgba(30,20,5,0.25)'; g.beginPath(); g.ellipse(23, 40, 10, 3, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(22, 21, 17, 0, Math.PI * 2); g.fillStyle = paper; g.fill(); g.lineWidth = 3.5; g.strokeStyle = '#b8862b'; g.stroke();
    g.fillStyle = ink; g.beginPath(); g.arc(22, 16.5, 5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(22, 31, 9.5, 7, 0, Math.PI, 0); g.fill();
  }), { pixelRatio: 2 });
}

/** Town and city markers: a ringed square for capitals, a filled dot for cities, a small dot for towns. */
export function addPlaceIcons(map) {
  map.addImage('place-capital', canvasIcon(26, 26, (g) => {
    g.fillStyle = 'rgba(250,244,228,0.95)'; g.fillRect(3, 3, 20, 20);
    g.strokeStyle = '#2b2112'; g.lineWidth = 2.6; g.strokeRect(4.5, 4.5, 17, 17);
    g.fillStyle = '#2b2112'; g.beginPath(); g.arc(13, 13, 4.2, 0, Math.PI * 2); g.fill();
  }), { pixelRatio: 2 });
  map.addImage('place-city', canvasIcon(22, 22, (g) => {
    g.fillStyle = 'rgba(250,244,228,0.95)'; g.beginPath(); g.arc(11, 11, 9.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3d3220'; g.beginPath(); g.arc(11, 11, 6.5, 0, Math.PI * 2); g.fill();
  }), { pixelRatio: 2 });
  map.addImage('place-town', canvasIcon(16, 16, (g) => {
    g.fillStyle = 'rgba(250,244,228,0.95)'; g.beginPath(); g.arc(8, 8, 7, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3d3220'; g.lineWidth = 2; g.beginPath(); g.arc(8, 8, 4.2, 0, Math.PI * 2); g.stroke();
  }), { pixelRatio: 2 });
}
