import { infoClose } from './info-close.js';
// MapLibre setup: base geography from geo/base.topo.json, record markers from data/.
import * as maplibregl from '../vendor/maplibre-gl/maplibre-gl.mjs';
import { visualState } from './lifecycle.js';
import { CAT_COLOR, INK, PAPER } from './config.js';
import { t, tr, getLang, fmtRange } from './i18n.js';
import { makeBoardTexture, scatterTrees, addDecorIcons, addPinIcons, addPlaceIcons, addBiomeTextures } from './board.js';
import { initAnim, updateAnim } from './anim.js';
import { initWorld, updateWorld, relabelWorld } from './world.js';
import { initPolities, updatePolities, setPolitiesVisible, regionMarkAt, regionAreaAt } from './polities.js';
import { initHydro, updateHydro, setCatchmentsVisible } from './hydro.js';
import { dateStartT } from './time.js';
import { CAT_ICON, KIND_ICON, svg } from './icons.js';
import { sideOfPerson } from './sides.js';

const SA_BOUNDS = [[16.2, -35.2], [33.2, -21.9]];
const MK = 1.15;          // every map marker 15% bigger (owner, 9 Dec 2026)
export const SEL_BLUE = '#2f8cff'; // what is selected shows in blue, so it stands out on the warm map (owner, 9 Dec 2026)
const MAX_BOUNDS = [[2, -44], [50, -8]];
const HIT_LAYERS = ['rec-pins', 'rec-people', 'rec-places']; // animated dams and routes are added on load
const TERRAIN_BOUNDS = [12.66, -37.71, 37.96, -19.32];
const WALL_STEPS = 10;
// Towns and cities appear as the viewer zooms in: rank 0 (capitals, metros) first, villages last.
const PLACE_MINZOOM = [3.8, 5.2, 6.2, 7.1, 8.0, 9.0];
// A town with no recorded founding date is shown only from this year, so the map never shows a
// town before it existed; it moves to its true year once its founding date is checked.
const UNDATED_FROM = 1950;

let map;
let ctx;              // { getRecord, onSelect, onCount }
let lastKey = '';
let pulseRaf = 0;
let hoverPopup;
let peopleById = new Map();
let placeFeatures = [];   // geo/places.geojson features (towns and cities)
let placesKey = '';
let boardPts = [];        // sampled outline of the board, for fitting the whole country on screen
let narrowView = false;

function baseUrl() { return location.origin + location.pathname.replace(/[^/]*$/, ''); }

// ---------------------------------------------------------------- style
function baseStyle(geo, texture) {
  const lang = getLang();
  const nameField = ['get', lang === 'af' ? 'name_af' : 'name_en'];
  const src = (fc) => ({ type: 'geojson', data: fc });
  const halo = { 'text-halo-color': 'rgba(252,247,236,0.97)', 'text-halo-width': 2, 'text-halo-blur': 0.4 }; // legible on any ground (owner, 9 Dec)
  // Earth walls under the raised board: copies of its outline shifted down the screen.
  const walls = [];
  for (let i = WALL_STEPS - 1; i >= 0; i--) {
    const k = (i + 1) / WALL_STEPS;
    const shade = Math.round(74 + 70 * (1 - k)) ;
    const stripe = i % 3 === 0 ? -10 : 0;
    walls.push({ id: `wall-${i}`, type: 'fill', source: 'board',
      paint: { 'fill-color': `rgb(${shade + 26 + stripe},${shade - 2 + stripe},${Math.round(shade * 0.55) + stripe})`, 'fill-antialias': true,
        'fill-translate-anchor': 'viewport',
        'fill-translate': ['interpolate', ['linear'], ['zoom'], 3, ['literal', [0, 5 * k]], 5, ['literal', [0, 14 * k]], 7, ['literal', [0, 22 * k]], 10, ['literal', [0, 30 * k]]] } });
  }
  return {
    version: 8,
    glyphs: `${baseUrl()}assets/glyphs/{fontstack}/{range}.pbf`,
    sources: {
      land: src(geo.land), lakes: src(geo.lakes), rivers: src(geo.rivers), board: src(geo.board),
      borders: src(geo.borders_modern), provinces: src(geo.provinces_modern), labels: src(geo.labels),
      province_labels: src(geo.province_labels), country_labels: src(geo.country_labels),
      texture: { type: 'image', url: texture.url, coordinates: texture.coordinates },
      dem: { type: 'raster-dem', tiles: [`${baseUrl()}geo/terrain/{z}/{x}/{y}.png`], tileSize: 256, encoding: 'terrarium', minzoom: 3, maxzoom: 8, bounds: TERRAIN_BOUNDS },
      trees: { type: 'geojson', data: texture.trees },
      'biomes-hi': { type: 'geojson', data: `${baseUrl()}geo/biomes-hi.geojson` },
      places: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
      records: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
    },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': '#e4ecee' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#eee8d9' } },
      { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': '#b9c8cb', 'line-width': 1 } },
      { id: 'board-shadow', type: 'fill', source: 'board',
        paint: { 'fill-color': 'rgba(60,45,20,0.16)', 'fill-translate-anchor': 'viewport',
          'fill-translate': ['interpolate', ['linear'], ['zoom'], 3, ['literal', [4, 9]], 5, ['literal', [8, 22]], 10, ['literal', [14, 44]]] } },
      ...walls,
      { id: 'board-base', type: 'fill', source: 'board', paint: { 'fill-color': '#b8a668' } },
      { id: 'board-texture', type: 'raster', source: 'texture', paint: { 'raster-fade-duration': 0, 'raster-resampling': 'linear',
        'raster-opacity': ['interpolate', ['linear'], ['zoom'], 7, 1, 8.6, 0] } },
      // close up, the biomes are filled with seamless textures that stay sharp at any zoom (owner, 4 Dec)
      { id: 'board-texture-hi', type: 'fill', source: 'biomes-hi', minzoom: 6.8,
        paint: { 'fill-pattern': ['concat', 'tex-', ['get', 'biome']], 'fill-antialias': false,
          'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6.8, 0, 8.2, 1] } },
      { id: 'relief-colour', type: 'color-relief', source: 'dem',
        paint: { 'color-relief-opacity': 0.9, 'color-relief-color': ['interpolate', ['linear'], ['elevation'],
          0, 'rgba(0,0,0,0)', 1700, 'rgba(0,0,0,0)', 2200, 'rgba(124,104,74,0.28)', 2700, 'rgba(118,102,84,0.5)', 3200, 'rgba(205,198,186,0.55)', 3500, 'rgba(240,238,232,0.7)'] } },
      { id: 'hillshade', type: 'hillshade', source: 'dem',
        paint: { 'hillshade-method': 'multidirectional', 'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 4, 1, 7, 0.8, 10, 0.55, 12, 0.3, 15, 0.12], // elevation tiles stop at zoom 8: soften so close-ups stay crisp
          'hillshade-accent-color': '#5b4a2a',
          'hillshade-illumination-direction': [270, 315, 0, 360], 'hillshade-illumination-altitude': [30, 30, 30, 30],
          'hillshade-highlight-color': ['rgba(255,247,222,0.55)', 'rgba(255,247,222,0.6)', 'rgba(255,247,222,0.4)', 'rgba(255,247,222,0.3)'],
          'hillshade-shadow-color': ['rgba(58,42,18,0.6)', 'rgba(58,42,18,0.7)', 'rgba(58,42,18,0.45)', 'rgba(58,42,18,0.35)'] } },
      { id: 'board-rim', type: 'line', source: 'board', paint: { 'line-color': 'rgba(255,246,214,0.85)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1, 9, 2] } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': '#7fb6cf', 'fill-outline-color': '#4f8fb0' } },
      { id: 'provinces-casing', type: 'line', source: 'provinces',
        paint: { 'line-color': 'rgba(70,52,24,0.35)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.2, 9, 4],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 3.5, 0.35, 5, 0.75, 6.5, 1] } },
      { id: 'provinces', type: 'line', source: 'provinces',
        paint: { 'line-color': 'rgba(255,248,226,0.9)', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1, 9, 1.8], 'line-dasharray': [3, 2],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 3.5, 0.45, 5, 0.85, 6.5, 1] } },
      { id: 'borders', type: 'line', source: 'borders',
        paint: { 'line-color': '#5e4a2c', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 1.2, 9, 2.4], 'line-dasharray': [4, 2], 'line-opacity': 0.8 } },
      { id: 'rivers', type: 'line', source: 'rivers', filter: ['<=', ['get', 'rank'], 7],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#3f8fc0', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, ['-', 2.6, ['*', 0.22, ['get', 'rank']]], 9, ['-', 4.4, ['*', 0.3, ['get', 'rank']]]] } },
      { id: 'rivers-minor', type: 'line', source: 'rivers', minzoom: 5.5, filter: ['>', ['get', 'rank'], 7],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#3f8fc0', 'line-width': ['interpolate', ['linear'], ['zoom'], 5.5, 0.5, 9, 1.4] } },
      { id: 'river-labels', type: 'symbol', source: 'rivers', minzoom: 5.5, filter: ['<=', ['get', 'rank'], 8],
        layout: { 'symbol-placement': 'line', 'text-field': nameField, 'text-font': ['Open Sans Italic'], 'text-size': 11, 'symbol-spacing': 400 },
        paint: { 'text-color': '#2f6f95', ...halo } },
      { id: 'country-labels', type: 'symbol', source: 'country_labels',
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Semibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 8, 15],
          'text-transform': 'uppercase', 'text-letter-spacing': 0.2 },
        paint: { 'text-color': '#000000', 'text-halo-color': 'rgba(248,243,232,0.97)', 'text-halo-width': 1.8 } },   // owner, 15 Dec 2026: main names 100% black
      { id: 'province-labels', type: 'symbol', source: 'province_labels', minzoom: 4, maxzoom: 9,
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Semibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 10, 6, 13, 8, 16],
          'text-transform': 'uppercase', 'text-letter-spacing': 0.18, 'text-max-width': 7, 'text-padding': 4 },
        paint: { 'text-color': '#000000', ...halo,
          'text-opacity': ['interpolate', ['linear'], ['zoom'], 4, 0, 4.5, 1, 7.8, 1, 8.8, 0] } },
      { id: 'physical-labels', type: 'symbol', source: 'labels', minzoom: 5,
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Italic'],
          'text-size': ['match', ['get', 'kind'], 'water', 15, 'region', 12, 11],
          'text-letter-spacing': ['match', ['get', 'kind'], 'water', 0.25, 'region', 0.15, 0.05],
          'text-transform': ['match', ['get', 'kind'], 'region', 'uppercase', 'none'], 'text-max-width': 8 },
        paint: { 'text-color': ['match', ['get', 'kind'], 'water', '#5f8a9c', '#6e5f42'], ...halo } },
      { id: 'water-labels', type: 'symbol', source: 'labels', maxzoom: 5, filter: ['==', ['get', 'kind'], 'water'],
        layout: { 'text-field': nameField, 'text-font': ['Open Sans Italic'], 'text-size': 14, 'text-letter-spacing': 0.25, 'text-max-width': 8 },
        paint: { 'text-color': '#4f7584', 'text-halo-color': 'rgba(228,240,244,0.85)', 'text-halo-width': 1.4 } },
    ],
  };
}

function addRecordLayers() {
  const label = (id, tier, minzoom) => ({
    id, type: 'symbol', source: 'records', minzoom, maxzoom: 12.5,
    filter: ['all', ['==', ['get', 'labelTier'], tier], ['!=', ['get', 'mk'], 'person']],
    layout: { 'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 4, 12.5, 8, 14.5],
      'text-anchor': 'top', 'text-offset': [0, 0.6], 'text-max-width': 11, 'text-optional': true, 'symbol-sort-key': ['-', 10, ['get', 'prom']] },
    paint: { 'text-color': INK, 'text-opacity': ['max', 0.75, ['get', 'op']], 'text-halo-color': 'rgba(253,249,240,1)', 'text-halo-width': 2.2, 'text-halo-blur': 0.3 },
  });
  map.addLayer({ id: 'rec-pulse', type: 'circle', source: 'records', filter: ['==', ['get', 'pulse'], true],
    paint: { 'circle-radius': 10, 'circle-color': ['get', 'color'], 'circle-opacity': 0.4, 'circle-blur': 0.3, 'circle-pitch-alignment': 'map' } });
  map.addLayer({ id: 'rec-selected-glow', type: 'circle', source: 'records', filter: ['==', ['get', 'id'], ''],
    paint: { 'circle-radius': 22, 'circle-color': SEL_BLUE, 'circle-opacity': 0.28, 'circle-blur': 0.6, 'circle-pitch-alignment': 'map' } });
  map.addLayer({ id: 'rec-selected', type: 'circle', source: 'records', filter: ['==', ['get', 'id'], ''],
    paint: { 'circle-radius': 15, 'circle-color': 'rgba(47,140,255,0.12)', 'circle-stroke-color': SEL_BLUE, 'circle-stroke-width': 3.5, 'circle-pitch-alignment': 'map' } });
  map.addLayer({ id: 'rec-places', type: 'circle', source: 'records', filter: ['==', ['get', 'mk'], 'place'],
    paint: { 'circle-radius': 5.2, 'circle-color': PAPER, 'circle-stroke-color': INK, 'circle-stroke-width': 1.8 } });
  addPlaceLayers([1]);
  map.addLayer({ id: 'rec-pins', type: 'symbol', source: 'records', filter: ['in', ['get', 'mk'], ['literal', ['point', 'site']]],
    layout: { 'icon-image': ['get', 'icon'], 'icon-anchor': 'bottom', 'icon-offset': [0, 2], 'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'icon-pitch-alignment': 'viewport', 'symbol-sort-key': ['get', 'prom'], 'symbol-z-order': 'source',
      'icon-size': ['interpolate', ['linear'], ['zoom'], 4, ['*', 1.05 * MK, ['get', 'sz']], 8, ['*', 1.3 * MK, ['get', 'sz']]] },
    paint: { 'icon-opacity': ['min', 1, ['*', 1.15, ['get', 'op']]] } }); // bigger, brighter markers (owner, 4 Dec)
  map.addLayer(label('rec-labels-2', 2, 6.5));
  map.addLayer(label('rec-labels-1', 1, 5));
  map.addLayer(label('rec-labels-0', 0, 0));
  map.addLayer({ id: 'rec-people', type: 'symbol', source: 'records', filter: ['==', ['get', 'mk'], 'person'],
    layout: { 'icon-image': 'person', 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.8 * MK, 9, 1.1 * MK], 'icon-offset': [24, -22], 'icon-pitch-alignment': 'viewport',
      'icon-allow-overlap': true, 'icon-ignore-placement': true,
      'text-field': ['get', 'label'], 'text-font': ['Open Sans Semibold'], 'text-size': 13.5, 'text-anchor': 'left', 'text-offset': [3.6, -1.85], 'text-optional': true },
    // a person's name in their side colour (Boers blue, British soldiers red, African leaders orange; owner, 9 Dec 2026)
    paint: { 'text-color': ['match', ['get', 'side'], 'boer', '#2f8cff', 'british', '#e10000', 'african', '#d96a00', '#4d3209'], 'text-halo-color': 'rgba(253,249,240,1)', 'text-halo-width': 2.2 } });
  // Capitals and the biggest cities on top: MapLibre places the top layer first, so record labels make way for them.
  addPlaceLayers([0]);
}

// ---------------------------------------------------------------- towns and cities
/**
 * One symbol layer per rank, so that bigger places win when labels collide (MapLibre places the
 * top layer first). Towns go just above the trees; cities and capitals go between the record
 * labels (see addRecordLayers), so a city's name beats a minor record's label but not a major one.
 */
function addPlaceLayers(ranks, beforeId) {
  for (const rank of ranks) {
    const key = rank === 0; // capitals and the biggest cities: always shown; record labels make way for them
    map.addLayer({
      id: `places-${rank}`, type: 'symbol', source: 'places', minzoom: PLACE_MINZOOM[rank], filter: ['==', ['get', 'rank'], rank],
      layout: {
        'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 4, 0.8 * MK, 9, 1.1 * MK],
        'text-field': ['get', 'label'], 'text-font': [rank <= 1 ? 'Open Sans Semibold' : 'Open Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, [12.5, 12, 11.5, 11, 10.5, 10.5][rank], 9, [17, 16, 14.5, 13.5, 13, 12.5][rank]],
        ...(key ? { 'text-anchor': ['get', 'anchor'], 'text-offset': ['get', 'offset'], 'text-allow-overlap': true, 'icon-allow-overlap': true }
          : { 'text-variable-anchor': ['left', 'right', 'top', 'bottom'], 'text-radial-offset': 0.55, 'text-justify': 'auto' }),
        'text-max-width': 9, 'text-padding': 3, 'symbol-sort-key': ['get', 'sort'],
      },
      paint: { 'text-color': ['case', ['get', 'capital'], '#1f170b', '#2e2517'], 'text-halo-color': 'rgba(253,249,240,1)', 'text-halo-width': 2, 'text-halo-blur': 0.3,
        'icon-opacity': ['interpolate', ['linear'], ['zoom'], PLACE_MINZOOM[rank], 0.5, PLACE_MINZOOM[rank] + 0.4, 1],
        'text-opacity': ['interpolate', ['linear'], ['zoom'], PLACE_MINZOOM[rank], 0.4, PLACE_MINZOOM[rank] + 0.4, 1] },
    }, beforeId);
  }
}

/** Show each town from the year it was founded, under the name it had in that year. */
function updatePlaces(year, lang) {
  const key = `${year}|${lang}`;
  if (key === placesKey || !map.getSource('places')) return;
  placesKey = key;
  const af = lang === 'af';
  const features = [];
  for (const f of placeFeatures) {
    const p = f.properties;
    if (year < (p.from ?? UNDATED_FROM)) continue;
    const old = (p.names ?? []).find(n => year < n.until);
    const label = old ? (af ? old.af ?? old.en : old.en) : (af ? p.name_af || p.name_en : p.name_en);
    const anchor = p.anchor ?? 'left';
    const offset = { left: [0.75, 0], right: [-0.75, 0], 'bottom-left': [0.55, -0.25], 'top-left': [0.55, 0.25], 'bottom-right': [-0.55, -0.25], 'top-right': [-0.55, 0.25] }[anchor] ?? [0.75, 0];
    features.push({ type: 'Feature', geometry: f.geometry,
      properties: { rank: p.rank, sort: p.sort, capital: !!p.capital, icon: p.capital ? 'place-capital' : p.rank <= 1 ? 'place-city' : 'place-town', label, anchor, offset,
        qid: p.qid ?? '', from: p.from ?? null, from_src: p.from_src ?? null, name_en: label, name_af: label } });
  }
  map.getSource('places').setData({ type: 'FeatureCollection', features });
}

// ---------------------------------------------------------------- points of interest (Wikidata/Wikipedia, unverified)
let poiFeatures = [];
const poiById = new Map();
let poiKey = '';
const POI_ALWAYS = new Set(['nature', 'cave', 'archaeology', 'mountain']); // natural and ancient places: shown at every date
function addPoiLayers() {
  map.addSource('poi', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({id:'coast-lights',type:'symbol',source:'poi',filter:['==',['get','coast'],true],
    layout:{'icon-image':['case',['==',['get','retired'],true],'beacon-old','beacon-on'],
    'icon-size':['interpolate',['linear'],['zoom'],3,.44,6,.68,11,1.14,16,1.5],
    'icon-allow-overlap':true,'icon-ignore-placement':true,
    'text-field':['step',['zoom'],'',8,['get','label']],'text-font':['Open Sans Semibold'],
    'text-size':12,'text-anchor':'top','text-offset':[0,1.2],'text-optional':true},
    paint:{'text-color':'#14334b','text-halo-color':'#fff','text-halo-width':2}},'rec-pulse');
  map.addLayer({ id: 'poi-dots', filter:['!=',['get','coast'],true], type: 'symbol', source: 'poi', minzoom: 6.3,
    layout: { 'icon-image': 'poi-diamond', 'icon-size': ['interpolate', ['linear'], ['zoom'], 6.3, 0.7 * MK, 10, 1.15 * MK], 'icon-allow-overlap': true,
      'symbol-sort-key': ['get', 'sort'],
      'text-field': ['step', ['zoom'], '', 8.6, ['get', 'label']], 'text-font': ['Open Sans Semibold'], 'text-size': 12.5, 'text-offset': [0, 1.05], 'text-anchor': 'top', 'text-optional': true, 'text-max-width': 9 },
    paint: { 'icon-opacity': ['interpolate', ['linear'], ['zoom'], 6.3, 0.5, 7, 1], 'text-color': '#16304d', 'text-halo-color': 'rgba(246,251,255,1)', 'text-halo-width': 2 } }, 'rec-pulse');
}
function updatePoi(year, lang) {
  const key = `${year}|${lang}`;
  if (key === poiKey || !map.getSource('poi')) return;
  poiKey = key;
  const af = lang === 'af';
  const feats = [];
  for (const p of poiFeatures) {
    const from = POI_ALWAYS.has(p.kind) ? -Infinity : (p.year ?? UNDATED_FROM);
    if (year < from) continue;
    feats.push({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { qid: p.qid, coast:!!p.coast, retired:!!p.end && year>=p.end, sort: p.sort, label: af && p.name_af ? p.name_af : p.name } });
  }
  map.getSource('poi').setData({ type: 'FeatureCollection', features: feats });
}
export function setPoiVisible(on) { for(const id of ['poi-dots','coast-lights']) if (map?.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }

// ---------------------------------------------------------------- callout for the selected record
let callout = null;
export function setCallout(rec) {
  callout?.remove(); callout = null;
  if (!rec?.loc || !map) return;
  const el = document.createElement('div');
  el.className = 'callout';
  const title = rec.kind === 'appearance' ? `${tr(peopleById.get(rec.person) ?? rec, 'title')}` : tr(rec, 'title');
  const when = rec.kind === 'site' || rec.kind === 'place' ? t(`kinds.${rec.kind}`) : fmtRange(rec.start, rec.end, rec.date_precision);
  el.innerHTML = `<div class="callout-inner"><svg class="callout-line" width="40" height="40" viewBox="0 -40 40 40"><path d="M0 0 L22 -26 L34 -26"/></svg>
    <div class="callout-plate">${infoClose(getLang())}<b>${escapeHtml(title)}</b><span>${escapeHtml(when)}</span></div></div>`;
  el.querySelector('.atlas-info-close').addEventListener('click', e => {
    e.stopPropagation();
    callout?.remove();
    callout = null;
  });
  callout = new maplibregl.Marker({ element: el, anchor: 'bottom-left' }).setLngLat([rec.loc.lng, rec.loc.lat]).addTo(map);
}

// ---------------------------------------------------------------- focus: where the open card is (owner, 9 Dec 2026)
// The region of the time (colony, republic, kingdom) and, from 1994, the province around the selected place light up
// in blue; a town or city also gets the outline of its built-up area, as a city outline does on a modern web map.
// Built-up areas come from geo/urban.geojson (one outline per five-year epoch, 1975 to 2020).
const EMPTY = { type: 'FeatureCollection', features: [] };
const NONE = ['==', ['get', 'code'], '__none__'];
const MODERN = 1994 + 3 / 12;            // the nine provinces from 27 April 1994
const EPOCHS = [1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020];
let focus = null;                           // { lng, lat, qid, town: bool, fit: bool }
let provinceFeatures = [];
let urbanFc = null, urbanPromise = null;
let focusKey = '';
function addFocusLayers(geo) {
  provinceFeatures = geo.provinces?.features ?? [];
  map.addSource('prov-poly', { type: 'geojson', data: geo.provinces ?? EMPTY });
  map.addSource('focus-town', { type: 'geojson', data: EMPTY });
  const under = ['trees', 'rec-pulse'].find(id => map.getLayer(id));
  map.addLayer({ id: 'focus-prov-fill', type: 'fill', source: 'prov-poly', filter: NONE, paint: { 'fill-color': SEL_BLUE, 'fill-opacity': 0.13 } }, under);
  map.addLayer({ id: 'focus-prov-glow', type: 'line', source: 'prov-poly', filter: NONE, layout: { 'line-join': 'round' },
    paint: { 'line-color': '#8cc3ff', 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 8, 9, 14], 'line-blur': 5, 'line-opacity': 0.6 } }, under);
  map.addLayer({ id: 'focus-prov-line', type: 'line', source: 'prov-poly', filter: NONE, layout: { 'line-join': 'round' },
    paint: { 'line-color': SEL_BLUE, 'line-width': ['interpolate', ['linear'], ['zoom'], 4, 2.2, 9, 3.6] } }, under);
  const over = ['places-5', 'rec-pulse'].find(id => map.getLayer(id));
  map.addLayer({ id: 'focus-town-fill', type: 'fill', source: 'focus-town', paint: { 'fill-color': SEL_BLUE, 'fill-opacity': 0.16 } }, over);
  map.addLayer({ id: 'focus-town-casing', type: 'line', source: 'focus-town', layout: { 'line-join': 'round' },
    paint: { 'line-color': '#ffffff', 'line-opacity': 0.92, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3.4, 12, 6.5] } }, over);
  map.addLayer({ id: 'focus-town-line', type: 'line', source: 'focus-town', layout: { 'line-join': 'round' },
    paint: { 'line-color': SEL_BLUE, 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 1.8, 12, 3.4], 'line-dasharray': [2.5, 1.2] } }, over);
}
function ringHas(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function polysOf(g) { return g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; }
function featureHas(f, x, y) { return polysOf(f.geometry).some(poly => ringHas(poly[0], x, y) && !poly.slice(1).some(h => ringHas(h, x, y))); }
/** The modern province a point lies in, or null. */
export function provinceAt(lng, lat) { return provinceFeatures.find(f => featureHas(f, lng, lat)) ?? null; }
/** The five-year epoch of built-up areas used for a town's outline at year t. */
export function outlineEpoch(t) { return [...EPOCHS].reverse().find(e => e <= t) ?? EPOCHS[0]; }
function loadUrban() {
  urbanPromise ??= fetch(baseUrl() + 'geo/urban.geojson').then(r => r.json()).then(fc => { urbanFc = fc; return fc; }).catch(() => (urbanFc = EMPTY));
  return urbanPromise;
}
/** The built-up area around a town: the outline that contains its point, or the nearest one within about 4 km. */
function townOutline(pt, ep) {
  const cands = (urbanFc?.features ?? []).filter(f => f.properties.ep === ep);
  let hit = cands.filter(f => featureHas(f, pt.lng, pt.lat));
  if (!hit.length) {
    let best = null, bd = 0.04 ** 2;
    for (const f of cands) for (const poly of polysOf(f.geometry)) for (const [x, y] of poly[0]) {
      const d = (x - pt.lng) ** 2 + ((y - pt.lat) * 1.1) ** 2; if (d < bd) { bd = d; best = f; }
    }
    hit = best ? [best] : [];
  }
  return { type: 'FeatureCollection', features: hit };
}
function bboxOf(fc) {
  let x0 = 180, y0 = 90, x1 = -180, y1 = -90;
  for (const f of fc.features) for (const poly of polysOf(f.geometry)) for (const [x, y] of poly[0]) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return x0 <= x1 ? [[x0, y0], [x1, y1]] : null;
}
/** Room the open card takes on screen, so a fitted view stays clear of it. */
function panelPadding(base = 50) {
  const pad = { top: base, bottom: base, left: base, right: base };
  const panel = document.getElementById('panel');
  if (panel && !panel.hidden) {
    const r = panel.getBoundingClientRect(), m = map.getContainer().getBoundingClientRect();
    if (narrowView || r.width >= m.width * 0.9) pad.bottom += Math.max(0, m.bottom - r.top); else pad.right += Math.max(0, m.right - r.left);
  }
  return pad;
}
/**
 * Point the map at a place the viewer opened that is not a record: a point of interest or a town.
 * @param {object|null} f  { lng, lat, qid, town: true for towns and cities, fit: zoom to the outline }
 */
export function setFocus(f) {
  focus = f ? { ...f } : null;
  focusKey = '';
  if (lastState) applyFocus(lastState.t, null);
}
function applyFocus(t, sel) {
  if (!map?.getSource('focus-town')) return;
  const pt = focus ?? (sel?.loc && sel.kind !== 'place' ? sel.loc : null);
  const prov = pt && t >= MODERN && refState.provinces ? provinceAt(pt.lng, pt.lat) : null;
  const ep = focus?.town ? outlineEpoch(t) : null;
  const key = `${prov?.properties.code ?? ''}|${focus?.qid ?? ''}|${ep}`;
  if (key === focusKey) return;
  focusKey = key;
  const pf = prov ? ['==', ['get', 'code'], prov.properties.code] : NONE;
  for (const id of ['focus-prov-fill', 'focus-prov-glow', 'focus-prov-line']) map.setFilter(id, pf);
  if (!focus?.town) { map.getSource('focus-town').setData(EMPTY); return; }
  const want = focus;
  loadUrban().then(() => {
    if (focus !== want) return;
    const fc = townOutline(want, ep);
    map.getSource('focus-town').setData(fc);
    const bb = bboxOf(fc);
    if (want.fit && bb) {
      want.fit = false;   // after the card has opened, so the view is fitted to the map that is left beside it
      setTimeout(() => { if (focus === want) map.fitBounds(bb, { padding: panelPadding(narrowView ? 30 : 60), maxZoom: 12, pitch: map.getPitch(), duration: reduceMotion.matches ? 0 : 900 }); }, 120);
    }
  });
}

// ---------------------------------------------------------------- whole-country view
/** Fit the whole board (South Africa, Lesotho, Eswatini) on screen at the diorama tilt, clear of any open panel. */
export function fitBoard({ animate = false } = {}) {
  if (!map || !boardPts.length) return;
  const el = map.getContainer();
  const W = el.clientWidth, H = el.clientHeight;
  const pad = narrowView ? { top: 14, bottom: 30, left: 12, right: 12 } : { top: 34, bottom: 56, left: 36, right: 36 };
  const panel = document.getElementById('panel');
  if (panel && !panel.hidden) {
    const r = panel.getBoundingClientRect(), m = el.getBoundingClientRect();
    if (narrowView) pad.bottom += Math.max(0, m.bottom - r.top);
    else pad.right += Math.max(0, m.right - r.left);
  }
  const start = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
  map.jumpTo({ center: [25.6, -28.9], zoom: narrowView ? 4.2 : 5.4, pitch: narrowView ? 38 : 48, bearing: 0 });
  for (let i = 0; i < 6; i++) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of boardPts) { const q = map.project(p); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const aw = W - pad.left - pad.right, ah = H - pad.top - pad.bottom;
    const scale = Math.min(aw / (x1 - x0), ah / (y1 - y0));
    const dx = (x0 + x1) / 2 - (pad.left + aw / 2), dy = (y0 + y1) / 2 - (pad.top + ah / 2);
    map.jumpTo({ center: map.unproject([W / 2 + dx, H / 2 + dy]), zoom: map.getZoom() + Math.log2(scale) });
    if (Math.abs(Math.log2(scale)) < 0.005 && Math.abs(dx) < 1 && Math.abs(dy) < 1) break;
  }
  if (!animate) return;
  const end = { center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(), bearing: map.getBearing() };
  map.jumpTo(start);
  map.easeTo({ ...end, duration: reduceMotion.matches ? 0 : 900 });
}

class HomeControl {
  onAdd() {
    this.div = document.createElement('div');
    this.div.className = 'maplibregl-ctrl maplibregl-ctrl-group';
    this.btn = document.createElement('button');
    this.btn.type = 'button';
    this.btn.className = 'atlas-home';
    this.btn.innerHTML = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M3 9.2 10 3.5l7 5.7v7.3h-4.6v-4.7H7.6v4.7H3z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    this.btn.addEventListener('click', () => fitBoard({ animate: true }));
    this.setLabel();
    this.div.append(this.btn);
    return this.div;
  }
  setLabel() { const l = t('map.whole_country'); this.btn.title = l; this.btn.setAttribute('aria-label', l); }
  onRemove() { this.div.remove(); }
}
let homeControl;

// ---------------------------------------------------------------- data → features
const RADIUS = { 5: 8, 4: 6.5, 3: 5.5, 2: 4.5, 1: 4 };
const SIZE = { 5: 1, 4: 0.9, 3: 0.8, 2: 0.72, 1: 0.65 };
function featureFor(rec, v) {
  const cat = rec.cats?.[0];
  let mk = 'point';
  let icon = `pin-${cat ?? 'landmarks'}`;
  if (rec.kind === 'site') { mk = 'site'; icon = v.style === 'scaffold' ? 'pin-site-scaffold' : v.style === 'ruin' ? 'pin-site-ruin' : 'pin-site'; }
  else if (rec.kind === 'place') mk = 'place';
  else if (rec.kind === 'appearance') mk = 'person';
  let label = v.label ?? tr(rec, 'title');
  let side = '';
  if (mk === 'person') { const p = peopleById.get(rec.person); label = p ? tr(p, 'title') : label; side = sideOfPerson(rec.person) ?? ''; }
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [rec.loc.lng, rec.loc.lat] },
    properties: {
      id: rec.id, mk, icon, style: v.style, op: v.opacity, pulse: !!v.pulse, labelTier: v.labelTier,
      prom: rec.prominence ?? 3, r: (RADIUS[rec.prominence] ?? 5) * (v.style === 'active' ? 1.15 : v.style === 'ghost' || v.style === 'fading' ? 0.8 : 1),
      sz: (SIZE[rec.prominence] ?? 0.8) * (v.style === 'active' || v.pulse ? 1.18 : v.style === 'ghost' || v.style === 'fading' ? 0.8 : 1),
      color: CAT_COLOR[cat] ?? INK, cat: cat ?? '', label, side,
      when: rec.kind === 'site' || rec.kind === 'place' ? '' : fmtRange(rec.start, rec.end, rec.date_precision),
    },
  };
}

/**
 * Recompute markers for time t. Cheap enough to call on every month change.
 * @param {object[]} records  all records with loc
 * @param {object} s          { t, mode, cats:Set, showPeople, lang, selected }
 */
export function update(records, s) {
  if (!map?.getSource('records')) return;
  lastT = s.t; lastState = s;
  const key = `${s.t}|${s.mode}|${[...s.cats].join(',')}|${s.showPeople}|${s.lang}`;
  if (key !== lastKey) {
    lastKey = key;
    const features = [];
    const counts = {};
    activeRecs = [];
    for (const rec of records) {
      if (!rec.loc) continue;
      if (rec.kind === 'appearance' && !s.showPeople) continue;
      if (rec.kind !== 'appearance' && !rec.cats.some(c => s.cats.has(c))) continue;
      const v = visualState(rec, s.t, { mode: s.mode, lang: s.lang });
      if (!v) continue;
      features.push(featureFor(rec, v));
      if (v.style === 'active' && rec.kind !== 'site' && rec.kind !== 'place' && rec.kind !== 'appearance') {
        rec._y ??= rec.start ? dateStartT(rec.start) : null;
        activeRecs.push(rec);
      }
      counts.total = (counts.total ?? 0) + 1;
    }
    // draw order: faint first, active last
    features.sort((a, b) => (a.properties.op - b.properties.op) || (a.properties.prom - b.properties.prom));
    map.getSource('records').setData({ type: 'FeatureCollection', features });
    ctx.onCount?.(counts.total ?? 0);
    // A ceremony pulses a few times after the viewer arrives at it, then holds a still ring (D19: nothing loops on its own).
    const anyPulse = features.some(f => f.properties.pulse);
    if (anyPulse) {
      pulseUntil = performance.now() + (reduceMotion.matches ? 0 : PULSE_MS);
      if (!pulseRaf) pulseRaf = requestAnimationFrame(animatePulse);
    }
  }
  map.setFilter('rec-selected', ['==', ['get', 'id'], s.selected ?? '']);
  map.setFilter('rec-selected-glow', ['==', ['get', 'id'], s.selected ?? '']);
  updatePlaces(s.t, s.lang);
  updatePoi(Math.floor(s.t), s.lang);
  updateAnim(s, records);
  const sel = s.selected ? ctx.getRecord?.(s.selected) : null;
  if (sel && sel._y === undefined) sel._y = sel.start ? dateStartT(sel.start) : null;
  updatePolities(s.t, activeRecs, sel?.loc && sel.kind !== 'place' ? sel : focus ? { loc: focus } : null, s.lang);
  applyFocus(s.t, sel);
  applyEraLayers(s.t);
  updateHydro(s.t, s.lang);
  updateWorld(s, sel);
}

// Modern provinces and country names only while they existed (owner, 8 Dec 2026: "only names valid then").
const COUNTRY_FROM = { 'South Africa': 1994, Namibia: 1990 + 2.2 / 12, Botswana: 1966 + 8.97 / 12, Lesotho: 1966 + 9.1 / 12, Eswatini: 2018 + 3.6 / 12,
  Mozambique: 1975 + 5.8 / 12, Zimbabwe: 1980 + 3.6 / 12 };
let refState = { provinces: true, borders: true };
let eraKey = '';
function applyEraLayers(t) {
  const modern = t >= 1994 + 3 / 12;   // the nine provinces from 27 April 1994
  const names = Object.entries(COUNTRY_FROM).filter(([, y]) => t >= y).map(([n]) => n);
  const key = `${modern}|${refState.provinces}|${names.join(',')}`;
  if (key === eraKey || !map?.getLayer('provinces')) return;
  eraKey = key;
  for (const id of ['provinces', 'provinces-casing']) map.setLayoutProperty(id, 'visibility', refState.provinces && modern ? 'visible' : 'none');
  // The dated polity labels are the single authoritative province-name layer.
  map.setLayoutProperty('province-labels', 'visibility', 'none');
  if (map.getLayer('country-labels')) map.setFilter('country-labels', ['in', ['get', 'name_en'], ['literal', names]]);
}

let activeRecs = [];
let lastT = null;
let lastState = null;
const PULSE_MS = 4200;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let pulseUntil = 0;
function animatePulse(now) {
  if (!map.getLayer('rec-pulse')) { pulseRaf = 0; return; }
  if (now >= pulseUntil) {
    map.setPaintProperty('rec-pulse', 'circle-radius', ['+', ['get', 'r'], 7]);
    map.setPaintProperty('rec-pulse', 'circle-opacity', 0.35);
    pulseRaf = 0;
    return;
  }
  const phase = (now / 1400) % 1;
  map.setPaintProperty('rec-pulse', 'circle-radius', ['+', ['get', 'r'], 4 + phase * 20]);
  map.setPaintProperty('rec-pulse', 'circle-opacity', 0.55 * (1 - phase));
  pulseRaf = requestAnimationFrame(animatePulse);
}

export function setLanguage(lang) {
  const nameField = ['get', lang === 'af' ? 'name_af' : 'name_en'];
  for (const id of ['river-labels', 'physical-labels', 'water-labels', 'province-labels', 'country-labels']) if (map.getLayer(id)) map.setLayoutProperty(id, 'text-field', nameField);
  homeControl?.setLabel();
  lastKey = '';
  placesKey = '';
  poiKey = '';
}

export function setReference({ borders, provinces, physical, places = true, regions = true, catchments = false }) {
  if (!map) return;
  const vis = (on) => (on ? 'visible' : 'none');
  for (const id of PLACE_MINZOOM.map((_, r) => `places-${r}`)) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis(places));
  map.setLayoutProperty('borders', 'visibility', vis(borders));
  refState = { provinces, borders };
  setPolitiesVisible(regions);
  setCatchmentsVisible(catchments);
  eraKey = '';
  focusKey = '';
  applyEraLayers(lastT ?? 2023);
  for (const id of ['physical-labels', 'river-labels', 'water-labels']) map.setLayoutProperty(id, 'visibility', vis(physical));
}

export function flyTo(rec) {
  if (!rec?.loc) return;
  const zoom = { exact: 7.5, town: 7, region: 6, approx: 6 }[rec.loc.precision] ?? 6.5;
  // centre the place in the part of the map the open card leaves free (tablets and phones especially)
  const pad = panelPadding(0);
  map.flyTo({ center: [rec.loc.lng, rec.loc.lat], zoom: Math.max(map.getZoom(), zoom), essential: true, speed: 1.2,
    offset: [(pad.left - pad.right) / 2, (pad.top - pad.bottom) / 2] });
}

export function resize() { map?.resize(); }
/** Fit a region's bounds, clear of the region panel on the left and the card on the right. */
export function fitRegion(bounds) {
  if (!map) return;
  const el = map.getContainer(), m = el.getBoundingClientRect();
  const pad = { top: 40, bottom: 40, left: 40, right: 40 };
  const rp = document.querySelector('.region-panel:not([hidden])'), panel = document.getElementById('panel');
  if (narrowView) {
    for (const x of [rp, panel]) if (x && !x.hidden) pad.bottom = Math.max(pad.bottom, m.bottom - x.getBoundingClientRect().top + 20);
  } else {
    if (rp) pad.left += Math.max(0, rp.getBoundingClientRect().right - m.left);
    if (panel && !panel.hidden) pad.right += Math.max(0, m.right - panel.getBoundingClientRect().left);
  }
  if (pad.left + pad.right > el.clientWidth - 80 || pad.top + pad.bottom > el.clientHeight - 80) { pad.left = pad.right = pad.top = 20; pad.bottom = Math.min(pad.bottom, el.clientHeight / 2); }
  map.fitBounds(bounds, { padding: pad, maxZoom: 8, duration: reduceMotion.matches ? 0 : 900 });
}
export function getMap() { return map; }
/** Points of interest and towns, for the links inside card text (autolink.js). */
export function linkData() { return { pois: poiFeatures, towns: placeFeatures.map(f => f.properties ?? f) }; }
export function poiByQid(qid) { return poiById.get(qid) ?? null; }
export function townPoint(qid) { const f = placeFeatures.find(x => (x.properties ?? x).qid === qid); return f?.geometry?.coordinates ?? null; }
export function townByQid(qid) { const f = placeFeatures.find(x => (x.properties ?? x).qid === qid); return f ? (f.properties ?? f) : null; }

// ---------------------------------------------------------------- interaction
function idsAt(point, pad) {
  const box = [[point.x - pad, point.y - pad], [point.x + pad, point.y + pad]];
  const feats = map.queryRenderedFeatures(box, { layers: HIT_LAYERS });
  return [...new Set(feats.map(f => f.properties.id))];
}

function setupInteraction() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  map.on('click', (e) => {
    if (ctx.onReplicaHit?.(e.point)) return;
    const ids = idsAt(e.point, coarse ? 14 : 7);
    if (ids.length) { ctx.onSelect(ids); return; }
    const pad = coarse ? 14 : 7;
    const poi = map.getLayer('poi-dots') ? map.queryRenderedFeatures([[e.point.x - pad, e.point.y - pad], [e.point.x + pad, e.point.y + pad]], { layers: ['coast-lights','poi-dots'] })[0] : null;
    if (poi) { ctx.onPoi?.(poiById.get(poi.properties.qid)); return; }
    // a region's heading or marker opens its panel (owner, 15 Dec 2026)
    const mark = regionMarkAt(e.point);
    if (mark) { ctx.onRegion?.(mark.id); return; }
    // towns and cities: a card with the opening of their Wikipedia article and where the founding year came from
    const placeLayers = [0, 1, 2, 3, 4, 5].map(r => `places-${r}`).filter(id => map.getLayer(id));
    const tp = pad + 6; // town names are small targets
    const town = map.queryRenderedFeatures([[e.point.x - tp, e.point.y - tp], [e.point.x + tp, e.point.y + tp]], { layers: placeLayers })[0];
    if (town) { ctx.onTown?.(town.properties); return; }
    // anywhere else: the region of the time (owner, 15 Dec 2026: "click on any general area within the map")
    const region = regionAreaAt(e.lngLat);
    if (region) ctx.onRegion?.(region.id);
  });
  // Double-click (or double-tap) a marker to zoom in on it; elsewhere the map zooms in at the pointer.
  map.on('dblclick', (e) => {
    const feats = map.queryRenderedFeatures([[e.point.x - 8, e.point.y - 8], [e.point.x + 8, e.point.y + 8]], { layers: HIT_LAYERS });
    const pt = feats.find(f => f.geometry.type === 'Point');
    if (!pt) return;
    e.preventDefault();
    const center = pt.geometry.coordinates, zoom = Math.min(map.getMaxZoom(), map.getZoom() + 1.5);
    // after MapLibre has finished handling the double-click, or it cancels the move straight away
    setTimeout(() => map.easeTo({ center, zoom, duration: reduceMotion.matches ? 0 : 600 }), 0);
  });
  hoverPopup = new maplibregl.Popup({ closeButton: false, focusAfterOpen: false, closeOnClick: false, offset: 12, className: 'atlas-tip', maxWidth: '260px' });
  // Keep the tip still and bridge the gap between the marker and the close control.
  let activeTip = '', dismissedTip = '', leaveTimer;
  function clearTip() {
    clearTimeout(leaveTimer);
    leaveTimer = null;
    activeTip = dismissedTip = '';
    hoverPopup.remove();
  }
  function leaveTip() {
    if (leaveTimer || (!activeTip && !dismissedTip)) return;
    leaveTimer = setTimeout(() => {
      leaveTimer = null;
      const el = hoverPopup.getElement();
      if (activeTip && (el?.matches(':hover') || el?.contains(document.activeElement))) return;
      clearTip();
    }, 400);
  }
  function showTip(key, position, html) {
    clearTimeout(leaveTimer);
    leaveTimer = null;
    if (activeTip === key || dismissedTip === key) return;
    dismissedTip = '';
    activeTip = key;
    const box = document.createElement('div');
    box.innerHTML = infoClose(getLang()) + html;
    box.addEventListener('pointerenter', () => { clearTimeout(leaveTimer); leaveTimer = null; });
    box.addEventListener('pointerleave', leaveTip);
    box.addEventListener('focusout', leaveTip);
    box.querySelector('button').addEventListener('click', e => {
      e.stopPropagation();
      clearTip();
      dismissedTip = key;
    });
    hoverPopup.setLngLat(position).setDOMContent(box).addTo(map);
    hoverPopup.getElement().onpointerleave = leaveTip;
  }
  map.on('movestart', clearTip);
  map.on('click', clearTip);
  map.on('mousemove', (e) => {
    const ids = idsAt(e.point, 6);
    if (!ids.length && map.getLayer('poi-dots')) {
      const poi = map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers: ['coast-lights','poi-dots'] })[0];
      if (poi) {
        const p = poiById.get(poi.properties.qid);
        map.getCanvas().style.cursor = 'pointer';
        showTip("poi:" + p.qid, e.lngLat, `<div class="tip-row" style="--c:#5aa9e6">${svg(CAT_ICON[p.cat] ?? CAT_ICON.discoveries, 16)}<div><strong>${escapeHtml(getLang() === 'af' && p.name_af ? p.name_af : p.name)}</strong><span>${escapeHtml(t(`poi_kinds.${p.kind}`))}${p.year ? ` · ${p.year}` : ''}</span></div></div>`);
        return;
      }
    }
    map.getCanvas().style.cursor = ids.length ? 'pointer' : '';
    if (!ids.length) { leaveTip(); return; }
    const recs = ids.map(ctx.getRecord).filter(Boolean);
    const html = recs.slice(0, 4).map(r => {
      const title = r.kind === 'appearance' ? `${tr(peopleById.get(r.person) ?? r, 'title')}: ${tr(r, 'activity')}` : tr(r, 'title');
      const icon = r.kind === 'appearance' ? KIND_ICON.person : (CAT_ICON[r.cats?.[0]] ?? KIND_ICON.site);
      return `<div class="tip-row" style="--c:${CAT_COLOR[r.cats?.[0]] ?? '#c9a24a'}">${svg(icon, 16)}<div><strong>${escapeHtml(title)}</strong><span>${escapeHtml(r.kind === 'site' ? t('kinds.site') : fmtRange(r.start, r.end, r.date_precision))}</span></div></div>`;
    }).join('') + (recs.length > 4 ? `<div class="tip-more">+${recs.length - 4}</div>` : '');
    showTip('records:' + ids.join(','), e.lngLat, html);
  });
  map.on('mouseout', leaveTip);
}

function beaconIcon(retired) {
 const c=document.createElement('canvas');c.width=40;c.height=48;
 const g=c.getContext('2d');
 const draw=(colour,width)=>{g.strokeStyle=colour;g.lineWidth=width;g.stroke()};
 g.lineJoin='round';g.beginPath();g.moveTo(10,42);g.lineTo(15,20);g.lineTo(12,20);
 g.lineTo(12,12);g.lineTo(20,5);g.lineTo(28,12);g.lineTo(28,20);g.lineTo(25,20);g.lineTo(30,42);g.closePath();
 draw('#fff',7);draw('#102d41',4);g.fillStyle=retired?'#adb2b4':'#fff9eb';g.fill();
 g.fillStyle=retired?'#54636b':'#bd4529';g.fillRect(14,26,12,6);
 g.fillStyle='#15334a';g.fillRect(9,18,22,4);g.fillRect(16,10,8,8);
 g.fillStyle=retired?'#84959b':'#ffcb3a';g.fillRect(17,11,6,6);
 return g.getImageData(0,0,40,48);
}
function poiIcon() {
  const c = document.createElement('canvas'); c.width = 22; c.height = 22;
  const g = c.getContext('2d');
  g.translate(11, 11); g.rotate(Math.PI / 4);
  g.fillStyle = '#1d3550'; g.fillRect(-7, -7, 14, 14);
  g.fillStyle = '#9fd3ff'; g.fillRect(-5, -5, 10, 10);
  g.fillStyle = '#ffffff'; g.fillRect(-1.6, -1.6, 3.2, 3.2);
  return { width: 22, height: 22, data: new Uint8Array(g.getImageData(0, 0, 22, 22).data.buffer) };
}

/** Every ~nth vertex of the board outline, for fitting the view. */
function samplePoints(fc, n) {
  const pts = [];
  const walk = (c) => { if (typeof c[0] === 'number') pts.push(c); else c.forEach(walk); };
  for (const f of fc?.features ?? []) walk(f.geometry.coordinates);
  const step = Math.max(1, Math.floor(pts.length / n));
  return pts.filter((_, i) => i % step === 0);
}

/** Drop a town when the atlas has its own record for that place (e.g. Centurion's names over time). */
function placesWithoutRecords(fc, placeRecords) {
  if (!fc?.features) return [];
  const near = (a, b) => Math.abs(a[0] - b.lng) < 0.03 && Math.abs(a[1] - b.lat) < 0.03;
  return fc.features.filter(f => !placeRecords.some(r => r.loc && near(f.geometry.coordinates, r.loc)));
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/**
 * @param {HTMLElement} container
 * @param {object} geo   GeoJSON FeatureCollections keyed by base layer name
 * @param {object} context { getRecord(id), onSelect(ids), onCount(n), people: Map }
 */
export async function initMap(container, geo, context) {
  ctx = context;
  peopleById = context.people;
  placeFeatures = placesWithoutRecords(geo.places, context.placeRecords ?? []);
  poiFeatures = geo.poi?.features?.map(f => ({ ...f.properties, lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] })) ?? [];
  for (const p of poiFeatures) poiById.set(p.qid, p);
  boardPts = samplePoints(geo.board, 240);
  const texture = await makeBoardTexture(geo.board, geo.biomes);
  texture.trees = scatterTrees(texture.sample);
  const narrow = container.clientWidth < 700;
  narrowView = narrow;
  return new Promise((resolve, reject) => {
    map = new maplibregl.Map({
      container,
      style: baseStyle(geo, texture),
      bounds: SA_BOUNDS,
      fitBoundsOptions: { padding: narrow ? 10 : 30 },
      maxBounds: MAX_BOUNDS,
      minZoom: 3,
      maxZoom: 18.2, // close enough to walk round the 3D replicas
      maxPitch: 60,
      attributionControl: false,
      renderWorldCopies: false,
    });
    map.keyboard.disable(); // arrow keys move the timeline instead (plan §6)
    map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), 'top-right');
    homeControl = new HomeControl();
    map.addControl(homeControl, 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
    map.addControl(new maplibregl.AttributionControl({ compact: true,
      customAttribution: 'Natural Earth · Water, dam walls and rivers © OpenStreetMap contributors (ODbL); dam dates: Wikipedia, Wikidata · HydroBASINS (HydroSHEDS, CC BY 4.0) · Terrain Tiles on AWS (Mapzen; SRTM, GMTED, ETOPO1) · Biomes: RESOLVE Ecoregions 2017 (CC BY 4.0) · Towns: Wikidata · Landmark outlines © OpenStreetMap contributors (ODbL) · MapLibre · three.js · Some portraits are representations made with AI from reference pictures and sources' }), 'bottom-right');
    map.on('error', (e) => console.warn('map:', e?.error?.message ?? e));
    map.once('load', () => {
      addDecorIcons(map); addBiomeTextures(map);
      map.addLayer({ id: 'trees', type: 'symbol', source: 'trees',
        layout: { 'icon-image': ['get', 'kind'], 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
          'icon-pitch-alignment': 'viewport', 'symbol-z-order': 'viewport-y',
          'icon-size': ['interpolate', ['linear'], ['zoom'], 4, ['*', 0.55, ['get', 's']], 7, ['*', 0.9, ['get', 's']], 10, ['*', 1.3, ['get', 's']]] } }, 'river-labels');
      addPinIcons(map, CAT_COLOR, INK, PAPER, CAT_ICON);
      addPlaceIcons(map);
      addPlaceLayers([5, 4, 3, 2], 'river-labels');
      addRecordLayers();
      map.addImage('beacon-on',beaconIcon(false),{pixelRatio:2});
      map.addImage('beacon-old',beaconIcon(true),{pixelRatio:2});
      map.addImage('poi-diamond', poiIcon(), { pixelRatio: 2 });
      addPoiLayers();
      initPolities(map, geo.polities, { lang: getLang(), onRegion: (id) => ctx.onRegion?.(id) });
      addFocusLayers(geo);
      initHydro(map, { baseUrl: baseUrl(), lang: getLang() });
      HIT_LAYERS.push(...initAnim(map, geo.anim, context.animRecords ?? []));
      initWorld(map, geo, { records: context.worldRecords ?? [], onSelect: (ids) => ctx.onSelect(ids), baseUrl: baseUrl() });
      setupInteraction();
      container.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      // tilt the board towards the viewer, like a diorama, with the whole country in view
      fitBoard();
      resolve(map);
    });
    setTimeout(() => { if (!map.loaded()) reject(new Error('Map did not finish loading')); }, 30000);
  });
}
