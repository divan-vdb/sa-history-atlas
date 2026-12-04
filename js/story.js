// Storylines on the map (plan D29): numbered steps where they happened, joined by arrows in order.
// The viewer moves through a story by choosing steps in the panel; nothing plays by itself (D19).
let map;

export function initStory(m) {
  map = m;
  map.addSource('story-path', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addSource('story-steps', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'story-path', type: 'line', source: 'story-path', layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#e0352b', 'line-width': ['interpolate', ['linear'], ['zoom'], 5, 2, 10, 3.5], 'line-opacity': 0.85, 'line-dasharray': [1.5, 1.2] } });
  map.addLayer({ id: 'story-arrows', type: 'symbol', source: 'story-path',
    layout: { 'symbol-placement': 'line', 'symbol-spacing': 70, 'text-field': '›', 'text-font': ['Open Sans Semibold'], 'text-size': 22, 'text-rotation-alignment': 'map', 'text-keep-upright': false, 'text-allow-overlap': true },
    paint: { 'text-color': '#ffd9c9', 'text-halo-color': '#7a130d', 'text-halo-width': 1 } });
  map.addLayer({ id: 'story-steps', type: 'circle', source: 'story-steps',
    paint: { 'circle-radius': ['case', ['get', 'active'], 14, 11], 'circle-color': ['case', ['get', 'active'], '#e0352b', '#7a130d'],
      'circle-stroke-color': '#ffe7b0', 'circle-stroke-width': 2 } });
  map.addLayer({ id: 'story-step-n', type: 'symbol', source: 'story-steps',
    layout: { 'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': 12, 'text-allow-overlap': true },
    paint: { 'text-color': '#fff7e6' } });
}

/** Show a story's located steps; `active` is the step number the viewer chose. Steps at the same place share one marker. */
export function showStory(st, active = null) {
  if (!map?.getSource('story-steps')) return;
  const located = st.steps.filter(s => s.loc);
  const byPlace = new Map();
  for (const s of located) {
    const k = s.loc.map(v => v.toFixed(3)).join(',');
    if (!byPlace.has(k)) byPlace.set(k, { at: s.loc, ns: [] });
    byPlace.get(k).ns.push(s.n);
  }
  const pts = [...byPlace.values()].map(p => ({ type: 'Feature', properties: { label: p.ns.join('·'), active: p.ns.includes(active) }, geometry: { type: 'Point', coordinates: p.at } }));
  const path = [];
  for (let i = 1; i < located.length; i++) {
    const a = located[i - 1].loc, b = located[i].loc;
    if (a[0] === b[0] && a[1] === b[1]) continue;
    path.push({ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [a, b] } });
  }
  map.getSource('story-steps').setData({ type: 'FeatureCollection', features: pts });
  map.getSource('story-path').setData({ type: 'FeatureCollection', features: path });
}

export function hideStory() {
  if (!map?.getSource('story-steps')) return;
  map.getSource('story-steps').setData({ type: 'FeatureCollection', features: [] });
  map.getSource('story-path').setData({ type: 'FeatureCollection', features: [] });
}
