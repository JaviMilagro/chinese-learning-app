"""Build clean HSK 3.0 word lists (JSON) from the raw files in data/hsk/raw/.

Source: https://github.com/krmanik/HSK-3.0 (commit in data/hsk/raw/SOURCE_COMMIT).
Run from the repo root:  python3 scripts/build_hsk.py
"""

import csv
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "hsk" / "raw"
OUT = ROOT / "data" / "hsk"
LEVELS = ["1", "2", "3", "4", "5", "6", "7-9"]

csv.field_size_limit(sys.maxsize)

LI = re.compile(r"<li>(.*?)</li>", re.S)
TAG = re.compile(r"<[^>]+>")
CL = re.compile(r"([㐀-鿿]+)(?:\|[㐀-鿿]+)?\[[a-z]+\d\]")
NOISE = re.compile(r"^(old |archaic |erhua )?variant of |^also pr\. |^see [㐀-鿿]|^used in [㐀-鿿]", re.I)


def clean(text):
    return html.unescape(TAG.sub("", text)).strip()


def norm(pinyin):
    """Compare readings ignoring spaces, hyphens, apostrophes and stray tone digits."""
    return re.sub(r"[\s\d'’-]", "", pinyin)


def split_items(items):
    """Separate CC-CEDICT 'CL:' entries (measure words) from real meanings."""
    meanings, measure = [], []
    for it in items:
        if it.startswith("CL:"):
            for w in CL.findall(it):
                if w not in measure:
                    measure.append(w)
        elif it and not NOISE.search(it) and it not in meanings:
            meanings.append(it)
    return meanings, measure


def parse_level(cell):
    """'2（6）' -> (2, [6]); '7-9' -> ('7-9', [])."""
    m = re.match(r"\s*([\d-]+)\s*(?:（([\d、,，-]+)）)?", cell)
    main = m.group(1)
    main = int(main) if main.isdigit() else main
    other = [int(x) if x.isdigit() else x for x in re.split(r"[、,，]", m.group(2))] if m.group(2) else []
    return main, other


def build_2025(level):
    entries = []
    for row in csv.reader(open(RAW / "2025" / f"hsk{level}.tsv", encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE):
        if len(row) < 8 or row[0].startswith("#"):
            continue
        word, _trad, pinyin, _zhuyin, lvl, pos, freq, body = row[:8]
        # body = several CC-CEDICT entries, each: pinyin span + <ul>…</ul>
        senses = re.findall(r'class="pinYinWrapper">(.*?)<ul>(.*?)</ul>', body, re.S)
        wanted, fallback = [], []
        for py, ul in senses:
            items = [clean(x) for x in LI.findall(ul)]
            fallback += items
            if norm(clean(py)) == norm(pinyin):  # same reading; case kept so surnames (Huā) are skipped
                wanted += items
        meanings, measure = split_items(wanted)
        if not meanings:  # e.g. 血 xiě only says "see 血[xue4]": use every reading
            meanings, measure = split_items(fallback)
        if not meanings:  # e.g. 标识 is only "variant of 标志": keep that note rather than nothing
            meanings = [x for x in fallback if not x.startswith("CL:")]
        main, other = parse_level(lvl)
        entries.append({
            "word": word,
            "pinyin": pinyin,
            "level": main,
            "alsoInLevels": other,
            "pos": [p.strip("（）()") for p in re.split(r"、", pos) if p.strip("（）()")],
            "frequency": int(freq) if freq.isdigit() else None,
            "meanings": meanings,
            "measureWords": measure,
        })
    return entries


def build_2021(level):
    entries = []
    for row in csv.reader(open(RAW / "2021" / f"hsk{level}.tsv", encoding="utf-8"), delimiter="\t"):
        if len(row) < 6 or row[0].startswith("#"):
            continue
        word, _trad, py_html, _zy, _sound, body = row[:6]
        pinyin = [clean(p) for p in re.findall(r'<span class="t\d">(.*?)</span>', py_html)] or [clean(py_html)]
        items = [clean(x) for x in LI.findall(body)]
        meanings, measure = split_items(items)
        entries.append({
            "word": word,
            "pinyin": pinyin[0],
            "otherReadings": pinyin[1:],
            "level": int(level) if level.isdigit() else level,
            "meanings": meanings,
            "measureWords": measure,
        })
    return entries


def main():
    summary, by_word = {}, {}
    for version, build in (("2025", build_2025), ("2021", build_2021)):
        (OUT / version).mkdir(parents=True, exist_ok=True)
        summary[version] = {}
        for level in LEVELS:
            entries = build(level)
            for e in entries:
                if version == "2025":
                    by_word.setdefault(e["word"], e)
                elif not e["meanings"] and e["word"] in by_word:  # 2021 source has gaps (mostly 儿 words)
                    e["meanings"] = by_word[e["word"]]["meanings"]
                    e["measureWords"] = e["measureWords"] or by_word[e["word"]]["measureWords"]
            path = OUT / version / f"hsk{level}.json"
            path.write_text(json.dumps(entries, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
            empty = sum(1 for e in entries if not e["meanings"])
            summary[version][level] = {"words": len(entries), "noMeaning": empty}
    print(json.dumps(summary, indent=1))


if __name__ == "__main__":
    main()
