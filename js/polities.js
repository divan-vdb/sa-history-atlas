// Historical regions (owner, 8 Dec 2026): the colonies, republics and kingdoms of southern Africa, each
// shown only while it existed, with a prominent heading and its dates. When the viewer opens a record, or
// scrolls the timeline across an incident, the region it happened in lights up; it fades again as the
// viewer moves on. Outlines come from geo/polities.geojson (scripts/build-polities.py) and are approximate.

import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';

let map = null;
const HL_BLUE = '#2f8cff';
let features = [];            // { id, group, start, end, z, area, bbox, rings, props }
const byId = new Map();
let lastKey = '';
let lang = 'en';

const LABEL_MAX_ZOOM = 9.5;
// modern countries are named by the base map's own country labels (from their independence, see map.js)
const NAMED_BY_BASEMAP = new Set(['botswana-1966', 'basotho-1966', 'swazi-2018', 'moz-1975', 'swa-1990', 'zim-1980']);
const LABEL_ONLY = (f) => f.group === 'sa';                     // the Union and the Republic: a heading, no outline
const NO_OUTLINE = (f) => f.group.startsWith('prov-') || LABEL_ONLY(f); // modern provinces draw themselves from 1994

export function initPolities(m, fc, opts = {}) {
  map = m;
  lang = opts.lang ?? 'en';
  if (!fc?.features?.length) return;
  features = fc.features.map(f => {
    const p = f.properties;
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let minx = 180, miny = 90, maxx = -180, maxy = -90;
    for (const poly of polys) for (const [x, y] of poly[0]) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    return { id: p.id, group: p.group, start: p.start, end: p.end, z: p.z ?? 0, area: p.area, bbox: [minx, miny, maxx, maxy], polys, props: p };
  });
  for (const f of features) byId.set(f.id, f);
  // the outlines go under the towns, records and battle plans, above the board and its rivers
  const before = ['trees', 'places-5', 'rec-pulse'].find(id => map.getLayer(id));
  map.addSource('polities', { type: 'geojson', data: fc, tolerance: 0.6 });
  map.addSource('polity-labels', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const none = ['==', ['get', 'id'], '__none__'];
  map.addLayer({ id: 'polity-fill', type: 'fill', source: 'polities', filter: none,
    paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0.07, 9, 0.035] } }, before);
  // what is selected lights up in blue (owner, 9 Dec 2026: "blue not red so it stands out properly")
  map.addLayer({ id: 'polity-hl-fill', type: 'fill', source: 'polities', filter: none,
    paint: { 'fill-color': HL_BLUE, 'fill-opacity': 0.1 } }, before);
  map.addLayer({ id: 'polity-line', type: 'line', source: 'polities', filter: none,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': ['get', 'ink'], 'line-opacity': 0.75, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.2, 8, 2.2],
      'line-dasharray': ['literal', [3, 1.6]] } }, before);
  map.addLayer({ id: 'polity-hl-glow', type: 'line', source: 'polities', filter: none,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': '#8cc3ff', 'line-opacity': 0.55, 'line-blur': 4, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 8, 8, 16] } }, before);
  map.addLayer({ id: 'polity-hl-line', type: 'line', source: 'polities', filter: none,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': HL_BLUE, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.4, 8, 3.8] } }, before);
  // headings: above the towns but below the record labels, so an incident's name always wins
  const labelBefore = ['rec-labels-2', 'rec-pulse'].find(id => map.getLayer(id));
  // Headings in the old atlas manner: big, letter-spaced, under the markers. The large regions are always
  // named (owner: "those indications and headlines and headings need to be prominent"); small ones make way.
  // owner, 8 Dec 2026: every state with its name and DATES
  const nameAndDates = ['format',
    ['upcase', ['get', 'label']], { 'font-scale': 1, 'text-font': ['literal', ['Open Sans Semibold']] },
    '\n', {},
    ['get', 'dates'], { 'font-scale': 0.72, 'text-font': ['literal', ['Open Sans Semibold']] }];
  const textField = ['format',
    ['upcase', ['get', 'label']], { 'font-scale': 1, 'text-font': ['literal', ['Open Sans Semibold']] },
    '\n', {},
    ['get', 'dates'], { 'font-scale': 0.72, 'text-font': ['literal', ['Open Sans Semibold']] },
    '\n', {},
    ['get', 'sub'], { 'font-scale': 0.56, 'text-font': ['literal', ['Open Sans Italic']] }];
  const sizeExpr = ['interpolate', ['linear'], ['zoom'], 3.5, ['*', 12, ['get', 'scale']], 6, ['*', 18, ['get', 'scale']], 9, ['*', 22, ['get', 'scale']]];
  const paint = { 'text-color': ['get', 'ink'], 'text-halo-color': 'rgba(252,247,236,0.96)', 'text-halo-width': 2.2, 'text-halo-blur': 0.4,
    'text-opacity': ['interpolate', ['linear'], ['zoom'], 3.5, 0.92, 5, 0.85, 6.5, 0.7, LABEL_MAX_ZOOM - 1, 0.6, LABEL_MAX_ZOOM, 0] };
  const layout = { 'text-field': textField, 'text-font': ['Open Sans Semibold'], 'text-size': sizeExpr, 'text-letter-spacing': 0.14,
    'text-max-width': 14, 'text-line-height': 1.25, 'text-pitch-alignment': 'viewport', 'symbol-sort-key': ['get', 'sort'] };
  map.addLayer({ id: 'polity-labels', type: 'symbol', source: 'polity-labels', maxzoom: LABEL_MAX_ZOOM, filter: ['==', ['get', 'major'], true],
    layout: { ...layout, 'text-field': ['step', ['zoom'], nameAndDates, 6.2, textField],
      'text-allow-overlap': false, 'text-ignore-placement': false, 'text-padding': 4 },
    paint: { ...paint, 'text-halo-width': 2 } });   // on top, so placed first: the big regions are always named
  map.addLayer({ id: 'polity-labels-minor', type: 'symbol', source: 'polity-labels', minzoom: 5.2, maxzoom: LABEL_MAX_ZOOM, filter: ['!=', ['get', 'major'], true],
    layout: { ...layout, 'text-field': ['step', ['zoom'], nameAndDates, 7.2, textField], 'text-padding': 4 }, paint }, labelBefore);
  // a marker at each state's capital: click for its name, dates and the source
  map.addSource('polity-caps', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'polity-caps', type: 'circle', source: 'polity-caps', minzoom: 4.2,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4.2, 3.7, 8, 6.3], 'circle-color': ['get', 'color'],
      'circle-stroke-color': '#fbf3dc', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 4.2, 1.4, 8, 2.2], 'circle-pitch-alignment': 'map' } }, labelBefore);
  map.addLayer({ id: 'polity-caps-ring', type: 'circle', source: 'polity-caps', minzoom: 4.2,
    paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4.2, 6.9, 8, 10.9], 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': ['get', 'ink'],
      'circle-stroke-width': 1.2, 'circle-stroke-opacity': 0.8, 'circle-pitch-alignment': 'map' } }, labelBefore);
  map.addLayer({ id: 'polity-caps-label', type: 'symbol', source: 'polity-caps', minzoom: 6.2,
    layout: { 'text-field': ['get', 'cap'], 'text-font': ['Open Sans Italic'], 'text-size': 11, 'text-anchor': 'top', 'text-offset': [0, 0.9], 'text-optional': true, 'text-max-width': 12 },
    paint: { 'text-color': ['get', 'ink'], 'text-halo-color': 'rgba(252,247,236,0.97)', 'text-halo-width': 1.9 } }, labelBefore);
  map.on('click', 'polity-caps', (e) => {
    const f = e.features?.[0]; if (!f) return;
    const p = byId.get(f.properties.id)?.props; if (!p) return;
    const af = lang === 'af';
    const esc = (x) => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const note = af ? p.note_af : p.note;
    new maplibregl.Popup({ closeButton: true, maxWidth: '300px', className: 'polity-pop' }).setLngLat(f.geometry.coordinates)
      .setHTML(`<b>${esc(af ? p.name_af : p.name)}</b><div class="pp-dates">${esc(af ? p.dates_af : p.dates)}</div><div class="pp-sub">${esc(af ? p.sub_af : p.sub)}</div>${note ? `<p>${esc(note)}</p>` : ''}<div class="pp-cap">${af ? 'Hoofstad' : 'Capital'}: ${esc(af ? p.cap_af : p.cap)}</div>${(p.src ?? []).map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(decodeURIComponent(u.split('/wiki/')[1] ?? u).replace(/_/g, ' '))} ↗</a>`).join('<br>')}<div class="pp-approx">${af ? 'Grense by benadering.' : 'Borders approximate.'}</div>`)
      .addTo(map);
  });
  map.on('mouseenter', 'polity-caps', () => { map.getCanvas().style.cursor = 'pointer'; });
  map.on('mouseleave', 'polity-caps', () => { map.getCanvas().style.cursor = ''; });
}

const ink = (hex) => {   // the polity colour, darkened for text
  const n = parseInt(hex.slice(1), 16);
  const d = (v) => Math.round(v * 0.62).toString(16).padStart(2, '0');
  return `#${d(n >> 16)}${d((n >> 8) & 255)}${d(n & 255)}`;
};

/** Polities that existed at decimal year y. */
function at(y) { return features.filter(f => f.start <= y && y < f.end); }

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function contains(f, x, y) {
  const b = f.bbox;
  if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) return false;
  return f.polys.some(poly => inRing(x, y, poly[0]) && !poly.slice(1).some(h => inRing(x, y, h)));
}

/** The region a point fell in at year y: the most specific one (drawn on top, then the smallest). */
export function polityAt(lng, lat, y) {
  let best = null;
  for (const f of at(y)) {
    if (!contains(f, lng, lat)) continue;
    if (!best || f.z > best.z || (f.z === best.z && f.area < best.area)) best = f;
  }
  return best;
}

/**
 * Show the regions of year y; light up the region of the open record (strong) and of the incidents
 * under way in the viewer's month (soft).
 * @param {number} y           decimal year of the timeline
 * @param {object[]} active    records under way now (each with loc and start year)
 * @param {object|null} sel    the open record
 */
export function updatePolities(y, active = [], sel = null, language = lang) {
  if (!map?.getSource('polities')) return;
  lang = language;
  const live = at(y);
  const hl = new Map();
  const mark = (rec, level) => {   // the region the record's place belonged to at the record's own date
    if (!rec?.loc) return;
    const f = polityAt(rec.loc.lng, rec.loc.lat, rec._y ?? y);
    if (f) hl.set(f.id, Math.max(level, hl.get(f.id) ?? 0));
  };
  for (const r of active) mark(r, 1);
  if (sel) mark(sel, 2);
  const key = `${live.map(f => f.id).join(',')}|${[...hl].map(([k, v]) => k + v).join(',')}|${lang}`;
  if (key === lastKey) return;
  lastKey = key;
  const hlIds = [...hl.keys()];
  const outline = live.filter(f => !NO_OUTLINE(f)).map(f => f.id);
  map.setFilter('polity-fill', ['in', ['get', 'id'], ['literal', outline]]);
  map.setFilter('polity-line', ['in', ['get', 'id'], ['literal', outline]]);
  for (const id of ['polity-hl-fill', 'polity-hl-glow', 'polity-hl-line']) map.setFilter(id, ['in', ['get', 'id'], ['literal', hlIds]]);
  const levels = [...hl].flatMap(([k, v]) => [k, v === 2 ? 0.2 : 0.07]);
  map.setPaintProperty('polity-hl-fill', 'fill-opacity', levels.length ? ['match', ['get', 'id'], ...levels, 0.07] : 0.07);
  map.setPaintProperty('polity-hl-line', 'line-opacity', hl.size ? ['match', ['get', 'id'], ...[...hl].flatMap(([k, v]) => [k, v === 2 ? 1 : 0.45]), 0.45] : 0.45);
  map.setPaintProperty('polity-hl-glow', 'line-opacity', levels.length ? ['match', ['get', 'id'], ...[...hl].flatMap(([k, v]) => [k, v === 2 ? 0.7 : 0.38]), 0.38] : 0.38);
  const af = lang === 'af';
  const labels = live.filter(f => !f.group.startsWith('prov-') && !NAMED_BY_BASEMAP.has(f.id)).map(f => {
    const p = f.props;
    const big = LABEL_ONLY(f) ? 1.3 : p.area > 8 ? 1.15 : p.area > 2 ? 1 : p.area > 0.6 ? 0.85 : 0.72;
    return { type: 'Feature', geometry: { type: 'Point', coordinates: [p.lx, p.ly] },
      properties: { id: p.id, label: af ? p.name_af : p.name, dates: af ? p.dates_af : p.dates, sub: af ? p.sub_af : p.sub, ink: ink(p.color), scale: big * (hl.has(p.id) ? 1.12 : 1),
        major: (p.z ?? 0) <= 0 && (p.area >= 1.4 || LABEL_ONLY(f)),
        sort: LABEL_ONLY(f) ? -1000 : (hl.get(p.id) ? -100 * hl.get(p.id) : 0) - p.area } };
  });
  map.getSource('polity-labels').setData({ type: 'FeatureCollection', features: labels });
  const seen = new Set();
  const caps = live.filter(f => f.props.cx != null && !f.group.startsWith('prov-')).filter(f => {
    const k = `${f.props.cx},${f.props.cy}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .map(f => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [f.props.cx, f.props.cy] },
      properties: { id: f.id, cap: af ? f.props.cap_af : f.props.cap, color: f.props.color, ink: ink(f.props.color) } }));
  map.getSource('polity-caps')?.setData({ type: 'FeatureCollection', features: caps });
}

export function setPolitiesVisible(on) {
  if (!map) return;
  for (const id of ['polity-fill', 'polity-line', 'polity-labels', 'polity-labels-minor', 'polity-caps', 'polity-caps-ring', 'polity-caps-label']) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
}

/** For the record card: the region a record's place belonged to at its date. */
export function polityNameFor(rec, y, language = lang) {
  if (!rec?.loc) return null;
  const f = polityAt(rec.loc.lng, rec.loc.lat, y);
  if (!f) return null;
  return { id: f.id, name: language === 'af' ? f.props.name_af : f.props.name, sub: language === 'af' ? f.props.sub_af : f.props.sub };
}
