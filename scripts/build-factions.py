"""Which side a person stood on, for the atlas's side colours (owner, 9 Dec 2026):
Boers, Afrikaners, Voortrekkers and burghers in blue; British, Canadian, Australian and New Zealand soldiers in red;
the African kingdoms and peoples of the historical conflicts (Zulu, Xhosa, Khoikhoi, Ndebele, Sotho, Pedi, Griqua ...)
in orange. Everyone else keeps the card's usual colours.

The guess reads each person's tags, title and English summary; OVERRIDES fixes the cases the words get wrong.
Output: data/factions.json  { person id: "boer" | "british" | "african" }.
Run: python3 scripts/build-factions.py [--list]"""
import json, re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent

BOER = re.compile(r"\b(boers?|boer general|burghers?|voortrekkers?|trekkers?|afrikaners?|afrikaans|commandant(?:-general)?|"
                  r"south african republic|orange free state|transvaal (?:republic|volksraad|state|president)|volksraad|zar\b|"
                  r"free state president|bittereinders?|kommando|veldkornet|field cornet|national party)\b", re.I)
BRIT_MIL = re.compile(r"\b(british (?:army|soldier|officer|general|commander|military|cavalry|infantry|regiment)|"
                      r"(?:army|cavalry|infantry|artillery|naval) officer|field marshal|lieutenant[- ]general|major[- ]general|"
                      r"royal (?:navy|engineers|artillery|marines)|regiment|fusiliers|hussars|lancers|dragoons|highlanders|rifles|"
                      r"victoria cross|canadian|australian|new zealand)\b", re.I)
BRIT = re.compile(r"\b(british|english|scottish|irish|welsh|canadian|australian|new zealand)\b", re.I)
AFRICAN = re.compile(r"\b(zulu|xhosa|amaxhosa|khoikhoi|khoi|khoe|ndebele|matabele|sotho|basotho|pedi|bapedi|swazi|tswana|"
                     r"griqua|venda|mpondo|thembu|hlubi|mthethwa|ndwandwe|ngwane|korana|nama|gcaleka|rharhabe|ngqika|"
                     r"ama[a-z]+|bakwena|bangwaketse|barolong|bahurutshe|shangaan|gaza|tsonga)\b", re.I)
AFRICAN_ROLE = re.compile(r"\b(king|chief|paramount|induna|regent|prophet|commander|general|warrior|queen|prince|princess|councillor|army)\b", re.I)

# Hand fixes after reading the guesses (None = keep the usual colours)
OVERRIDES = {
    'per-jan-van-riebeeck': None,
    'per-willem-adriaan-van-der-stel': None,
    'per-moshoeshoe-i': 'african',
    'per-jacob-ludwig-dohne': None,
    'per-dick-king': None,
    'per-richard-winsloe': 'british',
    'per-george-pomeroy-colley': 'british',
    'per-alexander-biggar': None,
    'per-christian-woite': None,
    'per-john-dartnell': 'british',
    'per-redvers-buller': 'british',
    'per-marshal-clarke': 'british',
    'per-leslie-rundle': 'british',
    'per-alfred-milner-1st-viscount-milner': None,
    'per-emily-hobhouse': None,
    'per-james-stevenson-hamilton': None,
    'per-dinuzulu-kacetshwayo': 'african',
    'per-sol-plaatje': None,
    'per-mamphoku-makgoba': 'african',
    'per-mphephu': 'african',
    'per-colonel-lowe': 'british',
    'per-captain-disney-roebuck': None,
    'per-harry-brown': None,
    'per-antonio-de-saldanha': None,
    'per-garnet-wolseley': 'british',
    'per-martinus-prinsloo': 'boer',
    'per-louis-tregardt': 'boer',
    'per-benjamin-durban': 'british',
    'per-josias-philip-hoffman': 'boer',
    'per-johannes-hermanus-grobler': 'boer',
    'per-thomas-frederik-dreyer': 'boer',
    'per-ndlambe': 'african',
    'per-zwide-kalanga': 'african',
    'per-piet-potgieter': 'boer',
    'per-nyabela': 'african',
    'per-sikhunyana': 'african',
    'per-hendrik-antonie-lodewijk-hamelberg': 'boer',
    'per-daniel-jacobus-erasmus': 'boer',
    'per-sarhili': 'african',
    'per-peter-brown': 'british',
    'per-henry-pulleine': 'british',
    'per-edward-brabant': 'british',
    'per-zachary-bayly': 'british',
    'per-zibhebhu-kamaphitha': 'african',
    'per-ndongeni-kaxoki': 'african',
    'per-william-penn-symons': 'british',
    'per-gonville-bromhead': 'british',
    'per-henry-settle': 'british',
    'per-koos-de-la-rey': 'boer',
    'per-john-chard': 'british',
    'per-yevgeny-maximov': 'boer',
    'per-abraham-fischer': 'boer',
    'per-hermanus-matroos-ngxukumeshe': 'african',
    'per-francis-rhodes': 'british',
    'per-cornelius-hermanus-wessels': 'boer',
    'per-ian-hamilton': 'british',
    'per-leander-starr-jameson': 'british',
    'per-ignatius-ferreira': 'boer',
    'per-makopane': 'african',
    'per-john-frederick-mccrea': 'british',
    'per-john-blake': 'boer',
    'per-robert-baden-powell': 'british',
    'per-sir-charles-tyrwhitt-dawkins': 'british',
    'per-adolf-schiel': 'boer',
    'per-duncan-mckenzie': 'british',
    'per-john-christopher-willoughby': 'british',
    'per-willem-johannes-leyds': 'boer',
    'per-jan-eloff': 'boer',
    'per-henry-lukin': 'british',
    'per-george-benson': 'british',
    'per-arthur-alfred-lynch': 'boer',
    'per-sarel-oosthuizen': 'boer',
    'per-paul-roux': 'boer',
    'per-alexander-guchkov': 'boer',
    'per-arthur-owen-vaughan': 'british',
    'per-rachel-isabella-steyn': 'boer',
    'per-herman-coster': 'boer',
    'per-camillo-ricchiardi': 'boer',
    'per-fredrik-william-beyers': 'boer',
    'per-niko-bagrationi': 'boer',
    'per-christiaan-frederik-beyers': 'boer',
    'per-christiaan-lourens-botha': 'boer',
    'per-hendrik-schalk-theron': 'boer',
    'per-hendrik-mentz': 'boer',
    'per-charles-stallard': 'british',
    'per-jan-kemp': 'boer',
    'per-leo-pokrowsky': 'boer',
    'per-piet-grobler': 'boer',
    'per-andries-de-wet': 'boer',
    'per-charles-griffith': 'british',
    'per-veldman-bikitsha': 'african',
    'per-andries-brink': 'boer',
    'per-ernest-douwes-dekker': 'boer',
    'per-mampuru-ii': 'african',
    'per-deneys-reitz': 'boer',
    'per-hendrik-prinsloo': 'boer',
    'per-jg-strijdom': 'boer',
    'per-mmaleboho': 'african',
    'per-john-doyle': 'british',
    'per-freek-grobler': 'boer',
    'per-w-f-pohlman': 'boer',
    'per-sikhobobo': 'african',
    'per-cyprian-bhekuzulu-kasolomon': 'african',
    'per-jacobus-groenendaal': 'boer',
    'per-cornelis-johannes-bodenstein': 'boer',
    'per-herman-klynveld': 'boer',
}

def first_sentences(s, n=2):
    parts = re.split(r'(?<=[.;])\s+', s or '')
    return ' '.join(parts[:n])

def guess(p):
    tags = set(p.get('tags', []))
    title = p.get('title', '')
    summ = p.get('summary', '')
    head = first_sentences(summ, 2)
    born = int(str(p.get('born', {}).get('date', p.get('start', '0')) or '0')[:4].lstrip('-') or 0) if isinstance(p.get('born'), dict) else 0
    for _s in ('boer', 'british', 'african'):
        if f'side-{_s}' in tags: return _s   # placeholder people carry their side from the record that names them
    if tags & {'boer-generals', 'voortrekkers', 'great-trek', 'zar', 'orange-free-state', 'free-burghers', 'afrikaans-language'}:
        if not BRIT.search(head) or BOER.search(head):
            return 'boer'
    if tags & {'british-generals'}:
        return 'british'
    if tags & {'zulu-kingdom', 'xhosa', 'khoikhoi', 'ndebele', 'mfecane', 'kings'} or 'african-kingdoms' in p.get('cats', []):
        if AFRICAN.search(head + ' ' + title):
            return 'african'
    if BOER.search(head):
        return 'boer'
    if BRIT_MIL.search(head) and (BRIT.search(head) or 'british-generals' in tags or 'anglo-boer-war' in tags or 'anglo-zulu-war' in tags):
        return 'british'
    if AFRICAN.search(head) and AFRICAN_ROLE.search(head):
        return 'african'
    return None

def main():
    ppl = []
    for line in open(ROOT / 'data/people.json', encoding='utf-8'):
        line = line.strip().rstrip(',')
        if line in ('[', ']', ''): continue
        ppl.append(json.loads(line))
    out = {}
    for p in ppl:
        f = OVERRIDES.get(p['id'], 'auto')
        if f == 'auto': f = guess(p)
        if f: out[p['id']] = f
    (ROOT / 'data/factions.json').write_text(json.dumps(dict(sorted(out.items())), ensure_ascii=False, indent=0) + '\n', encoding='utf-8')
    if '--list' in sys.argv:
        for side in ('boer', 'british', 'african', None):
            print(f'\n== {side} ==')
            for p in ppl:
                if out.get(p['id']) == side:
                    print(f"{p['id']:<48} {first_sentences(p.get('summary',''),1)[:110]}")
    print(f"{len(out)} of {len(ppl)} people have a side colour", file=sys.stderr)

if __name__ == '__main__':
    main()
