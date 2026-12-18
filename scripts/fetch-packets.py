"""Fact sheets ("packets") for a batch in docs/queue/batches.json (owner's go-ahead, 18 Dec 2026).

    python3 scripts/fetch-packets.py places-001      # one batch
    python3 scripts/fetch-packets.py                 # every batch that has no fact sheet yet

Runs on GitHub (.github/workflows/fetch-packets.yml), where the network is open; it writes
docs/queue/packets/<batch>.json. A fact sheet gathers, per item, what Wikidata and Wikipedia say (names, what a place
is named after, old and official names with dates, founding, heritage status, a picture with its licence; for a person
the dates, places, schooling, war service, residence and burial, and the paragraphs of the Wikipedia article that touch
South Africa) and what the atlas already holds (its text, facts, records nearby or naming it). The writer then works
from the sheet instead of researching from scratch, which is where AI time and credits go.

Wikipedia text is CC BY-SA and here only as research notes: never copy it into the atlas; write original text, cite
the article only for facts it supports, and look for a better source for anything important (Tier A where possible).
No photographs of people are fetched (atlas rule).
"""
import json, math, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
QUEUE = ROOT / 'docs/queue/batches.json'
OUT = ROOT / 'docs/queue/packets'
UA = 'SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; fact sheets for editors)'
LANGS = 'en|af|zu|xh|st|tn|nso|ss|ve|ts|pt|nl|de'
SA_WORDS = re.compile(r'South Africa|Cape (Colony|Town|of Good Hope)|\bthe Cape\b|Natal|Transvaal|Orange Free State|Orange River|Johannesburg|Pretoria|Durban|'
                      r'Bloemfontein|Kimberley|Port Elizabeth|Gqeberha|East London|Pietermaritzburg|Boer|Zulu|Xhosa|apartheid|Soweto|Basutoland|Lesotho|'
                      r'Swaziland|Eswatini|Witwatersrand|Rand\b|Robben Island|Stellenbosch|Grahamstown|Makhanda|Ladysmith|Mafeking|Mahikeng|Kruger', re.I)
NAME_HEADS = re.compile(r'^(name|names|etymology|toponymy|naming|origin of the name|naam|etimologie|naamgewing|history|geskiedenis|early life|biography)', re.I)


def get(url, params, tries=4):
    q = url + '?' + urllib.parse.urlencode(params)
    for i in range(tries):
        try:
            req = urllib.request.Request(q, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:  # noqa: BLE001 - network hiccups: wait and retry
            print('  retry', i + 1, e, file=sys.stderr); time.sleep(3 * (i + 1))
    return {}


def lines(path):
    return [json.loads(l.strip().rstrip(',')) for l in open(path, encoding='utf-8') if l.strip().startswith('{')]


# ------------------------------------------------------------------ Wikidata
def entities(ids, props='labels|descriptions|aliases|claims|sitelinks', langs=LANGS):
    out = {}
    ids = [i for i in dict.fromkeys(ids) if re.fullmatch(r'Q\d+', i or '')]
    for k in range(0, len(ids), 50):
        params = {'action': 'wbgetentities', 'ids': '|'.join(ids[k:k + 50]), 'props': props, 'languages': langs, 'format': 'json'}   # read-only: no maxlag
        d = get('https://www.wikidata.org/w/api.php', params)
        for wait in (20, 40, 60):                      # Wikidata asks callers to wait while it is lagged
            if d.get('error', {}).get('code') != 'maxlag': break
            time.sleep(wait); d = get('https://www.wikidata.org/w/api.php', params)
        if 'error' in d or not d.get('entities'):      # say why, then try once more with English and Afrikaans only
            print('  wikidata:', json.dumps(d.get('error', d))[:300], file=sys.stderr)
            d = get('https://www.wikidata.org/w/api.php', {**params, 'languages': 'en|af'})
            if 'error' in d: print('  wikidata again:', json.dumps(d['error'])[:300], file=sys.stderr)
        out.update(d.get('entities', {})); time.sleep(0.5)
    return out


def claims(e, pid):
    return [c for c in e.get('claims', {}).get(pid, []) if c.get('rank') != 'deprecated']


def val(c):
    dv = c.get('mainsnak', {}).get('datavalue', {})
    v = dv.get('value')
    t = dv.get('type')
    if t == 'wikibase-entityid': return v.get('id')
    if t == 'time': return v['time'].lstrip('+')[:10].replace('-00', '')
    if t == 'monolingualtext': return {'text': v['text'], 'lang': v['language']}
    if t == 'quantity': return v['amount'].lstrip('+')
    if t == 'globecoordinate': return {'lat': v['latitude'], 'lng': v['longitude']}
    return v


def qual(c, pid):
    out = []
    for q in c.get('qualifiers', {}).get(pid, []):
        dv = q.get('datavalue', {})
        if dv.get('type') == 'time': out.append(dv['value']['time'].lstrip('+')[:10].replace('-00', ''))
        elif dv.get('type') == 'wikibase-entityid': out.append(dv['value']['id'])
    return out[0] if out else None


def label(ents, q, lang='en'):
    e = ents.get(q, {})
    return e.get('labels', {}).get(lang, {}).get('value') or e.get('labels', {}).get('en', {}).get('value') or q


# ------------------------------------------------------------------ Wikipedia and Commons
def article(lang, title):
    if not title: return None
    d = get(f'https://{lang}.wikipedia.org/w/api.php', {'action': 'query', 'prop': 'extracts', 'explaintext': 1, 'titles': title,
                                                       'redirects': 1, 'format': 'json', 'formatversion': 2})
    pages = d.get('query', {}).get('pages', [])
    if not pages or 'extract' not in pages[0]: return None
    text = pages[0]['extract']; time.sleep(0.3)
    parts = re.split(r'\n(={2,})\s*(.+?)\s*\1\n', '\n' + text)
    lead = parts[0].strip()
    sections = {}
    for i in range(1, len(parts) - 2, 3):
        head, body = parts[i + 1], parts[i + 2].strip()
        if body and NAME_HEADS.match(head): sections[head] = body[:3000]
    return {'title': pages[0]['title'], 'url': f'https://{lang}.wikipedia.org/wiki/' + urllib.parse.quote(pages[0]['title'].replace(' ', '_')),
            'licence': 'CC BY-SA 4.0 (research notes only; do not copy)', 'lead': lead[:1500], 'sections': sections, 'full': text}


def commons_image(filename):
    if not filename: return None
    d = get('https://commons.wikimedia.org/w/api.php', {'action': 'query', 'titles': 'File:' + filename, 'prop': 'imageinfo',
                                                       'iiprop': 'url|extmetadata', 'iiurlwidth': 800, 'format': 'json', 'formatversion': 2})
    pages = d.get('query', {}).get('pages', [])
    if not pages or not pages[0].get('imageinfo'): return None
    ii = pages[0]['imageinfo'][0]; md = ii.get('extmetadata', {})
    strip = lambda s: re.sub(r'<[^>]+>', '', (s or {}).get('value', '')).strip()
    return {'file': filename, 'url': ii.get('thumburl') or ii.get('url'), 'page': ii.get('descriptionurl'), 'credit': strip(md.get('Artist')),
            'licence': strip(md.get('LicenseShortName')), 'date': strip(md.get('DateTimeOriginal'))[:40], 'description': strip(md.get('ImageDescription'))[:300]}


# ------------------------------------------------------------------ what the atlas already holds
def atlas_context():
    idx = json.load(open(ROOT / 'data/index.json'))
    recs = [r for f in idx['files'] for r in lines(ROOT / 'data' / f)]
    poi_text = json.load(open(ROOT / 'data/poi-text.json')); town_text = json.load(open(ROOT / 'data/town-text.json'))
    facts = json.load(open(ROOT / 'data/facts.json')); saho = json.load(open(ROOT / 'data/saho-links.json'))
    places = {}
    for f in json.load(open(ROOT / 'geo/places.geojson'))['features']:
        p = f['properties']
        if p.get('qid'): places[f"town:{p['qid']}"] = {'name': p.get('name_en'), 'name_af': p.get('name_af'), 'lng': f['geometry']['coordinates'][0], 'lat': f['geometry']['coordinates'][1], 'qid': p['qid'], 'type': 'town'}
    for g in ('geo/poi.geojson', 'geo/saho-places.geojson'):
        for f in json.load(open(ROOT / g))['features']:
            p = f['properties']
            places[f"poi:{p['qid']}"] = {'name': p.get('name'), 'name_af': p.get('name_af'), 'lng': f['geometry']['coordinates'][0], 'lat': f['geometry']['coordinates'][1], 'qid': p['qid'], 'type': p.get('kind'), 'url': p.get('url')}
    return recs, poi_text, town_text, facts, saho, places


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[1], a[0], b[1], b[0]))
    return 6371 * 2 * math.asin(math.sqrt(math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2))


def rec_brief(r):
    return {'id': r['id'], 'kind': r['kind'], 'title': r.get('title'), 'date': r.get('start') or (r.get('born') or {}).get('date')}


# ------------------------------------------------------------------ packets
def place_packets(items, ctx):
    recs, poi_text, town_text, facts, saho, places = ctx
    found = {k: places[k] for k in items if k in places}
    ents = entities([p['qid'] for p in found.values()])
    refs = set()
    for e in ents.values():
        for pid in ('P138', 'P31', 'P1435', 'P131', 'P17'):
            refs.update(x for x in map(val, claims(e, pid)) if isinstance(x, str))
    names = entities(list(refs), props='labels', langs='en|af')
    out = []
    for k in items:
        p = found.get(k)
        if not p: out.append({'key': k, 'error': 'not found in the atlas'}); continue
        e = ents.get(p['qid'], {})
        wd = None
        if e:
            img = next((val(c) for c in claims(e, 'P18')), None)
            wd = {'qid': p['qid'], 'url': f"https://www.wikidata.org/wiki/{p['qid']}",
                  'labels': {l: v['value'] for l, v in e.get('labels', {}).items()},
                  'aliases_en': [a['value'] for a in e.get('aliases', {}).get('en', [])][:10],
                  'description': e.get('descriptions', {}).get('en', {}).get('value'),
                  'instance_of': [label(names, x) for x in map(val, claims(e, 'P31'))],
                  'named_after': [{'qid': x, 'en': label(names, x), 'af': label(names, x, 'af')} for x in map(val, claims(e, 'P138'))],
                  'official_names': [{**val(c), 'from': qual(c, 'P580'), 'to': qual(c, 'P582')} for c in claims(e, 'P1448') if isinstance(val(c), dict)],
                  'native_labels': [val(c) for c in claims(e, 'P1705')],
                  'inception': next((val(c) for c in claims(e, 'P571')), None),
                  'opened': next((val(c) for c in claims(e, 'P1619')), None),
                  'heritage': [{'label': label(names, val(c)), 'from': qual(c, 'P580')} for c in claims(e, 'P1435')],
                  'located_in': [label(names, x) for x in map(val, claims(e, 'P131'))],
                  'image_now': commons_image(img) if img else None}
        sl = e.get('sitelinks', {})
        en = article('en', sl.get('enwiki', {}).get('title')); af = article('af', sl.get('afwiki', {}).get('title'))
        for a in (en, af):
            if a: a.pop('full', None)
        near = sorted(((km((p['lng'], p['lat']), (r['loc']['lng'], r['loc']['lat'])), r) for r in recs
                       if isinstance(r.get('loc'), dict) and r['loc'].get('lat') is not None), key=lambda x: x[0])
        nm = (p['name'] or '').lower()
        mention = [r for r in recs if nm and len(nm) > 3 and nm in json.dumps([r.get('title'), r.get('place_label'), r.get('place_words'), r.get('summary')]).lower()]
        tx = poi_text.get(p['qid']) or town_text.get(p['qid']) or {}
        wiki_title = urllib.parse.unquote(tx['url'].split('/wiki/')[1]).replace('_', ' ') if tx.get('url', '').count('/wiki/') else None
        out.append({'key': k, 'name': p['name'], 'name_af': p.get('name_af'), 'type': p['type'], 'lng': p['lng'], 'lat': p['lat'],
                    'atlas': {'card_text': tx.get('extract'), 'facts': facts.get(wiki_title or '', []) or facts.get(p['name'] or '', []),
                              'saho': saho.get(p['qid']) or p.get('url'),
                              'records_within_10_km': [dict(rec_brief(r), km=round(d, 1)) for d, r in near if d <= 10][:15],
                              'records_naming_it': [rec_brief(r) for r in mention][:15]},
                    'wikidata': wd, 'wikipedia': {'en': en, 'af': af}})
        print(' ', k, p['name'], '✓' if wd else '(no Wikidata)')
    return out


def person_packets(items, ctx):
    recs = ctx[0]
    reg = {(f"person:{r['qid']}" if r.get('qid') else f"person:saho:{r.get('saho_id')}" if r.get('saho_id') else f"person:name:{r['name']}"): r
           for r in json.load(open(ROOT / 'data/registers/people.json'))}
    qids = [k.split(':', 1)[1] for k in items if re.fullmatch(r'person:Q\d+', k)]
    ents = entities(qids)
    refs = set()
    for e in ents.values():
        for pid in ('P19', 'P20', 'P551', 'P69', 'P607', 'P119', 'P106', 'P27', 'P108', 'P800', 'P39'):
            refs.update(x for x in map(val, claims(e, pid)) if isinstance(x, str))
    names = entities(list(refs), props='labels|claims', langs='en|af')
    place = lambda q: {'qid': q, 'en': label(names, q), 'af': label(names, q, 'af'),
                       'coords': next((val(c) for c in claims(names.get(q, {}), 'P625')), None)}
    out = []
    for k in items:
        r = reg.get(k, {}); q = k.split(':', 1)[1] if re.fullmatch(r'person:Q\d+', k) else None
        e = ents.get(q, {}) if q else {}
        wd = None
        if e:
            dated = lambda pid: [{**place(val(c)), 'from': qual(c, 'P580'), 'to': qual(c, 'P582'), 'at': qual(c, 'P585')} for c in claims(e, pid) if isinstance(val(c), str)]
            wd = {'qid': q, 'url': f'https://www.wikidata.org/wiki/{q}', 'labels': {l: v['value'] for l, v in e.get('labels', {}).items() if l in ('en', 'af')},
                  'description': e.get('descriptions', {}).get('en', {}).get('value'),
                  'born': {'date': next((val(c) for c in claims(e, 'P569')), None), 'place': next((place(val(c)) for c in claims(e, 'P19')), None)},
                  'died': {'date': next((val(c) for c in claims(e, 'P570')), None), 'place': next((place(val(c)) for c in claims(e, 'P20')), None)},
                  'residence': dated('P551'), 'educated_at': dated('P69'), 'wars': [label(names, x) for x in map(val, claims(e, 'P607'))],
                  'buried': [place(x) for x in map(val, claims(e, 'P119')) if isinstance(x, str)],
                  'citizenship': [label(names, x) for x in map(val, claims(e, 'P27'))], 'occupation': [label(names, x) for x in map(val, claims(e, 'P106'))][:6],
                  'positions': [{'en': label(names, val(c)), 'from': qual(c, 'P580'), 'to': qual(c, 'P582')} for c in claims(e, 'P39')][:8],
                  'notable_work': [label(names, x) for x in map(val, claims(e, 'P800'))][:6]}
        sl = e.get('sitelinks', {})
        en = article('en', sl.get('enwiki', {}).get('title')) if e else None
        af = article('af', sl.get('afwiki', {}).get('title')) if e else None
        sa = []
        if en:
            sa = [para.strip()[:1200] for para in en.pop('full').split('\n') if SA_WORDS.search(para) and len(para) > 60][:8]
        if af: af.pop('full', None)
        nm = r.get('name') or (wd or {}).get('labels', {}).get('en')
        mention = [x for x in recs if nm and nm.lower() in json.dumps([x.get('title'), x.get('summary'), x.get('detail')]).lower()]
        out.append({'key': k, 'name': nm, 'register': {kk: r.get(kk) for kk in ('born', 'born_place', 'died', 'died_place', 'desc', 'reasons', 'priority', 'sl', 'enwiki', 'saho') if r.get(kk) is not None},
                    'wikidata': wd, 'wikipedia': {'en': en, 'af': af, 'en_paragraphs_on_south_africa': sa},
                    'atlas': {'records_naming_them': [rec_brief(x) for x in mention][:15]},
                    'check': 'Confirm the tie to South Africa from these notes and a second source; if there is none, skip this person with a note.'})
        print(' ', k, nm, '✓' if wd else '(no Wikidata)')
    return out


def model_packets(items, ctx):
    """For a models batch: what the atlas holds (the site record or point of interest) and what Wikidata says about the
    object itself: height, width, length, material, makers, dates built, opened and removed, heritage status, the
    coordinates and a link to a Commons picture (reference only: never copied, traced or shown). Keys are site:<id> or poi:<qid>."""
    recs, poi_text, town_text, facts, saho, places = ctx
    byid = {r['id']: r for r in recs}
    srcs = {s['id']: s for s in lines(ROOT / 'data/sources.json')}
    lights = {l['id']: l for l in lines(ROOT / 'data/lighthouses.json')}
    qids = [k.split(':', 1)[1] for k in items if k.startswith('poi:')]
    ents = entities(qids)
    refs = set()
    for e in ents.values():
        for pid in ('P31', 'P186', 'P170', 'P84', 'P1435', 'P131', 'P547'):
            refs.update(x for x in map(val, claims(e, pid)) if isinstance(x, str))
    names = entities(list(refs), props='labels', langs='en|af')
    num = lambda e, pid: [{'amount': val(c), 'unit': (c.get('mainsnak', {}).get('datavalue', {}).get('value', {}).get('unit') or '').rsplit('/', 1)[-1]} for c in claims(e, pid)]
    out = []
    for k in items:
        kind, ident = k.split(':', 1)
        item = {'key': k, 'spec_id': ident}
        if kind == 'site':
            r = byid.get(ident)
            if not r: out.append({**item, 'error': 'no such site record'}); continue
            item.update(name=r.get('title'), name_af=(r.get('i18n', {}).get('af') or {}).get('title'), type=r.get('site_type'), date=r.get('start'),
                        loc=r.get('loc'), atlas={'summary': r.get('summary'), 'dimensions': r.get('dimensions'), 'builders': r.get('builders'),
                        'heritage': r.get('heritage'), 'phases': [{'type': p.get('type'), 'date': p.get('date'), 'note': p.get('note')} for p in r.get('phases') or []],
                        'status_today': r.get('status_today'), 'sources': [{'id': i, 'title': srcs.get(i, {}).get('title'), 'url': srcs.get(i, {}).get('url')} for i in r.get('sources') or []]})
            out.append(item); print(' ', k, r.get('title')); continue
        p = places.get(k)
        if not p and ident in lights:                       # coastal lights kept in data/lighthouses.json (no Wikidata id)
            l = lights[ident]
            item.update(name=f"{l['title']} Lighthouse", type='lighthouse', loc={'lng': l['lng'], 'lat': l['lat']},
                        atlas={'lighthouse': l, 'note': 'From data/lighthouses.json: first_light is the year the light was first shown.'})
            out.append(item); print(' ', k, item['name'], '(atlas lighthouse)'); continue
        if not p: out.append({**item, 'error': 'not found in the atlas'}); continue
        e = ents.get(ident, {})
        wd = None
        if e:
            img = next((val(c) for c in claims(e, 'P18')), None)
            wd = {'qid': ident, 'url': f'https://www.wikidata.org/wiki/{ident}', 'labels': {l: v['value'] for l, v in e.get('labels', {}).items() if l in ('en', 'af')},
                  'description': e.get('descriptions', {}).get('en', {}).get('value'),
                  'instance_of': [label(names, x) for x in map(val, claims(e, 'P31'))],
                  'coordinates': next((val(c) for c in claims(e, 'P625')), None),
                  'height': num(e, 'P2048'), 'width': num(e, 'P2049'), 'length': num(e, 'P2043'), 'elevation': num(e, 'P2044'),
                  'material': [label(names, x) for x in map(val, claims(e, 'P186'))],
                  'architectural_style': [label(names, x) for x in map(val, claims(e, 'P149'))],
                  'creator': [label(names, x) for x in map(val, claims(e, 'P170'))], 'architect': [label(names, x) for x in map(val, claims(e, 'P84'))],
                  'commemorates': [label(names, x) for x in map(val, claims(e, 'P547'))],
                  'inception': next((val(c) for c in claims(e, 'P571')), None), 'opened': next((val(c) for c in claims(e, 'P1619')), None),
                  'removed_or_demolished': next((val(c) for c in claims(e, 'P576')), None),
                  'heritage': [{'label': label(names, val(c)), 'from': qual(c, 'P580')} for c in claims(e, 'P1435')],
                  'located_in': [label(names, x) for x in map(val, claims(e, 'P131'))],
                  'picture_for_reference_only': commons_image(img) if img else None}
        sl = e.get('sitelinks', {})
        en = article('en', sl.get('enwiki', {}).get('title')); af = article('af', sl.get('afwiki', {}).get('title'))
        for a in (en, af):
            if a: a.pop('full', None)
        tx = poi_text.get(ident) or {}
        item.update(name=p['name'], name_af=p.get('name_af'), type=p['type'], loc={'lng': p['lng'], 'lat': p['lat']},
                    atlas={'card_text': tx.get('extract'), 'saho': saho.get(ident) or p.get('url')}, wikidata=wd, wikipedia={'en': en, 'af': af})
        out.append(item); print(' ', k, p['name'], '✓' if wd else '(no Wikidata)')
    return out


def build(batch, ctx):
    items = batch['items']
    print(batch['id'], len(items), 'items')
    body = place_packets(items, ctx) if batch['kind'] == 'places' else model_packets(items, ctx) if batch['kind'] == 'models' else person_packets(items, ctx)
    if items and not any(x.get('wikidata') or (batch['kind'] == 'models' and x.get('atlas')) for x in body):
        sys.exit(f"{batch['id']}: Wikidata returned nothing for any item; not writing an empty fact sheet")
    OUT.mkdir(parents=True, exist_ok=True)
    doc = {'batch': batch['id'], 'kind': batch['kind'], 'made': time.strftime('%Y-%m-%d'),
           'read_first': ('docs/chatgpt-playbook.md and docs/model-specs.md. Pictures are reference links only: never copy, trace or show them.' if batch['kind'] == 'models' else
                          'docs/chatgpt-playbook.md and docs/place-story-format.md. Wikipedia text is research notes (CC BY-SA): write original text; never copy.'),
           'items': body}
    (OUT / f"{batch['id']}.json").write_text(json.dumps(doc, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


if __name__ == '__main__':
    q = lines(QUEUE)
    want = sys.argv[1:] or [b['id'] for b in q if not (OUT / f"{b['id']}.json").exists()]
    ctx = atlas_context()
    for b in q:
        if b['id'] in want: build(b, ctx)
