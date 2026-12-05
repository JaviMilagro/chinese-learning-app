# HSK 3.0 word lists

The app's word database, one JSON file per level. **`2025/` is the default**: it follows the revised syllabus (新版HSK考试大纲, 2025). `2021/` keeps the original HSK 3.0 standard (GF0025-2021) for comparison.

Levels 7, 8 and 9 are **one list** (`hsk7-9.json`). The official syllabus defines them as a single advanced band (高等) and does not split words between 7, 8 and 9, so neither does this data.

## Counts

| Level | 2025 entries | 2025 official list | 2021 entries | 2021 official list |
|---|---|---|---|---|
| 1 | 300 | 300 | 497 | 500 |
| 2 | 202 | 204 | 764 | 772 |
| 3 | 506 | 507 | 966 | 973 |
| 4 | 1,015 | 1,019 | 995 | 1,000 |
| 5 | 1,631 | 1,638 | 1,067 | 1,071 |
| 6 | 1,809 | 1,815 | 1,134 | 1,140 |
| 7-9 | 5,605 | 5,622 | 5,619 | 5,636 |

Entries are slightly fewer than the official counts because the official list numbers homographs separately (花1 "flower", 花2 "to spend") while here they are one entry with all meanings. The 2025 official word lists, with the numbering, are kept in `raw/2025-words/`.

## Entry format

```json
{
  "word": "花",
  "pinyin": "huā",
  "level": 2,
  "alsoInLevels": [6],
  "pos": ["名", "形"],
  "frequency": 4562491,
  "meanings": ["flower", "blossom", "fancy pattern", "to spend (money, time)"],
  "measureWords": ["朵", "支", "束", "把"]
}
```

`alsoInLevels` lists levels where another sense of the same word is introduced. `pos` and `frequency` exist only in `2025/`; `2021/` entries have `otherReadings` instead.

## Known limitations

- Meanings come from CC-CEDICT, a dictionary, so some are long or list rare senses. They are fine for search and reference; the app should show learners a shorter, curated meaning.
- Pinyin is the citation form (`yī`, `bù`); some idioms use the source's sandhi spelling (`yìsī-bùgǒu`).
- Traditional characters are left out: the source's traditional column often holds a variant instead (花 → 蘤, 是 → 昰).
- In `2021/`, 9 words have no meaning in the source (一下儿, 快点儿, 干吗, 老头儿, 一个劲儿, 兜儿, 火暴, 馅儿). The other gaps were filled from the 2025 data.

## Source and license

Data from [krmanik/HSK-3.0](https://github.com/krmanik/HSK-3.0) at the commit in `raw/SOURCE_COMMIT`. Word lists © Mani, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); meanings from [CC-CEDICT](https://cc-cedict.org/), CC BY-SA 4.0; frequencies from SUBTLEX-CH (CC BY-SA 4.0). These files are therefore shared under CC BY-SA 4.0. The rest of this repository is not.

Rebuild the JSON from `raw/` with:

```
python3 scripts/build_hsk.py
```
