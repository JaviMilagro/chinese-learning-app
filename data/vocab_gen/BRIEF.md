# Vocabulary word cards: writer brief

You are writing word cards for a Chinese-learning app whose whole purpose is passing the HSK exam of the learner's level
(HSK 3.0, 2025 syllabus). The app shows each word on a card: the word, pinyin, 1–3 English meanings, a character-by-
character breakdown, and one example sentence with pinyin and English. Every word and every sentence will be recorded
by a native-sounding voice, so the Chinese must be exactly right and natural.

## Your input and output

- Input: `data/vocab_gen/input/<BATCH>.json`, a list of words of one HSK level. Each item has `word`, `level`,
  `pinyin` (the dictionary reading: keep it exactly), `posHint`, `meaningsHint` (dictionary senses, many of them
  obscure), `measureWords`, `alsoInLevels`, `partsHint` (each character with its syllable `p` and `glossHints`) and
  `polyphonic`.
- Output: `data/vocab_gen/out/<BATCH>.json`, a JSON list with one card per input word, in the same order:

```json
{
  "word": "朋友", "level": 1, "pinyin": "péngyou",
  "meanings": ["friend"],
  "pos": "noun",
  "measureWords": ["个"],
  "topic": "Basic Info",
  "parts": [{ "c": "朋", "p": "péng", "g": "companion" }, { "c": "友", "p": "yǒu", "g": "friend" }],
  "exBefore": "他是我的好", "exAfter": "。",
  "exPinyin": "Tā shì wǒ de hǎo péngyou.",
  "exEnglish": "He is my good friend."
}
```

- Write only your own output file. Do not edit any other file, do not run git.
- `data/vocab_gen/existing.json` holds the 54 cards already in the app: read a few for the house style, and do not
  reuse their sentences.

## Field rules

- **meanings:** 1–3 short English glosses a learner at this level needs, the sense the HSK level tests first (and the
  sense your sentence uses first). Drop dictionary noise ("Taiwan pr.", "variant of", surnames, obscure senses).
  Function words get a short functional gloss: 的 → `["(possessive / descriptive particle)"]`, 吗 → `["(question particle)"]`.
- **pos:** one of `noun`, `verb`, `adjective`, `adverb`, `pronoun`, `measure word`, `numeral`, `preposition`,
  `conjunction`, `particle`, `interjection`, `prefix`, `suffix`, `phrase`, `numeral + measure word`, `time word`,
  `verb / noun`, `noun / verb`, `noun / measure word`, `adjective / adverb`, `verb / adjective`, `adverb / conjunction`,
  `preposition / verb`. Choose by how the word is used at this level (posHint is a guide).
- **measureWords:** keep the input's list; for a countable noun with none, add the usual one (个, 本, 张, 件, 只, 条…),
  using only measure words at or below the level. Empty list for non-nouns.
- **topic:** HSK 1 and 2: one of `Basic Info`, `Daily Life`, `Education`, `Workplace`, `Culture & Traditions`.
  HSK 3: one of `Daily Life`, `Education`, `Workplace`, `Nature & Environment`, `Contemporary Society`,
  `Culture & Traditions`. Pick the best fit; spread function words sensibly (most go to `Basic Info` / `Daily Life`).
- **parts:** one entry per character of the word, in order: `c` the character, `p` its syllable in this word (the
  `partsHint` p; where the word has a neutral tone you may give the character's citation tone, like 友 yǒu in 朋友),
  `g` a short gloss of what the character contributes (1–4 words, ≤ 30 characters), taken from glossHints where
  they fit.
- **Example sentence:** `exBefore + word + exAfter` is the sentence.
  - It uses the word once, in the meaning you listed first, and reads like something a native speaker would really say
    in everyday life or at school or work. Varied subjects and situations across your batch; no two sentences alike.
  - Every other word must be at or below the card's HSK level (the validator checks this against the official lists).
    Names: only 小明, 小红, 小王, 小李, 小张, 王老师, 李老师, 张老师, 王先生, 李先生, 张先生, 王小姐, 李小姐, 大卫, 玛丽, 安娜.
  - Length: HSK 1 4–12 hanzi (14 max), HSK 2 5–16 (18 max), HSK 3 6–20 (22 max). Ends with 。 or ？ or ！. Use Chinese
    punctuation (，。？！).
  - Model it on the HSK exam style of the level: HSK 1–2 short and concrete; HSK 3 may use the level's grammar
    (比, 把, 被 where natural, 虽然…但是, 因为…所以, 一边…一边, complements).
- **exPinyin:** the whole sentence in standard Hanyu Pinyin orthography: words written together as in the dictionary
  (`péngyou`, `Zhōngguó`, `xuéxiào`), spaces between words, first letter capitalised, the same punctuation in
  ASCII (`, . ? !`), apostrophes before a/o/e syllables inside a word (`kě'ài`). Tone marks on every syllable except
  real neutral tones (的 de, 了 le, 吗 ma, 子 zi, 们 men…). Write tone changes: 一 is yí before a 4th tone and yì
  before 1st/2nd/3rd (yī when it is a number, ordinal or date: 第一, 十一, 星期一, 一月); 不 is bú before a 4th tone.
  Do not mark 3rd-tone sandhi (write nǐ hǎo). Erhua: 一点儿 → yìdiǎnr.
- **exEnglish:** a natural English translation of the sentence.
- **wordSay** (only when the input says `"polyphonic": true`): the text the voice will read for the word card. If the
  card's reading is what a speaker says for the character on its own (好 hǎo, 看 kàn), use the word itself. If not, give
  a 2–3 character phrase at or below the level in which only this reading is possible (长 zhǎng → 长大, 还 huán → 还书,
  地 de → 慢慢地), so the recording teaches the right sound.
- **accept** (optional, rare): a list of words in your sentence that the validator flags as above the level but that you
  are sure are fine (for example a common expression split differently). Prefer rewriting the sentence.

## Check your work

Run, from the repo root:

    python3 scripts/vocab_check.py data/vocab_gen/existing.json data/vocab_gen/out/<BATCH>.json

and fix every `✗` until it reports 0 cards with errors. Read every `!` warning and fix it if it is real (a warning about
一 read yī before a measure word, or a word that may mean something else, usually is). Then read your whole file once
more as a native speaker and a teacher would: is each sentence natural, correct, at the level, and does the English
match? Do the meanings and glosses help a learner?

Your final reply: the number of cards, the warnings you kept and why, and anything you were unsure about.
