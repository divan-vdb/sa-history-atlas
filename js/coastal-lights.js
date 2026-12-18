// Coastal lighthouses on the map. The station list (first light, end of coastal service, later tower, a site
// reference and notes in both languages) lives in data/lighthouses.json (moved out of the code, 18 Dec 2026);
// a station with a fuller history also has a place story (data/place-stories.json), e.g. Slangkop.

/** Add or update one point per station in the points-of-interest collection. */
export function addLights(geo, stations = []) {
  const index = new Map(geo.features.map(f => [f.properties.qid, f]));
  for (const s of stations) {
    let f = index.get(s.id);
    if (!f) { f = { type: 'Feature', properties: {} }; geo.features.push(f); }
    f.geometry = { type: 'Point', coordinates: [s.lng, s.lat] };
    const p = f.properties;
    Object.assign(p, { qid: s.id, kind: 'lighthouse', cat: 'infrastructure', sort: -9, year: s.first_light,
      name: p.name || `${s.title} Lighthouse`, name_af: p.name_af || `${s.title}-vuurtoring`,
      coast: true, place: s.place, end: s.end ?? null, later: s.later ?? null, reference: s.ref ?? null,
      light_note: s.note ?? null, light_note_af: s.note_af ?? null });
  }
}

/** The short chronology shown on a lighthouse card. */
export function lightHistory(p, af) {
  const lines = [p.place, `${af ? 'Eerste kuslig' : 'First coastal light'} · ${p.year}`];
  if (p.later) lines.push(`${af ? 'Latere toring' : 'Later tower'} · ${p.later}`);
  if (p.end) lines.push(`${af ? 'Einde van kusligdiens' : 'Coastal service ended'} · ${p.end}`);
  const note = af ? p.light_note_af : p.light_note;
  if (note) lines.push(note);
  return lines;
}
