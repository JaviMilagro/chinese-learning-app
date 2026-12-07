# Vocabulary word cards: reviewer brief

Another agent wrote these cards following `data/vocab_gen/BRIEF.md` (read it first: it defines every field). Each card
will be shown to learners preparing the HSK exam and recorded by a voice, so your job is to make each one **correct and
natural**. The validator (`scripts/vocab_check.py`) already checked levels and pinyin against the dictionary; it cannot
check what only a teacher can, so focus on that:

1. **Reading in context.** For every polyphonic character in a sentence, the pinyin must be the reading that sentence
   needs (长 cháng/zhǎng, 行 xíng/háng, 得 de/dé/děi, 地 de/dì, 还 hái/huán, 了 le/liǎo, 只 zhī/zhǐ, 种 zhǒng/zhòng,
   觉 jué/jiào, 重 zhòng/chóng, 干 gān/gàn, 为 wèi/wéi, 便 biàn/pián, 中 zhōng/zhòng, 好 hǎo/hào, 少 shǎo/shào,
   数 shù/shǔ, 发 fā/fà…). The validator accepts any dictionary reading, so a wrong one in context slips through.
   Neutral tones: 东西 dōngxi (thing), 朋友, 衣服, 时候, 知道… as the dictionary writes them.
2. **Naturalness.** Would a native speaker say this sentence? Is the word used in its normal sense, with natural
   collocations and word order? Rewrite anything stilted, odd or textbook-wrong.
3. **Meaning.** `meanings` are right and in the order a learner needs; the sentence uses the first one; the English
   translation is accurate and natural; `parts` glosses are right for the character in this word.
4. **Grammar and level.** No grammar point beyond the level that would confuse a learner; measure words are the right
   ones for the noun (don't worry about measure words above the level: the coordinator filters those).
5. **wordSay** (single characters with several readings): the text really forces the card's reading.
6. **Duplicates.** No two cards in your batches with the same or near-identical sentence.

Fix problems **in place** in the output file (keep the JSON shape and card order; never change `word`, `level` or
`pinyin`). After editing, run

    python3 scripts/vocab_check.py data/vocab_gen/existing.json data/vocab_gen/out/<BATCH>.json

until it reports 0 cards with errors. Then write `data/vocab_gen/review/<BATCH>.md`: one line per card you changed
(word: what was wrong → what you changed), and a line for anything you were unsure about.

Touch only your batch files and their review notes; do not run git.
