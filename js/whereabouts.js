// Where a place is, in words a modern map reader can use (owner, 10 Dec 2026): the nearest town today and its
// name at the time, how far and in which direction, the nearest river and mountains, and the kind of country.
// Worked out from the atlas's own map layers (towns, rivers, mountain ranges and peaks, biomes), not from a source,
// and the card says so.
let towns = [], rivers = [], ranges = [], peaks = [], biomes = [], provinces = [];

/** @param {object} geo  the layers main.js loads: places, rivers, mountains, biomes */
export function initWhereabouts(geo) {
  towns = (geo.places?.features ?? []).filter(f => f.geometry?.type === 'Point');
  rivers = (geo.rivers?.features ?? []).filter(f => f.properties?.name_en);
  ranges = (geo.mountains?.features ?? []).filter(f => f.properties?.kind === 'range');
  peaks = (geo.mountains?.features ?? []).filter(f => f.geometry?.type === 'Point');
  biomes = geo.biomes?.features ?? [];
  provinces = geo.provinces?.features ?? [];
}

const RAD = Math.PI / 180;
/** Distance in km between two [lng, lat] points (equirectangular; good to a few per cent at these distances). */
function km([x1, y1], [x2, y2]) {
  const dx = (x2 - x1) * Math.cos(((y1 + y2) / 2) * RAD) * 111.32, dy = (y2 - y1) * 110.57;
  return Math.hypot(dx, dy);
}
const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Compass direction of b as seen from a. */
function bearing([x1, y1], [x2, y2]) {
  const a = Math.atan2((x2 - x1) * Math.cos(y1 * RAD), y2 - y1) / RAD;
  return DIRS[Math.round(((a + 360) % 360) / 45) % 8];
}
function nearestOnLines(geom, p) {
  let best = Infinity;
  const lines = geom.type === 'LineString' ? [geom.coordinates] : geom.type === 'MultiLineString' ? geom.coordinates : [];
  for (const line of lines) for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i];
    const c = Math.cos(p[1] * RAD), vx = (bx - ax) * c, vy = by - ay, wx = (p[0] - ax) * c, wy = p[1] - ay;
    const tt = Math.max(0, Math.min(1, (vx * wx + vy * wy) / ((vx * vx + vy * vy) || 1)));
    best = Math.min(best, km(p, [ax + (bx - ax) * tt, ay + (by - ay) * tt]));
  }
  return best;
}
function inPoly(geom, [x, y]) {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  const ring = (r) => { let ins = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins; } return ins; };
  return polys.some(p => ring(p[0]) && !p.slice(1).some(ring));
}
/** A town's name in a given year (from its rename history), and its name today. */
function namesOf(props, year, af) {
  const now = (af && props.name_af) || props.name_en;
  const old = (props.names ?? []).find(n => year != null && year < n.until);
  return { now, then: old ? ((af && old.af) || old.en) : now, founded: props.from ?? null };
}

/**
 * @param {number} lng  @param {number} lat  @param {number|null} year  @param {boolean} af
 * @returns {{town?:{now,then,founded,km,dir}, river?:{name,km}, range?:{name,km}, peak?:{name,km}, biome?:string, province?:string}}
 */
export function whereabouts(lng, lat, year, af = false) {
  const p = [lng, lat], out = {};
  // the nearest town of some size (or any town if none of size is near)
  let best = null;
  for (const f of towns) {
    const pr = f.properties, d = km(p, f.geometry.coordinates);
    const weight = d * (pr.rank <= 2 ? 0.75 : pr.rank <= 4 ? 1 : 1.25);
    if (d < 80 && (!best || weight < best.w)) best = { f, d, w: weight };
  }
  if (best) {
    const n = namesOf(best.f.properties, year, af);
    out.town = { ...n, km: best.d, dir: best.d < 1.5 ? null : bearing(best.f.geometry.coordinates, p) };
  }
  let r = null;
  for (const f of rivers) { const d = nearestOnLines(f.geometry, p); if (d < 12 && (!r || d < r.km)) r = { name: (af && f.properties.name_af) || f.properties.name_en, km: d }; }
  if (r) out.river = r;
  let m = null;
  for (const f of ranges) { const d = nearestOnLines(f.geometry, p); if (d < 25 && (!m || d < m.km)) m = { name: (af && f.properties.name_af) || f.properties.name_en, km: d }; }
  if (m) out.range = m;
  let k = null;
  for (const f of peaks) { const d = km(p, f.geometry.coordinates); if (d < 15 && (!k || d < k.km)) k = { name: (af && f.properties.name_af) || f.properties.name_en, km: d }; }
  if (k) out.peak = k;
  const b = biomes.find(f => inPoly(f.geometry, p));
  if (b) out.biome = b.properties.biome;
  const pv = provinces.find(f => inPoly(f.geometry, p));
  if (pv) out.province = (af && pv.properties.name_af) || pv.properties.name_en;
  return out;
}

/** Degrees, minutes and seconds for a coordinate pair, e.g. 28°14′31″S 30°32′46″E. */
export function dms(lat, lng) {
  const one = (v, pos, neg) => { const a = Math.abs(v), d = Math.floor(a), mm = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - mm) * 60);
    return `${d}°${String(mm).padStart(2, '0')}′${String(s === 60 ? 59 : s).padStart(2, '0')}″${v < 0 ? neg : pos}`; };
  return `${one(lat, 'N', 'S')} ${one(lng, 'E', 'W')}`;
}
