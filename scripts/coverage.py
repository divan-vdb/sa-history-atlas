"""Coverage report and work queue for filling the atlas (owner's go-ahead, 18 Dec 2026).

    python3 scripts/coverage.py                      # writes docs/coverage.md
    python3 scripts/coverage.py --new-batch places   # adds the next batch of 40 places to docs/queue/batches.json
    python3 scripts/coverage.py --new-batch people   # adds the next batch of 40 people

What counts as covered:
  places  a place story in data/place-stories.json matches it (level by scripts/story-level.mjs: Bronze/Silver/Gold)
  people  a person record exists (data/people.json) for a register person, matched by Wikidata id or name

A batch is a fixed list of items that ONE worker (Claude or ChatGPT) fills; docs/queue/README.md explains the rules.
Items already covered, or already in an open batch, are never put in a new batch, so no work is done twice.
"""
import json, math, re, subprocess, sys, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUEUE = ROOT / 'docs/queue/batches.json'
BATCH_SIZE = 40


def lines(path):
    out = []
    for l in open(path, encoding='utf-8'):
        l = l.strip().rstrip(',')
        if l.startswith('{'):
            out.append(json.loads(l))
    return out


def write_lines(path, items):
    path.parent.mkdir(parents=True, exist_ok=True)
    body = ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in items)
    path.write_text('[\n' + body + ('\n' if items else '') + ']\n', encoding='utf-8')


# ------------------------------------------------------------------ provinces (point in polygon on the base map)
def decode_topo(topo, name):
    tr = topo.get('transform')
    arcs = []
    for arc in topo['arcs']:
        x = y = 0; pts = []
        for p in arc:
            if tr:
                x += p[0]; y += p[1]
                pts.append((x * tr['scale'][0] + tr['translate'][0], y * tr['scale'][1] + tr['translate'][1]))
            else:
                pts.append((p[0], p[1]))
        arcs.append(pts)

    def ring(ids):
        pts = []
        for i in ids:
            a = arcs[i] if i >= 0 else list(reversed(arcs[~i]))
            pts.extend(a if not pts else a[1:])
        return pts

    shapes = []
    for g in topo['objects'][name]['geometries']:
        polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']] if g['type'] == 'Polygon' else []
        shapes.append((g.get('properties', {}), [[ring(r) for r in poly] for poly in polys]))
    return shapes


def inside(pt, rings):
    x, y = pt; c = False
    for r in rings:
        for i in range(len(r)):
            (x1, y1), (x2, y2) = r[i], r[i - 1]
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-15) + x1:
                c = not c
    return c


topo = json.load(open(ROOT / 'geo/base.topo.json'))
AREAS = [(p.get('code'), p.get('name_en'), polys) for p, polys in decode_topo(topo, 'provinces')]
AREAS += [({'LSO': 'LS', 'SWZ': 'SZ'}[p['a3']], p['name_en'], polys) for p, polys in decode_topo(topo, 'countries') if p.get('a3') in ('LSO', 'SWZ')]


def area_of(lng, lat):
    for code, name, polys in AREAS:
        if any(inside((lng, lat), poly) for poly in polys):
            return code, name
    return None, None


# ------------------------------------------------------------------ places
def places():
    out = []
    for f in json.load(open(ROOT / 'geo/places.geojson'))['features']:
        p = f['properties']
        if not p.get('qid') or f['geometry']['type'] != 'Point':
            continue
        lng, lat = f['geometry']['coordinates'][:2]
        out.append({'key': f"town:{p['qid']}", 'qid': p['qid'], 'name': p.get('name_en'), 'type': 'town', 'lng': lng, 'lat': lat,
                    'fame': 1000 - p.get('sort', 999)})
    for f in json.load(open(ROOT / 'geo/poi.geojson'))['features']:
        p = f['properties']; lng, lat = f['geometry']['coordinates'][:2]
        out.append({'key': f"poi:{p['qid']}", 'qid': p['qid'], 'name': p.get('name'), 'type': p.get('kind') or 'poi', 'lng': lng, 'lat': lat,
                    'fame': -p.get('sort', 0) * 10})
    for f in json.load(open(ROOT / 'geo/saho-places.geojson'))['features']:
        p = f['properties']; lng, lat = f['geometry']['coordinates'][:2]
        out.append({'key': f"poi:{p['qid']}", 'qid': p['qid'], 'name': p.get('name'), 'type': 'saho place', 'lng': lng, 'lat': lat, 'fame': 0})
    for l in lines(ROOT / 'data/lighthouses.json'):
        if not any(x['qid'] == l['id'] for x in out):
            out.append({'key': f"poi:{l['id']}", 'qid': l['id'], 'name': f"{l['title']} Lighthouse", 'type': 'lighthouse', 'lng': l['lng'], 'lat': l['lat'], 'fame': 0})
    for x in out:
        x['area'], x['area_name'] = area_of(x['lng'], x['lat'])
    # South Africa, Lesotho and Eswatini only; battles, massacres and disasters are events (atlas records), not places
    return [x for x in out if x['area'] and x['type'] not in ('battle', 'massacre', 'disaster')]


def story_index():
    stories = lines(ROOT / 'data/place-stories.json')
    levels = json.loads(subprocess.run(['node', '--input-type=module', '-e',
        "import { storyLevel } from './scripts/story-level.mjs'; import { readFileSync } from 'node:fs';"
        "const l = JSON.parse(readFileSync('data/place-stories.json', 'utf8'));"
        "console.log(JSON.stringify(Object.fromEntries(l.map(s => [s.id, storyLevel(s)]))));"],
        cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    idx = {}
    for s in stories:
        m = s.get('match', {})
        for q in m.get('qid', []): idx[('qid', q)] = s['id']
        for q in m.get('saho', []): idx[('qid', 'saho:' + q.replace('saho:', ''))] = s['id']
        for n in m.get('names', []): idx[('name', n.lower())] = s['id']
    return idx, levels, stories


# ------------------------------------------------------------------ people
def people():
    reg = json.load(open(ROOT / 'data/registers/people.json'))
    recs = lines(ROOT / 'data/people.json')
    norm = lambda s: re.sub(r'[^a-z]', '', (s or '').lower())
    names = {norm(r['title']) for r in recs} | {norm(a) for r in recs for a in (r.get('alt_titles') or [])}
    qids = {r.get('qid') or r.get('wikidata') for r in recs} - {None}
    for r in reg:
        r['key'] = f"person:{r['qid']}" if r.get('qid') else f"person:saho:{r['saho_id']}" if r.get('saho_id') else f"person:name:{r['name']}"
        r['has_card'] = bool(r.get('record')) or norm(r.get('name')) in names or r.get('qid') in qids
    return reg, recs


# ------------------------------------------------------------------ queue
def queue():
    return lines(QUEUE) if QUEUE.exists() else []


def new_batch(kind):
    q = queue()
    busy = {k for b in q if b.get('status') != 'done' for k in b['items']}
    busy |= {k for b in q for k in (b.get('skipped') or {})}  # checked and skipped: never queue again
    n = 1 + sum(1 for b in q if b['kind'] == kind)
    if kind == 'places':
        idx, levels, _ = story_index()
        todo = [x for x in places() if not idx.get(('qid', x['qid'])) and not idx.get(('name', (x['name'] or '').lower())) and x['key'] not in busy]
        # half towns (by size and importance), half landmarks (by how many Wikipedia languages cover them)
        towns = sorted((x for x in todo if x['type'] == 'town'), key=lambda x: -x['fame'])
        marks = sorted((x for x in todo if x['type'] not in ('town', 'saho place')), key=lambda x: -x['fame'])
        rest = sorted((x for x in todo if x['type'] == 'saho place'), key=lambda x: x['name'] or '')
        pick = (towns[:BATCH_SIZE // 2] + marks[:BATCH_SIZE // 2])
        pick += [x for x in towns[BATCH_SIZE // 2:] + marks[BATCH_SIZE // 2:] + rest if x not in pick][:BATCH_SIZE - len(pick)]
        pick = sorted(pick, key=lambda x: (x['area'], -x['fame']))
        items = [x['key'] for x in pick]
        note = 'Best-known places without a story, grouped by province: ' + ', '.join(sorted({x['area_name'] for x in pick}))
    else:
        reg, _ = people()
        todo = [r for r in reg if not r['has_card'] and r.get('priority') in ('A', 'B') and r['key'] not in busy]
        todo.sort(key=lambda r: ('AB'.index(r['priority']), -(r.get('sl') or 0)))
        items = [r['key'] for r in todo[:BATCH_SIZE]]
        note = 'Best-known people in the register without a card (check each tie to South Africa first; skip with a note if there is none)'
    b = {'id': f'{kind}-{n:03d}', 'kind': kind, 'created': datetime.date.today().isoformat(), 'items': items,
         'assigned': None, 'status': 'open', 'note': note}
    write_lines(QUEUE, q + [b])
    print(f"added {b['id']} with {len(items)} items")


# ------------------------------------------------------------------ report
def report():
    idx, levels, stories = story_index()
    P = places()
    for x in P:
        sid = idx.get(('qid', x['qid'])) or idx.get(('name', (x['name'] or '').lower()))
        x['story'] = sid; x['level'] = levels.get(sid) if sid else None
    reg, recs = people()
    q = queue()
    L = ['started', 'bronze', 'silver', 'gold']
    row = lambda xs: [sum(1 for x in xs if x['level'] == l) for l in L]
    out = ['# Coverage report', '',
           f'*Made by `python3 scripts/coverage.py` on {datetime.date.today().isoformat()}. Do not edit by hand. '
           'What the levels mean: `docs/place-story-format.md`. How batches work: `docs/queue/README.md`.*', '',
           '## Places (South Africa, Lesotho, Eswatini)', '',
           '| Kind | Places | No story | Started | Bronze | Silver | Gold |', '|---|---|---|---|---|---|---|']
    kinds = {}
    for x in P: kinds.setdefault('town or city' if x['type'] == 'town' else 'SAHO place' if x['type'] == 'saho place' else 'point of interest', []).append(x)
    for k, xs in sorted(kinds.items()):
        out.append(f"| {k} | {len(xs)} | {sum(1 for x in xs if not x['story'])} | " + ' | '.join(map(str, row(xs))) + ' |')
    out.append(f"| **all** | **{len(P)}** | **{sum(1 for x in P if not x['story'])}** | " + ' | '.join(f'**{n}**' for n in row(P)) + ' |')
    out += ['', '| Province | Places | With a story |', '|---|---|---|']
    by = {}
    for x in P: by.setdefault(x['area_name'], []).append(x)
    for a, xs in sorted(by.items()):
        out.append(f"| {a} | {len(xs)} | {sum(1 for x in xs if x['story'])} |")
    out += ['', '### Place stories so far', '', '| Story | Level |', '|---|---|']
    for s in stories: out.append(f"| {s['id']} | {levels.get(s['id'])} |")
    A = [r for r in reg if r.get('priority') == 'A']; B = [r for r in reg if r.get('priority') == 'B']
    ph = sum(1 for r in recs if 'placeholder' in (r.get('tags') or []))
    out += ['', '## People', '',
            f"- Person cards: {len(recs)} (of which {ph} placeholders: named in a record, story not yet written).",
            f"- Register, best-known (A): {len(A)}, with a card: {sum(r['has_card'] for r in A)}.",
            f"- Register, well-known (B): {len(B)}, with a card: {sum(r['has_card'] for r in B)}.",
            '- The register misses visitors (people who lived, fought, studied or worked here without being born or buried here); batches note them as they turn up.',
            '', '## Batches', '', '| Batch | Kind | Items | Done | Assigned | Status |', '|---|---|---|---|---|---|']
    done_place = {x['key'] for x in P if x['story']}
    done_person = {r['key'] for r in reg if r['has_card']}
    for b in q:
        d = sum(1 for k in b['items'] if k in done_place or k in done_person or k in (b.get('skipped') or {}))
        out.append(f"| {b['id']} | {b['kind']} | {len(b['items'])} | {d} | {b.get('assigned') or '—'} | {b['status']} |")
    if not q: out.append('| — | | | | | |')
    (ROOT / 'docs/coverage.md').write_text('\n'.join(out) + '\n', encoding='utf-8')
    # a readable list per batch (names, kind, province, done or not) for the owner and whoever fills it
    byk = {x['key']: x for x in P}; byr = {r['key']: r for r in reg}
    for b in q:
        rows = [f"# Batch {b['id']}", '',
                f"*{b['note']}. Status: **{b['status']}**, assigned to: **{b.get('assigned') or 'nobody yet'}**. "
                f"Made by `scripts/coverage.py`; the fact sheet is `docs/queue/packets/{b['id']}.json`; the rules are in `docs/queue/README.md`.*", '',
                '| # | Name | Kind | Province or country | Key | Done or skipped |', '|---|---|---|---|---|---|']
        for n, k in enumerate(b['items'], 1):
            x = byk.get(k); r = byr.get(k)
            if x: name, kind, area, done = x['name'], x['type'], x['area_name'], bool(x['story'])
            elif r: name, kind, area, done = r.get('name'), 'person', r.get('born_place') or '', r['has_card']
            else: name, kind, area, done = '?', '?', '', False
            q_id = k.split(':')[-1]
            key = f"[{k}](https://www.wikidata.org/wiki/{q_id})" if q_id.startswith('Q') else k
            skip = (b.get('skipped') or {}).get(k)
            mark = '✅' if done else f'skipped: {skip}' if skip else ''
            rows.append(f"| {n} | {name} | {kind} | {area} | {key} | {mark} |")
        (ROOT / f"docs/queue/{b['id']}.md").write_text('\n'.join(rows) + '\n', encoding='utf-8')
    print('wrote docs/coverage.md:', len(P), 'places,', sum(1 for x in P if x['story']), 'with a story;', len(recs), 'person cards')


if __name__ == '__main__':
    if '--new-batch' in sys.argv:
        new_batch(sys.argv[sys.argv.index('--new-batch') + 1])
    report()
