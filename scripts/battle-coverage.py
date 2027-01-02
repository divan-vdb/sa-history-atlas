#!/usr/bin/env python3
"""Battle and skirmish coverage against the owner's template (D41): writes docs/battle-coverage.md.

For every engagement card (battles, sieges, skirmishes, attacks, raids, ambushes, massacres) it ticks the template
headings that have their own data: time of day, the place in words, the ground, beacons, interesting facts,
controversy, why it happened, who was involved, a battle plan, the two sides compared, connections, the storyline,
numbers and notes. Headings the browser works out from map layers (town, province, rivers) are not counted.
Run after a batch:  python3 scripts/battle-coverage.py
"""
import json, glob, re, collections
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
ENG = re.compile(r'battle|siege|skirmish|action at|attack|engagement|fight|ambush|raid|clash|massacre|relief of|assault|storming|capture of|surrender at', re.I)
recs, overviews = [], []
# a card whose dossier calls it a campaign overview (many battles in one card) is not an engagement: it is listed
# apart and not scored against the battle template (2 Jan 2027, request 68)
def is_overview(r): return 'overview' in ((r.get('dossier') or {}).get('kind') or '').lower()
for f in sorted(glob.glob(str(ROOT / 'data/events-*.json'))):
    for l in open(f):
        if l.startswith('{'):
            r = json.loads(l.rstrip().rstrip(','))
            if r.get('kind') == 'battle' or r.get('battle') or ('wars' in r.get('cats', []) and (ENG.search(r['title']) or {'battles', 'skirmishes', 'engagements', 'sieges', 'attacks'} & set(r.get('tags', [])))):
                (overviews if is_overview(r) else recs).append(r)
COLS = [('When', lambda r: bool(r.get('battle', {}).get('time_of_day'))),
        ('Place', lambda r: bool(r.get('place_words'))),
        ('Ground', lambda r: bool(r.get('battle', {}).get('terrain'))),
        ('Beacons', lambda r: bool(r.get('beacons'))),
        ('Facts', lambda r: len(r.get('interesting_facts', [])) >= 2),
        ('Controversy', lambda r: bool(r.get('debates') or r.get('discrepancies') or r.get('perspectives'))),
        ('Why', lambda r: bool(r.get('battle', {}).get('cause'))),
        ('Who', lambda r: bool(r.get('involved'))),
        ('Plan', lambda r: bool(r.get('battle'))),
        ('Sides', lambda r: bool(r.get('battle', {}).get('sides'))),
        ('Links', lambda r: len(r.get('links', [])) >= 2),
        ('Story', lambda r: bool(r.get('detail') or r.get('battle', {}).get('phases'))),
        ('Numbers', lambda r: len(r.get('figures', [])) >= 2)]
def score(r): return sum(1 for _, f in COLS if f(r))
full = [r for r in recs if score(r) >= 12]
out = ['# Battle and skirmish coverage', '',
       f'*Made by `scripts/battle-coverage.py`. {len(recs)} engagement cards; {len(full)} filled to the template (12 or more of the {len(COLS)} headings with their own data). Newest work first is not tracked here; see the progress log.*', '',
       'Headings: ' + ' · '.join(c for c, _ in COLS) + '.', '',
       '| Card | Date | Prom. | ' + ' | '.join(c for c, _ in COLS) + ' | Score |', '|' + '---|' * (len(COLS) + 4)]
for r in sorted(recs, key=lambda r: (-score(r), -r.get('prominence', 0), r['start'])):
    out.append(f"| {r['title']} (`{r['id']}`) | {r['start']} | {r.get('prominence', '')} | " + ' | '.join('✅' if f(r) else '' for _, f in COLS) + f' | {score(r)} |')
if overviews:
    out += ['', '## Campaign overviews (not scored)', '',
            'Cards that cover many battles at once; they carry facts, numbers, a debate and connections but no single battle plan.', '']
    out += [f"- {r['title']} (`{r['id']}`), {r['start']}–{r.get('end') or ''}" for r in overviews]
(ROOT / 'docs/battle-coverage.md').write_text('\n'.join(out) + '\n')
c = collections.Counter(score(r) for r in recs)
print(len(recs), 'engagements;', len(full), 'filled;', 'scores:', dict(sorted(c.items())))
