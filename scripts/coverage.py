"""Coverage report and work queue for filling the atlas (owner's go-ahead, 18 Dec 2026).

    python3 scripts/coverage.py                      # writes docs/coverage.md
    python3 scripts/coverage.py --new-batch places   # adds the next batch of 40 places to docs/queue/batches.json
    python3 scripts/coverage.py --new-batch people   # adds the next batch of 40 people
    python3 scripts/coverage.py --new-batch models   # adds the next batch of 40 monuments and heritage sites for 3D specs
    python3 scripts/coverage.py --new-batch models --all   # every remaining one, in batches of 40, Claude and ChatGPT in turn

What counts as covered:
  places  a place story in data/place-stories.json matches it (level by scripts/story-level.mjs: Bronze/Silver/Gold)
  people  a person record exists (data/people.json) for a register person, matched by Wikidata id or name
  models  a spec line exists in data/model-specs.json (the map model); the detailed model is a VIEWERS entry in
          js/replica-viewer.js, built only from the owner's photographs (docs/queue/photos-needed.md lists them)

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


# ------------------------------------------------------------------ monuments and heritage sites (3D models)
# Tiers, in the order they are queued: 1 the atlas's own dated site records; 2 monuments, forts, heritage sites,
# lighthouses, cemeteries, prisons and bridges; 3 places of worship, museums and archaeological sites; 4 historic houses.
MODEL_TIERS = {'monument': 2, 'fort': 2, 'heritage': 2, 'lighthouse': 2, 'cemetery': 2, 'prison': 2, 'bridge': 2,
               'religious': 3, 'museum': 3, 'archaeology': 3, 'historic-house': 4}


DETAILED_MODELS = {}


def model_state():
    viewer = (ROOT / 'js/replica-viewer.js').read_text(encoding='utf-8')
    detailed = set(re.findall(r"^\s*'([^']+)'\s*:\s*\{", viewer, re.M))
    specs = {x['id']: x for x in lines(ROOT / 'data/model-specs.json')} if (ROOT / 'data/model-specs.json').exists() else {}
    return detailed, specs


def monuments():
    detailed, specs = model_state()
    words = lambda s: {w for w in re.findall(r'[a-z]{4,}', (s or '').lower()) if w not in ('monument', 'memorial', 'statue', 'national', 'south', 'africa', 'site', 'house', 'church')}
    sites = []
    for r in lines(ROOT / 'data/sites.json'):
        loc = r.get('loc') or {}
        if loc.get('lat') is None: continue
        sites.append({'key': f"site:{r['id']}", 'id': r['id'], 'name': r['title'], 'type': r.get('site_type') or 'site', 'lng': loc['lng'], 'lat': loc['lat'],
                      'tier': 1, 'fame': (r.get('prominence') or 1) * 100, 'words': words(r['title']) | {w for a in r.get('alt_titles') or [] for w in words(a)}})
    out = list(sites)
    pois = [x for x in places() if x['type'] in MODEL_TIERS]
    for x in pois:
        near = [r for r in sites if km((x['lng'], x['lat']), (r['lng'], r['lat'])) < .4 and (words(x['name']) & r['words'] or km((x['lng'], x['lat']), (r['lng'], r['lat'])) < .05)]
        if near: continue                                    # the same object already has a site record
        out.append({**x, 'id': x['qid'], 'tier': MODEL_TIERS[x['type']]})
    for x in out:
        if 'area' not in x: x['area'], x['area_name'] = area_of(x['lng'], x['lat'])
        x['detailed'] = x['id'] in detailed; x['spec'] = specs.get(x['id'])
    keep = [x for x in out if x['area']]
    DETAILED_MODELS.update({x['key']: x for x in keep if x['detailed']})   # done: listed in batch lists, not counted
    return [x for x in keep if not x['detailed']], specs


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[1], a[0], b[1], b[0]))
    return 6371 * 2 * math.asin(math.sqrt(math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2))


# ------------------------------------------------------------------ queue
def queue():
    return lines(QUEUE) if QUEUE.exists() else []


def new_batch(kind, every=False):
    q = queue()
    same = [b for b in q if b['kind'] == kind]                # a place story and a 3D spec for the same place are different work
    busy = {k for b in same if b.get('status') != 'done' for k in b['items']}
    busy |= {k for b in same for k in (b.get('skipped') or {})}  # checked and skipped: never queue again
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
    elif kind == 'models':
        todo = [x for x in monuments()[0] if not x['spec'] and x['key'] not in busy]
        if not todo: print('nothing left to queue'); return False
        pick = sorted(todo, key=lambda x: (x['tier'], -x['fame']))[:BATCH_SIZE]     # a batch runs on into the next tier
        tiers = sorted({x['tier'] for x in pick})
        pick = sorted(pick, key=lambda x: (x['tier'], x['area'], -x['fame']))
        items = [x['key'] for x in pick]
        names = {1: 'the atlas\'s own dated monuments and heritage sites', 2: 'monuments, forts, heritage sites, lighthouses, cemeteries, prisons and bridges',
                 3: 'places of worship, museums and archaeological sites', 4: 'historic houses'}
        what = '; '.join(names[t] for t in tiers)
        note = (f"3D model specs, tier {' and '.join(map(str, tiers))}: {what}, grouped by province: " + ', '.join(sorted({x['area_name'] for x in pick})) +
                '. One spec line each in data/model-specs.json (docs/model-specs.md)')
    else:
        reg, _ = people()
        todo = [r for r in reg if not r['has_card'] and r.get('priority') in ('A', 'B') and r['key'] not in busy]
        todo.sort(key=lambda r: ('AB'.index(r['priority']), -(r.get('sl') or 0)))
        items = [r['key'] for r in todo[:BATCH_SIZE]]
        note = 'Best-known people in the register without a card (check each tie to South Africa first; skip with a note if there is none)'
    # model batches go to Claude and ChatGPT in turn (owner, 18 Dec 2026: "separate batches … for Claude … as well as ChatGPT")
    who = (None if kind != 'models' else 'claude' if n % 2 else 'chatgpt')
    b = {'id': f'{kind}-{n:03d}', 'kind': kind, 'created': datetime.date.today().isoformat(), 'items': items,
         'assigned': who, 'status': 'open', 'note': note}
    write_lines(QUEUE, q + [b])
    print(f"added {b['id']} with {len(items)} items" + (f' for {who}' if who else ''))
    return True


# ------------------------------------------------------------------ report
def report():
    idx, levels, stories = story_index()
    P = places()
    for x in P:
        sid = idx.get(('qid', x['qid'])) or idx.get(('name', (x['name'] or '').lower()))
        x['story'] = sid; x['level'] = levels.get(sid) if sid else None
    reg, recs = people()
    M, specs = monuments()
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
            '', '## 3D models (monuments and heritage sites)', '',
            '*Two-fold (owner, 18 Dec 2026): a map model from a researched spec, shown from the unveiling or building date; and a detailed '
            'model in the viewer, built only from the owner\'s photographs. How: `docs/model-specs.md`. Photos wanted: `docs/queue/photos-needed.md`.*', '',
            '| Tier | What | Objects | With a spec (map model) |', '|---|---|---|---|']
    for t, what in ((1, 'site records'), (2, 'monuments, forts, heritage, lighthouses, cemeteries, prisons, bridges'), (3, 'worship, museums, archaeology'), (4, 'historic houses')):
        xs = [x for x in M if x['tier'] == t]
        out.append(f"| {t} | {what} | {len(xs)} | {sum(1 for x in xs if x['spec'])} |")
    out += ['', 'Detailed models already in the viewer are not counted here.',
            '', '## Batches', '', '| Batch | Kind | Items | Done | Assigned | Status |', '|---|---|---|---|---|---|']
    done_place = {x['key'] for x in P if x['story']}
    done_person = {r['key'] for r in reg if r['has_card']}
    done_model = {x['key'] for x in M if x['spec']}
    for b in q:
        d = sum(1 for k in b['items'] if k in done_place or k in done_person or k in done_model or k in (b.get('skipped') or {}))
        out.append(f"| {b['id']} | {b['kind']} | {len(b['items'])} | {d} | {b.get('assigned') or '—'} | {b['status']} |")
    if not q: out.append('| — | | | | | |')
    (ROOT / 'docs/coverage.md').write_text('\n'.join(out) + '\n', encoding='utf-8')
    # a readable list per batch (names, kind, province, done or not) for the owner and whoever fills it
    byk = {x['key']: x for x in P}; byr = {r['key']: r for r in reg}; bym = {x['key']: x for x in M}
    for b in q:
        rows = [f"# Batch {b['id']}", '',
                f"*{b['note']}. Status: **{b['status']}**, assigned to: **{b.get('assigned') or 'nobody yet'}**. "
                f"Made by `scripts/coverage.py`; the fact sheet is `docs/queue/packets/{b['id']}.json`; the rules are in `docs/queue/README.md`.*", '',
                '| # | Name | Kind | Province or country | Key | Done or skipped |', '|---|---|---|---|---|---|']
        for n, k in enumerate(b['items'], 1):
            x = byk.get(k) if b['kind'] != 'models' else None; r = byr.get(k); mm = (bym.get(k) or DETAILED_MODELS.get(k)) if b['kind'] == 'models' else None
            if mm: name, kind, area, done = mm['name'], mm['type'], mm['area_name'], bool(mm['spec']) or mm['detailed']
            elif x: name, kind, area, done = x['name'], x['type'], x['area_name'], bool(x['story'])
            elif r: name, kind, area, done = r.get('name'), 'person', r.get('born_place') or '', r['has_card']
            else: name, kind, area, done = '?', '?', '', False
            q_id = k.split(':')[-1]
            key = f"[{k}](https://www.wikidata.org/wiki/{q_id})" if re.fullmatch(r'Q\d+', q_id) else k
            skip = (b.get('skipped') or {}).get(k)
            mark = '✅' if done else f'skipped: {skip}' if skip else ''
            rows.append(f"| {n} | {name} | {kind} | {area} | {key} | {mark} |")
        (ROOT / f"docs/queue/{b['id']}.md").write_text('\n'.join(rows) + '\n', encoding='utf-8')
    # the owner's photo list: every monument with a map model, what to photograph for its detailed model
    rows = ['# Photographs wanted for detailed 3D models', '',
            '*Made by `scripts/coverage.py`; do not edit by hand. A detailed model (the "Explore the 3D model" view) is built only from the owner\'s '
            'own high-resolution photographs: all four sides, the top or an aerial view if possible, every plaque and inscription straight on, '
            'close-ups of figures and reliefs, and the surroundings. Send them in chat with the name; Claude builds the model and moves it to "built".*', '',
            '| # | Monument or site | Type | Province | Unveiled or built | What to photograph | Detail |', '|---|---|---|---|---|---|---|']
    n = 0
    for x in sorted((x for x in M if x['spec']), key=lambda x: (x['area'], x['name'] or '')):
        sp = x['spec']; n += 1
        rows.append(f"| {n} | {x['name']} | {sp.get('type')} | {x['area_name']} | {sp.get('unveiled') or sp.get('built') or ''} | "
                    f"{'; '.join(sp.get('photo_needs') or []) or 'all sides, plaques, details, surroundings'} | {sp.get('detail', 'awaiting-photos')} |")
    if not n: rows.append('| — | No specs yet: the map models come first, batch by batch. | | | | | |')
    (ROOT / 'docs/queue/photos-needed.md').write_text('\n'.join(rows) + '\n', encoding='utf-8')
    print('wrote docs/coverage.md:', len(P), 'places,', sum(1 for x in P if x['story']), 'with a story;', len(recs), 'person cards;',
          len(M), 'monuments and sites,', sum(1 for x in M if x['spec']), 'with a spec')


if __name__ == '__main__':
    if '--new-batch' in sys.argv:
        kind = sys.argv[sys.argv.index('--new-batch') + 1]
        while new_batch(kind) and '--all' in sys.argv: pass
    report()
