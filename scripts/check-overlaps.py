import asyncio, sys
from playwright.async_api import async_playwright
# Checks that the map widgets (calendar, ocean headings, buttons, widgets) never overlap, across screen sizes, dates and
# both calendar states. Serve the site first (python3 -m http.server 8765), then: python3 scripts/check-overlaps.py [shotprefix]
# Needs Playwright and Chrome (CHROME env var, default /usr/bin/google-chrome).
import os
SIZES = [(360, 640), (390, 844), (412, 915), (430, 932), (768, 1024), (820, 1180), (1366, 768), (1440, 900)]
DATES = [1488.2, 1652.3, 1795.6, 1803.2, 1806.1, 1834.7, 1836.9, 1837.5, 1838.9, 1843.4, 1852.2, 1868.2, 1880.95, 1892.05, 1900.5, 1914.7, 1957.3, 1961.4]
SEL = {'cal': '.mini-cal', 'ocean': '.ocean-mark', 'cats': '.cat-widget .cw-btn', 'people': '.ppl-widget .pw-btn',
       'zoom': '.maplibregl-ctrl-top-right', 'attrib': '.maplibregl-ctrl-bottom-right', 'scale': '.maplibregl-ctrl-bottom-left',
       'era': '.hud-era', 'insight': '.insight'}
JS = """(sel) => { const out = {}; const box = document.querySelector('.maplibregl-map').getBoundingClientRect();
  for (const [k, s] of Object.entries(sel)) { const n = document.querySelector(s); if (!n || !n.offsetParent) continue;
    const cs = getComputedStyle(n); if (cs.visibility === 'hidden' || cs.display === 'none' || n.hidden) continue;
    let r = n.getBoundingClientRect();
    if (k === 'zoom' || k === 'attrib' || k === 'scale') { const kids = [...n.children].filter(c => c.offsetParent); if (!kids.length) continue;
      const rs = kids.map(c => c.getBoundingClientRect()); r = { left: Math.min(...rs.map(q => q.left)), right: Math.max(...rs.map(q => q.right)), top: Math.min(...rs.map(q => q.top)), bottom: Math.max(...rs.map(q => q.bottom)) }; }
    if (r.right - r.left < 2 || r.bottom - r.top < 2) continue;
    out[k] = [r.left, r.top, r.right, r.bottom]; }
  out.map = [box.left, box.top, box.right, box.bottom]; return out; }"""

def clash(a, b):
    w = min(a[2], b[2]) - max(a[0], b[0]); h = min(a[3], b[3]) - max(a[1], b[1])
    return w > 1 and h > 1

async def main():
    prefix = sys.argv[1] if len(sys.argv) > 1 else None
    bad = 0; checks = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        for (w, h) in SIZES:
            pg = await b.new_page(viewport={"width": w, "height": h})
            errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto("http://localhost:8765/#y1892-01"); await pg.wait_for_timeout(6500)
            for fold in ('as-loaded', 'toggled'):
                if fold == 'toggled':
                    await pg.evaluate("document.querySelector('.mini-cal .mc-fold')?.click()"); await pg.wait_for_timeout(400)
                for d in DATES:
                    await pg.evaluate(f"atlas.setTime({d})"); await pg.wait_for_timeout(1700)
                    r = await pg.evaluate(JS, SEL); checks += 1
                    m = r.pop('map'); keys = list(r)
                    probs = [f"{a}×{c}" for i, a in enumerate(keys) for c in keys[i + 1:] if clash(r[a], r[c])]
                    probs += [f"{k} off-map" for k in keys if k in ('cal', 'ocean') and (r[k][0] < m[0] - 1 or r[k][2] > m[2] + 1 or r[k][1] < m[1] - 1 or r[k][3] > m[3] + 1)]
                    if probs:
                        bad += 1; print(f"{w}x{h} {fold:9s} {d}: {', '.join(probs)}")
                        if prefix and bad <= 6: await pg.screenshot(path=f"{prefix}-{w}x{h}-{fold}-{d}.png")
            for e in errs[:3]: print('PAGEERROR', w, e)
            await pg.close()
        await b.close()
    print(f"{checks} views checked, {bad} with overlaps")
asyncio.run(main())
