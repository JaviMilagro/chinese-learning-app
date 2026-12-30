# HSK 3.0 Curriculum, Syllabus & Materials Reference (2025 Revision)

This report documents what each HSK level (**HSK 1, 2, 3, 4, 5, 6, and 7–9**) requires learners to know and do according to the **2025 Revised HSK Examination Syllabus** (*Syllabus for the Chinese Proficiency Test* / 《中文水平考试 HSK 考试大纲》, published November 2025, effective July 2026) and the underlying national grading standard **GF0025-2021** (*Chinese Proficiency Grading Standards for International Chinese Language Education* / 《国际中文教育中文水平等级标准》, published March 2021, effective July 2021), together with the official and widely used textbooks, workbooks, and mock-test collections.

Exam structure, scoring, and test-day administration are covered separately in `docs/hsk-exam-format.md`; this document focuses on **curriculum content, linguistic progression, materials, workbook pedagogy, and concrete requirements for the app's five sections** (Vocabulary, Writing, Listening, Test Me, and Talk To Me).

**Verification labels used throughout:**
- **VERIFIED**: Directly confirmed from an official primary source (MOE `moe.gov.cn`, CLEC/CTI `chinesetest.cn` and its official syllabus PDFs hosted on `hsk.cn-bj.ufileos.com`, or official publisher announcements/catalogs from FLTRP and BLCUP).
- **UNVERIFIED**: Drawn from secondary sources, distributors, or third-party guides where an official primary page could not be directly inspected, or where sources conflict (all conflicts are listed explicitly below).

---

## 1. Standards Overview & Cross-Level Quantitative Matrix

### 1.1 Timeline & Regulatory Relationship
- **GF0025-2021 (National Grading Standard)**: Issued March 24, 2021, implemented July 1, 2021 by the Ministry of Education (MOE) and State Language Commission (`VERIFIED` — [MOE Standard PDF](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf), [MOE Announcement](https://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/t20210329_523304.html)). Defines the **"Three Stages, Nine Levels" (三等九级)** framework (Elementary 1–3, Intermediate 4–6, Advanced 7–9), four quantitative linguistic benchmarks (syllables, characters, words, grammar), and five skills (listening, speaking, reading, writing, translation).
- **2025 Revised HSK Examination Syllabus (新版HSK考试大纲)**: Published November 2025 by the Center for Language Education and Cooperation (CLEC / 中外语言交流合作中心) and Chinese Testing International (CTI / 汉考国际), with formal syllabus implementation dated **July 2026** (`VERIFIED` — [Official 2025 Full Syllabus PDF, p. 1](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)). Following global pilot sittings in 2026, CTI scheduled the **first regular worldwide HSK 3.0 (Levels 1–6) exam for December 13, 2026** (`VERIFIED` — [CTI Announcement](https://old.chinesetest.cn/gonewcontent.do?flag=kdnew&id=51336883)). HSK 7–9 has been administered as a single banded advanced exam since 2022 (`VERIFIED` — [CTI Portal](https://www.chinesetest.cn/HSK)).
- **App Default**: Per `data/hsk/README.md` and `docs/fix-round-1.md`, this app follows the **2025 revised syllabus** (`data/hsk/2025/`) with levels **1, 2, 3, 4, 5, 6, and 7–9** as one advanced band.

### 1.2 Quantitative Comparison: 2025 Syllabus vs. GF0025-2021

All counts below are formatted as **New at level / Cumulative** (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [MOE GF0025-2021 PDF, pp. 7–14](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf); cross-checked with [krmanik/HSK-3.0](https://github.com/krmanik/HSK-3.0)).

| Stage | Level | Syllables (2021 only)* | Recognition Hanzi (2025) | Recognition Hanzi (2021) | Handwritten Hanzi (2025) | Handwritten Hanzi (2021) | Words (2025 Official) | Words (2021 Official) | Grammar Points (2025) | Grammar Points (2021) | 2025 Topics (L1 / L2 / L3) | 2025 Task Groups / Can-Do Bullets |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Elementary** | **HSK 1** | 269 / 269 | 246 / 246 | 300 / 300 | Shared 1–2† | 100 / 100 | 300 / 300 | 500 / 500 | 70 / 70 | 48 / 48 | 5 / 15 / 30 | 15 / 59 |
| **Elementary** | **HSK 2** | 199 / 468 | 125 / 371 | 300 / 600 | 100 / 100† | 100 / 200 | 200 / 500 | 772 / 1,272 | 78 / 148 | 81 / 129 | 5 / 18 / 34 | 17 / 76 |
| **Elementary** | **HSK 3** | 140 / 608 | 284 / 655 | 300 / 900 | 150 / 250 | 100 / 300 | 500 / 1,000 | 973 / 2,245 | 96 / 244 | 81 / 210 | 6 / 22 / 54 | 22 / 109 |
| **Intermediate** | **HSK 4** | 116 / 724 | 441 / 1,096 | 300 / 1,200 | 150 / 400 | 100 / 400 | 1,000 / 2,000 | 1,000 / 3,245 | 95 / 339 | 76 / 286 | 7 / 31 / 77 | 30 / 139 |
| **Intermediate** | **HSK 5** | 98 / 822 | 431 / 1,527 | 300 / 1,500 | 150 / 550 | 150 / 550 | 1,600 / 3,600 | 1,071 / 4,316 | 70 / 409 | 71 / 357 | 7 / 29 / 72 | 28 / 109 |
| **Intermediate** | **HSK 6** | 86 / 908 | 413 / 1,940 | 300 / 1,800 | 150 / 700 | 150 / 700 | 1,800 / 5,400 | 1,140 / 5,456 | 50 / 459 | 67 / 424 | 7 / 25 / 68 | 24 / 97 |
| **Advanced** | **HSK 7–9** | 202 / 1,110 | 1,148 / 3,088 | 1,200 / 3,000 | 500 / 1,200 | 500 / 1,200 | 5,600 / 11,000 | 5,636 / 11,092 | 134 / 593 | 148 / 572 | 5 / 29 / 92 | 30 / 89 |
| **Total** | **1–9** | **1,110** | **3,088** | **3,000** | **1,200** | **1,200** | **11,000** | **11,092** | **593** | **572** | **427 (L3)** | **166 / 678** |

*\*The 2025 HSK Examination Syllabus does not include a standalone Syllable table (音节表); syllable benchmarks remain defined in GF0025-2021.*
*†The 2025 PDF publishes a single combined handwriting list titled `HSK（一级）~（二级）书写字` (100 characters). HSK 1's Task Syllabus contains zero writing production tasks; writing begins at HSK 2.*

### 1.3 Conflicts & Source Reconciliation
1. **2025 Official Word Count (11,000) vs. `krmanik/HSK-3.0` & App `raw/2025-words/` (11,105)**: The official 2025 PDF numbers exactly 11,000 primary word entries (`300 / 200 / 500 / 1,000 / 1,600 / 1,800 / 5,600`). However, 105 entries carry a parenthetical secondary-level tag (e.g., `1（2） 多`, `1（4） 半`) indicating that an additional part of speech or sense is taught at a higher level (`VERIFIED` — [Official 2025 Full Syllabus PDF, pp. 77–276](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)). The `krmanik/HSK-3.0` extraction duplicates those 105 secondary-level entries into the higher level's file (`300 / 204 / 507 / 1,019 / 1,638 / 1,815 / 5,622 = 11,105`), which is then deduplicated by `scripts/build_hsk.py` into `alsoInLevels` (`VERIFIED` — `data/hsk/README.md`, [krmanik/HSK-3.0](https://github.com/krmanik/HSK-3.0)). App UI counts should display the official round cumulative milestones (`300, 500, 1,000, 2,000, 3,600, 5,400, 11,000`) per `docs/fix-round-1.md`.
2. **Major Re-leveling Between 2021 and 2025**: The 2025 syllabus reassigns **41.5%** of shared vocabulary compared with GF0025-2021 (`VERIFIED` — [krmanik `New HSK (2025)/standard.json`](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/standard.json)) and adds 1,202 contemporary/era words (`VERIFIED` — [China News Service / HWJYW report quoting Prof. Zhou Xiaobing](https://www.hwjyw.com/qwarticle/409495.html)). Beginner vocabulary load was substantially eased (HSK 1: 500 → 300; HSK 2: 1,272 → 500; HSK 3: 2,245 → 1,000; HSK 4: 3,245 → 2,000) while preserving the 11,000 total at HSK 7–9.
3. **GF0025-2021 Intermediate Handwriting Conflict**: Several secondary websites (`UNVERIFIED`, e.g., summaries repeating `beijing.gov.cn` Q&A) state that GF0025-2021 requires 600 handwritten characters by Level 6 (100 per level). Direct OCR of the primary MOE GF0025-2021 PDF proves otherwise: Elementary = 300 (100/200/300), Intermediate adds **400** (`中等手写汉字表`: L4 = 100 [cum. 400], L5 = 250 [cum. 550], L6 = 400 [cum. 700]), and Advanced adds **500** (cum. 1,200) (`VERIFIED` — [MOE GF0025-2021 PDF, pp. 8–14](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).
4. **2025 Task Bullet Count (672 vs. 678)**: Secondary summaries of the November 2025 release cite **672** tasks (`UNVERIFIED` — [HSK GTA summary](https://www.hskgta.com/)); direct count of the Can-Do bullet items (``) in `新版HSK考试大纲1219.pdf` (updated October 30, 2026 on CTI's CDN) yields **678** bullets across **166** numbered task groups (`VERIFIED` — [Official 2025 Full Syllabus PDF, pp. 2–54](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)).
5. **Grammar Point Count (585 vs. 593)**: Some third-party sites cite 585 grammar points (`UNVERIFIED`); direct count from both the official 2025 PDF and `krmanik/HSK-3.0/New HSK (2025)/HSK Grammar/json/` yields **593** entries (`70 + 78 + 96 + 95 + 70 + 50 + 134 = 593`) (`VERIFIED` — [Official 2025 Full Syllabus PDF, pp. 383–406](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik Grammar JSON](https://github.com/krmanik/HSK-3.0/tree/main/New%20HSK%20(2025)/HSK%20Grammar/json)). Cross-checking `krmanik` against the official PDF showed >99.9% exact match, with three minor formatting glitches in `krmanik` (a `HSK 7` header label on the `HSK 7-9` file, a missing delimiter in `句公斤` at HSK 3, and `爱A不A` filed under modal particles instead of four-character patterns at HSK 7–9).
6. **Implementation Date (July 2026 vs. December 13, 2026)**: The syllabus PDF states `2025-11 发布 2026-07 实施` (effective July 2026), while the first worldwide regular HSK 3.0 sitting for Levels 1–6 is **December 13, 2026** following pilot tests earlier in 2026 (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [CTI Announcement](https://old.chinesetest.cn/gonewcontent.do?flag=kdnew&id=51336883)).

---

## 2. Level-by-Level Curriculum Breakdown

---

### HSK 1 (Elementary — Band 1 / 初等一级)

#### Quantitative Targets
- **2025 Syllabus** (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)): **300** words, **246** recognition characters, **0 standalone** handwritten characters (shares the **100-character** `HSK 1–2` writing list), **70** grammar points, **5 / 15 / 30** topics (L1/L2/L3), **15** task groups (59 Can-Do bullets).
- **GF0025-2021** (`VERIFIED` — [MOE GF0025-2021 PDF, p. 8](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)): **269** syllables, **300** recognition characters, **100** handwritten characters, **500** words, **48** grammar points.

#### Topics / Themes (话题) — 5 Macro / 15 Sub / 30 Micro (`VERIFIED` — [Official 2025 PDF, pp. 56–57](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
1. **Basic Information (基本信息)**: Personal info (name, nationality, age, gender, likes, habits, identity, family, friends, skills); Event info (date, time, place, direction, participants, phone numbers); Object info (names, attributes such as size/quantity/new-old/good-bad); Environment info (weather, features of common places).
2. **Daily Life (日常生活)**: Social interaction (basic politeness, simple requests/choices/phone calls, expressing needs/mood); Food & drink (common dishes/beverages, eating meals); Transport & travel (asking directions, transport modes, trip plans); Shopping (product names, prices, choosing items); Health (being ill, seeing a doctor, visiting the sick); Leisure (everyday hobbies such as reading, singing, watching TV).
3. **Education (教育情况)**: Learning (course info, study content, education stages); Campus life (school basics, after-class activities).
4. **Workplace (职场生活)**: Work basics (job info, simple evaluation of work); Occupations (job types).
5. **Culture & Traditions (文化与传统)**: Culinary culture (classic Chinese foods such as dumplings/buns/noodles, traditional drinks such as tea).

#### Communicative Tasks & "Can-Do" Goals (任务) — 15 Groups (`VERIFIED` — [Official 2025 PDF, pp. 2–5](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
Learners can understand, ask/answer simple questions, give brief spoken introductions, and recognize basic printed/labeled text across 15 survival tasks: (1) personal basics & reading business/ID/student cards, (2) event dates/times/locations & public venue notices, (3) everyday/study objects & labels, (4) weather & preferences, (5) describing common places & reading signs, (6) greetings/thanks/apologies/simple phone calls/SMS politeness, (7) food preferences & simple menus, (8) commuting/transport & simple directions, (9) product prices/availability & labels, (10) saying one is sick, simple doctor advice & comforting friends, (11) leisure plans, (12) classes/schedules, (13) school & after-class activities, (14) jobs/work times, and (15) talking about common Chinese foods and tea.

#### Grammar Points (语法) — 70 Official 2025 Items (`VERIFIED` — [Official 2025 PDF, pp. 383–385](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik HSK 1 Grammar](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Grammar/HSK%201.txt))
- **Morphemes (语素)**: Prefixes `小—`, `第—`; Suffixes `—们`, `—边`.
- **Nouns & Location**: Localizers `上、下、里、外、前、后`.
- **Verbs**: Modal verbs `会、能`, `想、要`, `可以`; Separable verbs (离合词) `看病、睡觉、说话、上课、下课、上班、下班、生病`.
- **Pronouns**: Interrogative `多、多少、几、哪、哪儿、哪里、哪些、什么、谁、怎么、怎么样`; Personal `我、你、您、他、她、我们、你们、他们、她们、它、它们、大家`; Demonstrative `这、那、这儿、那儿、这里、那里、这些、那些、有的、这个、那个、有些`.
- **Numerals & Measure Words**: Numerals `一、二/两、三…九、零、十、百、半、千`; Dedicated nominal classifiers `本、个、家、口、块、件、只、元`; Borrowed classifier `杯`; Time classifiers `日、号、岁、点、分、年、天`.
- **Adverbs**: Degree `非常、很、太、真、有（一）点儿`; Scope `都1`; Time `在、正在`; Frequency `再1`; Correlative `还1、也`; Negation `不、没（有）、不要`.
- **Prepositions & Conjunctions**: Location/time `在`; Target `和1、对`; Coordinating conjunction `和2`.
- **Particles & Interjections**: Structural `的1`; Aspect `了1`; Modal `吧1、了2、吗、呢1、呢2、呢3`; Interjection `喂`.
- **Phrases (短语)**: Coordinate (联合), Modifier-head (偏正), Verb-object (动宾), Subject-predicate (主谓), Numeral-classifier (数量), Prepositional (介宾), Locative (方位).
- **Sentence Constituents**: Subject (nouns/pronouns/NPs), Predicate (nouns/numerals/verbs/adjectives), Object, Attributive (定语), Adverbial (状语: adverbs, adjectives, time/place expressions), Quantitative complement 1 (`V + verbal measure`).
- **Sentence Types**: Simple sentences (verbal, adjectival, nominal predicate; subjectless sentences); Declarative, Interrogative (yes/no `吗`, wh-word, A-not-A `正反问`), Imperative, Exclamatory.
- **Special Constructions**: `是` sentences (identity/class); `有` sentences (possession); Existential sentences (`Place + 是 + N`; `Place + 有 + Num-MW + N`); Serial verb sentences (purpose; manner); Double-object sentences (`S + V + O1 + O2`); Unmarked compound sentences; Coordinate clauses (`……，也……`, `……，还……`).
- **Aspect (动作的态)**: Completion (`了1`), Change of state (`了2`), Progressive (`在/正在 + V`, `在/正在 + V … 呢`, `… 呢`).
- **Special Expressions**: Money expressions; Ordinals (`第 + Num`); Dates (`年、月、日、星期`) and clock time.

#### Handwriting Requirement (手写汉字)
- **2025 Syllabus**: No standalone HSK 1 writing test or writing task in the Task Syllabus. Characters to write are grouped into the shared **`HSK（一级）~（二级）书写字` list of 100 characters** (`VERIFIED` — [Official 2025 PDF, p. 374](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik `HSK_Level_1-2_handwritten.txt`](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Handwritten/HSK_Level_1-2_handwritten.txt)).
- **GF0025-2021**: 100 handwritten characters, basic stroke/stroke-order rules, common punctuation, copying speed **≥10 chars/min** (`VERIFIED` — [MOE GF0025-2021 PDF, p. 8](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).

#### Expected Skills per Area
- **Listening**: Understand word- and single-sentence short dialogues (≤80 chars in GF0025-2021) in standard, clear speech at slow speed (**≥100 chars/min**), supported by pictures/objects (`VERIFIED` — [MOE GF0025-2021 PDF, p. 8](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf); [Official 2025 PDF, pp. 2–5](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)).
- **Speaking**: Pronounce core syllables accurately enough to be understood; handle brief Q&A and short self-introductions using simple single clauses (`VERIFIED` — ibid.).
- **Reading**: Read short texts (≤100 chars, **≥80 chars/min** in GF0025-2021) with pinyin/picture support; recognize everyday signs, schedules, menus, price tags, ID/student cards (`VERIFIED` — ibid.).
- **Writing**: Zero writing tasks in the 2025 HSK 1 Task Syllabus; in GF0025-2021, copy characters (≥10 chars/min), fill basic personal forms, and write short notes (`VERIFIED` — ibid.).
- **Translation**: None required at HSK 1 (`VERIFIED` — both standards).

#### Matching Textbooks & Workbooks (HSK 1)

| Title (CN / EN) | Publisher | Year / Ed. | Syllabus | Lessons | Components | Status |
|---|---|---|---|---|---|---|
| 《新HSK教程 1》 (*New HSK Course 1*) | FLTRP 外研社 | 2025–2026 (1st) | **HSK 3.0 (2025)** | 15 lessons (`VERIFIED` — [FLTRP](https://heep.fltrp.com/contents/475469828451340288)) | Textbook + Study & Practice Workbook (学练手册) + AI "Xiaoyu" & audio/video/stroke animations | **Current (Official)** |
| 《贯通中文·综合教程 1》 (*Mastering Chinese 1*) | BLCUP 北语社 | Aug 2026 (1st) | **HSK 3.0 (2025)** | Modular units, 3–4 short texts/lesson (`UNVERIFIED` — distributor) | Textbook + Workbook (练习册) + digital resources | **Current (New)** |
| 《HSK标准教程 1》 (*HSK Standard Course 1*) | BLCUP 北语社 | Jan 2014 (1st) + 2026 3.0 pack | HSK 2.0 (+ 2026 bridge pack) | 15 lessons (L1–2 phonetics, L3–15 topics) (`VERIFIED` — [BLCUP](https://www.blcup.com/SeriesBook/index/1471)) | Textbook + Workbook + Teacher's Book + Audio | **Transitional / Outdated** |

#### Typical Workbook Exercise Types (HSK 1)
- **Listening**: Listen to a phrase/sentence and mark True/False against an image; listen to a short dialogue and choose the matching picture (A/B/C/D); listen to a short 2-turn dialogue plus question and pick the answer.
- **Phonetics / Pinyin**: Distinguish confusing initials, finals, and tones; mark tone sandhi (`一`, `不`, double 3rd tone); listen and write pinyin.
- **Reading**: Match words or sentences to pictures; mark True/False on word–picture pairs; match questions to logical replies; pick a word from a bank to complete a short sentence.
- **Characters**: Stroke-name identification, stroke-order tracing on grid squares, radical recognition and grouping characters that share a radical, single-component character recognition.

---

### HSK 2 (Elementary — Band 2 / 初等二级)

#### Quantitative Targets
- **2025 Syllabus** (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)): **200 new / 500 cum.** words (204 incl. secondary senses), **125 new / 371 cum.** recognition characters, **100 cum.** handwritten characters (shared `HSK 1–2` list), **78 new / 148 cum.** grammar points, **5 / 18 / 34** topics, **17** task groups (76 Can-Do bullets).
- **GF0025-2021** (`VERIFIED` — [MOE GF0025-2021 PDF, pp. 8–9](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)): **199 new / 468 cum.** syllables, **300 new / 600 cum.** recognition hanzi, **100 new / 200 cum.** handwritten hanzi, **772 new / 1,272 cum.** words, **81 new / 129 cum.** grammar points.

#### Topics / Themes (话题) — 5 Macro / 18 Sub / 34 Micro (`VERIFIED` — [Official 2025 PDF, pp. 58–59](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
1. **Basic Information**: Personal info (appearance, clothing, birthday, habits, hobbies, origin); Event info (people, time, method, address, cause, change, state); Object info (color, differences, location); Environment (weather comfort, place features/distance).
2. **Daily Life**: Social interaction (greetings, holiday wishes, thanks, apologies, farewells, asking/giving help, dissuading, suggestions, gifts, evaluations); Food & drink (eating habits, cooking level, restaurant preferences); Transport (giving/following directions, tickets, travel feelings); Shopping (comparing items, product descriptions); Health (symptoms, causes, medication frequency, doctor orders); Leisure (travel, internet, dancing, running, ball sports); **Family life** (family relationships, birthdays, chores, routines).
3. **Education**: Study routines & study history (study methods, exams, past schools); Campus life & after-class events.
4. **Workplace**: Work conditions, work history & job feelings; Occupations.
5. **Culture & Traditions**: Traditional festivals (Spring Festival / 过年); Culinary impressions; **Chinese surnames & formal titles** (姓氏文化: surname + profession/kinship).

#### Communicative Tasks & "Can-Do" Goals (任务) — 17 Groups (`VERIFIED` — [Official 2025 PDF, pp. 6–10](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
Extends HSK 1 to: giving and understanding basic route directions; comparing products and negotiating basic shopping details; reading medication dosage instructions; describing family routines and chore division; discussing study habits and past schools; reading simple work logs; talking about Spring Festival customs; using appropriate Chinese forms of address (`张老师`, `张爷爷`); and **first written production**: filling personal info on registration forms/resumes, writing times/locations/item labels on schedules, and writing short holiday wishes (e.g., `过年好`).

#### Grammar Points (语法) — 78 New / 148 Cumulative (`VERIFIED` — [Official 2025 PDF, pp. 386–388](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik HSK 2 Grammar](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Grammar/HSK%202.txt))
- **Morphemes & Localizers**: Suffix `—面`; Localizers `左、右`.
- **Verbs**: Verb reduplication (`AA, A一A, A了A, ABAB`); Modal `可能`; Separable verbs `帮忙、游泳、跳舞、跑步`.
- **Pronouns & Adjectives**: Interrogative `为什么`; Reflexive `自己`; Demonstrative `那么、那样、这么、这样、每`; Adjective reduplication (`AA, AABB`).
- **Numerals & Measure Words**: `万、好多、多`; Nominal classifiers `条、位、间、名`, borrowed `包`; Verbal classifier `次`.
- **Adverbs**: Degree `多、好、最`; Scope `一起`; Time `还2、已经、有时（候）、快、快要、正`; Frequency `常、经常`; Negation `别`; Correlative `再2、就1`; Modal `都2、就2、还是1`.
- **Prepositions & Conjunctions**: Time/place `从1`; Direction/path `往、从2`; Target `给、比、跟1`; Cause `因为1`; Conjunctions `跟2`, clause connectors `但、但是、那、虽然、还是2、因为2、所以`.
- **Particles**: Structural `得、地`; Aspect `过、着`; Modal `呢4、吧2、的2、啊1`.
- **Phrases & Fixed Patterns**: Verb-complement phrase 1; `的`-phrases (`的字短语`), serial-verb phrases, pivotal phrases (`兼语短语`), nominal/verbal/adjectival phrases; `什么的`; Fixed frames `还是……吧`, `要/快要/就要……了`, `都……了`.
- **Sentence Constituents & Complements**: Patient-as-subject (`受事主语`); NP predicates; Verb/clause attributives; **Resultative complement 1** (`V + 错/懂/好/会/完`); **Directional complement 1** (simple `来/去`, `上/下/进/出/过/回` and compound `出来/出去/过来/过去/回来/回去/进来/进去/起来/上来/上去/下来/下去`); **Manner/state complement 1** (`V + 得 + AdjP`); **Duration & quantitative complement 2** (action duration; `Adj + quantitative`).
- **Sentence Types & Complex Clauses**: Subject-predicate predicate sentences (`主谓谓语句`); Alternative questions (`还是`); Negative imperatives (`别`); `是` (description/attribute); `有` (reaching a degree/number); Existential 2 (`Place + V + 着 + N`); **Comparative 1** (`A 比 B + Adj`, `A 比 B + Adj + quantitative/degree`, `A 有/没有 B + Adj`, `A 比 B + V + 得 + Adj`); **`是……的` focus 1** (time, place, manner, agent); **Pivotal sentences 1** (`请/叫/让`); Double-object 2 (`V + 给 + O1 + O2`); Complex clauses: Alternative `(是)……，还是……`, Concessive `虽然……，但是……`, Causal `因为……，所以……`, Contracted `一……就……`.
- **Aspect & Numbers**: Continuous (`V + 着` for state & action); Experiential (`过`); Ordinals (`Num + MW`); Approximates (`几`, `Num + 多 + MW`, `Num + MW + 多`).

#### Handwriting Requirement (手写汉字)
- **2025 Syllabus**: **100 cumulative characters** (`HSK（一级）~（二级）书写字`) (`VERIFIED` — [Official 2025 PDF, p. 374](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik `HSK_Level_1-2_handwritten.txt`](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Handwritten/HSK_Level_1-2_handwritten.txt)).
- **GF0025-2021**: 200 cumulative handwritten characters; copying speed **≥15 chars/min**; timed personal intro ≥100 chars (`VERIFIED` — [MOE GF0025-2021 PDF, p. 9](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).

#### Expected Skills per Area
- **Listening**: Understand dialogues and brief monologues (≤150 chars, **≥140 chars/min** in GF0025-2021) using simple sentences and occasional simple compound clauses (`VERIFIED` — [MOE GF0025-2021 PDF, p. 9](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).
- **Speaking**: Conduct short social exchanges, ask/give directions, compare items, describe family routines and plans using simple connected sentences (`VERIFIED` — [Official 2025 PDF, pp. 6–10](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)).
- **Reading**: Read short texts (≤200 chars, **≥100 chars/min** in GF0025-2021) such as notices, digital messages, forms, menus, greeting cards, street signs, and prescriptions (`VERIFIED` — both standards).
- **Writing**: In 2025 Tasks, fill basic fields in forms/schedules, write product info/labels, and write short greetings (`过年好`); in GF0025-2021, copy ≥15 chars/min and write ≥100-char personal introductions (`VERIFIED` — both standards).
- **Translation**: None required (`VERIFIED` — both standards).

#### Matching Textbooks & Workbooks (HSK 2)

| Title (CN / EN) | Publisher | Year / Ed. | Syllabus | Lessons | Components | Status |
|---|---|---|---|---|---|---|
| 《新HSK教程 2》 (*New HSK Course 2*) | FLTRP 外研社 | 2025–2026 (1st) | **HSK 3.0 (2025)** | 15 lessons (`VERIFIED` — [FLTRP](https://heep.fltrp.com/contents/475469828451340288)) | Textbook + Study & Practice Workbook + AI/multimodal resources | **Current (Official)** |
| 《贯通中文·综合教程 2》 (*Mastering Chinese 2*) | BLCUP 北语社 | 2026+ (1st) | **HSK 3.0 (2025)** | Modular units (rolling out 2026) (`UNVERIFIED`) | Textbook + Workbook + digital pack | **Current (New)** |
| 《HSK标准教程 2》 (*HSK Standard Course 2*) | BLCUP 北语社 | Jan 2014 (1st) + 2026 3.0 pack | HSK 2.0 (+ 2026 bridge pack) | 15 lessons (`VERIFIED` — [BLCUP](https://www.blcup.com/SeriesBook/index/1471)) | Textbook + Workbook + Teacher's Book + Audio | **Transitional / Outdated** |

#### Typical Workbook Exercise Types (HSK 2)
- **Listening**: Listen to a sentence and judge True/False against a picture; listen to short and slightly longer 4-turn dialogues and choose the matching picture or multiple-choice answer.
- **Reading**: Picture–sentence matching; single-word gap-fill from a 5-word bank; sentence-to-sentence Q&A matching; judge whether a concluding statement matches a 2–3 sentence mini-text.
- **Characters & Writing**: Write characters from pinyin/context; distinguish look-alike characters (形近字); build compound words from a target character; fill short form fields; write simple comparative or `的/地/得` sentences.

---

### HSK 3 (Elementary — Band 3 / 初等三级)

#### Quantitative Targets
- **2025 Syllabus** (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)): **500 new / 1,000 cum.** words (507 incl. secondary senses), **284 new / 655 cum.** recognition characters, **150 new / 250 cum.** handwritten characters, **96 new / 244 cum.** grammar points, **6 / 22 / 54** topics, **22** task groups (109 Can-Do bullets).
- **GF0025-2021** (`VERIFIED` — [MOE GF0025-2021 PDF, pp. 9–10](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)): **140 new / 608 cum.** syllables, **300 new / 900 cum.** recognition hanzi, **100 new / 300 cum.** handwritten hanzi, **973 new / 2,245 cum.** words, **81 new / 210 cum.** grammar points.

#### Topics / Themes (话题) — 6 Macro / 22 Sub / 54 Micro (`VERIFIED` — [Official 2025 PDF, pp. 60–62](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
1. **Daily Life**: Personal characteristics (appearance, personality, contact, marital status); **Everyday errands & procedures** (lost items, leave requests, borrowing/returning, bank/SIM/passport counters); Politeness & attitudes (suggestions, decisions, praise); Dining & food delivery (ordering takeout, restaurant service); Transport & traffic rules (high-speed rail, cycling, trip planning); Shopping & bargaining; Health & healthy lifestyle habits (symptoms, visiting patients, exercise); Leisure (hiking, photography, pets, music); **Housing & neighborhood** (apartments, room layout); Family life (elderly care, childcare, moving house).
2. **Education**: Course progress & study abroad; Campus news & sports days; **Family education** (parenting views, schooling).
3. **Workplace**: **Office routines** (schedules, meetings, emails, attendance, equipment, colleague relations); Career changes & job views.
4. **Nature & Environment (NEW at HSK 3)**: Climate, seasons, flora & fauna (e.g., pandas), landscapes, local environment & environmental protection practices.
5. **Contemporary Society (NEW at HSK 3)**: Modern life (high-speed rail, mobile payments), urban development; Cultural/arts performances & posters; Sports & matches (badminton, tennis, volleyball).
6. **Culture & Traditions**: Regional Chinese cuisine, tea/alcohol & tableware; Traditional festivals (Mid-Autumn, Spring Festival) & North–South cultural differences.

#### Communicative Tasks & "Can-Do" Goals (任务) — 22 Groups (`VERIFIED` — [Official 2025 PDF, pp. 11–17](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
Learners handle everyday errands (reporting lost items, requesting leave, opening bank/SIM cards), order takeout/dine out, negotiate prices when shopping, discuss health/exercise habits, talk about apartments/moving, manage routine office communication, discuss seasons/environment, explain modern Chinese conveniences (mobile payments, HSR), read event posters/leave notes/work notices, and **write 1–2 complete sentences** on almost every topic.

#### Grammar Points (语法) — 96 New / 244 Cumulative (`VERIFIED` — [Official 2025 PDF, pp. 389–391](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik HSK 3 Grammar](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Grammar/HSK%203.txt))
- **Morphemes & Localizers**: Prefix `老—`; Suffixes `—家、—子、—员`; Cardinal directions `东、南、西、北、北方、东方、南方、西方、中间`.
- **Verbs**: Modals `需要、该、应该、愿意、得`; Separable verbs: V-O (`放假、见面、结婚、洗澡`) and V-C (`离开、完成、分开`).
- **Pronouns**: `怎样`; **Non-interrogative uses of wh-words** (universal `wh- + 都`, coreferential `wh- … wh-`, indefinite); `别人、咱们`; `别的、其他`.
- **Measure Words**: Dedicated nominal `把、双、张、种、层、封、页、辆、节、所、班、段、头、句、公斤、斤、角、毛、刻、米`; Borrowed `碗、盘`; Verbal `口、回、遍、声`; Classifier reduplication (`个个、张张`).
- **Adverbs**: Degree `比较、还3、更、特别、挺、有些、越、极`; Scope `就3、一块儿、一共、只、到处、只是`; Time `才1、马上、先、一会儿、刚、刚刚、一直`; Frequency `总、总是、又、常常`; Correlative `一边`; Epistemic/modal `大概、必须、差不多、一定、好像、几乎`; Tone/attitude `当然、其实、终于、才2、才3、就4`; Negation `不必、不用`.
- **Prepositions, Conjunctions & Particles**: `为1、向1、关于`, `向2`, `为了、为2`, **`把、被`**, `根据`; Conjunctions `或、或者`, `只有、只要、不但、而且、如果、可1、可是、然后`; Particle `的话`.
- **Phrases & Fixed Frames**: Appositive phrases (同位短语), Verb-complement 2, Numeral-MW reduplication (`一个一个`); Four-char `不A不B`; Expressions `不一会儿`, `看来`, `在……看来`, `越来越`, `看起来`, `看上去`, `一般来说`, `不怎么样`; Fixed frames `除了……（以外），……还/也/都……`, `从……起`, `对……来说`, `一……也/都+不/没……`, `一点儿也不`, `越……越……`, `（在）……以前/以后/前/后`, `X什么（啊）`, `该……了`, `在……上/下/中`.
- **Sentence Constituents & Complements**: Verbal/adjectival/clausal subjects; Multi-modifier attributives (`多项定语`); **Resultative complement 2** (`V + 到/住/走/上`); **Extended directional complements** (result `出/起/下`, inception `上/起来`, continuation `下去/下来`); **Potential complement 1** (`V + 得/不 + V/Adj`); **Degree complement 1** (`Adj + 得很`, `Adj/V + 极了/坏了`); **Duration since completion** (`数量补语3`).
- **Sentence Types & Complex Clauses**: Rhetorical emphasis (`不是……吗？`); **`把`-sentences 1** (location, transfer `给`, result/directional/state complement); **Passive `被`-sentences 1** (with/without agent); Accompanying action (`V1 + 着 + V2`); **Comparative 2** (`比……更/还`, `跟……一样`, `不比`, `比……多/少/早/晚 + V + Qty`); **Existential 3** (appearance/disappearance); **`是……的` 2** (speaker attitude); **Verb-copying (`重动句`)** (`S + V + O + V + Comp`). Complex clauses: Sequential `先……，再/然后……`, Alternative `或者……，或者……`, Parallel `一会儿……，一会儿……`, `又……，又……`, `一边……，一边……`, Progressive `不但……，而且……`, Adversative `虽然……，可是……`, Conditional/Hypothetical `如果……，就……`, `……的话，就……`, `只有……，才……`, `只要……，就……`, Purpose `为了……，……`, Contracted `……了……（就）……`.
- **Numbers**: Approximates with `大概` and adjacent numerals (`三四个`).

#### Handwriting Requirement (手写汉字)
- **2025 Syllabus**: **150 new / 250 cumulative** characters (`HSK（三级）书写字`) (`VERIFIED` — [Official 2025 PDF, pp. 374–375](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik `HSK_Level_3_handwritten.txt`](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Handwritten/HSK_Level_3_handwritten.txt)).
- **GF0025-2021**: 100 new / 300 cum. handwritten; copying speed **≥20 chars/min**; short emails/notices/narratives ≥200 chars (`VERIFIED` — [MOE GF0025-2021 PDF, p. 10](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).

#### Expected Skills per Area
- **Listening**: Understand dialogues and talks (≤300 chars, near-normal speed **≥180 chars/min** in GF0025-2021) using longer single clauses and simple complex clauses; use intonation and speed cues (`VERIFIED` — [MOE GF0025-2021 PDF, p. 9](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).
- **Speaking**: Sustain multi-turn everyday conversations on daily life, errands, study, work, and travel; narrate simple cause-process-outcome stories (`VERIFIED` — [Official 2025 PDF, pp. 11–17](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)).
- **Reading**: Read short narrative/expository texts without pinyin (≤300 chars, **≥120 chars/min** in GF0025-2021); skim/scan posters, emails, leave notes, notices, and drug instructions (`VERIFIED` — both standards).
- **Writing**: In 2025 Tasks, write 1–2 sentences describing people, routines, errands, plans, and opinions; in GF0025-2021, copy ≥20 chars/min and write ≥200-char practical/narrative pieces (`VERIFIED` — both standards).
- **Translation**: None formally specified at HSK 3 (`VERIFIED` — both standards).

#### Matching Textbooks & Workbooks (HSK 3)

| Title (CN / EN) | Publisher | Year / Ed. | Syllabus | Lessons | Components | Status |
|---|---|---|---|---|---|---|
| 《新HSK教程 3》 (*New HSK Course 3*) | FLTRP 外研社 | 2025–2026 (1st) | **HSK 3.0 (2025)** | 18 lessons (`VERIFIED` — [FLTRP](https://heep.fltrp.com/contents/475469828451340288)) | Textbook + Study & Practice Workbook + AI/multimodal resources | **Current (Official)** |
| 《贯通中文·综合教程 3》 (*Mastering Chinese 3*) | BLCUP 北语社 | 2026+ (1st) | **HSK 3.0 (2025)** | Modular units (`UNVERIFIED`) | Textbook + Workbook | **Current (New)** |
| 《HSK标准教程 3》 (*HSK Standard Course 3*) | BLCUP 北语社 | Jun 2014 (1st) + 2026 3.0 pack | HSK 2.0 (+ 2026 bridge pack) | 20 lessons (4 dialogues/lesson) (`VERIFIED` — [BLCUP](https://www.blcup.com/SeriesBook/index/1471)) | Textbook + Workbook + Teacher's Book + Audio | **Transitional / Outdated** |

#### Typical Workbook Exercise Types (HSK 3)
- **Listening**: Dialogue-to-picture matching; short statement True/False; 2-turn and 4-turn dialogue comprehension MCQs.
- **Reading**: Match halves of a conversation; single-word cloze in sentences and mini-dialogues; short passage comprehension MCQs (no pinyin).
- **Writing & Characters**: **Word reordering into a sentence (`连词成句`)**; **fill the missing character from pinyin (`看拼音写汉字`)** in context; confusable character discrimination (`形近字辨析`); forming compound words from a single character (`用汉字组词`); converting a dialogue text into a narrative retelling.

---

### HSK 4 (Intermediate — Band 4 / 中等四级)

#### Quantitative Targets
- **2025 Syllabus** (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)): **1,000 new / 2,000 cum.** words (1,019 incl. secondary senses), **441 new / 1,096 cum.** recognition characters, **150 new / 400 cum.** handwritten characters, **95 new / 339 cum.** grammar points, **7 / 31 / 77** topics, **30** task groups (139 Can-Do bullets).
- **GF0025-2021** (`VERIFIED` — [MOE GF0025-2021 PDF, pp. 10–11](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)): **116 new / 724 cum.** syllables, **300 new / 1,200 cum.** recognition hanzi, **100 new / 400 cum.** handwritten hanzi, **1,000 new / 3,245 cum.** words, **76 new / 286 cum.** grammar points.

#### Topics / Themes (话题) — 7 Macro / 31 Sub / 77 Micro (`VERIFIED` — [Official 2025 PDF, pp. 63–65](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
1. **Daily Life**: Public figures & personal resumes; Complex errands & seeking help (express delivery, permits, legal/police/translation help); **Emotions & life reflections** (love, friendship, family affection, ideals); Cooking & restaurant reviews; Travel planning & hotels; Online shopping, brands, promotions & ads; Medical injuries & health knowledge; Hobbies & leisure opinions; **Community & real estate** (renting/buying, neighborhood); Family upbringing & hometowns.
2. **Education**: Teaching methods, majors, scholarships & exams; Campus satisfaction surveys & graduation events; Family & social/vocational education debates.
3. **Workplace**: Office teamwork & team-building; Job hunting, interviews, HR evaluations, pay & benefits.
4. **Nature & Environment**: Geography (oceans, forests), climate impacts, wildlife, pollution & environmental regulations.
5. **Science & Technology (NEW at HSK 4)**: Everyday new tech (QR payments, drones), popular science, simple research findings.
6. **Contemporary Society**: China's capital, major provinces/cities & ethnic minorities; **Economic phenomena** (trending products, e-commerce, short-video retail); **Social phenomena** (values on marriage/consumption, internet life, urban infrastructure); Literature/films/arts & creators; Sports & athletes; **Sino-foreign friendly exchanges** (sister cities, study abroad).
7. **Culture & Traditions**: Common sayings/proverbs (`俗语、名言`); Regional cuisine & heritage brands (`老字号`); Cultural icons (`国粹`: kung fu, Peking opera), etiquette & taboos; Historic landmarks (Great Wall, Tiananmen); Historical figures (Confucius, Laozi).

#### Communicative Tasks & "Can-Do" Goals (任务) — 30 Groups (`VERIFIED` — [Official 2025 PDF, pp. 18–28](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
Learners move from isolated sentences to **coherent paragraph-level expression (`一段话`)**: handling multi-step services (delivery, memberships, seeking legal/police aid), negotiating apartment rentals, discussing job applications and workplace dynamics, expressing feelings about relationships/ideals, commenting on e-commerce/new tech/environmental actions, introducing Chinese cities, landmarks, proverbs, and cultural icons, and writing short paragraphs, service feedback, simple help letters, and campus survey forms.

#### Grammar Points (语法) — 95 New / 339 Cumulative (`VERIFIED` — [Official 2025 PDF, pp. 392–394](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik HSK 4 Grammar](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Grammar/HSK%204.txt))
- **Verbs & Pronouns**: Modal `敢`; Demonstratives `各、各位、各种、任何、此`.
- **Measure Words**: Dedicated `打、袋、棵、台、幅`; Borrowed `脸、手、盒、屋子、桌子`; Verbal `场、顿、趟`.
- **Adverbs**: Degree `十分、更加、稍、稍微、尤其、多么`; Scope `共、全、光、仅、仅仅、至少`; Time `按时、从来、赶紧、赶快、已、忽然、将、将要、从、本来`; Frequency `重新、往往、偶尔、再次、老`; Manner `故意、互相、相互`; Correlative `却`; Epistemic `也许、恐怕`; Attitude/tone `才4、就5、并1、还4、竟然、究竟、正好、到底、难道、千万、确实、只好、差（一）点儿`.
- **Prepositions, Conjunctions, Particles & Interjections**: Time/place `自、当、由1、随着、等1`; Agent/patient `将、由2、叫、让`; Cause `由于1`; Target `对于、与1`; Basis `作为、按、按照`; Word conjunctions `并2、而1、与2`; Clause conjunctions `此外、而2、既然、甚至、不过、并且、不光、不仅、另外、要是、因此、由于2、加`; Particles `等2、者、之、就是`; Interjections `啊、嗯`.
- **Phrases & Fixed Frames**: `Num + Adj + MW` (`一大杯`); Four-char `一A一B`, `无A无B`, `有A有B`; Expressions `来得及/来不及`, `有的是`, `说不定`, `不怎么`, `就是说/这就是说`; Fixed frames `一+MW+比+一+MW`, `在……方面`, `够……的`, `拿……来说`, `再也不/没……`, `怎么都/也+不/没……`, `为了……而……`, `V+一X是一X`, `(没)有什么(好)X的`, `X是X，Y是Y`, `X也得X，不X也得X`, `X就是了`, `还X呢`, `你X你的吧`, `让/叫你X你就X`, `说什么/怎么(着)也得X`, `X就X(点儿)吧`, `X是X`.
- **Complements**: **Degree complement 2** (`Adj/psych-V + 死了/厉害`); **Potential complement 2** (`V + 得/不 + 了`).
- **Sentence Types & Complex Clauses**: Rhetorical 2 (`难道……吗？`, wh-rhetorical); **`把`-sentences 2** (reduplicated verb, `V+了`, duration/verbal MW, pre-verb adverbial); **Passive 2** (`叫/让`); **Pivotal 2** (praise/criticize, appoint `做/当/为`, causative `使/让`); **Comparative 3** (`A 不如 B`, `跟……相比`); **Double negation**; Complex clauses: Parallel `不是……，而是……`, `既……，又/也……`, `一方面……，另一方面……`; Sequential `首先……，其次/然后……`, `……，于是……`; Progressive `……，甚至……`, `不仅/不光……，还/而且……`, `……，并且……`, `连……也/都……，……更……`; Alternative `不是……，就是……`; Adversative `尽管……，但是/可是……`, `……，然而/不过……`, `X是X，就是/不过……`; Hypothetical `……，否则……`, `要是……，就……(否则……)`; Conditional `不管/无论……，都/也……`; Causal `既然……，就……`, `(由于)……，因此……`; Purpose `……，好……`; Concessive `即使/就是……，也……`; Contracted unmarked & `不……也……`.
- **Numbers**: Approximates (`Num + 来 + MW`; `大约、左右、前后`); Decimals, fractions, percentages, multiples.

#### Handwriting Requirement (手写汉字)
- **2025 Syllabus**: **150 new / 400 cumulative** characters (`HSK（四级）书写字`) (`VERIFIED` — [Official 2025 PDF, pp. 375–376](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik `HSK_Level_4_handwritten.txt`](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Handwritten/HSK_Level_4_handwritten.txt)).
- **GF0025-2021**: 400 cumulative handwritten (300 Elementary + 100 from `中等手写汉字表`); structural awareness of characters (`VERIFIED` — [MOE GF0025-2021 PDF, p. 10](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).

#### Expected Skills per Area
- **Listening**: Understand informal dialogues and talks (≤400 chars, normal speed **180–200 chars/min** in GF0025-2021) with natural pauses, repetitions, and **slight regional accent**; catch implied meanings and cultural cues (`VERIFIED` — [MOE GF0025-2021 PDF, p. 10](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).
- **Speaking**: Preliminary paragraph-level fluency; narrate sequences of events, state views and feelings fairly fluently (`VERIFIED` — both standards).
- **Reading**: Read narrative, expository, and simple argumentative texts (≤500 chars, **≥140 chars/min** in GF0025-2021); infer key info, guess from context, skip unknown barriers (`VERIFIED` — ibid.).
- **Writing**: In 2025 Tasks, write coherent short paragraphs (`一段话`), simple practical forms/feedback/help letters; in GF0025-2021, write **≥300 chars** narrative/expository/practical pieces (`VERIFIED` — both standards).
- **Translation**: **Introduced in GF0025-2021 at Level 4** — preliminary translation: informal reception/escort interpreting and roughly accurate translation of simple narrative/expository texts (`VERIFIED` — [MOE GF0025-2021 PDF, p. 11](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)). *(Note: The 2025 HSK 4 Task Syllabus does not yet include translation bullets; formal exam translation begins at HSK 7–9.)*

#### Matching Textbooks & Workbooks (HSK 4)

| Title (CN / EN) | Publisher | Year / Ed. | Syllabus | Lessons | Components | Status |
|---|---|---|---|---|---|---|
| 《新HSK教程 4》（上/下） (*New HSK Course 4A/4B*) | FLTRP 外研社 | 2025–2026 (1st) | **HSK 3.0 (2025)** | 20 lessons total (10A + 10B) (`UNVERIFIED` — distributor) | Textbooks (A/B) + Study & Practice Workbooks + AI/multimodal pack | **Current (Official)** |
| 《贯通中文·综合教程 4》 | BLCUP 北语社 | 2026+ (1st) | **HSK 3.0 (2025)** | Rolling out (`UNVERIFIED`) | Textbook + Workbook | **Current (New)** |
| 《HSK标准教程 4》（上/下） (*HSK Standard Course 4A/4B*) | BLCUP 北语社 | Sep/Nov 2014 (1st) | HSK 2.0 | 20 lessons (10A + 10B) (`VERIFIED` — [BLCUP](https://www.blcup.com/SeriesBook/index/1471)) | Textbooks (A/B) + Workbooks (A/B) + Teacher's Books + Audio | **Outdated (HSK 2.0)** |

#### Typical Workbook Exercise Types (HSK 4)
- **Listening**: Listen to a short monologue (2–4 sentences) and mark True/False; short and extended dialogue MCQs; listen and infer attitude or implied conclusion.
- **Reading**: Fill blanks in standalone sentences and short dialogues from a 5–6 word bank (near-synonym focus); **reorder 3 scrambled sentences (`A/B/C`) into a logical paragraph (`排列顺序`)**; read 150–250-char passages and answer detail/main-idea/inference MCQs.
- **Writing**: Word reordering into a grammatical sentence (`连词成句`) with `把/被`/complex connectors; **write a single sentence describing a picture using a mandatory target word (`看图用词造句`)**; short guided paragraph writing.

---

### HSK 5 (Intermediate — Band 5 / 中等五级)

#### Quantitative Targets
- **2025 Syllabus** (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)): **1,600 new / 3,600 cum.** words (1,638 incl. secondary senses), **431 new / 1,527 cum.** recognition characters, **150 new / 550 cum.** handwritten characters, **70 new / 409 cum.** grammar points, **7 / 29 / 72** topics, **28** task groups (109 Can-Do bullets).
- **GF0025-2021** (`VERIFIED` — [MOE GF0025-2021 PDF, p. 11](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)): **98 new / 822 cum.** syllables, **300 new / 1,500 cum.** recognition hanzi, **150 new / 550 cum.** handwritten hanzi, **1,071 new / 4,316 cum.** words, **71 new / 357 cum.** grammar points.

#### Topics / Themes (话题) — 7 Macro / 29 Sub / 72 Micro (`VERIFIED` — [Official 2025 PDF, pp. 66–68](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
1. **Daily Life**: Complex procedures & aid (customs, postal delivery, insurance, utility bills, legal/media/police help); Dining & street/night-market food culture; Freight/storage & driving; Consumer channels, after-sales & product manuals; **Mental health**, first aid & disease prevention; Outdoor sports, crafts, exhibitions & life reflections; Community management, volunteering, safety/accidents; Weddings, family duties & family problems.
2. **Education**: Curriculum design, essays/experiments/presentations/certifications; Student clubs, campus talks & posters; Family/school/social/vocational education issues.
3. **Workplace**: Projects, proposals, internships, resignation, unemployment, retirement; **Management & operations** (startups, teamwork, training, recruitment, pay structure).
4. **Nature & Environment**: Natural resources, landforms (deserts, rivers), severe weather, natural laws; Ecological balance, urban–rural change, pollution governance.
5. **Science & Technology**: Robotics, live-streaming tech, smart devices; Popular science across disciplines, experimental process & findings.
6. **Contemporary Society**: Administrative divisions, demographics & generational traits; Import/export trade, trade fairs, industry trends; Livelihood issues (employment, population), social change & values, infrastructure; Poetry, novels, film/TV, digital games & festivals; Sports officiating & opening/closing ceremonies; International visits & cooperation cases.
7. **Culture & Traditions**: Idioms (`成语`), proverbs & features of the Chinese language (phonetics/vocab/grammar/hanzi); Dragon Boat & Double Ninth festivals, folk legends, ancient daily life; Traditional philosophy & arts (calligraphy, ink painting, folk music, martial arts, crafts); Dynasties (Tang, Song) & historical events; Ancient Chinese science & TCM achievements.

#### Communicative Tasks & "Can-Do" Goals (任务) — 28 Groups (`VERIFIED` — [Official 2025 PDF, pp. 29–36](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
Learners negotiate solutions in formal errands (customs, insurance, community property issues), read product manuals, work briefings, news reports, and popular-science lectures, discuss mental health, workplace management, economic/social trends, literature, idioms, and Chinese history, and write **short essays (`短文`)**, formal emails, and campus posters expressing experiences and viewpoints.

#### Grammar Points (语法) — 70 New / 409 Cumulative (`VERIFIED` — [Official 2025 PDF, pp. 395–397](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik HSK 5 Grammar](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Grammar/HSK%205.txt))
- **Morphemes & Pronouns**: Suffix `—头`; Demonstratives `彼此、如此、本`.
- **Measure Words**: Nominal `册、朵、届、颗、匹、行、架、群、支、根、批、束、副、集、周`; Verbal `眼`.
- **Adverbs**: Degree `过于、相当、较1、可2、格外、极其`; Time `时刻、曾经、立刻、连忙、始终、早已、即将、急忙、渐渐、尽快、早晚`; Frequency `老是、通常、时常`; Manner `尽量、亲自`; Correlative `便、一旦`; Epistemic `似乎、仿佛`; Attitude `毕竟、居然、反正、根本、果然、简直、绝对、的确、反而、白、刚好、可3`.
- **Prepositions, Conjunctions & Particles**: `自从`; `朝、沿（着）`; `替、同1、较2`; `凭`, `据`, `依据`; Conjunctions `以及、同2`, `从而、可见、假如、总之`; Particle `似的`.
- **Fixed Phrases & Patterns**: Four-char `A来A去`, `A着A着`, `没A没B`, `说A就A`; Phrases `不得了`, `用不着`, `从……来看`, `A的A，B的B`, `(自)……以来`, `由……组成`, `X也不是，Y也不是`, `X也X不得，Y也Y不得`; Colloquial/discourse frames `X是它，Y也是它`, `X着也是X着`, `不管怎样说`, `真有你/他/她的`, `X什么X`, `什么X不X（的）`, `不X白不X`, `X来X去，都是/就是……`, `V+什么(就)是什么`.
- **Constituents & Complements**: Multi-adverbial ordering (`多项状语`); **Potential complement 2** (`V + 得/不得`); **Degree complement 2** (`Adj/psych-V + 得 + 不得了`); **Extended directional complement 3** (state meanings: `下来/下去/起来/过来/过去`); **State complement 2** (`V/Adj + 得 + VP / Clause / Fixed phrase`).
- **Special Sentences & Complex Clauses**: **`有`-sentences 3** (`S + 有着 + O`; `S + V + 有 + O`); **`把`-sentences 3** (`把 + O + 一 + V`; `把 + O1 + V + O2`); **Serial verbs 3** (causal/adversative/conditional); **Comparative 4** (`A + Adj + B + Qty`, e.g., `我大他两岁`); **Passive 3** (`被/叫/让 + Agent + 给 + V`). Complex clauses: Sequential `……，便……`, Alternative `或是……，或是……`, Hypothetical `一旦……，就……`, `假如……，(就)……`, `万一……，(就)……`, `……，要不然/不然……`, Causal `……，因而……`, `……，可见……`, Concessive `哪怕……，也……`, Progressive `不但不/没有……，反而……`, `不是……，还/还是……`, Purpose `……，为的是……`, Contracted `没有……就没有……`, `不……不……`, `再……也……`.

#### Handwriting Requirement (手写汉字)
- **2025 Syllabus**: **150 new / 550 cumulative** characters (`HSK（五级）书写字`) (`VERIFIED` — [Official 2025 PDF, pp. 376–377](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik `HSK_Level_5_handwritten.txt`](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Handwritten/HSK_Level_5_handwritten.txt)).
- **GF0025-2021**: 550 cumulative handwritten (300 Elementary + 250 Medium); analyze common character structure (`VERIFIED` — [MOE GF0025-2021 PDF, p. 11](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).

#### Expected Skills per Area
- **Listening**: Understand informal and semi-formal dialogues/talks (≤500 chars, **200–220 chars/min** in GF0025-2021), including slight regional accent and background noise; extract main ideas and details (`VERIFIED` — [MOE GF0025-2021 PDF, p. 11](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).
- **Speaking**: Paragraph-level spoken narratives, explanations, and well-reasoned personal opinions with logical structure (`VERIFIED` — both standards).
- **Reading**: Read general articles, news, popular science, narrative/expository/argumentative texts (≤700 chars, **≥160 chars/min** in GF0025-2021); identify thesis/evidence and draw logical inferences (`VERIFIED` — ibid.).
- **Writing**: In 2025 Tasks, write short essays (`短文`), emails, and posters; in GF0025-2021, write **≥450-char** narrative/expository/simple argumentative pieces and properly formatted practical documents (`VERIFIED` — both standards).
- **Translation**: In GF0025-2021, basic informal consecutive interpreting and fairly accurate written translation of general narrative/expository/simple argumentative texts (`VERIFIED` — [MOE GF0025-2021 PDF, p. 11](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)). *(Not tested in 2025 HSK 5 Tasks.)*

#### Matching Textbooks & Workbooks (HSK 5)

| Title (CN / EN) | Publisher | Year / Ed. | Syllabus | Lessons | Components | Status |
|---|---|---|---|---|---|---|
| 《新HSK教程 5》（上/下） (*New HSK Course 5*) | FLTRP 外研社 | 2025–2026 (1st) | **HSK 3.0 (2025)** | ~20 lessons (rolling release) (`UNVERIFIED` — distributor) | Textbooks + Study & Practice Workbooks + AI/multimodal pack | **Current (Official)** |
| 《HSK标准教程 5》（上/下） (*HSK Standard Course 5A/5B*) | BLCUP 北语社 | Apr/Aug 2015 (1st) | HSK 2.0 | 36 lessons (18A + 18B; 12 units) (`VERIFIED` — [BLCUP](https://www.blcup.com/SeriesBook/index/1471)) | Textbooks (A/B) + Workbooks (A/B) + Teacher's Books + Audio | **Outdated (HSK 2.0)** |
| 《发展汉语·中级综合》 (*Developing Chinese Intermediate*, 3rd Ed.) | BLCUP 北语社 | 2020s (3rd) | General / Standards-informed | Multi-volume skill tracks (`UNVERIFIED` — secondary) | Comprehensive, Speaking, Listening, Reading, Writing | **Current (General)** |

#### Typical Workbook Exercise Types (HSK 5)
- **Listening**: Extended dialogues, interviews, and 200–400-char narrative/informational monologues with multi-question MCQ sets.
- **Reading**: **Discourse cloze (`完形填空`)** testing near-synonyms (`词语辨析`) and collocations within full paragraphs; short-text main-idea matching; longer article comprehension (400–600 chars) testing inference, title selection, and author attitude.
- **Writing**: Reorder complex phrases into sentences (`完成句子`); **write an ~80-character short story/paragraph incorporating 5 given target words (`用给定词语写短文`)**; **write an ~80-character short essay based on a picture (`看图写短文`)**.

---

### HSK 6 (Intermediate — Band 6 / 中等六级)

#### Quantitative Targets
- **2025 Syllabus** (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)): **1,800 new / 5,400 cum.** words (1,815 incl. secondary senses), **413 new / 1,940 cum.** recognition characters, **150 new / 700 cum.** handwritten characters, **50 new / 459 cum.** grammar points, **7 / 25 / 68** topics, **24** task groups (97 Can-Do bullets).
- **GF0025-2021** (`VERIFIED` — [MOE GF0025-2021 PDF, p. 12](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)): **86 new / 908 cum.** syllables, **300 new / 1,800 cum.** recognition hanzi, **150 new / 700 cum.** handwritten hanzi, **1,140 new / 5,456 cum.** words, **67 new / 424 cum.** grammar points.

#### Topics / Themes (话题) — 7 Macro / 25 Sub / 68 Micro (`VERIFIED` — [Official 2025 PDF, pp. 69–71](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
1. **Daily Life**: Municipal/agency/traffic-violation/financial procedures, disaster & disability aid; **Food safety & nutrition**; Travel guides & outdoor survival; Medical organ systems & long-term health management; Community governance, utilities, maintenance & hazard resolution.
2. **Education**: Degree programs, teaching resources, learner aptitude; Admissions, campus governance & philanthropy; Education policy debates & hot topics.
3. **Workplace**: Planning, decision-making, finance, work reports & career positioning; Corporate culture, evaluations, benefits & business outlook.
4. **Nature & Environment**: Continents, poles, plateaus/grasslands, extreme weather (typhoons, lightning), oil/minerals; Natural disasters (floods, droughts, fires), renewable energy (wind, hydro, solar), low-carbon living, major infrastructure.
5. **Science & Technology**: Aerospace, new-energy & healthcare tech; **AI, smart manufacturing, smart cities, e-commerce**; Science communication & research impact.
6. **Contemporary Society**: Trade negotiations, **banking/stocks/funds/savings**, consumer rights, debt & economic crises; Social welfare, public health, housing, eldercare, marriage/fertility, new media, cultural tourism, charity, public figures & legal violations; Painting, fairy tales, opera, anime, digital games & modern literature; Winter/Olympic sports; International conferences & multi-field cooperation.
7. **Culture & Traditions**: **Classical poetry (`古诗词`)**, idioms, proverbs & dialects; Lantern/Qingming/Dragon Boat festivals, myths, traditional architecture; Confucian & Daoist thought, crosstalk (`相声`), opera, traditional aesthetic motifs (`梅兰竹菊`); Dynasties & figures (Qin Shi Huang, Terracotta Army, Spring & Autumn period); Four Great Inventions, ancient astronomy/math/architecture.

#### Communicative Tasks & "Can-Do" Goals (任务) — 24 Groups (`VERIFIED` — [Official 2025 PDF, pp. 37–44](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
Learners handle complex civic/financial/disaster-aid negotiations, evaluate food safety and corporate strategies, comprehend interviews, lectures, property regulations, and accessible contemporary literature, discuss AI/renewable energy/investing/classical poetry/Confucianism/Daoism, and **write full articles (`文章`), work briefs, career plans, and opinion essays**.

#### Grammar Points (语法) — 50 New / 459 Cumulative (`VERIFIED` — [Official 2025 PDF, pp. 398–399](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik HSK 6 Grammar](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Grammar/HSK%206.txt))
- **Quasi-affixes (类词缀)**: Quasi-prefixes `超—、多—、反—、无—、亚—、准—`; Quasi-suffixes `—化、—式、—型、—性`.
- **Pronouns & Measure Words**: `人家`; Dedicated nominal `串、滴、枝、扇、卷1、卷2`; Verbal `番`.
- **Adverbs**: Degree `特、异常、较为`; Scope `净、一同、大都`; Time `一时、不时、仍旧、依旧、一向`; Frequency `一再、再三`; Manner `不禁、赶忙、特地、特意、偷偷`; Negation `未必`; Attitude `恰好、倒是、干脆、明明、总算`.
- **Prepositions, Conjunctions & Particles**: `于`, `至于`, `因`, `除`; Conjunction `不料`; Structural particle `所` (classical/formal nominalizer); Modal particles `啦、嘛`; Particle `也好`.
- **Fixed Phrases & Patterns**: Four-char `A这A那`, `左A右B`; Phrases `好（不）容易`, `那倒（也）是`, `算了`, `得了`; Idiomatic frames `A一+MW，B一+MW`, `东一A，西一A`, `到……为止`, `X到Y头上来了`, `不X不……，一X……`, `好你个X`, `早(也)不X，晚(也)不X`, `看/瞧+把+Agent+X得`, `放着X不Y`, `X了就X了，(没)有……`, `这/那也不X，那/这也不Y`, `X归X，Y归Y`, `看你X的/瞧他X的`.
- **Complements & Special Sentences**: **Degree complement 3** (`V/Adj + 透 + 了`); **`把`-sentences 4** (inanimate/non-agentive subject; causative agent-as-object).
- **Complex Clauses**: Parallel `一时……一时……`; Alternative `要么……，要么……`; Adversative `虽……，但/可/却/也……`; Conditional `凡是……，都……`, `除非……，才……`, `除非……，否则/不然……`; Concessive `就算……，也……`; Purpose `……，以便……`.

#### Handwriting Requirement (手写汉字)
- **2025 Syllabus**: **150 new / 700 cumulative** characters (`HSK（六级）书写字`) (`VERIFIED` — [Official 2025 PDF, pp. 377–378](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik `HSK_Level_6_handwritten.txt`](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Handwritten/HSK_Level_6_handwritten.txt)).
- **GF0025-2021**: 700 cumulative handwritten (300 Elementary + 400 Medium); proficient structural analysis of characters (`VERIFIED` — [MOE GF0025-2021 PDF, p. 12](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).

#### Expected Skills per Area
- **Listening**: Understand dialogues, interviews, lectures, and broadcasts (≤600 chars, normal to slightly fast **220–240 chars/min** in GF0025-2021), unaffected by natural speech slips/self-corrections or mild accents; grasp true speaker intent (`VERIFIED` — [MOE GF0025-2021 PDF, p. 12](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).
- **Speaking**: Fluent, well-structured paragraph discourse, debate/negotiation, nuanced opinions with rich, appropriate vocabulary (`VERIFIED` — both standards).
- **Reading**: Read articles, news, reports, and accessible modern literature (≤900 chars, **≥180 chars/min** in GF0025-2021); map discourse hierarchy, infer unstated meaning, guess unknown words from context (`VERIFIED` — ibid.).
- **Writing**: In 2025 Tasks, write structured articles (`文章`), work briefs, and critical opinions; in GF0025-2021, write **≥600-char** narrative/expository/argumentative essays using common rhetorical devices (`VERIFIED` — both standards).
- **Translation**: In GF0025-2021, general informal interpreting (with self-correction) and accurate written translation of common genres (`VERIFIED` — [MOE GF0025-2021 PDF, p. 12](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)). *(Not tested in 2025 HSK 6 Tasks.)*

#### Matching Textbooks & Workbooks (HSK 6)

| Title (CN / EN) | Publisher | Year / Ed. | Syllabus | Lessons | Components | Status |
|---|---|---|---|---|---|---|
| 《新HSK教程 6》（上/下） (*New HSK Course 6*) | FLTRP 外研社 | 2025–2026 (1st) | **HSK 3.0 (2025)** | ~20 lessons (rolling release) (`UNVERIFIED` — distributor) | Textbooks + Study & Practice Workbooks + AI/multimodal pack | **Current (Official)** |
| 《HSK标准教程 6》（上/下） (*HSK Standard Course 6A/6B*) | BLCUP 北语社 | Oct 2015 / Dec 2016 (1st) | HSK 2.0 | 40 lessons (20A + 20B; 10 units) (`VERIFIED` — [BLCUP](https://www.blcup.com/SeriesBook/index/1471)) | Textbooks (A/B) + Workbooks (A/B) + Teacher's Books + Audio | **Outdated (HSK 2.0)** |
| 《博雅汉语·高级飞翔篇》 (*Boya Chinese Advanced*) | Peking Univ. Press 北大社 | 2nd/3rd Ed. | General / Academic | Multi-volume (`UNVERIFIED` — secondary) | Textbook + Exercises + Audio | **Current (General)** |

#### Typical Workbook Exercise Types (HSK 6)
- **Listening**: Listen to short passages (150–250 chars) and identify which statement matches the recording; extended radio/TV interview MCQs (5 questions per interview); 400–600-char informational passages with detail/inference MCQs.
- **Reading**: **Spot the grammatically faulty sentence (`找病句`)** among 4 options (missing constituents, collocation mismatch, logical contradiction, mixed structures); multi-slot synonym/idiom cloze (`选词填空`); **insert missing sentences into a paragraph (`选句填空`)**; long-passage reading comprehension.
- **Writing**: **Précis / summary writing (`缩写`)** — read a ~1,000-character story (10 minutes, no notes), then condense it into an original ~400-character narrative from memory (one per unit in *HSK Standard Course 6*); formal argument/report writing in HSK 3.0 materials.

---

### HSK 7–9 (Advanced — Single Band / 高等七—九级)

#### Quantitative Targets
- **2025 Syllabus** (`VERIFIED` — [Official 2025 Full Syllabus PDF](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)): **5,600 new / 11,000 cum.** words (5,622 incl. secondary senses), **1,148 new / 3,088 cum.** recognition characters, **500 new / 1,200 cum.** handwritten characters, **134 new / 593 cum.** grammar points, **5 / 29 / 92** topics, **30** task groups (89 Can-Do bullets). Quantitative lists are **not split** between 7, 8, and 9.
- **GF0025-2021** (`VERIFIED` — [MOE GF0025-2021 PDF, pp. 12–14](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)): **202 new / 1,110 cum.** syllables, **1,200 new / 3,000 cum.** recognition hanzi, **500 new / 1,200 cum.** handwritten hanzi, **5,636 new / 11,092 cum.** words, **148 new / 572 cum.** grammar points.

#### Topics / Themes (话题) — 5 Macro / 29 Sub / 92 Micro (`VERIFIED` — [Official 2025 PDF, pp. 72–75](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
1. **Individual & Society (个体与社会)**: Interpersonal ethics & character evaluation; Dress aesthetics & Chinese clothing styles; Regional cuisines, culinary methods & dining etiquette; Architecture, community planning & real estate; Travel, fitness, cultural leisure; Academic/career planning.
2. **State & Society (国家与社会)**: Population mobility & aging; Higher education systems & policy; **Media literacy, information dissemination, copyright & formal/informal register**; Public health, **psychotherapy, medical ethics, TCM vs. Western medicine**; Transport networks & urban mobility; **Macroeconomics, primary/secondary industries, finance & corporate operations**; **Rule of law, public security, social security, labor, NGOs & grassroots governance**.
3. **Culture & Traditions (文化与传统)**: Literary/artistic genres & traditional imagery; Chinese historical trajectory, major figures/events; Confucianism & Daoism; Lunar seasonal, wedding, birthday & funeral customs; Tangible & intangible world heritage conservation.
4. **Nature & Environment (自然与环境)**: Cosmology & space exploration; Geology, topography & mineral resources; Climate change & atmospheric monitoring; Water, land & biological resource sustainability.
5. **Science & Technology (科学技术)**: Computer science, networking, **big data, AI & machine learning**; Aerospace technology; Biotech (agriculture, environment, medicine); Advanced materials/manufacturing & renewable energy.

#### Communicative Tasks & "Can-Do" Goals (任务) — 30 Groups Across 3 Domains (`VERIFIED` — [Official 2025 PDF, pp. 45–54](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf))
Every task group explicitly specifies **Comprehension (Listen + Read)**, **Production (Speak + Write)**, and **Translation (Oral/Written into Chinese)**:
- **Life & Social Domain (14 groups)**: Evaluating personal values/letters with implicit intent; family heritage, inheritance & divorce/remarriage; community governance; culinary culture & cross-cultural dining analysis; travel/homestay evaluation; clinical diagnoses, depression & medical ethics (including doctor–patient interpreting); sports culture; deep analysis of Chinese society & classics (e.g., *Analects*); **contracts, consumer/rental disputes & legal rights negotiation**; literary/film criticism; journalism, rumor/defamation & copyright; economic policy & market trends; emerging tech (AI, cybersecurity, biotech); global issues (heritage, poverty alleviation, ecology).
- **Work & Professional Domain (8 groups)**: Industry/production processes; **business partnership negotiation & interpreting**; regulatory compliance & corporate public statements; HR contracts & training proposals; project kickoff plans & delegation; **client communication (including non-standard/accented Mandarin)**; data-driven market research analysis; drafting meeting minutes & exhibition copy.
- **Education & Academic Domain (8 groups)**: University admissions/PhD regulations; **general & foundational disciplinary lectures (note-taking, seminars, literature reviews)**; requesting academic database/research resources; lab safety & **lab reports**; **academic research papers (abstracts, lit review, survey/interview analysis, thesis defense, spotting logical flaws)**; academic conference debate; clinical/professional **internship reports**; formal student-delegation speeches & interpreting.

#### Grammar Points (语法) — 134 New / 593 Cumulative (`VERIFIED` — [Official 2025 PDF, pp. 400–406](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik HSK 7–9 Grammar](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Grammar/HSK%207-9.txt))
- **Quasi-affixes**: Prefixes `后—、亲—`; Suffixes `—观、—鬼、—界、—然、—坛、—为、—制`.
- **Formal/Idiomatic Verbs & Pronouns**: `巴不得、并非、除外、犯不着、犯得着、恨不得、可否、可谓、免不了、所谓、有所、予以`; Pronouns `我` (formal/collective), `彼、这么着、兹`, `何、怎么着`, `若干`.
- **Measure Words**: Nominal `重、截、缕、码、枚、摊、丸、则、幢、宗`; Verbal `通`; Compound `人次`.
- **Adverbs (High-Register & Literary)**: Degree `大为、分外、何等、极度、极力、略、略微、颇、稍稍、万分、微、尤为、愈加、越发`; Scope `大体、概、皆、尽、均、通通、统统、唯、唯独、唯有、无非、一概`; Time `姑且、即、即时、届时、尽早、就此、历来、尚、随即、向来、一经、暂且、早日`; Frequency `连连、屡次、屡屡、频、时而、时时、相继、一个劲(儿)、一连、再度`; Manner (36 items: `按理、按说、百般、不由得、趁机、趁早、大肆、断然、公然、火速、截然、竭力、尽情、就近、刻意、拼命、强行、任意、日趋、如期、擅自、私自、特此、瞎、一并、一举、一手、毅然、有意、照常、照例、照样、执意、骤然、逐一、专程`); Negation `不见得、绝不、无从、无须、无可、勿`; Attitude (33 items: `必定、必将、不妨、不免、反倒、非得、分明、怪不得、果真、好在、何必、竟、愣、莫非、难怪、宁可、宁愿、碰巧、偏偏、恰巧、切、情愿、势必、索性、万万、未免、务必、幸好、幸亏、终究、何不、何尝、何苦`); Copular adverb `乃`.
- **Prepositions, Conjunctions & Particles**: `打`, `当着、就6`, `本着、基于、鉴于1、经、依`; Clause connectors `鉴于2、况且、免得、若、倘若、以防`, `加之、乃至、且`; Modal particles `罢了、也罢、矣`.
- **Four-Character Frames (`四字格`)**: `爱A不A`, `半A半B`, `不A不B`, `不A而B`, `东A西B`, `非A非B`, `忽A忽B`, `或A或B`, `可A可B`, `连A带B`, `七A八B`, `时A时B`, `无A不B`, `无A可B`, `自A自B`.
- **Discourse Markers (`话语标记`, 25 items)**: `不瞒你说`, `不是`, `不是我说你`, `反过来(说)`, `概括来说`, `归根到底`, `话是这么说`, `话(又)说回来`, `换句话说`, `简(而)言之`, `可不(是嘛)`, `老实说`, `(你)还别说`, `你看你`, `说到哪儿去了`, `说真的`, `退一步说`, `无论如何`, `要(让)我说`, `这不`, `这样一来`, `真是的`, `综上所述`, `总的来说`, `总而言之`.
- **Formal & Idiomatic Constructions (32 items)**: `X到这个地步/份上`, `X得要命/要死`, `X都不/没X`, `X就X个Y`, `X了Y，Y了X`, `X也好，Y也罢`, `别提(有)多+Adj+了`, `不亚于……`, `不知X是/才好`, `动不动就……`, `V+得个……`, `V+个X`, `该X(就)X，该Y(就)Y`, `何至于……`, `仅次于X`, `看在X的面子上`, `没什么+V+头儿`, `没什么好+V+的`, `莫过于……`, `你说你一个X，……`, `什么A的B的`, `视……而定`, `谈何……`, `无非/不过/只是……罢了/而已`, `想X之所想，急X之所急`, `向……致以……`, `要X有/没X，要Y有/没Y`, `因……而……`, `有何X`, `有什么+V+头儿`, `(在)……之余`, `值此……之际，……`.
- **Advanced Sentence Types, Multi-Layer Clauses & Discourse Cohesion (`语段/句群`)**: Literary comparative 5 (`A + Adj + 于/过 + B`); Formal complex clauses (`一来……，二来……`, `一则……，二则……`, `所谓……，就是……`, `或……，或……`, `宁可/宁愿……，也不……`, `与其……，宁愿/宁可……`, `X(倒)是X(了)，……`, `别看……，……`, `虽说……，但/可……`, `无论……与否，都……`, `凡……(者)，均(可)……`, `假若/假使……，……`, `幸亏/幸好……，不然/否则……`, `纵然/纵使……，也……`, `(因)……，故……`, `……，以至(于)……`, `别说……，都/也……`, `……不说，还……`, `连……都……，更不用说……了`, `……尚且……，(更)何况……`, `为(了)……起见，……`, `……，以……`, `非得……才……`, `任……也……`); **Multi-layer complex sentences (`多重复句`)** (parallel, adversative, hypothetical, causal, progressive); **Paragraph/discourse cohesion (`语段`)**: chronological, spatial, logical order, topic extension, topic shift, anaphoric ellipsis (`承前省略`), cataphoric ellipsis (`蒙后省略`).

#### Handwriting Requirement (手写汉字)
- **2025 Syllabus**: **500 new / 1,200 cumulative** characters (`HSK（七—九级）书写字`) (`VERIFIED` — [Official 2025 PDF, pp. 378–381](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf); [krmanik `HSK_Level_7-9_handwritten.txt`](https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/HSK%20Handwritten/HSK_Level_7-9_handwritten.txt)).
- **GF0025-2021**: Identical 500 new / 1,200 cumulative (`VERIFIED` — [MOE GF0025-2021 PDF, p. 12](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).

#### Expected Skills per Area (Sub-band progression L7 → L8 → L9 from GF0025-2021 + 2025 Tasks)
- **Listening**: Understand ~800-char lectures, news, debates, and film excerpts at normal/fast speed (including non-standard/accented speech at client/real-world level): general lectures & news (L7) → specialized lectures & features with noise/barriers (L8) → any genre with implicit inference (L9) (`VERIFIED` — [MOE GF0025-2021 PDF, pp. 13–14](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf); [Official 2025 PDF, pp. 45–54](https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf)).
- **Speaking**: Formal discussions & conference exchanges (L7) → impromptu speeches & academic defense (L8) → authoritative negotiation, rigorous argumentation & rhetorical polish (L9) (`VERIFIED` — ibid.).
- **Reading**: Read all genres including legal contracts, policy documents, and academic papers at **≥200 chars/min (L7)**, **≥220 chars/min (L8)**, **≥240 chars/min (L9)**; detect logical flaws and stylistic/language defects (L8–9) (`VERIFIED` — [MOE GF0025-2021 PDF, pp. 13–14](http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf)).
- **Writing**: Practical documents, reports, analytical/argumentative essays, and academic papers (abstracts, data interpretation, literature reviews, degree theses at L9) using idioms, formal register, and rhetorical devices (`VERIFIED` — both standards).
- **Translation**: **Core required skill in both 2025 Tasks and GF0025-2021** — formal consecutive/escort interpreting and faithful written translation (L7) → specialized consecutive interpreting and style-faithful long translation (L8) → simultaneous interpreting and multi-genre professional translation (L9) (`VERIFIED` — both standards).

#### Matching Textbooks, Workbooks & Mock Tests (HSK 7–9)

| Title (CN / EN) | Publisher | Year / Ed. | Syllabus | Structure | Components | Status |
|---|---|---|---|---|---|---|
| 《新HSK教程 7–9级》（听说、阅读、写作分册） (*New HSK Course 7–9 Skill Volumes*) | FLTRP 外研社 | 2025–2026 (1st) | **HSK 3.0 (2025)** | Skill-based volumes (Chief Editor Luo Jianbo 罗剑波) (`VERIFIED` — [FLTRP](https://www.fltrp.com/c/2025-11-15/540051.shtml)) | Listening & Speaking, Reading, Writing skill volumes + digital platform | **Current (Official)** |
| 《中文水平考试 HSK（七—九级）全真模拟题集》 (*HSK 7–9 Full Mock Tests*) | Peking Univ. Press 北大社 | 2024–2025 (1st) | **HSK 3.0 (7–9)** | Multi-set full mock exams (Listening, Reading, Writing, Translation, Speaking); ISBN `978-7-301-35574-9` (`UNVERIFIED` — catalog/secondary) | Mock tests + detailed explanations + QR audio | **Current** |
| Official HSK (7–9) Sample Papers & Audio | CTI 汉考国际 | 2022–2025 | **HSK 3.0 (7–9)** | Full official sample test (`VERIFIED` — [CTI Download Center](https://old.chinesetest.cn/godownload.do)) | Free PDF + listening/speaking MP3s | **Current (Official)** |
| *Note: 《HSK标准教程》 (BLCUP, 2014–2016)* | — | — | — | **No 7–9 volumes exist** (`VERIFIED` — [BLCUP](https://www.blcup.com/SeriesBook/index/1471)) | — | **Not applicable** |

#### Typical Workbook & Practice Exercise Types (HSK 7–9)
- **Listening**: Extended academic lectures, panel interviews, and complex news broadcasts (400–800 chars) with multi-question detail, structure, and inference MCQs.
- **Reading**: Long multi-paragraph academic/policy/literary passages; inferring implied stance; identifying logical/linguistic flaws; contextual technical-term deduction; cross-paragraph matching.
- **Writing**: **Data/chart-to-report analytical writing** (interpreting tables/charts into structured prose); formal argumentative essays (≥600 chars) with thesis, evidence, and counterargument; practical documents (meeting minutes, corporate statements, literature reviews).
- **Translation**: Written translation of short paragraphs (into Chinese) covering culture, economy, science, and public affairs; oral consecutive/sight translation (listen/read source segment, produce fluent Chinese rendering).
- **Speaking**: Listen-and-retell/summarize; read-aloud and structured impromptu opinion speech (2–3 minutes) on abstract social, business, or academic prompts.

---

## 3. Cross-Level Materials Table

| Series (CN / EN) | Volumes / Coverage | Publisher | Edition & Year | Syllabus Followed | Components | Lesson Structure | Status (as of Dec 2026) |
|---|---|---|---|---|---|---|---|
| **《新HSK教程》** (*New HSK Course*) | 23 vols total: L1–6 textbooks + workbooks (Chief Ed. Guo Fenglan 郭风岚); L7–9 skill vols: Listening & Speaking, Reading, Writing (Chief Ed. Luo Jianbo 罗剑波) (`VERIFIED` — [FLTRP](https://www.fltrp.com/c/2025-11-15/540051.shtml)) | FLTRP 外语教学与研究出版社 (exclusive CTI/CLEC partner) | 1st Ed., global launch Nov 15, 2025; volumes rolling out 2025–2026 | **HSK 3.0 (2025)** | Textbooks, Study & Practice Workbooks (`学练手册`), AI tutor "Xiaoyu" (`小语`), audio, pronunciation/stroke/sitcom videos, PPTs | Light-sitcom storylines: Goals → Warm-up → Texts → Xiaoyu's Lecture (grammar) → Class Activities → Comprehensive Practice | **CURRENT (Primary Official HSK 3.0 Series)** |
| **《贯通中文·综合教程》** (*Mastering Chinese: A Comprehensive Course*) | Planned full L1–9 coverage; Book 1 Textbook + Workbook launched Jul–Aug 2026 (`VERIFIED` — [HWJYW/CNS](https://www.hwjyw.com/qwarticle/409495.html)) | BLCUP 北京语言大学出版社 (Jiang Liping 姜丽萍 team) | 1st Ed., launched Jul 28, 2026 | **HSK 3.0 (2025)** | Textbooks + matched Workbooks (`练习册`) + digital teaching platform | Modular units with 3–4 short, digestible texts per lesson | **CURRENT (New HSK 3.0 Flagship)** |
| **《HSK标准教程》** (*HSK Standard Course*) | 9 textbook vols (L1: 15 lessons, L2: 15, L3: 20, L4A/B: 20, L5A/B: 36, L6A/B: 40); **no L7–9** (`VERIFIED` — [BLCUP](https://www.blcup.com/SeriesBook/index/1471)) | BLCUP 北京语言大学出版社 + CTI (Chief Ed. Jiang Liping 姜丽萍) | 1st Ed., 2014–2016 (+ 2026 free HSK 3.0 bridge pack) | **HSK 2.0** (+ 2026 supplementary bridge pack) | Textbook, Workbook (`练习册`), Teacher's Book (`教师用书`), MP3 audio | Warm-up → 3–4 Dialogues/Texts + Vocab → Grammar Notes → Exercises/Application → Phonetics (L1–2) / Characters (L1–3) / Culture | **OUTDATED for pure 3.0 / TRANSITIONAL with 2026 upgrade pack** |
| **《国际中文教育中文水平等级标准·语法学习手册》** (*Grammar Learning Manual*) | 3 vols: Elementary (L1–3), Intermediate (L4–6), Advanced (L7–9) (`VERIFIED` — [BLCU Faculty Page](https://faculty.blcu.edu.cn/whb/en/zzcg/170939/content/14672.htm)) | BLCUP 北京语言大学出版社 (Wang Hongbin 王鸿滨 et al.) | 1st Ed., 2022 | **GF0025-2021** | Reference manuals with grammar explanations, examples & drills | Organized strictly by GF0025-2021 grammar hierarchy | **CURRENT (Reference; check 2025 level shifts)** |
| **《国际中文教育中文水平等级标准·应用解读本》** (*Applied Interpretation Series*) | Multi-volume (Vocab, Grammar, etc.) (`UNVERIFIED` — catalog) | BLCUP 北京语言大学出版社 (CLEC) | 1st Ed., 2021–2022 | **GF0025-2021** | Teacher/curriculum reference books | Analytical guides to standard implementation | **CURRENT (Reference for GF0025-2021)** |
| **《发展汉语》** (*Developing Chinese*) | 28 vols across Elementary, Intermediate, Advanced × 6 skill strands (`UNVERIFIED` — secondary) | BLCUP 北京语言大学出版社 (Chief Ed. Li Quan 李泉) | 3rd Ed. (2020s) | General university curriculum (updated toward new standards) | Comprehensive, Speaking, Listening, Reading, Writing textbooks + audio | Traditional university intensive-reading + skill-track model | **CURRENT (General; not exam-mapped to 2025 HSK)** |
| **《新实用汉语课本》** (*New Practical Chinese Reader*) | 6 vols (L1–6 equivalent) (`UNVERIFIED` — secondary) | BLCUP 北京语言大学出版社 (Liu Xun 刘珣) | 3rd Ed. | General adult curriculum (pre-HSK 3.0) | Textbook, Workbook, Instructor's Manual, Audio/Video | Story dialogues → Vocab → Grammar → Phonetics/Characters → Cultural notes | **OUTDATED for HSK 3.0 (still used for general study)** |
| **《博雅汉语》** (*Boya Chinese*) | 9 vols across Starter, Elementary, Intermediate, Advanced (`UNVERIFIED` — secondary) | Peking University Press 北京大学出版社 (Li Xiaoqi 李晓琪) | 2nd/3rd Ed. | General academic/literary | Textbooks, Workbooks, Audio | High-density reading texts → Language points → Extensive drills | **CURRENT (General academic; not HSK 3.0 aligned)** |
| **《成功之路》** (*Road to Success*) | Modular multi-stage series (Threshold through Success) (`VERIFIED` — [BLCUP](https://www.blcup.com/)) | BLCUP 北京语言大学出版社 | 2008–2010s | General / HSK 2.0 era | Comprehensive + Listening/Speaking + Reading/Writing tracks | Flexible modular skill lessons | **OUTDATED for HSK 3.0** |
| **Official HSK 3.0 Sample Papers & Syllabi** | Levels 1–6 (2025) & Levels 7–9 (2022–2025) (`VERIFIED` — [CTI Portal](https://www.chinesetest.cn/HSK); [CTI Downloads](https://old.chinesetest.cn/godownload.do)) | CTI 汉考国际 / CLEC | 2022–2026 | **HSK 3.0 (2025)** | Free official PDFs + MP3 listening/speaking audio + keys | Official exam blueprints & sample items | **CURRENT (Official)** |
| **《中文水平考试 HSK（七—九级）全真模拟题集》** | 1 vol, multi-set full mock exams (ISBN `978-7-301-35574-9`) (`UNVERIFIED` — catalog) | Peking University Press 北京大学出版社 (Liu Yun 刘云 et al.) | 1st Ed., 2024–2025 | **HSK 3.0 (7–9)** | Mock exam sets + answer analyses + QR audio | Full 5-skill HSK 7–9 mock tests | **CURRENT (HSK 7–9)** |
| **《汉语水平考试真题集》（2018版）** (*Official HSK Past Papers 2018*) | 6 vols (L1–6, 5 official past papers per volume) (`UNVERIFIED` — secondary) | People's Education Press 人民教育出版社 + Hanban/CTI | 2018 Ed. (also 2014 BLCUP Ed.) | **HSK 2.0** | Past papers + MP3 audio + scripts + answer keys + answer sheets | Pure HSK 2.0 exam papers | **OUTDATED for HSK 3.0** |

---

## 4. What Each App Section Should Take From This

All requirements below adhere to `docs/fix-round-1.md` (2025 syllabus default, levels 1–6 + 7–9 as one band, cumulative display counts `300 / 500 / 1,000 / 2,000 / 3,600 / 5,400 / 11,000`, shared SRS in `docs/srs.md`, tone-marked pinyin rule, and Talk To Me v1's honest non-tone-grading rule).

### 4.1 Vocabulary
- [ ] **V1 — Topic-based grouping from the 2025 Topic Syllabus**: Tag every word in `data/hsk/2025/` with one or more official 2025 Level-1/Level-2 topic labels so learners can browse and study by syllabus theme (HSK 1–2: Personal Info, Daily Routine, Food & Drink, Travel & Directions, Shopping, Health, Leisure, Family, School, Work, Chinese Culture; HSK 3 adds Errands, Housing, Nature & Environment, Modern Society; HSK 4 adds Tech, Economy, Social Issues, Emotions; HSK 5–6 add Management, Finance, Ecology, Literature/History; HSK 7–9 uses the 5 advanced macro-themes: Individual & Society, State & Society, Culture & Traditions, Nature & Environment, Science & Tech).
- [ ] **V2 — Pedagogical order of introduction**: Default deck order within a level should follow curriculum utility rather than alphabetical pinyin: (1) high-frequency survival/functional words (pronouns, numbers, time, core verbs/politeness) first, then (2) topic clusters ordered from concrete/personal to abstract/societal, sorted by SUBTLEX-CH `frequency` within each cluster.
- [ ] **V3 — Multi-sense & `alsoInLevels` handling**: When a word appears in `alsoInLevels` (reflecting the 105 parenthetical secondary-level entries like `花`, `半`, `对`), show only the curated sense(s) and `pos` appropriate to the learner's current level `N`, and surface the new sense explicitly when the learner reaches the higher level.
- [ ] **V4 — Collocation & measure-word pairing**: Pair nouns with the exact measure words introduced at or below level `N` (using `measureWords` filtered against the 2025 Grammar Syllabus classifier list per level: e.g., `个/本/家/口/块/件/只/元/杯` at HSK 1; `条/位/间/名/包` at HSK 2; `把/双/张/种/辆/封/碗/盘` at HSK 3).
- [ ] **V5 — Separable verbs (`离合词`) & quasi-affixes flagging**: Mark HSK 1–3 separable verbs (`睡觉`, `说话`, `帮忙`, `游泳`, `见面`, `结婚`, `洗澡`) so learners know objects/aspect markers split the verb, and group HSK 6–9 quasi-affix families (`超—`, `反—`, `—化`, `—性`, `—观`, `—界`) for productive vocabulary expansion.
- [ ] **V6 — Recognition Hanzi coverage**: Ensure all **3,088 official 2025 recognition characters** (`246 / 371 / 655 / 1,096 / 1,527 / 1,940 / 3,088`) are covered through Vocabulary cards and Reading exposure, without forcing non-handwritten recognition characters into Handwriting Recall.

### 4.2 Writing
- [ ] **W1 — Strict separation of Handwriting (`书写字`, 1,200) vs. Recognition (`认读字`, 3,088)**: Import the six official 2025 handwritten character lists from `krmanik/HSK-3.0/New HSK (2025)/HSK Handwritten/` (`HSK_Level_1-2_handwritten.txt` = 100, `HSK_Level_3` = 150, `HSK_Level_4` = 150, `HSK_Level_5` = 150, `HSK_Level_6` = 150, `HSK_Level_7-9` = 500) as the default **Writing** practice pool, rather than pulling all characters from `data/hsk/2025/` words.
- [ ] **W2 — Honest HSK 1 vs. HSK 2 handwriting UX**: Because the 2025 syllabus defines **zero writing tasks at HSK 1** and combines the first 100 handwritten characters as `HSK 1–2`, label HSK 1 writing clearly as **"Starter 100 (shared with HSK 2)"** (or offer the subset appearing in HSK 1 words first with Trace-heavy scaffolding), and begin full Recall mastery expectations at HSK 2 (100 chars) → HSK 3 (250) → HSK 4 (400) → HSK 5 (550) → HSK 6 (700) → HSK 7–9 (1,200).
- [ ] **W3 — Optional "Extended Recognition" toggle** (not in version 1, `docs/build-plan.md`, Decisions): Allow learners who choose custom characters ("Choose" mode) to also practice any of the level's recognition characters (`认读字`) present in `data/strokes/`, clearly badged as *Recognition only — not on the official handwriting list*.
- [ ] **W4 — Radical, component & confusable-character grouping**: Mirror *HSK Standard Course* and *New HSK Course* pedagogy by supporting character practice grouped by shared radical/component and contrasting look-alike characters (`形近字`, e.g., `午/牛`, `日/目`, `己/已/巳`) from HSK 1–4.
- [ ] **W5 — Copying/writing fluency benchmarks**: Optionally display non-punitive pace benchmarks aligned to GF0025-2021 (HSK 1: ≥10 chars/min, HSK 2: ≥15 chars/min, HSK 3: ≥20 chars/min) and show example level-appropriate words containing the character (filtered to words in levels `1..N`).

### 4.3 Listening
- [ ] **L1 — Level-accurate text types**: Match audio formats to the 2025 Task Syllabus & workbook progression:
  - **HSK 1**: Isolated words/phrases and 2–4 turn survival dialogues (greetings, times, prices, food, directions).
  - **HSK 2**: 4-turn dialogues, short personal announcements, route directions, simple comparisons.
  - **HSK 3**: Multi-turn dialogues (6–8 turns) and short daily-life monologues (errands, travel, office, weather, modern conveniences).
  - **HSK 4**: Informal extended dialogues, service negotiations, personal stories, short campus/community announcements, opinion monologues.
  - **HSK 5**: Semi-formal dialogues, interviews, radio/news items, popular-science explanations, workplace discussions.
  - **HSK 6**: Extended interviews, feature news reports, lectures, cultural/historical narratives, opinion debates.
  - **HSK 7–9**: Academic lectures, formal business negotiations, policy/media commentary, literary/film dialogue clips, legal/medical consultations.
- [ ] **L2 — ElevenLabs speech-rate & length calibration**: Configure TTS pacing and script word-count caps to track GF0025-2021 benchmarks. At HSK 1 to 3 the paces in use are those of `listening.md` §7.2, which replaces the ones below for these levels:
  - **HSK 1**: ~100–120 chars/min, ≤80 chars; **HSK 2**: ~140 chars/min, ≤150 chars; **HSK 3**: ~170–180 chars/min, ≤300 chars; **HSK 4**: 180–200 chars/min, ≤400 chars; **HSK 5**: 200–220 chars/min, ≤500 chars; **HSK 6**: 220–240 chars/min, ≤600 chars; **HSK 7–9**: 240+ chars/min (natural/fast), 600–800 chars.
- [ ] **L3 — Progressive acoustic realism**: Use clear, studio-clean standard Mandarin voices at HSK 1–3; introduce natural conversational hesitations/pauses at HSK 4; add varied voice profiles, mild regional cadence, and realistic delivery (self-corrections, implied stance) at HSK 5–9.
- [ ] **L4 — Strict vocabulary & grammar gating**: Every generated script for HSK `N` must use words exclusively from `data/hsk/2025/` levels `1..N` (with at least one target word from level `N`), align with level `N`'s 2025 Topics, and naturally model level `N`'s target grammar structures.
- [ ] **L5 — Multi-mode comprehension**: Support picture/True-False checks at HSK 1–2, detail & speaker-intent questions at HSK 3–5, and structure/inference/main-thesis questions (plus hidden-transcript toggle revealing tone-marked pinyin + Hanzi on review) at HSK 6–9.

### 4.4 Test Me
- [ ] **T1 — Beyond-exam workbook exercise bank**: Implement level-appropriate exercise types drawn from official workbooks (*HSK Standard Course Workbook* & *New HSK Course Study & Practice Workbook*), not just exam MCQs:
  - **HSK 1–2**: Tone & pinyin listening discrimination; picture–word/sentence True/False; Q&A sentence pairing; single-word bank cloze; classifier matching (`本/个/条/位`).
  - **HSK 3**: Word reordering (`连词成句`) targeting `把/被`/complements/conjunctions; character-from-pinyin contextual fill (`看拼音写汉字`, restricted to HSK 1–3 handwritten list); confusable-character (`形近字`) choice; separable-verb insertion drills.
  - **HSK 4**: 3-sentence paragraph ordering (`连句成段`); near-synonym cloze (`词语辨析`); picture + mandatory-word sentence construction (`看图用词造句`); complex connector completion (`尽管……但是`, `无论……都`, `既然……就`).
  - **HSK 5**: Full-paragraph discourse cloze (`完形填空`); 5-word guided mini-story prompt; picture-based short-essay prompt; multi-adverbial & extended directional-complement transformation.
  - **HSK 6**: Faulty-sentence spotting (`找病句`); sentence-insertion into paragraph (`选句填空`); quasi-affix/idiom nuance drills; timed read-then-summarize (`缩写`) practice.
  - **HSK 7–9**: Discourse-marker & multi-layer clause cloze; detecting logical/language flaws in formal passages; chart/data-to-summary writing; **short Chinese-translation drills** (written & sight translation into Chinese).
- [ ] **T2 — Grammar-point mastery tracking**: Map every sentence/grammar quiz item to an official 2025 grammar point ID (from the 593-item syllabus in `krmanik/HSK-3.0/New HSK (2025)/HSK Grammar/json/`), so missed items route cleanly to Test Me's **"Retest missed"** list with a concise grammar explanation (with tone-marked pinyin).
- [ ] **T3 — Clean review routing (per `docs/fix-round-1.md`)**: Word-meaning/pinyin misses offer **"Save to Vocabulary"**; missed characters route to Writing; grammar/sentence/listening misses offer **"Add to Retest"**.
- [ ] **T4 — Strict level-N content validation**: Automated check verifying every quiz prompt for HSK `N` uses only `1..N` words and includes at least one level-`N` word or level-`N` grammar point.

### 4.5 Talk To Me
- [ ] **S1 — Syllabus-grounded scenario library per level**: Build curated conversation scenarios directly from the 2025 Topic & Task Syllabi (each specifying learner goal, AI persona/role, target grammar, and vocabulary ceiling `1..N`):
  - **HSK 1** (6+ starter scenarios): Meeting a new classmate (name, nationality, age); ordering tea/dumplings/noodles; asking prices at a supermarket; asking time/date of a movie; telling a friend you're sick; talking about weekend plans.
  - **HSK 2** (6+ scenarios): Asking & giving street directions; comparing clothes/items while shopping; talking about family routines & chores; visiting a doctor & checking medicine frequency; chatting about Spring Festival customs; addressing a teacher/elder properly.
  - **HSK 3** (8+ scenarios): Reporting a lost item / requesting leave; ordering takeout or dining at a restaurant; bargaining at a shop; opening a bank/SIM card; discussing apartment & moving; routine office scheduling with a colleague; explaining mobile payments or high-speed rail; talking about Mid-Autumn Festival & seasonal weather.
  - **HSK 4** (8+ scenarios): Negotiating an apartment lease with a landlord/agent; job interview & career goals; resolving a courier/service problem; discussing online shopping & live-stream promos; debating healthy lifestyles or parenting styles; recommending a Chinese city/landmark or film; talking about friendships/ideals.
  - **HSK 5** (8+ scenarios): Navigating customs/insurance/community property issues; leading a workplace project meeting or hiring discussion; discussing mental health & stress; explaining a new tech product (AI/robotics/live-streaming); debating urban–rural environmental issues; explaining a Chinese idiom or Tang/Song cultural story.
  - **HSK 6** (8+ scenarios): Handling a municipal/consumer-rights dispute; pitching a business plan or reviewing financial trends; discussing food safety or renewable energy policy; critiquing a film/novel or classical poem; debating Confucian/Daoist ideas or contemporary social trends.
  - **HSK 7–9** (9+ scenarios across all 3 official domains): *Life/Social* — disputing a rental contract or moderating a cultural debate; *Work* — negotiating a B2B partnership/logistics contract, addressing a difficult client, or presenting market-research data; *Academic* — defending a thesis argument in a seminar, requesting research database access, or **acting as a consecutive interpreter** between an English speaker and a Chinese stakeholder.
- [ ] **S2 — Adaptive turn length & register**: Constrain the ElevenLabs agent's response length, vocabulary ceiling (`1..N`), speech pace (matching L2 above), and register (casual/polite at HSK 1–3 → semi-formal/idiomatic at HSK 4–6 → formal/academic/diplomatic with discourse markers at HSK 7–9).
- [ ] **S3 — Post-conversation feedback aligned to syllabus & v1 constraints**: Evaluate task completion against the scenario's 2025 Can-Do goal, highlight used/missed target grammar patterns from level `N`, surface missed words with a **"Save to Vocabulary"** action, and label speech-recognition friction honestly as **"Practise saying these"** (making zero tone-grading claims in v1, per `docs/fix-round-1.md`).

---

## 5. Sources

### Official Government & Testing Organizations (`VERIFIED`)
1. **Center for Language Education and Cooperation (CLEC) / Chinese Testing International (CTI)** — *Syllabus for the Chinese Proficiency Test (2025 Revised Full Syllabus: Tasks, Topics, Vocabulary, Hanzi, Grammar)* (`新版HSK考试大纲1219.pdf`, published Nov 2025, effective Jul 2026): https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B21219.pdf
2. **CLEC / CTI** — *2025 Revised HSK Syllabus (Vocabulary, Hanzi, Grammar)* (`新版HSK考试大纲（词汇、汉字、语法）.pdf`): https://hsk.cn-bj.ufileos.com/3.0/%E6%96%B0%E7%89%88HSK%E8%80%83%E8%AF%95%E5%A4%A7%E7%BA%B2%EF%BC%88%E8%AF%8D%E6%B1%87%E3%80%81%E6%B1%89%E5%AD%97%E3%80%81%E8%AF%AD%E6%B3%95%EF%BC%89.pdf
3. **Ministry of Education of the PRC (MOE) / State Language Commission** — *Chinese Proficiency Grading Standards for International Chinese Language Education (GF0025-2021)* (published Mar 24, 2021, effective Jul 1, 2021): http://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/W020210329527301787356.pdf
4. **Ministry of Education of the PRC** — Official release announcement for GF0025-2021: https://www.moe.gov.cn/jyb_xwfb/gzdt_gzdt/s5987/202103/t20210329_523304.html
5. **Chinese Testing International (CTI)** — Official HSK portal: https://www.chinesetest.cn/HSK
6. **Chinese Testing International (CTI)** — Official notice for the December 13, 2026 worldwide HSK 3.0 exam launch: https://old.chinesetest.cn/gonewcontent.do?flag=kdnew&id=51336883
7. **Chinese Testing International (CTI)** — Official Download Center (HSK syllabi, sample papers, listening/speaking audio): https://old.chinesetest.cn/godownload.do

### Official Publisher & Academic Pages (`VERIFIED`)
8. **Foreign Language Teaching and Research Press (FLTRP / 外研社)** — Official global launch report for *New HSK Course* (`《新HSK教程》`, Nov 15, 2025): https://www.fltrp.com/c/2025-11-15/540051.shtml
9. **FLTRP International Chinese Teaching Resource Portal** — *New HSK Course* (`《新HSK教程》`) series catalog: http://www.fltrp-clt.com/pages/book/seriesBooks.jsp?id=e18ecef4170848499ae91322678d3e0d
10. **FLTRP Higher Education Portal (HEEP)** — *New HSK Course* (`《新HSK教程》`) volume overview: https://heep.fltrp.com/contents/475469828451340288
11. **Beijing Language and Culture University Press (BLCUP / 北语社)** — *HSK Standard Course* (`《HSK标准教程》`) official series page: https://www.blcup.com/SeriesBook/index/1471
12. **BLCUP Main Catalog** (*Developing Chinese*, *Road to Success*, *New Practical Chinese Reader*): https://www.blcup.com/
13. **Beijing Language and Culture University (BLCU) Faculty Page** — *Grammar Learning Manual for the Chinese Proficiency Grading Standards* (`《国际中文教育中文水平等级标准·语法学习手册》`, Wang Hongbin): https://faculty.blcu.edu.cn/whb/en/zzcg/170939/content/14672.htm
14. **Overseas Chinese Education Network (HWJYW) / China News Service (CNS)** — Launch coverage of BLCUP's *Mastering Chinese: A Comprehensive Course* (`《贯通中文 综合教程》`) and *HSK Standard Course* 3.0 free upgrade pack (Jul 30, 2026): https://www.hwjyw.com/qwarticle/409495.html

### Verified Open-Source Data Repository (Cross-Checked Against Official PDFs)
15. **krmanik/HSK-3.0 GitHub Repository** — Extracted 2025 & 2021 word, recognition hanzi, handwritten hanzi, and grammar datasets: https://github.com/krmanik/HSK-3.0
    - 2025 Grammar lists: https://github.com/krmanik/HSK-3.0/tree/main/New%20HSK%20(2025)/HSK%20Grammar
    - 2025 Handwritten character lists: https://github.com/krmanik/HSK-3.0/tree/main/New%20HSK%20(2025)/HSK%20Handwritten
    - 2025 Recognition hanzi lists: https://github.com/krmanik/HSK-3.0/tree/main/New%20HSK%20(2025)/HSK%20Hanzi
    - 2025 Standard metadata (`standard.json`): https://github.com/krmanik/HSK-3.0/blob/main/New%20HSK%20(2025)/standard.json
    - 2021 Handwritten character lists: https://github.com/krmanik/HSK-3.0/tree/main/New%20HSK%20(2021)/HSK%20Handwritten

### Secondary Reference Sources (Used Only for Supplementary Catalog/Distributor Details; Marked `UNVERIFIED` Where Sole Source)
16. **HSK GTA / CrosslineEdu / Silk Mandarin / StudyCLI** — Secondary overviews of the 2025 syllabus release summary counts and global pilot schedule (`https://www.hskgta.com/`, `https://studycli.org/`, `https://www.silkmandarin.cn/`).
17. **Peking University Press & Book Distributor Catalogs** — Bibliographic details for *HSK (7–9) Full Mock Test Collection* (`《中文水平考试 HSK（七—九级）全真模拟题集》`, ISBN `978-7-301-35574-9`), *Official HSK Past Papers 2018* (People's Education Press, 5 tests/level), *Developing Chinese* (3rd Ed.), *Boya Chinese*, and *New HSK Course* Books 4–6 lesson counts.
