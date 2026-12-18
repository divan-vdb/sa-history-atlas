// Place stories (data/place-stories.json): the one standard for the story of a place, its name, its likeness and
// its facts (owner, 18 Dec 2026: "each POI needs to unfold in a story, likeness, how places got their names,
// interesting facts"). The format grew out of the Durban timeline; docs/place-story-format.md describes it.
// Every point of interest, town, SAHO place or site card shows the story whose "match" names it.

let stories = null;          // the list, once loaded
let byKey = new Map();       // 'qid:Q5468', 'saho:P-…', 'rec:site-…', 'name:durban' → story
let loading = null;

/** Load the stories once (on the first card that could show one). */
export function loadPlaceStories(getJSON) {
  if (stories) return Promise.resolve(stories);
  loading ??= getJSON('data/place-stories.json').catch(() => []).then(list => {
    stories = list;
    byKey = new Map();
    for (const s of list) {
      const m = s.match ?? {};
      for (const q of m.qid ?? []) byKey.set(`qid:${q}`, s);
      for (const q of m.saho ?? []) byKey.set(`saho:${q.replace(/^saho:/, '')}`, s);
      for (const q of m.records ?? []) byKey.set(`rec:${q}`, s);
      for (const n of m.names ?? []) byKey.set(`name:${n.toLowerCase()}`, s);
    }
    return list;
  });
  return loading;
}
export const placeStoriesLoaded = () => stories !== null;

/** The story for a point of interest, town or SAHO place (p.qid may be 'Q…', 'saho:P-…' or a lighthouse id). */
export function storyForPlace(p) {
  if (!stories || !p) return null;
  const q = String(p.qid ?? '');
  return byKey.get(q.startsWith('saho:') ? `saho:${q.slice(5)}` : `qid:${q}`)
    ?? byKey.get(`name:${String(p.name ?? '').toLowerCase()}`) ?? null;
}
/** The story for a record (a site, a town record …). */
export const storyForRecord = (id) => (stories ? byKey.get(`rec:${id}`) ?? null : null);

/** The card's line under the title, if the story gives one. */
export const storySub = (s, af) => (s ? (af && s.sub_af ? s.sub_af : s.sub) ?? null : null);

/**
 * The story as card HTML.
 * h = { af, esc, link(id) → anchor for a record, t(key) → interface text, getSource(id) → source record }
 */
export function renderPlaceStory(s, h) {
  if (!s) return '';
  const { af, esc, t } = h;
  const L = (o, k) => (o ? (af && o[`${k}_af`] ? o[`${k}_af`] : o[k]) ?? '' : '');
  const linkTo = (l) => {
    if (typeof l === 'string') {
      if (/^(poi|town|story):/.test(l)) return `<a href="#" data-link="${esc(l)}">${esc(l.split(':').pop())}</a>`;
      return h.link(l);
    }
    return `<a href="#" data-link="${esc(l.to)}">${esc(L(l, 'label') || l.to)}</a>`;
  };
  const links = (arr) => (arr?.length ? `<br>${arr.map(linkTo).join(' · ')}` : '');
  const refs = (arr) => {
    if (!arr?.length) return '';
    const items = arr.map((r, i) => {
      if (typeof r === 'string') {
        const src = h.getSource?.(r);
        return src ? `<a href="${esc(src.url ?? '#')}" target="_blank" rel="noopener">[${i + 1}] ${esc(src.publisher ?? src.title ?? r)}</a>` : '';
      }
      return `<a href="${esc(r[1])}" target="_blank" rel="noopener">[${i + 1}] ${esc(r[0])}</a>`;
    }).filter(Boolean);
    return items.length ? `<br><span class="fact-src">${items.join(' · ')}</span>` : '';
  };
  const box = (title, count, body, open = false) =>
    `<details class="sec facts-box ps-box"${open ? ' open' : ''}><summary><span class="fb-k"><span>${title}</span></span>${count ? `<span class="fb-n">${count}</span>` : ''}</summary>${body}</details>`;
  const out = [];

  if (s.hook) out.push(`<p class="ps-hook">${esc(L(s, 'hook'))}</p>`);
  if (s.numbers?.length) out.push(`<div class="ps-numbers">${s.numbers.map(n => `<span><b>${esc(L(n, 'value'))}</b> ${esc(L(n, 'label'))}</span>`).join('')}</div>`);
  if (s.heading) out.push(`<h3 class="sub">${esc(L(s, 'heading'))}</h3>`);
  if (s.intro) out.push(`<p class="poi-extract">${esc(L(s, 'intro'))}${links(s.intro_links)}</p>`);

  if (s.name) {
    const title = esc(L(s.name, 'title') || t('place_story.name'));
    out.push(box(title, 0, `<p class="ps-text">${esc(L(s.name, 'text'))}${links(s.name.links)}${refs(s.name.refs)}</p>`, true));
  }
  if (s.likeness?.length) {
    const figs = s.likeness.map(x => `<figure class="ps-fig"><a href="${esc(x.page ?? x.url)}" target="_blank" rel="noopener"><img src="${esc(x.url)}" alt="${esc(L(x, 'caption'))}" loading="lazy"></a>
      <figcaption>${x.year ? `<b>${esc(String(x.year))}</b> · ` : ''}${esc(L(x, 'caption'))}<br><span class="fact-src">${esc(x.credit ?? '')}${x.licence ? `, ${esc(x.licence)}` : ''}</span></figcaption></figure>`).join('');
    out.push(box(esc(t('place_story.likeness')), s.likeness.length, `<div class="ps-likeness">${figs}</div>`, true));
  }
  (s.periods ?? []).forEach((g, i) => {
    const years = g.items.flatMap(x => String(x.date ?? '').match(/\d{4}/g) ?? []);
    const span = years.length ? (years[0] === years.at(-1) ? years[0] : `${years[0]}–${years.at(-1)}`) : '';
    const rows = g.items.map(x => {
      const date = L(x, 'date');
      return `<li><strong>${date ? `${esc(date)} · ` : ''}${esc(L(x, 'title'))}</strong><br>${esc(L(x, 'text'))}${links(x.links)}${refs(x.refs)}</li>`;
    }).join('');
    out.push(box(`${span ? `${esc(span)}<br>` : ''}${esc(L(g, 'title'))}`, g.items.length, `<ul class="facts-list">${rows}</ul>`, i === 0 && !s.name));
  });
  if (s.facts?.length) {
    const rows = s.facts.map(f => `<li>${f.title ? `<strong>${esc(L(f, 'title'))}</strong><br>` : ''}${esc(L(f, 'text'))}${links(f.links)}${refs(f.refs)}</li>`).join('');
    out.push(box(esc(t('place_story.facts')), s.facts.length, `<ul class="facts-list">${rows}</ul>`, !s.periods?.length));
  }
  if (s.people?.length) out.push(`<p class="ps-people"><span class="fb-k">${esc(t('place_story.people'))}</span> ${s.people.map(linkTo).join(' · ')}</p>`);
  if (s.visit) out.push(box(esc(t('place_story.visit')), 0, `<p class="ps-text">${esc(L(s.visit, 'text'))}${links(s.visit.links)}${refs(s.visit.refs)}</p>`));
  if (s.replica) {
    const btn = s.replica.viewer
      ? `<button type="button" class="btn btn-replica" data-viewer="${esc(s.replica.viewer)}"><span class="rc-badge">3D</span> ${esc(t('place_story.replica'))}</button>`
      : `<a class="btn btn-replica" href="./${esc(s.replica.url)}#${af ? 'af' : 'en'}" target="_blank" rel="noopener"><span class="rc-badge">3D</span> ${esc(t('place_story.replica'))} ↗</a>`;
    out.push(`<div class="replica-cta">${btn}</div>${s.replica.note ? `<p class="status-note">${esc(L(s.replica, 'note'))}</p>` : ''}`);
  }
  if (s.refs?.length) out.push(`<p class="wiki-credit">${esc(t('place_story.sources'))}: ${refs(s.refs).replace(/^<br>/, '')}</p>`);
  return `<section class="place-story" data-story-id="${esc(s.id)}">${out.join('\n')}</section>`;
}
