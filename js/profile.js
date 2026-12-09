// A side view of a pit, like the Laingsburg depth gauge (owner, 9 Dec 2026): the hole drawn to scale for depth
// and width, the infill and the water, things of known height standing in it for comparison, a person for scale,
// and the underground workings below as a dashed line (not to scale).
import { t, getLang } from './i18n.js';

const fmt = (n) => new Intl.NumberFormat(getLang() === 'af' ? 'af-ZA' : 'en-GB').format(n);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** SVG markup for rec.profile, or '' when the record has none. */
export function pitProfile(rec) {
  const p = rec?.profile;
  if (!p) return '';
  const af = getLang() === 'af', L = (o, k) => (af && o[`${k}_af`]) || o[k];
  const Wd = 392, top = 40, k = 0.62;                       // pixels per metre, the same both ways
  const half = (p.width_m ?? 400) / 2, dug = p.dug_m, now = p.now_m ?? dug, water = p.water_m ?? 0;
  const X = (m) => Wd / 2 + m * k, Y = (d) => top + d * k;
  // the wall: steep below a flared upper funnel, narrowing towards the bottom (schematic between the measured points)
  const wall = [[1, 0], [0.88, 0.1], [0.66, 0.25], [0.5, 0.5], [0.41, 0.75], [0.35, 1]];
  const side = (s) => wall.map(([w, d]) => [X(s * half * w), Y(dug * d)]);
  const right = side(1), left = side(-1).reverse();
  const hole = [...right, ...left].map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const H = Y(dug) + 74;
  const widthAt = (d) => { // half-width at depth d by the same wall line
    const f = d / dug; for (let i = 1; i < wall.length; i++) if (f <= wall[i][1]) {
      const [w0, d0] = wall[i - 1], [w1, d1] = wall[i]; return half * (w0 + (w1 - w0) * (f - d0) / (d1 - d0));
    } return half * wall.at(-1)[0];
  };
  const band = (d0, d1) => { const pts = []; const steps = 12;
    for (let i = 0; i <= steps; i++) { const d = d0 + (d1 - d0) * i / steps; pts.push([X(widthAt(d)), Y(d)]); }
    for (let i = steps; i >= 0; i--) { const d = d0 + (d1 - d0) * i / steps; pts.push([X(-widthAt(d)), Y(d)]); }
    return pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '); };
  const waterTop = now - water;
  // things to compare, standing on the water (the person stands at the rim)
  const cmp = (p.compare ?? []).filter(c => c.m > 3).sort((a, b) => b.m - a.m);
  const person = (p.compare ?? []).find(c => c.m <= 3);
  let cx = X(-widthAt(waterTop)) + 16;
  const shapes = cmp.map((c, i) => {
    const h = c.m * k, w = Math.max(9, Math.min(26, h * 0.16)), x = cx; cx += w + 14;
    const y = Y(waterTop) - h;
    return `<g class="pp-cmp"><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>
      <text x="${(x + w + 4).toFixed(1)}" y="${(y + 9).toFixed(1)}">${esc(L(c, 'label'))} · ${fmt(c.m)} m</text></g>`;
  }).join('');
  const ticks = [0, 50, 100, waterTop, now, dug].filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b)
    .map(d => `<line class="pp-tick" x1="${Wd - 44}" x2="${Wd - 38}" y1="${Y(d).toFixed(1)}" y2="${Y(d).toFixed(1)}"/><text class="pp-tl" x="${Wd - 35}" y="${(Y(d) + 3.5).toFixed(1)}">${fmt(d)} m</text>`).join('');
  const personSvg = person ? `<g class="pp-person" transform="translate(${(X(-half) - 2).toFixed(1)},${(top - 9).toFixed(1)})">
      <circle cx="0" cy="-7" r="2.2"/><path d="M0 -4.5 V2 M-3 -2 H3 M0 2 L-2.5 7 M0 2 L2.5 7"/></g>
      <path class="pp-lead" d="M${(X(-half) - 2).toFixed(1)} ${(top - 19).toFixed(1)} Q ${(X(-half) + 20).toFixed(1)} ${(top - 30).toFixed(1)} ${(X(-half) + 44).toFixed(1)} ${(top - 26).toFixed(1)}"/>
      <text class="pp-pl" x="${(X(-half) + 47).toFixed(1)}" y="${(top - 23).toFixed(1)}">${esc(L(person, 'label'))} (${fmt(person.m)} m) ${esc(t('profile.person_note'))}</text>` : '';
  const under = p.underground_m ? `<line class="pp-shaft" x1="${X(0)}" x2="${X(0)}" y1="${Y(dug).toFixed(1)}" y2="${(H - 18).toFixed(1)}"/>
      <text class="pp-ul" x="${X(0) + 8}" y="${(H - 30).toFixed(1)}">${esc(t('profile.underground', { m: fmt(p.underground_m) }))}<tspan x="${X(0) + 8}" dy="13">${esc(t('profile.not_to_scale'))}</tspan></text>` : '';
  return `<figure class="pit-profile">
    <svg viewBox="0 0 ${Wd} ${H.toFixed(0)}" role="img" aria-label="${esc(t('profile.aria', { dug: fmt(dug), now: fmt(now), water: fmt(water) }))}">
      <rect class="pp-ground" x="0" y="${top}" width="${Wd}" height="${(H - top).toFixed(1)}"/>
      <line class="pp-surface" x1="0" x2="${Wd}" y1="${top}" y2="${top}"/>
      <polygon class="pp-air" points="${hole}"/>
      ${dug > now ? `<polygon class="pp-fill" points="${band(now, dug)}"/>` : ''}
      ${water ? `<polygon class="pp-water" points="${band(waterTop, now)}"/>` : ''}
      ${under}${shapes}${ticks}${personSvg}
      <text class="pp-cap" x="${X(0)}" y="${(Y(waterTop) + water * k / 2 + 4).toFixed(1)}" text-anchor="middle">${esc(t('profile.water', { m: fmt(water) }))}</text>
      ${dug > now ? `<text class="pp-cap dark" x="${X(0)}" y="${(Y(now) + (dug - now) * k / 2 + 4).toFixed(1)}" text-anchor="middle">${esc(t('profile.infill'))}</text>` : ''}
      <text class="pp-w" x="${X(0)}" y="${top - 6}" text-anchor="middle">${esc(t('profile.across', { m: fmt(p.width_m) }))}</text>
    </svg>
    <figcaption>${esc(L(p, 'note'))}</figcaption></figure>`;
}
