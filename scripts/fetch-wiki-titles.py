#!/usr/bin/env python3
"""Wikitext for the pages listed in scripts/research-titles.txt (research input for content batches).
Output: raw/wiki/titles.jsonl, {lang, title, qid, seed: "research", wikitext}; branch wiki-raw-titles."""
import importlib.util, json, os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("fw", ROOT / "scripts/fetch-wiki.py")
fw = importlib.util.module_from_spec(spec); spec.loader.exec_module(fw)

by_lang = {}
for line in (ROOT / "scripts/research-titles.txt").read_text().splitlines():
    line = line.strip()
    if not line or line.startswith("#"): continue
    lang, title = ("af", line[3:]) if line.startswith("af:") else ("en", line)
    by_lang.setdefault(lang, []).append(title)
os.makedirs("raw/wiki", exist_ok=True)
rows = []
for lang, titles in by_lang.items():
    got = fw.wikitexts(lang, titles, "research")
    print(lang, len(got), "of", len(titles), flush=True)
    rows += got
with open("raw/wiki/titles.jsonl", "w") as f:
    for r in rows: f.write(json.dumps(r, ensure_ascii=False) + "\n")
