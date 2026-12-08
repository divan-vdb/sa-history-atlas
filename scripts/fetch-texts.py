#!/usr/bin/env python3
"""Public-domain books used as sources for the battles (scripts/research-texts.txt): Viljoen's memoir (1902),
Conan Doyle's history, the British official history and The Times History. Runs on GitHub's runner
(fetch-texts.yml); output raw/texts/<name> on branch texts-raw, plus log.txt."""
import os, time, urllib.request
UA = "SA-History-Atlas/1.0 (https://github.com/divan-vdb/sa-history-atlas; research)"
os.makedirs("raw/texts", exist_ok=True)
log = open("raw/texts/log.txt", "w")
for line in open("scripts/research-texts.txt"):
    line = line.strip()
    if not line or line.startswith("#"): continue
    name, url = [s.strip() for s in line.split("|", 1)]
    for attempt in range(4):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=300).read()
            open(f"raw/texts/{name}", "wb").write(data); log.write(f"{name}\t{len(data)}\t{url}\n"); print(name, len(data), flush=True); break
        except Exception as e:
            print(name, "retry", e, flush=True); time.sleep(10 * (attempt + 1))
    else:
        log.write(f"{name}\tFAILED\t{url}\n")
