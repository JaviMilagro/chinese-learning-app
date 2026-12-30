# Recorded audio

Every Listen, Replay and slow (`0.75×`) button in the design prototypes plays one of these clips. They were generated with ElevenLabs (`eleven_v4`, one take each) on 2026-12-06 and uploaded to the design canvas's asset store; each screen's `AUDIO_SRC` (or `CLIP_AUDIO_SRC`) points at the canvas URL in the last column. Slow buttons replay the same clip at `0.75×` with pitch preserved, so there are no separate slow recordings. Since round 10 every line a screen plays has a clip, including the spoken questions of the Listening quiz in exam mode.

Voices: **Yun** (female, standard Beijing Mandarin; 小雅 and most lines), **Zen** (male, standard Mandarin; dialogue speaker B and the monologues), **Nostos** (male; the mock exam's question announcer).

Files are AAC in an MP4 container because the canvas does not accept MP3.

`mock_q20` and `mock_q21` were recorded as *第20题，问：…* and *第21题，问：…*; the question number was cut off on 2026-12-07 because the mini mock shows these questions under other numbers (7 and 8). They now start at *问：*, like the HSK 1–2 spoken questions.

**Checked on 2026-12-26.** Every clip was compared with its text by two local speech models, and a few single syllables once by hand by pitch or forced scoring (their notes say so), and the manifests give what each clip really says. Round-9 lines that had their first sound at the end of the line before it were cut again from the same recordings, and the four full clips that hold them joined again. Corrected: `w08` says shù (not 书), `w16` huà (not 花), `r11/vw_00_39`–`vw_00_52` the word filed after each, `vw_02_24` 哪儿 and `vw_16_04` zhòng.

**Recorded again on 2026-12-27.** Twelve clips: 做, 哪, 中, 书 and 花, which had none (`r11/vw_17_00`–`vw_17_04`), and 字 (`r9/r9_088`), 日 (`r9/r9_080`), 题 (`r11/vw_06_09`), 跳 (`r11/vw_11_01`), 提高 (`w54`), 你可以开一下电视吗？ (`r11/vs_03_16`) and 请给我一张纸，我想写个电话号码。 (`r11/vs_22_20`), which the check could not tell. All **Yun**, ElevenLabs `eleven_v4`, default voice settings, several takes each; the take kept is one both models or at least one of them hear as the text (`checked.json`), with the tone looked at once by hand in its pitch. 哪, 中 and 花 said alone came out in another tone, so each is cut from a short phrase: 哪 is the second word of *哪？哪？*, 中 the first of *中，中国的中。*, 花 the first of *花，开花的花。*. They are trimmed and levelled like the other clips. The design canvas was not uploaded to: the seven replaced clips keep their canvas URL, where the canvas still holds the old audio, and the five new ones have an address made of the md5 of the file, which is not on the canvas, so the prototypes do not play them there.

**The check.** `scripts/audio/checked.json` holds what two local models heard in every clip, by the file's hash, and CI fails when a clip or its text changes and has not been heard again (`scripts/audio_check.py` says how).

**Levelled on 2026-12-07.** As generated, Yun came out about 9 dB quieter than Zen (about −25 against −16 dB speech RMS), so every dialogue jumped in volume at each change of speaker. Every file was then levelled to the same speech loudness, −20 dB RMS over its voiced 50 ms frames, with a soft limiter keeping peaks under −1 dBFS. Clips with two voices were levelled per line: the `full_*` Listening clips by each line's `startSec`–`endSec`, `cafe_full` by its 7 s slots, `tml_full` at 5 s, and `tml_l1`, `tml_l2` and `txt_l2` at the longest pause between the two speakers. Lengths and timings are unchanged, so every `startSec`/`endSec` still holds. All files sit within −21.4 to −19.7 dB after levelling, and each one was uploaded again under the canvas URL in the last column. `cafe_full` and `tml_full` were joined locally from the single-line recordings, with each line placed at the second the player's timeline expects.

| File | Voice | Text | Played by | Canvas URL |
|---|---|---|---|---|
| `talk_open.mp4` | Yun | 你好！最近怎么样？周末去哪儿玩了？ | TalkToMeLive opening question | `/_blob/40dbac481efb4baf67f27a58616b942d` |
| `w01.mp4` | Yun | 朋友 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/f760b7dcf2ef5b45f36dd7d233b96a5a` |
| `w02.mp4` | Yun | 天气 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/21fe100568fffc00dd31c6cf751aaef8` |
| `w03.mp4` | Yun | 谢谢 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/27e590c01e3e417da9b61cbe0b6733e5` |
| `w04.mp4` | Yun | 睡觉 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/45cc2f1cdbe528de98a31b4a39744a6c` |
| `w05.mp4` | Yun | 说话 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/1456625080d7ff49b4f7d475bacf1a9e` |
| `w06.mp4` | Yun | 衣服 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/6088a7d6bd01dfd26b9bc5a4f467776b` |
| `w07.mp4` | Yun | 学习 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/e9c0ff6ef1a4a078c55647dd15adb95d` |
| `w08.mp4` | Yun | 树 | WritingTrace | `/_blob/6192422a88eb54946986cdd15d1ae2f0` |
| `w09.mp4` | Yun | 老师 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/c4395ee8611e633f7caa5412a0b9386b` |
| `w10.mp4` | Yun | 工作 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/9b7b4c798d5b6b469c258739e685cd89` |
| `w11.mp4` | Yun | 公司 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/e003ff11b0d51852f100340e894fe35c` |
| `w12.mp4` | Yun | 茶 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/7949d9cbcb9f610e6846b66294c2b148` |
| `w13.mp4` | Yun | 饺子 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/63ccea7fad4bc5396e68aa92d595d05f` |
| `w14.mp4` | Yun | 介绍 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/0ce853cd47b0f0176b15f9ea345b9a2c` |
| `w15.mp4` | Yun | 站 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/0fef33725f985f47237a3902dcde92d6` |
| `w16.mp4` | Yun | 画 | WritingTrace | `/_blob/62ca4d66268e0deb5cd2da5e0f7caf23` |
| `w17.mp4` | Yun | 旅游 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/ca6133411e54c355439ef76056552a74` |
| `w18.mp4` | Yun | 咖啡 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/c0a177977a67ef798053b20e925c216b` |
| `w19.mp4` | Yun | 地铁 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/c1640a71d213f77b2479ba34f267d455` |
| `w20.mp4` | Yun | 帮忙 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/f0b57d5ddada3a1c55b5380f5884e6fb` |
| `w21.mp4` | Yun | 游泳 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/e22ffd38b2b6a44f7655207250fde728` |
| `w22.mp4` | Yun | 考试 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/479081960fcd5f5abbbce0b90aa5ad00` |
| `w23.mp4` | Yun | 事情 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/74b184c21cbe8488f3fcad824fa44144` |
| `w24.mp4` | Yun | 准备 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/f231d118535ab66c8faf1df16e1bd293` |
| `w25.mp4` | Yun | 过年 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/88f550a431ad2fe6f2da68d26f419b43` |
| `w26.mp4` | Yun | 姓 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/4c7b07bd682e037931a723258db14b65` |
| `w27.mp4` | Yun | 过去 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/5fe08ca381dbfecfc8a039b0a1f05fb2` |
| `w28.mp4` | Yun | 习惯 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/dbe97b3521b5f727d67ea904422706d6` |
| `w29.mp4` | Yun | 方便 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/a85481528d01f6525e98c58da90b0c78` |
| `w30.mp4` | Yun | 见面 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/11f8c2b66a13cb84cc20d51652440de5` |
| `w31.mp4` | Yun | 洗澡 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/bdb2f654d9ada6daa367116cbc7a1a1a` |
| `w32.mp4` | Yun | 地图 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/68d41ccd9e6aaf2b263f8a8c53e990b8` |
| `w33.mp4` | Yun | 伞 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/0a83749110f0e40a4425ce8c850cd7a9` |
| `w34.mp4` | Yun | 行李 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/0f31a9d00ba1b1125f982ed294d51e4e` |
| `w35.mp4` | Yun | 护照 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/99d19e97b9137a3a3e796121a37c46a1` |
| `w36.mp4` | Yun | 选择 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/283a363cc0a692d3053fa48b5214e1b9` |
| `w37.mp4` | Yun | 简单 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/205eec4c2cc8de8d111f28a0545f0ab2` |
| `w38.mp4` | Yun | 图书馆 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/60deaef441939cab3e96dd045ec070bb` |
| `w39.mp4` | Yun | 字典 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/1ca1d70c2562e8ad7c033f6fa6e16679` |
| `w40.mp4` | Yun | 解决 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/2b6d273570e03db1c5a50bdb91caaad9` |
| `w41.mp4` | Yun | 决定 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/865225b0d8d6cbd8aabe6d3088567467` |
| `w42.mp4` | Yun | 会议 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/0d65e7b109cc2389755472d9ab29985a` |
| `w43.mp4` | Yun | 同事 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/78edbdf07173b65e305d4584e23694e0` |
| `w44.mp4` | Yun | 环境 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/79bb49577df8572551ce7f47a275ec1d` |
| `w45.mp4` | Yun | 大熊猫 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/f73a647e05cc8c8d96d00a1d16889abc` |
| `w46.mp4` | Yun | 比赛 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/32302c999b47d42e9471b7ebf8469097` |
| `w47.mp4` | Yun | 高铁 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/460b2ae653e9ae3fa760b74d5392f81f` |
| `w48.mp4` | Yun | 文化 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/0fecd9c8c98dba9401ce3ebdfb73ad3b` |
| `w49.mp4` | Yun | 节日 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/7c84706b7691766dc3db996a854af2b5` |
| `w50.mp4` | Yun | 筷子 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/363e7e4ceed2a6e3631812c208ea1796` |
| `w51.mp4` | Yun | 辣 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/d80c041f0fc7b1bf8f8f03b96192188f` |
| `w52.mp4` | Yun | 菜单 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/b29ecfbf4fc421794d4e6286f63d5d88` |
| `w53.mp4` | Yun | 碗 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/26de4064a347dc00a09b1ca027ae4ab8` |
| `w54.mp4` | Yun | 提高 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/8ee4a0e62498593359abf09afef2faf4` |
| `w55.mp4` | Yun | 坚持 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/46afc216b9b0be86b599a6acef74c899` |
| `w56.mp4` | Yun | 照顾 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/3894aa07308985f9e257e0f193972100` |
| `w57.mp4` | Yun | 便宜 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/e1d0a6d2503c8f814f24c2f0d63d7d8d` |
| `w58.mp4` | Yun | 饭馆 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/f38eda1fecb33354e9a9c1faa5c23968` |
| `w59.mp4` | Yun | 锻炼身体 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/f47158aed444e4dc43a8bc415b8abfa2` |
| `w60.mp4` | Yun | 凉快 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/70d59d5d4e9b7c3b690b5b8c44d75620` |
| `w61.mp4` | Yun | 选 | Vocabulary screens, feedback practice phrases, WritingTrace | `/_blob/11120df103b80baf98d4ead978f4d6d5` |
| `ex01.mp4` | Yun | 过去我住得很远，现在住在学校附近。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/fa9ad7a24db6d957a9c537bdb0dbf6d0` |
| `ex02.mp4` | Yun | 我们明天上午十点在公园见面。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/a24500320d82a8f9e5ed46cdc4c18102` |
| `ex03.mp4` | Yun | 我买了一本新的汉语字典。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/e8845520c1084079c62c2aa8d3a0d849` |
| `ex04.mp4` | Yun | 我决定明年去中国工作。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/28ea850651f2a2b99e3a796d2f452dad` |
| `ex05.mp4` | Yun | 这个图书馆的环境非常安静。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/1b8d54a171a212470fbf33769340250a` |
| `ex06.mp4` | Yun | 请帮我拿一下那张地图。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/7b7c900fe096d77824feda2e0d563215` |
| `ex07.mp4` | Yun | 外面下雨了，记得带一把伞。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/fc71a47b4f22eb48466c5cad9675293d` |
| `ex08.mp4` | Yun | 你可以选择自己喜欢的颜色。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/4eb326d977878cb1eee1867ca20c30d6` |
| `ex09.mp4` | Yun | 我们一定能解决这个问题。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/6dbb51bd59067edc3f4c0cd921c9554e` |
| `ex10.mp4` | Yun | 这个问题很简单，不用担心。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/9fd2a68f0fe76508a3c22e5446df5064` |
| `ex11.mp4` | Yun | 请选择一个地方。 | VocabularyLearn / VocabularyReview example sentences, WritingRecall | `/_blob/c4583a2ac4025723cd6baa6cbcf457e3` |
| `cafe1.mp4` | Yun | 这里不但很安静，而且环境特别干净，我们坐在这儿吧。 | ListeningReview (one line each) | `/_blob/88d1bdc31149b504a4d29d6662c533f1` |
| `cafe2.mp4` | Zen | 好啊。你先看看菜单，想喝咖啡还是喝茶？ | ListeningReview (one line each) | `/_blob/3e11e2d283a489710b01865315ebe12a` |
| `cafe3.mp4` | Yun | 我点一杯绿茶吧。下午喝咖啡的话，我晚上就睡不好。 | ListeningReview (one line each) | `/_blob/50ed8be27ff8bc498e6029e9383817bc` |
| `cafe4.mp4` | Zen | 我跟你一样，也喝绿茶。再来两块蛋糕，怎么样？ | ListeningReview (one line each) | `/_blob/71a488344202b34941d9c86c8ee4ce37` |
| `cafe5.mp4` | Yun | 太好了！喝完茶以后，你今天下午还有别的打算吗？ | ListeningReview (one line each) | `/_blob/903ed7bb570034563462ca76e630e337` |
| `cafe6.mp4` | Zen | 我们先去旁边的书店看看新书，然后一起去吃晚饭吧。 | ListeningReview (one line each) | `/_blob/4c5b94d6a6433a8c868add87c8dd7996` |
| `s3_1.mp4` | Yun | 说说你住的地方。 | TalkToMeLive conversation starters | `/_blob/7a421499739d6ebe8022e4bd9c66f3f1` |
| `s3_2.mp4` | Yun | 介绍一下你的家。 | TalkToMeLive conversation starters | `/_blob/879db478d438bd06669a1ba59a74d140` |
| `s3_3.mp4` | Yun | 说说你的一个家人。 | TalkToMeLive conversation starters | `/_blob/d909d9dd03aec9d5ebf459f0a23cb517` |
| `s3_4.mp4` | Yun | 你周末一般做什么？ | TalkToMeLive conversation starters | `/_blob/b3500647c1d9bc10f3cd8d77e1f8d79f` |
| `s3_5.mp4` | Yun | 你家附近有什么有意思的地方？ | TalkToMeLive conversation starters | `/_blob/fc34cbea470088ca6c8fc79e256e9a2f` |
| `s3_6.mp4` | Yun | 你平时喜欢听什么音乐？ | TalkToMeLive conversation starters | `/_blob/c998a51b80dffc66d17bf65b491a79fe` |
| `s3_7.mp4` | Yun | 你更喜欢住在大城市还是小城市？ | TalkToMeLive conversation starters | `/_blob/d72c45de86d083c0eb031082c1bf676e` |
| `fb1.mp4` | Yun | 点了两碗米饭 | TalkToMeFeedback / TestMeSpeakingFeedback fixes | `/_blob/0674f4c64224cd4a0ebf0e3f45e351df` |
| `fb2.mp4` | Yun | 那家饭馆的菜不太辣 | TalkToMeFeedback / TestMeSpeakingFeedback fixes | `/_blob/0aa9177dbe2ccffeed2b8e5835f27d53` |
| `fb3.mp4` | Yun | 一双新鞋 | TalkToMeFeedback / TestMeSpeakingFeedback fixes | `/_blob/9cea6b653764e8fc67e8692585cb65e2` |
| `fb4.mp4` | Yun | 秋天不但凉快，而且树特别好看 | TalkToMeFeedback / TestMeSpeakingFeedback fixes | `/_blob/7c787571415e024064876dcba5fc8a15` |
| `rep1.mp4` | Yun | 我刚才把伞放在桌子上了。 | TestMeSpeaking Part 1 | `/_blob/a6acf12ba42b1fdc4ea4af0ffcab344a` |
| `rep2.mp4` | Yun | 除了看书以外，我们还可以去图书馆上网。 | TestMeSpeaking Part 1 | `/_blob/b4165befb19459364b2e3566bc5249e0` |
| `rep3.mp4` | Yun | 如果明天下雨，我们就坐地铁去公园。 | TestMeSpeaking Part 1 | `/_blob/45487eff46caad1c23d830f9b24bd7ff` |
| `rep4.mp4` | Yun | 这双鞋不但好看，而且穿起来很舒服。 | TestMeSpeaking Part 1 | `/_blob/106b0e5a1c172ddb67f64c30589919b3` |
| `rep5.mp4` | Yun | 同事已经把邮件发给经理了。 | TestMeSpeaking Part 1 | `/_blob/ddc24f95f7d8755b4e89d7a6cd33074f` |
| `rep6.mp4` | Yun | 坐高铁去旅游，比以前更方便了。 | TestMeSpeaking Part 1 | `/_blob/1946ef20419ca14e4ec290577b8bc283` |
| `rep7.mp4` | Yun | 他一边听音乐，一边在公园里跑步。 | TestMeSpeaking Part 1 | `/_blob/d721047ad98ed62a5f5933d0cc5815ef` |
| `rep8.mp4` | Yun | 虽然今天有点儿冷，可是天气很舒服。 | TestMeSpeaking Part 1 | `/_blob/533c9232e8f7eb56081a3becc4ead0ad` |
| `mock_pic.mp4` | Yun | 他在喝茶。 | TestMeMockListenPic / TestMeMockListenText | `/_blob/2b19fbf03f14ade47e7c5385d20bb196` |
| `mock_mono.mp4` | Zen | 今年春天，我们公司搬到了一个新的地方。虽然离我家比以前远了一点儿，但是附近有地铁站，上班其实很方便。楼下还有一家安静的书店和几家不错的饭馆，中午休息的时候，我经常和同事去那里看书或者吃饭。 | TestMeMockListenPic / TestMeMockListenText | `/_blob/cbf85a1c328ebdbeb0bbe624f2d999e9` |
| `mock_q20.mp4` | Nostos | 问：关于新公司，可以知道什么？ | TestMeMockListenPic / TestMeMockListenText | `/_blob/0c2f7f4a0ee7fb35d1551e853dd88e22` |
| `mock_q21.mp4` | Nostos | 问：说话人中午休息的时候经常做什么？ | TestMeMockListenPic / TestMeMockListenText | `/_blob/0f527379662c52e64b529251de3b1e45` |
| `cafe_full.mp4` | Yun + Zen | the six 在咖啡店 lines, line n starting at 7(n−1) + 0.3 s, 42 s in all | ListeningPlayer, ListeningQuiz | `/_blob/a252a015361a8bb146aef841f87d584a` |
| `tml_full.mp4` | Zen + Yun | 今天地铁人太多了，我打算骑自行车去公司。 at 0.2 s, then 问：他打算怎么去公司？ at 5.2 s, 8 s in all | TestMeListen | `/_blob/5a42c4444fcdccc67bc80ca0f1040d24` |

## Round 9: HSK 1–2 content and the rest of HSK 3 (2026-12-06)

Recorded so that every pick plays its own audio at HSK 1, 2 and 3: the eight new Listening clips (A = Yun, B and N = Zen), the Vocabulary example sentences, every Writing character and recall sentence, Talk To Me's openers, topic first messages, HSK 1–2 starters, the dining turn and the feedback lines, and the HSK 1–2 Test Me items. Long lines were recorded in batches (one generation per batch, `eleven_v4`) and cut at the line boundaries found by transcribing each batch (`eleven_scribe_v1` character timestamps); every cut was checked against its text. A full Listening clip is its line clips joined with the gaps the player's timeline uses. Three Writing characters are said inside a word so the reading is the one the card teaches: 地 in 高兴地, 长 in 很长, 为 in 因为. Files are in `assets/audio/r9/`.

**Cut again on 2026-12-26.** The first cut had left a line's first sound at the end of the clip before it. The new clips were made from the existing files as they are at commit `1f9216d2`, not from the batches, and nothing was generated. For each pair below (`r9_` numbers, earlier→later), the first time is where the earlier old file is split and the second is where its new clip ends, both in seconds from the start of that old file. Everything from the split to the old file's end goes in front of the later clip, with an 8 ms fade in and overlapping it by 8 ms. The earlier clip is cut at the second time with an 8 ms fade out. A clip in two pairs takes both changes, both times counted in its old file. The results are AAC, mono, 96 kb/s; `007`, `064`, `076`, `077`, `094`, `117`, `137`, `171` and `172` were then levelled again as above, over the 50 ms frames above −40 dB. The full clips of `hsk1-fruit`, `hsk1-weather`, `hsk2-subway` and `hsk2-way` are their line clips, each placed 0.2 s after its `startSec`.

006→007 2.610/2.380, 013→015 3.100/2.970, 037→038 1.790/1.650, 057→058 2.170/2.030, 063→064 1.730/1.650, 066→067 2.280/2.120, 068→069 1.480/1.330, 069→070 0.910/0.780, 070→071 0.860/0.680, 073→074 1.720/1.660, 076→077 0.690/0.630, 082→083 0.960/0.840, 085→086 0.950/0.750, 088→089 0.800/0.660, 093→094 1.810/1.630, 108→109 0.850/0.700, 114→115 0.860/0.690, 116→117 1.580/1.430, 124→125 1.380/1.270, 133→134 2.150/1.920, 135→136 3.350/3.140, 136→137 2.360/2.150, 137→138 2.420/2.220, 157→158 1.370/1.100, 171→172 1.960/1.770.

| File | Voice | Text | Played by | Canvas URL |
|---|---|---|---|---|
| `r9/full_hsk1-fruit.mp4` | Yun + Zen | the 4 lines of `hsk1-fruit`, 13 s, each in its `startSec`–`endSec` slot | ListeningPlayer, ListeningQuiz | `/_blob/6b776202f03523ad64b9e25c3249f413` |
| `r9/full_hsk1-rest.mp4` | Yun + Zen | the 4 lines of `hsk1-rest`, 13 s, each in its `startSec`–`endSec` slot | ListeningPlayer, ListeningQuiz | `/_blob/3e768fbc13b3efa2036254364e624de7` |
| `r9/full_hsk1-weather.mp4` | Yun + Zen | the 3 lines of `hsk1-weather`, 12 s, each in its `startSec`–`endSec` slot | ListeningPlayer, ListeningQuiz | `/_blob/da283a24e35a760afc82bbb905a448e5` |
| `r9/full_hsk2-subway.mp4` | Yun + Zen | the 4 lines of `hsk2-subway`, 19 s, each in its `startSec`–`endSec` slot | ListeningPlayer, ListeningQuiz | `/_blob/b6fe41b46283b0aafaa1b8c6495b3c3f` |
| `r9/full_hsk2-trip.mp4` | Yun + Zen | the 4 lines of `hsk2-trip`, 18 s, each in its `startSec`–`endSec` slot | ListeningPlayer, ListeningQuiz | `/_blob/fb9b69a8309f64aacac98147dd3cb102` |
| `r9/full_hsk2-way.mp4` | Yun + Zen | the 4 lines of `hsk2-way`, 16 s, each in its `startSec`–`endSec` slot | ListeningPlayer, ListeningQuiz | `/_blob/172d6e68eff5344d20723c0272e62737` |
| `r9/full_hsk3-dialogue-office.mp4` | Yun + Zen | the 6 lines of `hsk3-dialogue-office`, 34 s, each in its `startSec`–`endSec` slot | ListeningPlayer, ListeningQuiz | `/_blob/47affb57b4ea40feac24a1eeee73369e` |
| `r9/full_hsk3-monologue-train.mp4` | Yun + Zen | the 5 lines of `hsk3-monologue-train`, 29 s, each in its `startSec`–`endSec` slot | ListeningPlayer, ListeningQuiz | `/_blob/56e31d01405aaa5e4f303bc22443aff3` |
| `r9/r9_000.mp4` | Yun | 你好！你想吃什么？ | ListeningReview line replay (hsk1-rest) | `/_blob/e1f220cba92dcd65c98b25e8adef1ca7` |
| `r9/r9_001.mp4` | Zen | 我要饺子和米饭。 | ListeningReview line replay (hsk1-rest) | `/_blob/e4472532b7703b275cef80dd58574b26` |
| `r9/r9_002.mp4` | Yun | 好的。你想喝茶吗？ | ListeningReview line replay (hsk1-rest) | `/_blob/11ecee4ae45348712f8ce59434ac0f76` |
| `r9/r9_003.mp4` | Zen | 不喝茶，我要一杯水。谢谢！ | ListeningReview line replay (hsk1-rest) | `/_blob/437ae4d766db675ffd8ee586a2963a2e` |
| `r9/r9_004.mp4` | Yun | 今天上午不下雨，天气很好。 | ListeningReview line replay (hsk1-weather) | `/_blob/732609cbcb76db85a7d17a1919409b6b` |
| `r9/r9_005.mp4` | Yun | 中午有点儿热，我想喝冷水。 | ListeningReview line replay (hsk1-weather) | `/_blob/c78df29c5e41a63817e3fc3608f27d7f` |
| `r9/r9_006.mp4` | Yun | 明天会下雨，也会有点儿冷。 | ListeningReview line replay (hsk1-weather) | `/_blob/eb34b9ac02b5af9aef876ff474fef288` |
| `r9/r9_007.mp4` | Yun | 请问，这个苹果多少钱？ | ListeningReview line replay (hsk1-fruit) | `/_blob/fc0a845ca611cc3b9c3078776a0f48d9` |
| `r9/r9_008.mp4` | Zen | 不贵，三块钱一个，非常好吃。 | ListeningReview line replay (hsk1-fruit) | `/_blob/fb919d8c66ea41831d37f54a4671bd72` |
| `r9/r9_009.mp4` | Yun | 太好了！我要五个苹果。 | ListeningReview line replay (hsk1-fruit) | `/_blob/c6423bbe4e998c786287ac439f72b94a` |
| `r9/r9_010.mp4` | Zen | 五个十五块钱。给您水果！ | ListeningReview line replay (hsk1-fruit) | `/_blob/31adec9e0f3cd37e78c90a93843575ce` |
| `r9/r9_011.mp4` | Yun | 我们今天怎么去商场？坐公交车还是坐地铁？ | ListeningReview line replay (hsk2-subway) | `/_blob/eca31468d7dc25fd30ef6e19a2a4f45d` |
| `r9/r9_012.mp4` | Zen | 坐地铁吧。坐地铁比坐公交车快，也不远。 | ListeningReview line replay (hsk2-subway) | `/_blob/fdac9f455e6f5cc78744bb3b7ff47ed5` |
| `r9/r9_013.mp4` | Yun | 地铁站离这里近吗？要走几分钟？ | ListeningReview line replay (hsk2-subway) | `/_blob/604a868d9d43ca2ef5c7f5333661fe2e` |
| `r9/r9_014.mp4` | Zen | 很近，从门口走路五分钟就到了。我们现在出门吧！ | ListeningReview line replay (hsk2-subway) | `/_blob/595315364b7838601499b13f79db8579` |
| `r9/r9_015.mp4` | Yun | 不好意思，请问这儿旁边有药店吗？ | ListeningReview line replay (hsk2-way) | `/_blob/4495bbe6c523688ed5df087cf458e8c4` |
| `r9/r9_016.mp4` | Zen | 有。你从这条路往前走，到前面再往左走。 | ListeningReview line replay (hsk2-way) | `/_blob/a4209148d65e8edaf301fb87c37ed236` |
| `r9/r9_017.mp4` | Yun | 药店在左边还是右边？ | ListeningReview line replay (hsk2-way) | `/_blob/27b1372cc51ea809a7da9eb6e3299e6e` |
| `r9/r9_018.mp4` | Zen | 在右边，就在一个饭馆后面，很好找。 | ListeningReview line replay (hsk2-way) | `/_blob/09a34303388ac4e09dc24b978c2bc252` |
| `r9/r9_019.mp4` | Zen | 我下个月要跟朋友一起坐飞机出国旅游。 | ListeningReview line replay (hsk2-trip) | `/_blob/7b1f7084c18b1cdcbdde2eadb70bf551` |
| `r9/r9_020.mp4` | Zen | 机票和酒店都已经准备好了，我真高兴！ | ListeningReview line replay (hsk2-trip) | `/_blob/71995cbf675d34ea950ea133c5e784fc` |
| `r9/r9_021.mp4` | Zen | 因为飞机早上八点飞，所以我们六点就去机场。 | ListeningReview line replay (hsk2-trip) | `/_blob/df3ce8a08f07944dc4eca0dfbc636be5` |
| `r9/r9_022.mp4` | Zen | 希望那几天天气不错，我们都玩得很高兴。 | ListeningReview line replay (hsk2-trip) | `/_blob/404e71a7a70c6b87dd37987fee9eac80` |
| `r9/r9_023.mp4` | Yun | 你刚才看见我的雨伞了吗？我到处找都找不到。 | ListeningReview line replay (hsk3-dialogue-office) | `/_blob/694147f6d2c0333dd277ed791486eb24` |
| `r9/r9_024.mp4` | Zen | 是不是忘在会议室里了？上午开会的时候，你带着伞进去的。 | ListeningReview line replay (hsk3-dialogue-office) | `/_blob/af8469f8e5d1d08ae6b0a8bda07e4c83` |
| `r9/r9_025.mp4` | Yun | 对！我把伞放在桌子旁边了，开完会就忘记拿了。 | ListeningReview line replay (hsk3-dialogue-office) | `/_blob/edd4859b1ff7942d7cbf7d6adf96d095` |
| `r9/r9_026.mp4` | Zen | 外面已经开始刮风了，下午可能会下大雨，你快去拿吧。 | ListeningReview line replay (hsk3-dialogue-office) | `/_blob/a6fe2eb068cf625e842bb6c31d217561` |
| `r9/r9_027.mp4` | Yun | 谢谢你告诉我！明天去上海的高铁票你买好了吗？ | ListeningReview line replay (hsk3-dialogue-office) | `/_blob/8c5caf9429d69974a67fc0920fdb5a8a` |
| `r9/r9_028.mp4` | Zen | 早就买好了，手机上就能看。坐高铁虽然比坐飞机慢一点儿，可是更方便。 | ListeningReview line replay (hsk3-dialogue-office) | `/_blob/993516f5fdfac3844b21f7bc5eb926f5` |
| `r9/r9_029.mp4` | Zen | 大家好，请注意：今天因为下大雨，去上海的火车要晚二十分钟开。 | ListeningReview line replay (hsk3-monologue-train) | `/_blob/82d76c9524821de0be13bf74ca136a29` |
| `r9/r9_030.mp4` | Zen | 这班火车应该十点十分开，现在十点半才开。 | ListeningReview line replay (hsk3-monologue-train) | `/_blob/998d1036375021ffe917843a6dd1c195` |
| `r9/r9_031.mp4` | Zen | 请大家带好自己的行李，先在三号门旁边休息一会儿，不用着急。 | ListeningReview line replay (hsk3-monologue-train) | `/_blob/06274e67a5f39333fdc91b1be7b074e2` |
| `r9/r9_032.mp4` | Zen | 如果大家渴了，三号门旁边就有商店，可以买水和饮料。 | ListeningReview line replay (hsk3-monologue-train) | `/_blob/04feb813b014a03c551f8ffc287d00a3` |
| `r9/r9_033.mp4` | Zen | 如果还有其他问题，可以去三号门前面问我们。谢谢大家！ | ListeningReview line replay (hsk3-monologue-train) | `/_blob/d616ad0d854ab6e432b959438655f5de` |
| `r9/r9_034.mp4` | Yun | 他是我的好朋友。 | Vocabulary example sentence | `/_blob/896e6ac6fddca0de87179e7f52e152cb` |
| `r9/r9_035.mp4` | Yun | 今天的天气很好。 | Vocabulary example sentence | `/_blob/7213cbf57c8d07a501cc309bbd2adb3a` |
| `r9/r9_036.mp4` | Yun | 谢谢你来看我。 | Vocabulary example sentence | `/_blob/9ef92bcc41747b747c90c45ed1083054` |
| `r9/r9_037.mp4` | Yun | 我晚上十点睡觉。 | Vocabulary example sentence | `/_blob/9bf569e3cd3926141ceb2809e523b61d` |
| `r9/r9_038.mp4` | Yun | 请不要在这里说话。 | Vocabulary example sentence | `/_blob/5a6851d56ba6f41950d00a34ffea01af` |
| `r9/r9_039.mp4` | Yun | 这件衣服很漂亮。 | Vocabulary example sentence | `/_blob/c46dfa9ded48fc2130807cc6707500cf` |
| `r9/r9_040.mp4` | Yun | 我在学校学习汉语。 | Vocabulary example sentence | `/_blob/f65965aeb71ed0d57160017ad0e6e7fd` |
| `r9/r9_041.mp4` | Yun | 我买了一本中文书。 | Vocabulary example sentence | `/_blob/153ec688e440d7d23d7c7bbd3297cd78` |
| `r9/r9_042.mp4` | Yun | 她是我的汉语老师。 | Vocabulary example sentence | `/_blob/9ef44fb52b382273ebb9805207db33ed` |
| `r9/r9_043.mp4` | Yun | 我爸爸在医院工作。 | Vocabulary example sentence | `/_blob/ee0cf65012aa9d7cb3baac3eeb2a89c8` |
| `r9/r9_044.mp4` | Yun | 这家公司很大。 | Vocabulary example sentence | `/_blob/6b2e51f7c793c233584a3b842ce38437` |
| `r9/r9_045.mp4` | Yun | 请喝一杯热茶。 | Vocabulary example sentence | `/_blob/a1a8f226c46d93756e6a8ec3cfb6fad2` |
| `r9/r9_046.mp4` | Yun | 我很喜欢吃饺子。 | Vocabulary example sentence | `/_blob/d93d6a7c7769ec43f9671eab9c50e360` |
| `r9/r9_047.mp4` | Yun | 这个苹果很便宜。 | Vocabulary example sentence | `/_blob/6a1b2ea246f68bd867a3fccac9314924` |
| `r9/r9_048.mp4` | Yun | 我来介绍一下我的朋友。 | Vocabulary example sentence | `/_blob/46346d40b6c07b1ece526d63581d3148` |
| `r9/r9_049.mp4` | Yun | 前面就是地铁站。 | Vocabulary example sentence | `/_blob/8542acd90038b638441a9a330507a62b` |
| `r9/r9_050.mp4` | Yun | 桌子上的花很漂亮。 | Vocabulary example sentence | `/_blob/93e7ead910a2a7756371a299e602cbb6` |
| `r9/r9_051.mp4` | Yun | 明年我想去中国旅游。 | Vocabulary example sentence | `/_blob/82425a56fbeb704121abeff7a69144fd` |
| `r9/r9_052.mp4` | Yun | 我早上喝一杯咖啡。 | Vocabulary example sentence | `/_blob/3155fc81d2c32740d10e118e50f9c533` |
| `r9/r9_053.mp4` | Yun | 我每天坐地铁上班。 | Vocabulary example sentence | `/_blob/b58ebe9518bc063b409ae348f76d2215` |
| `r9/r9_054.mp4` | Yun | 谢谢你今天来帮忙。 | Vocabulary example sentence | `/_blob/c792e47812f1ce1ace84936fdcc90558` |
| `r9/r9_055.mp4` | Yun | 天气很热，我们去游泳吧。 | Vocabulary example sentence | `/_blob/ade2a05bbe75d8c4fee0f88293515149` |
| `r9/r9_056.mp4` | Yun | 下个星期我们有考试。 | Vocabulary example sentence | `/_blob/9835b19b60c4bfa3511e2e023306d4df` |
| `r9/r9_057.mp4` | Yun | 今天我有很多事情。 | Vocabulary example sentence | `/_blob/516f221fb17b7e70b0815266e26dbad6` |
| `r9/r9_058.mp4` | Yun | 我已经准备好考试了。 | Vocabulary example sentence | `/_blob/aa038b21b592acbb7462c474cc4897c3` |
| `r9/r9_059.mp4` | Yun | 今年我回家和家人过年。 | Vocabulary example sentence | `/_blob/96760632cffdb04b59f5204b26c0706e` |
| `r9/r9_060.mp4` | Yun | 你姓什么？ | Vocabulary example sentence | `/_blob/09eb963706cf56e7766e2649bef7b417` |
| `r9/r9_061.mp4` | Yun | 他每天坚持跑步。 | Vocabulary example sentence | `/_blob/7ba01c0d621f071a72372453f3f519c0` |
| `r9/r9_062.mp4` | Yun | 她在家照顾妈妈。 | Vocabulary example sentence | `/_blob/8ab91d4a174d17234612de0641d517ee` |
| `r9/r9_063.mp4` | Yun | 这个菜有点儿辣。 | Vocabulary example sentence | `/_blob/c1aac3d08c4ce8d9185de196ebd8f780` |
| `r9/r9_064.mp4` | Yun | 请问可以看菜单吗？ | Vocabulary example sentence | `/_blob/4ff5ab5ec52d210435084ba3ff10c337` |
| `r9/r9_065.mp4` | Yun | 我要两碗米饭。 | Vocabulary example sentence | `/_blob/93c4c9089c3e1093fe2e23441a79da38` |
| `r9/r9_066.mp4` | Yun | 我的汉语提高了很多。 | Vocabulary example sentence | `/_blob/8e30a30750c564c757507b435a5c6069` |
| `r9/r9_067.mp4` | Yun | 学 | WritingTrace | `/_blob/cf86b1560eeeea5ae133ad8a67bcc8aa` |
| `r9/r9_068.mp4` | Yun | 我学写汉字。 | WritingRecall sentence | `/_blob/b9caa2ff6c56e7da31424ab536dec20b` |
| `r9/r9_069.mp4` | Yun | 写 | WritingTrace | `/_blob/dd40dfb5b4726d0cee1e175e1e260bb6` |
| `r9/r9_070.mp4` | Yun | 说 | WritingTrace | `/_blob/ff2821dfcd42f0bd8542c65a8d7be089` |
| `r9/r9_071.mp4` | Yun | 他说汉语。 | WritingRecall sentence | `/_blob/2e288a69bb26fe2aceab6fff94c7a8b2` |
| `r9/r9_072.mp4` | Yun | 好 | WritingTrace | `/_blob/08d58ae2b02353a6e5f9ccd382f336e4` |
| `r9/r9_073.mp4` | Yun | 今天天气很好。 | WritingRecall sentence | `/_blob/2b1a7efba4709b9902b32febd33b4d53` |
| `r9/r9_074.mp4` | Yun | 人 | WritingTrace | `/_blob/93f4a03380074864025d0308b97117ce` |
| `r9/r9_075.mp4` | Yun | 我家有八口人。 | WritingRecall sentence | `/_blob/65bd0c797ed244605eae2234e71731e2` |
| `r9/r9_076.mp4` | Yun | 八 | WritingTrace | `/_blob/f21d1c10ccb937896fdcb9e4ab56b9ba` |
| `r9/r9_077.mp4` | Yun | 几 | WritingTrace | `/_blob/eadecf171c8df78a6a54a9b434d44794` |
| `r9/r9_078.mp4` | Yun | 女儿几岁了？ | WritingRecall sentence | `/_blob/52fae161fcaddd47740247cf16e57cbe` |
| `r9/r9_079.mp4` | Yun | 儿 | WritingTrace | `/_blob/a1b340645938bba7b888f913a0f58135` |
| `r9/r9_080.mp4` | Yun | 日 | WritingTrace | `/_blob/209634fb104a09b67b6c822e55da98d9` |
| `r9/r9_081.mp4` | Yun | 星期日我看书。 | WritingRecall sentence | `/_blob/4f091e1b62999953447eed16b362cd79` |
| `r9/r9_082.mp4` | Yun | 口 | WritingTrace | `/_blob/f6455b7e8c5b923f7a41587ca7a91baa` |
| `r9/r9_083.mp4` | Yun | 叫 | WritingTrace | `/_blob/c0d7ed74139973e94b823781efe24dc0` |
| `r9/r9_084.mp4` | Yun | 我可以叫他吗？ | WritingRecall sentence | `/_blob/0f06e7ee5695d6117439dfa76d6b1543` |
| `r9/r9_085.mp4` | Yun | 可 | WritingTrace | `/_blob/adce69cdb68030297861256ce64bd45b` |
| `r9/r9_086.mp4` | Yun | 女 | WritingTrace | `/_blob/2f5699a6bc0f8508ee8abfc9284168b5` |
| `r9/r9_087.mp4` | Yun | 家 | WritingTrace | `/_blob/8a19a37438358178d1c3bbbe8a5eb4a5` |
| `r9/r9_088.mp4` | Yun | 字 | WritingTrace | `/_blob/b2d96559886a095d9f1c69a50c8b7410` |
| `r9/r9_089.mp4` | Yun | 看 | WritingTrace | `/_blob/bbb8922269f156ca5db27d1fc4ca0e69` |
| `r9/r9_090.mp4` | Yun | 读 | WritingTrace | `/_blob/c51de420ad1a1f1d8ba22c206be6d6cd` |
| `r9/r9_091.mp4` | Yun | 我喜欢读书。 | WritingRecall sentence | `/_blob/92084154610df7d52fc121a8e1d4441a` |
| `r9/r9_092.mp4` | Yun | 比 | WritingTrace | `/_blob/1926d2b147c0809d3caa7f551943d83d` |
| `r9/r9_093.mp4` | Yun | 这个比那个长。 | WritingRecall sentence | `/_blob/4ef55575cac6d318e6e03ea82b66dc50` |
| `r9/r9_094.mp4` | Yun | 地 | WritingTrace (said inside the word 高兴地) | `/_blob/ad601e1428eb2e6517ff5910dff1dfd3` |
| `r9/r9_095.mp4` | Yun | 他高兴地走过去。 | WritingRecall sentence | `/_blob/f05babb6b6be40248c1b0c4e233f6301` |
| `r9/r9_096.mp4` | Yun | 过 | WritingTrace | `/_blob/65e048af6b92dc2ccfefd5bb1c004bd0` |
| `r9/r9_097.mp4` | Yun | 为 | WritingTrace (said inside the word 因为) | `/_blob/aa74c17f0a75dbb298b6519cb11f8fa8` |
| `r9/r9_098.mp4` | Yun | 因为下雨，我没去。 | WritingRecall sentence | `/_blob/4e1a11ef850a03913958886bef1d7af7` |
| `r9/r9_099.mp4` | Yun | 长 | WritingTrace (said inside the word 很长) | `/_blob/439e41c3254337122022a0476417acba` |
| `r9/r9_100.mp4` | Yun | 爱 | WritingTrace | `/_blob/4048c2131fe4a5e8565fcb79bab134db` |
| `r9/r9_101.mp4` | Yun | 我爱我的家。 | WritingRecall sentence | `/_blob/9dd9ad43d93d3cb1e4faf89f9500bec4` |
| `r9/r9_102.mp4` | Yun | 准 | WritingTrace | `/_blob/09546e5c23eff7757621814db10ebaa8` |
| `r9/r9_103.mp4` | Yun | 我准备好了。 | WritingRecall sentence | `/_blob/ef20e672dbc827465ae451528896775c` |
| `r9/r9_104.mp4` | Yun | 备 | WritingTrace | `/_blob/1e7784f1064a3035853f8121110f59cd` |
| `r9/r9_105.mp4` | Yun | 答 | WritingTrace | `/_blob/13259023d33e374eb90f6fd05899bc9b` |
| `r9/r9_106.mp4` | Yun | 请练习回答。 | WritingRecall sentence | `/_blob/2a5c25240294357c95b72be55007e293` |
| `r9/r9_107.mp4` | Yun | 练 | WritingTrace | `/_blob/d9f42d89025c332a8671cb44a27378f9` |
| `r9/r9_108.mp4` | Yun | 安 | WritingTrace | `/_blob/cff1e002a332c263c41c90861df4fd94` |
| `r9/r9_109.mp4` | Yun | 这里很安静。 | WritingRecall sentence | `/_blob/342ecffd8808367fc726a26f02c0dbcc` |
| `r9/r9_110.mp4` | Yun | 定 | WritingTrace | `/_blob/6840163e6b69497289dd47843fcc2b90` |
| `r9/r9_111.mp4` | Yun | 我决定明天去。 | WritingRecall sentence | `/_blob/7fdfa1c518d606a3eeb850dd4d2d4b89` |
| `r9/r9_112.mp4` | Yun | 变 | WritingTrace | `/_blob/8ee8ea317424011f2d61eb59bf5b61af` |
| `r9/r9_113.mp4` | Yun | 这里变化很大。 | WritingRecall sentence | `/_blob/14ec97c9f4e56094bd937535e299bbd5` |
| `r9/r9_114.mp4` | Yun | 化 | WritingTrace | `/_blob/0d663f31b6415cd6b304ff80636799b6` |
| `r9/r9_115.mp4` | Yun | 心 | WritingTrace | `/_blob/52c011c75d6236aa3138defde7773241` |
| `r9/r9_116.mp4` | Yun | 你必须小心。 | WritingRecall sentence | `/_blob/d2883e3c67ab097fb1a80eb8072b8432` |
| `r9/r9_117.mp4` | Yun | 必 | WritingTrace | `/_blob/21aa37b2d017fb41a9e298bffa589a01` |
| `r9/r9_118.mp4` | Yun | 力 | WritingTrace | `/_blob/e98cb2abad2efc73375a24b4d3e99339` |
| `r9/r9_119.mp4` | Yun | 努力想办法。 | WritingRecall sentence | `/_blob/62ac3c43ecade0c96799a0963b5e28c2` |
| `r9/r9_120.mp4` | Yun | 办 | WritingTrace | `/_blob/0f359fff04032b9c9a04f91287c5b830` |
| `r9/r9_121.mp4` | Yun | 目 | WritingTrace | `/_blob/0b863f5f4f8c9c2abbfea67124212374` |
| `r9/r9_122.mp4` | Yun | 这个节目很好。 | WritingRecall sentence | `/_blob/209015bb64bd6995a6a8d9f45978ee66` |
| `r9/r9_123.mp4` | Yun | 海 | WritingTrace | `/_blob/569ffe1851312a4b2bf35659f2b770ef` |
| `r9/r9_124.mp4` | Yun | 海比河大。 | WritingRecall sentence | `/_blob/4a01338ac2d49b3daab20ec326753945` |
| `r9/r9_125.mp4` | Yun | 河 | WritingTrace | `/_blob/ab5e0d1fa11e013f0ab23a708d32a6da` |
| `r9/r9_126.mp4` | Yun | 法 | WritingTrace | `/_blob/5b95e877a86b1f05b94d0f928961585a` |
| `r9/r9_127.mp4` | Yun | 纸 | WritingTrace | `/_blob/245ee29fe80857b31ecb49043ee8bc0d` |
| `r9/r9_128.mp4` | Yun | 请给我一张纸。 | WritingRecall sentence | `/_blob/034582f979c1cd793989226e9b8a3c5c` |
| `r9/r9_129.mp4` | Yun | 择 | WritingTrace | `/_blob/e1c63d3c9dc4ae5c6ee4a4b1422579aa` |
| `r9/r9_130.mp4` | Yun | 环 | WritingTrace | `/_blob/58afd7b02e926b09c936d098044c6d1b` |
| `r9/r9_131.mp4` | Yun | 这里环境很好。 | WritingRecall sentence | `/_blob/5abfb1e9cb41db453c6157becd6f0f21` |
| `r9/r9_132.mp4` | Yun | 境 | WritingTrace | `/_blob/64bffb2fd06af663b3317ec8718acf3b` |
| `r9/r9_133.mp4` | Yun | 你好！你今天忙吗？ | TalkToMeLive free-chat opener | `/_blob/0f30ced3b150cdf7ac20b30c4759e46e` |
| `r9/r9_134.mp4` | Yun | 你好！今天天气不错，你准备做什么？ | TalkToMeLive free-chat opener | `/_blob/49835c2a6c61a8522fff49e04aa8cb20` |
| `r9/r9_135.mp4` | Yun | 你好！我是新同学，你叫什么名字？ | TalkToMeLive topic opener | `/_blob/9784504b52f3f49b8a8f55272bd8b5b4` |
| `r9/r9_136.mp4` | Yun | 你好！今天想吃饺子吗？ | TalkToMeLive topic opener | `/_blob/db3f20873380b8fc820c5e66d7f094d3` |
| `r9/r9_137.mp4` | Yun | 你好！今天想买什么东西？ | TalkToMeLive topic opener | `/_blob/08ac2412e5de3ba1cb985d4800038f36` |
| `r9/r9_138.mp4` | Yun | 我们什么时候去看电影？ | TalkToMeLive topic opener | `/_blob/521c90012cbb57bb877e2d95e2a24d0e` |
| `r9/r9_139.mp4` | Yun | 你怎么了？生病了吗？ | TalkToMeLive topic opener | `/_blob/3dc93ad81ec4695c416008b743e2d820` |
| `r9/r9_140.mp4` | Yun | 星期天你想做什么？ | TalkToMeLive topic opener | `/_blob/0b99e5bb79a021390f6ccf242dccb289` |
| `r9/r9_141.mp4` | Yun | 你好！你要去地铁站吗？我帮你。 | TalkToMeLive topic opener | `/_blob/2c48ca23ee33ba8feac87bf7c790144c` |
| `r9/r9_142.mp4` | Yun | 你喜欢红色还是白色的衣服？ | TalkToMeLive topic opener | `/_blob/ba27b27290d068c719f199864e172417` |
| `r9/r9_143.mp4` | Yun | 在家谁经常做饭？你也帮忙吗？ | TalkToMeLive topic opener | `/_blob/43803a7ababc625d621385976b925dfc` |
| `r9/r9_144.mp4` | Yun | 你好！你哪儿不舒服？头疼吗？ | TalkToMeLive topic opener | `/_blob/dce5f66f66abd00c2dce02a41bfcc2c6` |
| `r9/r9_145.mp4` | Yun | 过年好！快进来坐，想喝茶吗？ | TalkToMeLive topic opener | `/_blob/0ecac3c270696590a48bb39167a12051` |
| `r9/r9_146.mp4` | Yun | 你好！那是你的老师吗？你叫他什么？ | TalkToMeLive topic opener | `/_blob/2b1360c70ccf894c69f798a1c7780073` |
| `r9/r9_147.mp4` | Yun | 你好！欢迎！请问今天想先看菜单，还是马上点菜？ | TalkToMeLive topic opener | `/_blob/8b3f922e42d4632a231e227492f5732c` |
| `r9/r9_148.mp4` | Yun | 你好！你看起来有点儿着急，是东西丢了，还是想请假？ | TalkToMeLive topic opener | `/_blob/b0a3d02fb29f7f699b5bd0fd2f0063e0` |
| `r9/r9_149.mp4` | Yun | 您好！欢迎来到银行。请问您今天要办银行卡吗？带护照了吗？ | TalkToMeLive topic opener | `/_blob/ea27b23a29df5c14a5a036c17996bb8c` |
| `r9/r9_150.mp4` | Yun | 你好！欢迎！你想看鞋还是看衣服？这双鞋很舒服，要试一下吗？ | TalkToMeLive topic opener | `/_blob/85684fc36ad916e6070b12d291843e69` |
| `r9/r9_151.mp4` | Yun | 你搬家了吗？新房子附近方便吗？ | TalkToMeLive topic opener | `/_blob/10926ed6650e77ad8427fbceff0e26ed` |
| `r9/r9_152.mp4` | Yun | 明天办公室开会，你上午还是下午方便？ | TalkToMeLive topic opener | `/_blob/bb81f282d732f137aa37aa8278c2b86d` |
| `r9/r9_153.mp4` | Yun | 你更喜欢坐高铁还是骑自行车？ | TalkToMeLive topic opener | `/_blob/61a607ea42f5e3ee6c07431601274be6` |
| `r9/r9_154.mp4` | Yun | 你最喜欢哪个季节？喜欢什么节日？ | TalkToMeLive topic opener | `/_blob/8a5952a140bb7c62687c5e7a79844dec` |
| `r9/r9_155.mp4` | Yun | 说说你的家人。 | TalkToMeLive conversation starter | `/_blob/6ab904a484989078abb024358625867d` |
| `r9/r9_156.mp4` | Yun | 你喜欢吃什么？ | TalkToMeLive conversation starter | `/_blob/fb6e43044810f3637f30aad0851c5ea8` |
| `r9/r9_157.mp4` | Yun | 你住在哪儿？ | TalkToMeLive conversation starter | `/_blob/45d22442eb9723657d897aff6cfa9447` |
| `r9/r9_158.mp4` | Yun | 说说你的房间。 | TalkToMeLive conversation starter | `/_blob/57d9a5dcb82a49d7c7837d528c4e0076` |
| `r9/r9_159.mp4` | Yun | 星期天你做什么？ | TalkToMeLive conversation starter | `/_blob/0a0d3492b47f37aa83841f23877b99eb` |
| `r9/r9_160.mp4` | Yun | 你喜欢看什么电影？ | TalkToMeLive conversation starter | `/_blob/5a620532097babc57cf10649d5f6bd92` |
| `r9/r9_161.mp4` | Yun | 你早上几点起床？ | TalkToMeLive conversation starter | `/_blob/d41b6f286e67154ce8178b0fec98d2ed` |
| `r9/r9_162.mp4` | Yun | 介绍一下你的好朋友。 | TalkToMeLive conversation starter | `/_blob/04eadcd652048c3ffe5ccdaf98ea88d8` |
| `r9/r9_163.mp4` | Yun | 你经常跟朋友一起做什么？ | TalkToMeLive conversation starter | `/_blob/1f18d043b2013fa00c2c2c0e0d65d4c7` |
| `r9/r9_164.mp4` | Yun | 你有什么爱好？ | TalkToMeLive conversation starter | `/_blob/cb8a2c4e6004ca0b96c575fef63765c8` |
| `r9/r9_165.mp4` | Yun | 你最喜欢什么运动？ | TalkToMeLive conversation starter | `/_blob/a5a912ede9cbdd5d3ff9d433ac53ff57` |
| `r9/r9_166.mp4` | Yun | 你晚上经常做什么？ | TalkToMeLive conversation starter | `/_blob/dc638fa04ef87e988352a19b940bc1c5` |
| `r9/r9_167.mp4` | Yun | 你为什么学习中文？ | TalkToMeLive conversation starter | `/_blob/d786b3a5c06b97c51133e5d20ebb64bd` |
| `r9/r9_168.mp4` | Yun | 你最想去哪儿旅游？ | TalkToMeLive conversation starter | `/_blob/08f1e471b1ff8b5be1f9f5c2ba09ffd9` |
| `r9/r9_169.mp4` | Yun | 好的，十个饺子，两碗米饭。您要喝绿茶或者别的饮料吗？ | TalkToMeLive dining turn | `/_blob/4bbf50caff50767860963c4170825637` |
| `r9/r9_170.mp4` | Yun | 买两个苹果 | TalkToMeFeedback fix | `/_blob/66f73b30172bc356250cb03d73742bcb` |
| `r9/r9_171.mp4` | Yun | 我不太喜欢喝茶 | TalkToMeFeedback fix | `/_blob/0077c04fd23569384ecd7005933100c3` |
| `r9/r9_172.mp4` | Yun | 苹果 | TalkToMeFeedback practice word | `/_blob/7b5fb81050c382f2de22ea0f7bd37e83` |
| `r9/r9_173.mp4` | Yun | 牛奶 | TalkToMeFeedback practice word | `/_blob/83c9400548629d8e6fd33fc54fb59700` |
| `r9/r9_174.mp4` | Yun | 他比我跑得快 | TalkToMeFeedback fix | `/_blob/b6fac0233261d4511b73cdd5540f81e9` |
| `r9/r9_175.mp4` | Yun | 我每周都打篮球 | TalkToMeFeedback fix | `/_blob/90d3117ef3d96ac3988142c6afa86f19` |
| `r9/r9_176.mp4` | Yun | 准备 | TalkToMeFeedback practice word | `/_blob/9108f89082bafe0e04ecd528d5eb985c` |
| `r9/r9_177.mp4` | Yun | 运动 | TalkToMeFeedback practice word | `/_blob/c911b8e5cf976a277dd4468663d1bbd1` |
| `r9/r9_178.mp4` | Yun | 两碗米饭 | TalkToMeFeedback fix | `/_blob/e38fa0b6437a87c451769550c8548430` |
| `r9/r9_179.mp4` | Yun | 不要太辣 | TalkToMeFeedback fix | `/_blob/c1437e5c5b4e46bcb1603bed3ed85007` |
| `r9/r9_180.mp4` | Yun | 饮料 | TalkToMeFeedback practice word | `/_blob/ceb191b1b73e2413df51361c188abd4b` |
| `r9/tm_pic_l2.mp4` | Yun | 每天晚上睡觉前，他都喜欢看书。 | TestMeMockListenPic (HSK 2) | `/_blob/7ea065ffe8a67c97836bdc5cb6a514e9` |
| `r9/tm_txt_l1.mp4` | Yun | 我上午去商店买了一件衣服，下午想去看电影。 | TestMeMockListenText (HSK 1) | `/_blob/6e1bcbc63659a76544dd215d1ec77c53` |
| `r9/tm_txt_l1_q.mp4` | Nostos | 问：她下午想做什么？ | TestMeMockListenText (HSK 1) question | `/_blob/d52150e747127424f7b1964be01544ac` |
| `r9/tm_txt_l2_q.mp4` | Nostos | 问：他们明天几点见？ | TestMeMockListenText (HSK 2) question | `/_blob/bd89093bfbd944de106cbf749b57e609` |
| `r9/tml_l1.mp4` | Zen + Yun | 今天天气很冷，我想在家喝热茶。 then 问：他今天想做什么？, 9 s | TestMeListen (HSK 1) | `/_blob/3d4548614878147799c8822afc7c56f0` |
| `r9/tml_l2.mp4` | Zen + Yun | 外边下雨了，别走路了，我们坐公交车去吧。 then 问：他们怎么去？, 8 s | TestMeListen (HSK 2) | `/_blob/922da87cde7221bcb46959c8223aa417` |
| `r9/txt_l2.mp4` | Yun + Zen | 明天是星期天，我们一起去踢足球吧？ / 好啊，早上九点在学校门口见。, 8 s | TestMeMockListenText (HSK 2) | `/_blob/c0a2f6ac76e1513ee0365298ffa3bd9c` |

## Round 10 (2026-12-07)

The Listening quiz's spoken exam questions (Nostos, the mock exam's announcer; one take, cut at the line breaks) and the HSK 1 saved word 本 (Yun). Levelled like the rest. In exam mode each play of the clip is followed, after a 1 s pause, by its question.

| File | Voice | Text | Played by | Canvas URL |
|---|---|---|---|---|
| `r10/lq_hsk1-rest_q1.mp4` | Nostos | 问：男的想吃什么？ | ListeningQuiz exam mode (hsk1-rest q1) | `/_blob/28d6d9c4490d5c95b8eee582f9a43a2b` |
| `r10/lq_hsk1-rest_q2.mp4` | Nostos | 问：男的要喝什么？ | ListeningQuiz exam mode (hsk1-rest q2) | `/_blob/2378c80221e5a63839208c71989146ab` |
| `r10/lq_hsk1-rest_q3.mp4` | Nostos | 问：他们在哪儿？ | ListeningQuiz exam mode (hsk1-rest q3) | `/_blob/913905ae1895a02010b14d0fb0095665` |
| `r10/lq_hsk1-weather_q1.mp4` | Nostos | 问：今天上午天气怎么样？ | ListeningQuiz exam mode (hsk1-weather q1) | `/_blob/a26408b86ad6189c8324cf60d43d7c6d` |
| `r10/lq_hsk1-weather_q2.mp4` | Nostos | 问：中午天气怎么样？ | ListeningQuiz exam mode (hsk1-weather q2) | `/_blob/4de93da0d7ce76bea41ab8b7689c3d08` |
| `r10/lq_hsk1-weather_q3.mp4` | Nostos | 问：明天天气怎么样？ | ListeningQuiz exam mode (hsk1-weather q3) | `/_blob/9522da5c3034ba31b893fd4e9c456876` |
| `r10/lq_hsk1-fruit_q1.mp4` | Nostos | 问：一个苹果多少钱？ | ListeningQuiz exam mode (hsk1-fruit q1) | `/_blob/11cfc84f3d6e698a060ff833cf12d0ad` |
| `r10/lq_hsk1-fruit_q2.mp4` | Nostos | 问：女的要买几个苹果？ | ListeningQuiz exam mode (hsk1-fruit q2) | `/_blob/8c15d44d846d2711f1470d8a14f76cb4` |
| `r10/lq_hsk1-fruit_q3.mp4` | Nostos | 问：五个苹果多少钱？ | ListeningQuiz exam mode (hsk1-fruit q3) | `/_blob/c6a443372b7b05d9c8ce1bffb1daab4a` |
| `r10/lq_hsk2-subway_q1.mp4` | Nostos | 问：他们今天要去哪儿？ | ListeningQuiz exam mode (hsk2-subway q1) | `/_blob/51e6fd42b6462b8aa617ea61b890c0ce` |
| `r10/lq_hsk2-subway_q2.mp4` | Nostos | 问：男的为什么想坐地铁？ | ListeningQuiz exam mode (hsk2-subway q2) | `/_blob/fe79ea7a57d62a8fb1a69a31389d9691` |
| `r10/lq_hsk2-subway_q3.mp4` | Nostos | 问：从门口走路到地铁站要几分钟？ | ListeningQuiz exam mode (hsk2-subway q3) | `/_blob/4793dee030f2b1c1ff31e73b1113ffaf` |
| `r10/lq_hsk2-way_q1.mp4` | Nostos | 问：女的想去哪儿？ | ListeningQuiz exam mode (hsk2-way q1) | `/_blob/f677a322e5f2e59468daa42a193c3b47` |
| `r10/lq_hsk2-way_q2.mp4` | Nostos | 问：男的让她到前面往哪边走？ | ListeningQuiz exam mode (hsk2-way q2) | `/_blob/149bb3b422b43c7f320bb2893f28fcd9` |
| `r10/lq_hsk2-way_q3.mp4` | Nostos | 问：药店在哪儿？ | ListeningQuiz exam mode (hsk2-way q3) | `/_blob/1b1c07fcebe28eb30fb8f7ddc47e7307` |
| `r10/lq_hsk2-trip_q1.mp4` | Nostos | 问：他下个月要跟谁一起去旅游？ | ListeningQuiz exam mode (hsk2-trip q1) | `/_blob/20b74a6ef641ddfa09d729d38b92f469` |
| `r10/lq_hsk2-trip_q2.mp4` | Nostos | 问：他们为什么六点就去机场？ | ListeningQuiz exam mode (hsk2-trip q2) | `/_blob/00ce2aa61ff8d1d71d65ea53e30b2ac6` |
| `r10/lq_hsk2-trip_q3.mp4` | Nostos | 问：什么已经准备好了？ | ListeningQuiz exam mode (hsk2-trip q3) | `/_blob/0bef4954eed59202bbcf1e2eb06e0800` |
| `r10/lq_hsk3-dialogue-cafe_q1.mp4` | Nostos | 问：他们最后决定喝什么？ | ListeningQuiz exam mode (hsk3-dialogue-cafe q1) | `/_blob/fcf59685e0b54a61b034fd3712aa894b` |
| `r10/lq_hsk3-dialogue-cafe_q2.mp4` | Nostos | 问：女的为什么不喝咖啡？ | ListeningQuiz exam mode (hsk3-dialogue-cafe q2) | `/_blob/b599111b94e1cd03fe9b31cb109b73d2` |
| `r10/lq_hsk3-dialogue-office_q1.mp4` | Nostos | 问：女的在找什么？ | ListeningQuiz exam mode (hsk3-dialogue-office q1) | `/_blob/2882f41149eb929c92dc52c6cf39b065` |
| `r10/lq_hsk3-dialogue-office_q2.mp4` | Nostos | 问：她把东西忘在哪里了？ | ListeningQuiz exam mode (hsk3-dialogue-office q2) | `/_blob/2787037911b4d1960c015f33e24473de` |
| `r10/lq_hsk3-dialogue-office_q3.mp4` | Nostos | 问：男的觉得坐高铁怎么样？ | ListeningQuiz exam mode (hsk3-dialogue-office q3) | `/_blob/975b8931d9d385d85c8083c77760509c` |
| `r10/lq_hsk3-monologue-train_q1.mp4` | Nostos | 问：去上海的火车为什么晚开？ | ListeningQuiz exam mode (hsk3-monologue-train q1) | `/_blob/d78877a3708cde9cc4b25af6f0db40f3` |
| `r10/lq_hsk3-monologue-train_q2.mp4` | Nostos | 问：火车现在几点开？ | ListeningQuiz exam mode (hsk3-monologue-train q2) | `/_blob/d993d1f9b658be24123891f5b5522244` |
| `r10/lq_hsk3-monologue-train_q3.mp4` | Nostos | 问：有问题的话，大家应该去哪儿问？ | ListeningQuiz exam mode (hsk3-monologue-train q3) | `/_blob/f24a296d06ec09655a7349eb2e951ba1` |
| `r10/w_ben.mp4` | Yun | 本 | VocabularyLearn (HSK 1 saved word) | `/_blob/472d1abe1492a20e09dec0ba0507ab41` |

## Round 11 (2026-12-07): the full HSK 1–3 word catalogue

Every word card and example sentence of the full Vocabulary catalogue (`docs/vocabulary.md` §7a), recorded by **Yun** (`eleven_v4`, one take per batch) and kept in `r11/`. With nearly 1,900 clips, this round has no table: `r11/manifest.json` maps each clip id to the exact text it says, and `r11/blobmap.json` maps it to its canvas URL. `python3 scripts/vocab_build.py` wires them into `VOCAB_AUDIO_SRC` and `VOCAB_DECK_AUDIO_SRC`, keyed by the text.

- **Clips:** `vw_*` the words (916), `vsay_*` the 18 phrases recorded for a card's `say` text (polyphonic characters and neutral-tone particles), `vs_*` the example sentences (957, including the HSK 2 过去 card added in review).
- **How they were made:** each batch was one generation of up to 60 words or 30 sentences, one per line. `scripts/audio_cut.py` splits it at real silences, grouping the speech bursts into exactly one clip per line by fitting each clip's length to its character count, and flags any line whose length looks wrong. Flagged lines were recorded again. Every clip is levelled to −20 dB speech RMS with peaks under −1 dBFS, like rounds 1–10.
- **Accounts:** the first ElevenLabs account ran out at the vs02 batch (10,000-credit quota); the remaining sentence batches were recorded on a second account with the same voice.

## HSK 1 mock exam papers (2026-12-27)

The listening section of the HSK 1 mock papers: 56 recordings from the three scripts and the four part instructions, in `exams/`. A file is named after its clip with `/` written as `_`. ElevenLabs `eleven_v4`, default voice settings: **Yun** reads 女, **Zen** 男, **Nostos** 问 and the instructions. A two-voice recording is one clip, each line levelled on its own, with 0.7 s of silence between the lines. None of them is on the design canvas, so there is no canvas column.

**Credits.** The plan's used characters went from 16,721 (01:11 UTC) to 17,297 (01:24 UTC) for the first 58 clips, and from 17,309 (01:46 UTC) to 17,447 (01:57 UTC) for the second round: 714 in all, every take included. A third round, after the reviews, went from 18,651 to 18,785 (about 02:55 to 03:05 UTC): 134. That makes 848 for these papers, every take included. The HSK 2 papers, recorded between the second and third rounds, are counted with their own clips.

**How they were made.** `python3 scripts/audio_record.py plan LIST TAKES` lists the lines that still need a take, and `build LIST TAKES` has the two models of the check hear every take, joins the first best one of each line and prints the table rows. The same two commands serve a longer list. Where a tone was doubtful, the take was chosen by its pitch (`TAKES/picks.json`). A take's key holds a hash of the line's voice and text, so a line that changes has no take and is asked for again.

**Second round, for tones.** Six clips were recorded again and their pitch compared with accepted recordings of the same words:

- 三本书 (`hsk1-full-2_L1_s2`): 书 fell in every take and could sound like shù. It is now cut from *三本书，我都看了。*, where 书 stays high and level.
- 一杯牛奶 (`hsk1-full-2_L1_s5`): cut from *一杯牛奶，一个面包。*, where 牛 rises.
- 你认识王老师吗？ (`hsk1-full-2_L2_s5`): cut from *王老师，王老师！你认识王老师吗？*. Replaced in the third round.
- `hsk1-full-1_L2_s2`, `hsk1-full-2_L2_s2`, `hsk1-full-2_L2_s4`: **now read by Yun**, not Zen, whose second tones were flat there.

**Third round, after the reviews.** `hsk1-full-2_L2_s5` is a slower take of the sentence alone. `hsk1-full-1_L2_s5`, `hsk1-full-2_L3_4` and `hsk1-full-2_L4_1` have another take, chosen by pitch.

**Listen to these first.** Both models hear every take kept as its text (男： and 女： are not said). Tones were looked at in the pitch only; no person has listened. The second is where the word starts.

| Clip | At | What may be wrong |
|---|---|---|
| `hsk1-full-1_L2_s5` | 0.8 s | 哪儿 falls from the high 在 and could be taken for 那儿; eight takes all do. |
| `hsk1-full-2_L3_4` | 2.4 s | 面 in 面包 mostly rises and could sound like mián; this take falls a little. |
| `hsk1-full-2_L4_4` | 1.6 s | 谁 is creaky and has no clear rise; five takes, unchanged. |
| `hsk1-full-2_L4_1` | 1.1 s | 几 is creaky and 哥哥 is low. |
| `hsk1-full-2_L2_s5` | 1.0 s | 师 is said low in 老师. |
| `hsk1-full-1_L4_s1`, `hsk1-full-1_L4_1` | 1.7 s, 2.4 s | 师 is said low in 老师. |
| `hsk1-full-2_L2_s2` | whole clip | Faster than the other clips of Yun (about 6 syllables a second); ten more takes, from longer sentences too, were no slower. |
| `hsk1-full-2_L3_3` | 3.0 s | 好的 ends rising, like a question; every take does. |

| File | Voice | Text | Played by |
|---|---|---|---|
| `exams/hsk1-full-1_L1_s2.mp4` | Yun | 一只小狗。 | HSK mock papers |
| `exams/hsk1-full-1_L1_s3.mp4` | Yun | 打电话。 | HSK mock papers |
| `exams/hsk1-full-1_L1_s4.mp4` | Yun | 今天很热。 | HSK mock papers |
| `exams/hsk1-full-1_L1_s5.mp4` | Yun | 一个鸡蛋。 | HSK mock papers |
| `exams/hsk1-full-1_L2_s1.mp4` | Yun | 你几点睡觉？ | HSK mock papers |
| `exams/hsk1-full-1_L2_s2.mp4` | Yun | 他是谁？ | HSK mock papers |
| `exams/hsk1-full-1_L2_s3.mp4` | Yun | 这本书多少钱？ | HSK mock papers |
| `exams/hsk1-full-1_L2_s4.mp4` | Zen | 你怎么去学校？ | HSK mock papers |
| `exams/hsk1-full-1_L2_s5.mp4` | Yun | 你爸爸在哪儿工作？ | HSK mock papers |
| `exams/hsk1-full-1_L3_1.mp4` | Yun + Zen | 女：这件衣服怎么样？男：很漂亮，买吧。 | HSK mock papers |
| `exams/hsk1-full-1_L3_2.mp4` | Yun + Zen | 女：你吃什么？男：我吃面条儿。 | HSK mock papers |
| `exams/hsk1-full-1_L3_3.mp4` | Yun + Zen | 女：爸爸呢？男：他在看电视。 | HSK mock papers |
| `exams/hsk1-full-1_L3_4.mp4` | Zen + Yun | 男：喂，你在哪儿呢？女：我在出租车上。 | HSK mock papers |
| `exams/hsk1-full-1_L3_5.mp4` | Zen + Yun | 男：你怎么了？女：我病了，想去医院。 | HSK mock papers |
| `exams/hsk1-full-1_L4_s1.mp4` | Yun | 我们学校有三十个老师。 | HSK mock papers |
| `exams/hsk1-full-1_L4_1.mp4` | Nostos | 问：她的学校有多少个老师？ | HSK mock papers |
| `exams/hsk1-full-1_L4_s2.mp4` | Zen | 我爸爸是老师，我妈妈是医生。 | HSK mock papers |
| `exams/hsk1-full-1_L4_2.mp4` | Nostos | 问：他妈妈做什么工作？ | HSK mock papers |
| `exams/hsk1-full-1_L4_s3.mp4` | Yun | 昨天很热，今天有点儿冷。 | HSK mock papers |
| `exams/hsk1-full-1_L4_3.mp4` | Nostos | 问：今天天气怎么样？ | HSK mock papers |
| `exams/hsk1-full-1_L4_s4.mp4` | Yun | 我们学校前边的那个超市，东西很便宜。 | HSK mock papers |
| `exams/hsk1-full-1_L4_4.mp4` | Nostos | 问：超市的东西怎么样？ | HSK mock papers |
| `exams/hsk1-full-1_L4_s5.mp4` | Zen | 我中午不回家吃饭，在学校吃。 | HSK mock papers |
| `exams/hsk1-full-1_L4_5.mp4` | Nostos | 问：他中午在哪儿吃饭？ | HSK mock papers |
| `exams/hsk1-full-2_L1_s1.mp4` | Yun | 下雪了。 | HSK mock papers |
| `exams/hsk1-full-2_L1_s2.mp4` | Yun | 三本书。 | HSK mock papers |
| `exams/hsk1-full-2_L1_s3.mp4` | Yun | 开车。 | HSK mock papers |
| `exams/hsk1-full-2_L1_s4.mp4` | Yun | 他在睡觉。 | HSK mock papers |
| `exams/hsk1-full-2_L1_s5.mp4` | Yun | 一杯牛奶。 | HSK mock papers |
| `exams/hsk1-full-2_L2_s1.mp4` | Yun | 你今年多大？ | HSK mock papers |
| `exams/hsk1-full-2_L2_s2.mp4` | Yun | 你想喝什么？ | HSK mock papers |
| `exams/hsk1-full-2_L2_s3.mp4` | Yun | 你什么时候去中国？ | HSK mock papers |
| `exams/hsk1-full-2_L2_s4.mp4` | Yun | 房间里的那个人是谁？ | HSK mock papers |
| `exams/hsk1-full-2_L2_s5.mp4` | Yun | 你认识王老师吗？ | HSK mock papers |
| `exams/hsk1-full-2_L3_1.mp4` | Yun + Zen | 女：这个字你会读吗？男：这个字我不认识。 | HSK mock papers |
| `exams/hsk1-full-2_L3_2.mp4` | Zen + Yun | 男：这是你儿子吗？女：是，他今年三岁了。 | HSK mock papers |
| `exams/hsk1-full-2_L3_3.mp4` | Zen + Yun | 男：雨太大了，坐出租车回家吧。女：好的。 | HSK mock papers |
| `exams/hsk1-full-2_L3_4.mp4` | Zen + Yun | 男：你去哪儿？女：我去商店买面包。 | HSK mock papers |
| `exams/hsk1-full-2_L3_5.mp4` | Yun + Zen | 女：你喜欢唱歌吗？男：很喜欢。 | HSK mock papers |
| `exams/hsk1-full-2_L4_s1.mp4` | Zen | 我家有五口人：爸爸、妈妈、两个哥哥和我。 | HSK mock papers |
| `exams/hsk1-full-2_L4_1.mp4` | Nostos | 问：他有几个哥哥？ | HSK mock papers |
| `exams/hsk1-full-2_L4_s2.mp4` | Yun | 弟弟今天生病了，没去上课。 | HSK mock papers |
| `exams/hsk1-full-2_L4_2.mp4` | Nostos | 问：弟弟今天怎么了？ | HSK mock papers |
| `exams/hsk1-full-2_L4_s3.mp4` | Zen | 现在九点，我们九点半见，去看十点的电影。 | HSK mock papers |
| `exams/hsk1-full-2_L4_3.mp4` | Nostos | 问：他们几点见？ | HSK mock papers |
| `exams/hsk1-full-2_L4_s4.mp4` | Yun | 这个杯子不是我的，是我朋友的。 | HSK mock papers |
| `exams/hsk1-full-2_L4_4.mp4` | Nostos | 问：这个杯子是谁的？ | HSK mock papers |
| `exams/hsk1-full-2_L4_s5.mp4` | Zen | 我明天坐飞机去中国看朋友。 | HSK mock papers |
| `exams/hsk1-full-2_L4_5.mp4` | Nostos | 问：他怎么去中国？ | HSK mock papers |
| `exams/hsk1-mini-1_L1_s1.mp4` | Yun | 下雨了。 | HSK mock papers |
| `exams/hsk1-mini-1_L1_s2.mp4` | Yun | 两个苹果。 | HSK mock papers |
| `exams/hsk1-mini-1_L2_s1.mp4` | Yun | 你喜欢吃什么水果？ | HSK mock papers |
| `exams/hsk1-mini-1_L3_1.mp4` | Zen + Yun | 男：你的狗呢？女：它在椅子上睡觉呢。 | HSK mock papers |
| `exams/hsk1-mini-1_L3_2.mp4` | Yun + Zen | 女：你在做什么？男：我在做饭。 | HSK mock papers |
| `exams/hsk1-mini-1_L4_s1.mp4` | Yun | 我们星期天去饭店吃饭。 | HSK mock papers |
| `exams/hsk1-mini-1_L4_1.mp4` | Nostos | 问：他们星期天做什么？ | HSK mock papers |
| `exams/instructions_L1.mp4` | Nostos | 第一部分，每题听两次。 | HSK mock papers |
| `exams/instructions_L2.mp4` | Nostos | 第二部分，每题听两次。 | HSK mock papers |
| `exams/instructions_L3.mp4` | Nostos | 第三部分，每题听两次。 | HSK mock papers |
| `exams/instructions_L4.mp4` | Nostos | 第四部分，每题听两次。 | HSK mock papers |

## HSK 2 mock exam papers (2026-12-27)

The listening section of the HSK 2 mock papers: 79 recordings, in `exams/`, named, voiced and made as the HSK 1 ones above (`scripts/audio_record.py`). The four part instructions are shared with HSK 1. No clip has another voice than planned. The texts are settled: seven clips were recorded again after the reviews, and the other 72 match the papers in text and voice.

**Credits.** The plan's used characters went from 17,447 (02:27 UTC) to 18,651 (02:49 UTC): 1,204 for these 79, every take included. The seven new texts went from 18,785 (about 04:12 UTC) to 18,855 (04:16 UTC): 70. Two lines were recorded again after the reviews of these clips: from 18,855 to 18,888 (about 04:45 UTC), 33. All recordings so far make 2,316 of the 60,000 allowed: the 161 of the missing words (pull request 125), 848 for the HSK 1 papers, and 1,204, 70 and 33 for these.

**Listen to these first.** Both models hear every whole clip as its text, homophones aside (500 for 五百, 他 for 她), except `hsk2-full-1_L3_s2` and the two-voice clips of the next sentence. In a few two-voice clips one model writes only one of the speakers when it hears the whole clip; each line was checked on its own. Tones were looked at in the pitch only; no person has listened. The second is where the word starts.

| Clip | At | What may be wrong |
|---|---|---|
| `hsk2-full-2_L3_s1` | 1.4 s | 几, the word the question asks about, is weak and creaky; five takes, this one the plainest. |
| `hsk2-full-2_L3_1` | 2.3 s | 几 is weak in the question too; five takes. |
| `hsk2-full-1_L3_s2` | 1.8 s | 不了: one model writes 不聊 on the whole clip, so 了 may be said liǎo rather than le. On its own take both models write 不了. |
| `hsk2-full-2_L3_s8` | 2.3 s | 不近: one model writes 不禁 on the line's own take; on the whole clip both write 不近. |
| `hsk2-full-1_L2_9` | 3.1 s | 回来 is low and flat, so the second tone of 回 is faint. |
| `hsk2-full-1_L3_s1` | 0.6 s | 回来, the same. |
| `hsk2-mini-1_L2_2` | 2.6 s | 好吧 is very low and creaky; both models write it. |

| File | Voice | Text | Played by |
|---|---|---|---|
| `exams/hsk2-full-1_L1_s1.mp4` | Yun | 她在给丈夫打电话。 | HSK mock papers |
| `exams/hsk2-full-1_L1_s2.mp4` | Yun | 外面下雪了，路上车很慢。 | HSK mock papers |
| `exams/hsk2-full-1_L1_s3.mp4` | Yun | 爷爷在喝牛奶。 | HSK mock papers |
| `exams/hsk2-full-1_L1_s4.mp4` | Yun | 两个孩子在踢足球。 | HSK mock papers |
| `exams/hsk2-full-1_L1_s5.mp4` | Yun | 姐姐买了很多花。 | HSK mock papers |
| `exams/hsk2-full-1_L2_1.mp4` | Yun + Zen | 女：这件红色的衣服多少钱？男：五百块。 | HSK mock papers |
| `exams/hsk2-full-1_L2_2.mp4` | Zen + Yun | 男：你每天怎么去学校？女：我坐公交车去，很快。 | HSK mock papers |
| `exams/hsk2-full-1_L2_3.mp4` | Yun + Zen | 女：你身体怎么样了？男：还是不舒服，想再睡一会儿。 | HSK mock papers |
| `exams/hsk2-full-1_L2_4.mp4` | Zen + Yun | 男：快看，下面的车真小！女：因为飞机飞得很高。 | HSK mock papers |
| `exams/hsk2-full-1_L2_5.mp4` | Yun + Zen | 女：你唱歌唱得真好！男：她比我唱得好多了。 | HSK mock papers |
| `exams/hsk2-full-1_L2_6.mp4` | Zen + Yun | 男：电影票我买好了，七点的。女：太好了，我们走吧。 | HSK mock papers |
| `exams/hsk2-full-1_L2_7.mp4` | Yun + Zen | 女：你在做什么鱼？男：你喜欢吃的那个。 | HSK mock papers |
| `exams/hsk2-full-1_L2_8.mp4` | Zen + Yun | 男：今天是你的生日，快来吃吧。女：谢谢爸爸！ | HSK mock papers |
| `exams/hsk2-full-1_L2_9.mp4` | Yun + Zen | 女：我出去走走，小狗也要去。男：早点儿回来。 | HSK mock papers |
| `exams/hsk2-full-1_L2_10.mp4` | Zen + Yun | 男：这么多衣服，你都要洗吗？女：是啊，你也来帮忙吧。 | HSK mock papers |
| `exams/hsk2-full-1_L3_s1.mp4` | Zen + Yun | 男：你什么时候回来？女：下个星期六。 | HSK mock papers |
| `exams/hsk2-full-1_L3_1.mp4` | Nostos | 问：女的什么时候回来？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s2.mp4` | Yun + Zen | 女：你想喝咖啡吗？男：不了，给我一杯水吧。 | HSK mock papers |
| `exams/hsk2-full-1_L3_2.mp4` | Nostos | 问：男的想喝什么？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s3.mp4` | Zen + Yun | 男：你认识那个女孩儿吗？女：认识，她是我姐姐的同学。 | HSK mock papers |
| `exams/hsk2-full-1_L3_3.mp4` | Nostos | 问：那个女孩儿是谁？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s4.mp4` | Yun + Zen | 女：你的衣服真好看。男：是我妻子给我买的。 | HSK mock papers |
| `exams/hsk2-full-1_L3_4.mp4` | Nostos | 问：衣服是谁买的？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s5.mp4` | Zen + Yun | 男：我们走路去吧？女：太远了，坐地铁吧。 | HSK mock papers |
| `exams/hsk2-full-1_L3_5.mp4` | Nostos | 问：他们可能怎么去？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s6.mp4` | Yun + Zen | 女：你怎么不吃了？男：我已经吃了很多米饭了。 | HSK mock papers |
| `exams/hsk2-full-1_L3_6.mp4` | Nostos | 问：男的为什么不吃了？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s7.mp4` | Zen + Yun | 男：你弟弟在哪儿上学？女：他不上学了，在一家饭馆工作。 | HSK mock papers |
| `exams/hsk2-full-1_L3_7.mp4` | Nostos | 问：女的弟弟现在做什么？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s8.mp4` | Yun + Zen | 女：这本书你看完了吗？男：还没有，太长了，我看了一半。 | HSK mock papers |
| `exams/hsk2-full-1_L3_8.mp4` | Nostos | 问：那本书男的看完了吗？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s9.mp4` | Zen + Yun | 男：外面很冷，多穿一件衣服吧。女：好，我去房间里拿。 | HSK mock papers |
| `exams/hsk2-full-1_L3_9.mp4` | Nostos | 问：女的要去拿什么？ | HSK mock papers |
| `exams/hsk2-full-1_L3_s10.mp4` | Yun + Zen | 女：明天考试，你准备好了吗？男：都准备好了，没问题。 | HSK mock papers |
| `exams/hsk2-full-1_L3_10.mp4` | Nostos | 问：男的准备好考试了吗？ | HSK mock papers |
| `exams/hsk2-full-2_L1_s1.mp4` | Yun | 哥哥每天晚上打篮球。 | HSK mock papers |
| `exams/hsk2-full-2_L1_s2.mp4` | Yun | 妻子在洗衣服。 | HSK mock papers |
| `exams/hsk2-full-2_L1_s3.mp4` | Yun | 他手里拿着车票。 | HSK mock papers |
| `exams/hsk2-full-2_L1_s4.mp4` | Yun | 桌子上面有三个杯子。 | HSK mock papers |
| `exams/hsk2-full-2_L1_s5.mp4` | Yun | 奶奶走路走得很慢。 | HSK mock papers |
| `exams/hsk2-full-2_L2_1.mp4` | Zen + Yun | 男：房间里太热了。女：那我打开门吧。 | HSK mock papers |
| `exams/hsk2-full-2_L2_2.mp4` | Yun + Zen | 女：你在找什么呢？男：我的手表，你看见了吗？ | HSK mock papers |
| `exams/hsk2-full-2_L2_3.mp4` | Zen + Yun | 男：这个包怎么样？女：很好看，我也想买一个。 | HSK mock papers |
| `exams/hsk2-full-2_L2_4.mp4` | Yun + Zen | 女：都九点了，你的题做完了没有？男：快了，还有一点儿。 | HSK mock papers |
| `exams/hsk2-full-2_L2_5.mp4` | Zen + Yun | 男：药还很热，慢点儿喝。女：好的，谢谢你。 | HSK mock papers |
| `exams/hsk2-full-2_L2_6.mp4` | Yun + Zen | 女：请问，火车站往哪儿走？男：你看，我们在这儿，往前走就是。 | HSK mock papers |
| `exams/hsk2-full-2_L2_7.mp4` | Zen + Yun | 男：都这么晚了，你还不回家？女：我也想啊，事情太多了。 | HSK mock papers |
| `exams/hsk2-full-2_L2_8.mp4` | Yun + Zen | 女：到家了打个电话吧。男：好，你也早点儿休息。 | HSK mock papers |
| `exams/hsk2-full-2_L2_9.mp4` | Zen + Yun | 男：晚上我们吃什么？女：我买了鱼，你来做吧。 | HSK mock papers |
| `exams/hsk2-full-2_L2_10.mp4` | Yun + Zen | 女：快来看，外面下雪了！男：真的，我们出去玩吧。 | HSK mock papers |
| `exams/hsk2-full-2_L3_s1.mp4` | Zen + Yun | 男：你每个星期运动几次？女：三次，每次一个小时。 | HSK mock papers |
| `exams/hsk2-full-2_L3_1.mp4` | Nostos | 问：女的一个星期运动几次？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s2.mp4` | Yun + Zen | 女：这家饭店的鱼很好吃。男：但是我爱吃这儿的肉。 | HSK mock papers |
| `exams/hsk2-full-2_L3_2.mp4` | Nostos | 问：男的爱吃什么？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s3.mp4` | Zen + Yun | 男：你什么时候开始学汉语的？女：去年八月。 | HSK mock papers |
| `exams/hsk2-full-2_L3_3.mp4` | Nostos | 问：女的什么时候开始学汉语？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s4.mp4` | Zen + Yun | 男：我们在哪儿吃饭？女：我们在外面吃吧。 | HSK mock papers |
| `exams/hsk2-full-2_L3_4.mp4` | Nostos | 问：他们要在哪儿吃饭？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s5.mp4` | Zen + Yun | 男：昨天的足球你看了吗？女：没看，我太忙了。 | HSK mock papers |
| `exams/hsk2-full-2_L3_5.mp4` | Nostos | 问：女的昨天为什么没看足球？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s6.mp4` | Yun + Zen | 女：你穿这么少，不冷吗？男：我跑步回来，太热了。 | HSK mock papers |
| `exams/hsk2-full-2_L3_6.mp4` | Nostos | 问：男的现在觉得怎么样？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s7.mp4` | Zen + Yun | 男：这件事你告诉小王了吗？女：还没有，我下午见他的时候说。 | HSK mock papers |
| `exams/hsk2-full-2_L3_7.mp4` | Nostos | 问：小王知道这件事了吗？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s8.mp4` | Yun + Zen | 女：你家离公司近吗？男：不近，开车要一个小时。 | HSK mock papers |
| `exams/hsk2-full-2_L3_8.mp4` | Nostos | 问：男的家离公司远不远？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s9.mp4` | Zen + Yun | 男：我们要的菜怎么还没来？女：对不起，这就来。 | HSK mock papers |
| `exams/hsk2-full-2_L3_9.mp4` | Nostos | 问：他们可能在哪儿？ | HSK mock papers |
| `exams/hsk2-full-2_L3_s10.mp4` | Yun + Zen | 女：门口那个高个子是你吗？男：不是，那是我哥哥。 | HSK mock papers |
| `exams/hsk2-full-2_L3_10.mp4` | Nostos | 问：门口的人是谁？ | HSK mock papers |
| `exams/hsk2-mini-1_L1_s1.mp4` | Yun | 他每天晚上跳舞。 | HSK mock papers |
| `exams/hsk2-mini-1_L1_s2.mp4` | Yun | 桌子上有一块手表。 | HSK mock papers |
| `exams/hsk2-mini-1_L2_1.mp4` | Zen + Yun | 男：你这条裤子是新买的吗？女：不是，是我丈夫的。 | HSK mock papers |
| `exams/hsk2-mini-1_L2_2.mp4` | Yun + Zen | 女：别睡了，快起来看书吧。男：好吧，但是我太累了。 | HSK mock papers |
| `exams/hsk2-mini-1_L2_3.mp4` | Zen + Yun | 男：你拿这么大的包，去哪儿？女：去机场，我要去旅游。 | HSK mock papers |
| `exams/hsk2-mini-1_L3_s1.mp4` | Yun + Zen | 女：你怎么来得这么晚？男：路上车太多了。 | HSK mock papers |
| `exams/hsk2-mini-1_L3_1.mp4` | Nostos | 问：男的为什么来晚了？ | HSK mock papers |
| `exams/hsk2-mini-1_L3_s2.mp4` | Zen + Yun | 男：星期天我们去游泳吧？女：天气太冷了，还是去打球吧。 | HSK mock papers |
| `exams/hsk2-mini-1_L3_2.mp4` | Nostos | 问：女的想做什么？ | HSK mock papers |

## HSK 3 mock exam papers (2026-12-27)

The listening section of the HSK 3 mock papers: 113 recordings, in `exams/`, named, voiced and made as the HSK 1 ones above (`scripts/audio_record.py`), from 181 lines. No clip has another voice than planned, and the texts match the papers on `main` in text and voice.

**Credits.** The plan's used characters went from 18,888 (about 04:50 UTC) to 20,231 (05:50 UTC), before the plan's new month at 13:35 UTC: 1,343 for these, 188 takes (six lines were recorded more than once, none more than three times). All recordings so far make 3,659 of the 60,000 allowed: the 2,316 up to the HSK 2 papers and 1,343 for these.

**Listen to these first.** Both models hear every line as written, homophones aside (难 for 男, 的 for 得, 他 for 她, digits for numbers). On a whole clip one model leaves out the 啊 of `hsk3-full-1_L2_s1` and the last line of `hsk3-full-1_L2_s6`; both heard those lines on their own. The words Content named were looked at in the pitch and the vowel: 得 is děi in `hsk3-full-1_L3_s4` and `hsk3-full-2_L3_s1`, 还 is huán in 还书 and 还我, 一月 should have a level yī (see the table), 天儿 has the 儿 sound, and no question word is missing. No person has listened. The second is where the word starts.

| Clip | At | What may be wrong |
|---|---|---|
| `hsk3-mini-1_L3_s2` | 7.1 s | 一楼: 一 rises, as yí would, where yī is level; three takes, all alike. |
| `hsk3-full-2_L3_s2` | 2.0 s | 一月: whether 一 is level is not certain. |

| File | Voice | Text | Played by |
|---|---|---|---|
| `exams/hsk3-full-1_L1_1.mp4` | Zen + Yun | 男：请给我看一下您的护照。女：好的，给您。 | HSK mock papers |
| `exams/hsk3-full-1_L1_2.mp4` | Zen + Yun | 男：冰箱里什么吃的都没有了。女：那我们去超市买点儿吧。 | HSK mock papers |
| `exams/hsk3-full-1_L1_3.mp4` | Zen + Yun | 男：关于这个问题，我们下午再开会说吧。女：好，我告诉大家。 | HSK mock papers |
| `exams/hsk3-full-1_L1_4.mp4` | Yun + Zen | 女：快看，那只大熊猫在吃东西呢！男：真可爱，快用照相机给它照张相。 | HSK mock papers |
| `exams/hsk3-full-1_L1_5.mp4` | Yun + Zen | 女：你的自行车怎么了？男：坏了，我看看有什么问题。 | HSK mock papers |
| `exams/hsk3-full-1_L1_6.mp4` | Yun + Zen | 女：都十二点了，你作业还没写完？男：快了，还有两页。 | HSK mock papers |
| `exams/hsk3-full-1_L1_7.mp4` | Yun + Zen | 女：你是不是感冒了？男：没有，可能是花开了的关系。 | HSK mock papers |
| `exams/hsk3-full-1_L1_8.mp4` | Yun + Zen | 女：这些花长得真好。男：都是我妈妈种的，她每天都照顾它们。 | HSK mock papers |
| `exams/hsk3-full-1_L1_9.mp4` | Zen + Yun | 男：下午的会议很重要，我穿这件衬衫怎么样？女：很好看，也很合适。 | HSK mock papers |
| `exams/hsk3-full-1_L1_10.mp4` | Zen + Yun | 男：电梯坏了，我们走楼梯吧。女：我帮你拿一个箱子。 | HSK mock papers |
| `exams/hsk3-full-1_L2_s1.mp4` | Zen + Yun | 男：你把会议时间告诉经理了吗？女：啊，我忘了，现在就打电话。 | HSK mock papers |
| `exams/hsk3-full-1_L2_1.mp4` | Nostos | 问：女的现在要做什么？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s2.mp4` | Yun + Zen | 女：你怎么又换手机了？男：旧的那个找不到了。 | HSK mock papers |
| `exams/hsk3-full-1_L2_2.mp4` | Nostos | 问：男的为什么换手机？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s3.mp4` | Zen + Yun | 男：这个星期六你有什么打算？女：我想睡到中午，哪儿也不去。 | HSK mock papers |
| `exams/hsk3-full-1_L2_3.mp4` | Nostos | 问：女的星期六想做什么？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s4.mp4` | Yun + Zen | 女：请问，可以点菜了吗？男：可以，这是菜单，您先看看。 | HSK mock papers |
| `exams/hsk3-full-1_L2_4.mp4` | Nostos | 问：男的最可能是做什么的？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s5.mp4` | Zen + Yun | 男：你女儿现在多高了？女：一米五了，比去年高了不少。 | HSK mock papers |
| `exams/hsk3-full-1_L2_5.mp4` | Nostos | 问：他们在说什么？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s6.mp4` | Yun + Zen | 女：你看见我的手表了吗？男：是那个蓝色的吗？女：对，我刚才还看时间呢。男：不是在你手上吗？ | HSK mock papers |
| `exams/hsk3-full-1_L2_6.mp4` | Nostos | 问：手表在哪儿？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s7.mp4` | Zen + Yun | 男：考试考得怎么样？女：还不知道成绩呢。男：题难不难？女：比上次简单多了，很快就做完了。 | HSK mock papers |
| `exams/hsk3-full-1_L2_7.mp4` | Nostos | 问：女的觉得这次考试怎么样？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s8.mp4` | Yun + Zen | 女：你怎么这么热？你想开空调吗？男：不用，我休息一下就好了。女：你刚才做什么了？男：跟同学踢了一个小时球。 | HSK mock papers |
| `exams/hsk3-full-1_L2_8.mp4` | Nostos | 问：男的为什么很热？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s9.mp4` | Zen + Yun | 男：这条裙子您穿很合适。女：好看是好看，但是有点儿贵。男：今天买可以便宜一点儿。女：那我要了。 | HSK mock papers |
| `exams/hsk3-full-1_L2_9.mp4` | Nostos | 问：他们可能在哪儿？ | HSK mock papers |
| `exams/hsk3-full-1_L2_s10.mp4` | Yun + Zen | 女：听说你要搬家了？男：是啊，新房子离公司近。女：这个月搬吗？男：太忙了，决定下个月再搬。 | HSK mock papers |
| `exams/hsk3-full-1_L2_10.mp4` | Nostos | 问：男的什么时候搬家？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s1.mp4` | Yun | 我以前中午去饭馆吃饭，现在自己带饭去公司，又便宜又好吃。 | HSK mock papers |
| `exams/hsk3-full-1_L3_1.mp4` | Nostos | 问：说话人现在中午怎么吃饭？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s2.mp4` | Zen | 昨天我跟妻子去看房子。那个房子房间很大，也很安静，可是离孩子的学校太远了，所以我们没要。 | HSK mock papers |
| `exams/hsk3-full-1_L3_2.mp4` | Nostos | 问：他们为什么没要那个房子？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s3.mp4` | Yun | 很多人睡觉以前喜欢看手机，看着看着就十二点了。医生说，这样对眼睛不好，也会让人睡不好。 | HSK mock papers |
| `exams/hsk3-full-1_L3_3.mp4` | Nostos | 问：这段话主要想告诉大家什么？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s4.mp4` | Yun | 明天下午儿子的学校请爸爸妈妈去开会。我丈夫明天要去别的城市工作，我得向经理请假，自己去参加。 | HSK mock papers |
| `exams/hsk3-full-1_L3_4.mp4` | Nostos | 问：明天谁去开会？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s5.mp4` | Yun | 我学中文三年了。去年我在中国住了半年，每天跟中国人说话，回来以后朋友都说我的中文好多了。 | HSK mock papers |
| `exams/hsk3-full-1_L3_5.mp4` | Nostos | 问：说话人学中文学了多长时间？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s6.mp4` | Zen | 这个周末我们打算在家学做蛋糕，因为下个星期是女儿的生日。 | HSK mock papers |
| `exams/hsk3-full-1_L3_6.mp4` | Nostos | 问：他们周末打算做什么？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s7.mp4` | Yun | 小王下个月结婚。我想送他们几个茶杯，可是他们都不喝茶，只喜欢花，所以我买了一个花瓶。 | HSK mock papers |
| `exams/hsk3-full-1_L3_7.mp4` | Nostos | 问：说话人买了什么？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s8.mp4` | Zen | 大家好，电影马上就要开始了。请不要打电话，也不要照相。 | HSK mock papers |
| `exams/hsk3-full-1_L3_8.mp4` | Nostos | 问：这段话最可能在哪儿听到？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s9.mp4` | Yun | 我弟弟以前很怕水。去年夏天他练了两个月游泳，现在游得比我还快。 | HSK mock papers |
| `exams/hsk3-full-1_L3_9.mp4` | Nostos | 问：关于弟弟，可以知道什么？ | HSK mock papers |
| `exams/hsk3-full-1_L3_s10.mp4` | Zen | 春节以前，很多商店的东西都很便宜。可是商店里人太多，我一般在网上买。 | HSK mock papers |
| `exams/hsk3-full-1_L3_10.mp4` | Nostos | 问：说话人一般怎么买东西？ | HSK mock papers |
| `exams/hsk3-full-2_L1_1.mp4` | Yun + Zen | 女：您的头发太长了。男：是啊，特别热，短一点儿吧。 | HSK mock papers |
| `exams/hsk3-full-2_L1_2.mp4` | Yun + Zen | 女：这双鞋有点儿小，有大一号的吗？男：有，我给您拿。 | HSK mock papers |
| `exams/hsk3-full-2_L1_3.mp4` | Yun + Zen | 女：雨这么大，今天的比赛不能踢了。男：那我们在家看电视吧。 | HSK mock papers |
| `exams/hsk3-full-2_L1_4.mp4` | Zen + Yun | 男：快点儿，火车还有五分钟就开了！女：你快跑吧，我马上来。 | HSK mock papers |
| `exams/hsk3-full-2_L1_5.mp4` | Zen + Yun | 男：你看我画得怎么样？女：山画得很像，如果天再蓝一点儿就很好了。 | HSK mock papers |
| `exams/hsk3-full-2_L1_6.mp4` | Zen + Yun | 男：你刷牙了没有？女：正在刷呢，爸爸。 | HSK mock papers |
| `exams/hsk3-full-2_L1_7.mp4` | Zen + Yun | 男：欢迎你来我们公司工作。女：谢谢，以后请多帮忙。 | HSK mock papers |
| `exams/hsk3-full-2_L1_8.mp4` | Zen + Yun | 男：客人都走了，这么多盘子我来洗吧。女：好，那我去打扫房间。 | HSK mock papers |
| `exams/hsk3-full-2_L1_9.mp4` | Yun + Zen | 女：房间里怎么这么热？男：空调坏了，我正在找人来看看。 | HSK mock papers |
| `exams/hsk3-full-2_L1_10.mp4` | Yun + Zen | 女：秋天到了，公园里真漂亮。男：是啊，带着狗出来走走真舒服。 | HSK mock papers |
| `exams/hsk3-full-2_L2_s1.mp4` | Zen + Yun | 男：你怎么这么晚才起床？女：昨天晚上看球看到两点。 | HSK mock papers |
| `exams/hsk3-full-2_L2_1.mp4` | Nostos | 问：女的昨天晚上做什么了？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s2.mp4` | Yun + Zen | 女：请问，洗手间怎么走？男：一直往前走，就在电梯旁边。 | HSK mock papers |
| `exams/hsk3-full-2_L2_2.mp4` | Nostos | 问：洗手间在哪儿？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s3.mp4` | Zen + Yun | 男：你们班来了个新同学？女：对，他是从南方搬来的，很爱笑。 | HSK mock papers |
| `exams/hsk3-full-2_L2_3.mp4` | Nostos | 问：关于新同学，可以知道什么？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s4.mp4` | Yun + Zen | 女：这个西瓜甜不甜？男：你尝一下，不甜不要钱。 | HSK mock papers |
| `exams/hsk3-full-2_L2_4.mp4` | Nostos | 问：男的是做什么的？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s5.mp4` | Zen + Yun | 男：明天的会议几点开？女：经理上午说是九点，现在换到下午两点了。 | HSK mock papers |
| `exams/hsk3-full-2_L2_5.mp4` | Nostos | 问：会议几点开始？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s6.mp4` | Yun + Zen | 女：你的腿怎么了？男：昨天下楼的时候没注意。女：你去医院吗？男：不用，休息两天就好了。 | HSK mock papers |
| `exams/hsk3-full-2_L2_6.mp4` | Nostos | 问：男的打算怎么办？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s7.mp4` | Zen + Yun | 男：明天就要考试了，我很着急。女：别着急，你复习得很好。男：可是我怕做不完题。女：你先做会做的题，一定没问题。 | HSK mock papers |
| `exams/hsk3-full-2_L2_7.mp4` | Nostos | 问：女的正在做什么？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s8.mp4` | Yun + Zen | 女：你要的词典我带来了。男：太好了！可以借我几天？女：星期五以前还我就行。男：好的，我星期四就给你。 | HSK mock papers |
| `exams/hsk3-full-2_L2_8.mp4` | Nostos | 问：男的哪天还词典？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s9.mp4` | Zen + Yun | 男：周末的音乐会你去吗？女：我很想去。男：那我们一起去吧。女：可是票早就卖完了，我没买到。 | HSK mock papers |
| `exams/hsk3-full-2_L2_9.mp4` | Nostos | 问：女的为什么不去音乐会？ | HSK mock papers |
| `exams/hsk3-full-2_L2_s10.mp4` | Yun + Zen | 女：你今天来得真早，是坐公交车吗？男：不是。女：那是开车？男：天气这么好，我一边听音乐一边走过来的。 | HSK mock papers |
| `exams/hsk3-full-2_L2_10.mp4` | Nostos | 问：男的是怎么来的？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s1.mp4` | Yun | 下个月我要去国外旅游，可是我还没有外国的钱。今天下午我得去银行换点儿钱。 | HSK mock papers |
| `exams/hsk3-full-2_L3_1.mp4` | Nostos | 问：说话人今天下午要做什么？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s2.mp4` | Zen | 我以前很胖。从今年一月开始，我每天晚上去跑步，晚饭也吃得少了，现在瘦了十公斤。 | HSK mock papers |
| `exams/hsk3-full-2_L3_2.mp4` | Nostos | 问：男的为什么瘦了？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s3.mp4` | Zen | 这个电影我已经看过两遍了，可是女朋友还没看过。她很想看，我就跟她一起看第三遍。 | HSK mock papers |
| `exams/hsk3-full-2_L3_3.mp4` | Nostos | 问：说话人打算做什么？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s4.mp4` | Zen | 小张的女儿真聪明。她只有五岁，就认识很多字了。她妈妈每天晚上给她讲故事。 | HSK mock papers |
| `exams/hsk3-full-2_L3_4.mp4` | Nostos | 问：这段话主要在说谁？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s5.mp4` | Yun | 放假以后我不回国。我在一家饭馆找到了工作，想锻炼锻炼自己，过年的时候再回去看爸爸妈妈。 | HSK mock papers |
| `exams/hsk3-full-2_L3_5.mp4` | Nostos | 问：说话人放假要做什么？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s6.mp4` | Zen | 今天我教大家做一个菜。先把肉和菜洗干净，然后放在一起，最后放一点儿糖。很简单吧？ | HSK mock papers |
| `exams/hsk3-full-2_L3_6.mp4` | Nostos | 问：说话人在做什么？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s7.mp4` | Yun | 昨天回家以后，我发现手机不在包里。我很着急，找了半天，最后在大衣里找到了。 | HSK mock papers |
| `exams/hsk3-full-2_L3_7.mp4` | Nostos | 问：手机是在哪儿找到的？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s8.mp4` | Zen | 同学们，明天我们去动物园。请大家八点在学校门口见，别迟到，记得带点儿水。 | HSK mock papers |
| `exams/hsk3-full-2_L3_8.mp4` | Nostos | 问：明天同学们要去哪儿玩儿？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s9.mp4` | Yun | 我家附近新开了一个超市，东西很多，也很便宜，现在我下班以后常常去那儿买菜。 | HSK mock papers |
| `exams/hsk3-full-2_L3_9.mp4` | Nostos | 问：关于那个超市，可以知道什么？ | HSK mock papers |
| `exams/hsk3-full-2_L3_s10.mp4` | Zen | 学习一种语言，只看书上的词是不行的，还要多听多说，不要怕说错。 | HSK mock papers |
| `exams/hsk3-full-2_L3_10.mp4` | Nostos | 问：说话人认为怎么学好语言？ | HSK mock papers |
| `exams/hsk3-mini-1_L1_1.mp4` | Zen + Yun | 男：最近你是不是瘦了？女：我看看。啊，瘦了两公斤！ | HSK mock papers |
| `exams/hsk3-mini-1_L1_2.mp4` | Yun + Zen | 女：这么多箱子，怎么拿上去？男：别担心，我们坐电梯。 | HSK mock papers |
| `exams/hsk3-mini-1_L1_3.mp4` | Zen + Yun | 男：这个词是什么意思？女：等一下，我查一下词典。 | HSK mock papers |
| `exams/hsk3-mini-1_L2_s1.mp4` | Zen + Yun | 男：电影都开始十分钟了，你怎么才来？女：对不起，我把时间记错了。 | HSK mock papers |
| `exams/hsk3-mini-1_L2_1.mp4` | Nostos | 问：女的为什么来晚了？ | HSK mock papers |
| `exams/hsk3-mini-1_L2_s2.mp4` | Yun + Zen | 女：周末我们去爬山吧？男：我腿还有点儿疼，还是去看电影吧。 | HSK mock papers |
| `exams/hsk3-mini-1_L2_2.mp4` | Nostos | 问：男的为什么不想爬山？ | HSK mock papers |
| `exams/hsk3-mini-1_L2_s3.mp4` | Zen + Yun | 男：这件衬衫颜色不错，你试试。女：颜色是不错，可是太短了。男：那换一件长一点儿的吧。女：好，我看看那件蓝色的。 | HSK mock papers |
| `exams/hsk3-mini-1_L2_3.mp4` | Nostos | 问：女的觉得衬衫怎么样？ | HSK mock papers |
| `exams/hsk3-mini-1_L3_s1.mp4` | Yun | 我每天晚上都跟邻居聊一会儿天儿。邻居是中国人，他说得很慢，很清楚。三个月以后，我的汉语比以前好多了。 | HSK mock papers |
| `exams/hsk3-mini-1_L3_1.mp4` | Nostos | 问：女的汉语为什么提高了？ | HSK mock papers |
| `exams/hsk3-mini-1_L3_s2.mp4` | Zen | 请注意，借书的同学请带好你们的学生卡。今天下午五点以后不能借书，还书请到一楼。 | HSK mock papers |
| `exams/hsk3-mini-1_L3_2.mp4` | Nostos | 问：说话人最可能在哪儿工作？ | HSK mock papers |

## Sentences of Build the sentence

`python scripts/audio_sentences.py TAKES --plan` says what recording the game's sentences that have no recording would spend; `--limit CREDITS` in its place records them. Each is `games/<id>.mp4`, and `games/manifest.json` says what each one says, so there is no table here. **Yun**, ElevenLabs `eleven_v4`, default voice settings, the text as written with no tag and not slowed, as the word cards' examples are (about 310 Chinese characters a minute). `scripts/sentences/README.md` says more.

**Credits.** ElevenLabs takes about 0.43 credit for each character sent with `eleven_v4` (3 for 7 characters). Both recording commands say the characters and an estimate, and count what each answer says it cost (`character-cost`).

## Listening clips recorded from drafts

`python scripts/audio_clips.py TAKES --plan` says what recording the drafts of `data/drafts/listening/` would spend; `--limit CREDITS` in its place records them, joins and measures them and releases each clip whose lines the models hear as written. Its recordings are in `listening/` (`<clip>.mp4` the whole clip, `_l<line>` a line, `_q<n>` a spoken question), and `listening/manifest.json` says what each one says, so there is no table here. **Yun** reads A, **Zen** B, **Nostos** 问; ElevenLabs `eleven_v4`, default voice settings; at HSK 1 `[slowly] ` is sent before each line and question. The voices read fast, so a take is slowed when it is trimmed, its pitch kept (ffmpeg's `atempo`), to at most 200 Chinese characters a minute at HSK 1, 230 at HSK 2 and 260 at HSK 3 (none above), counted from the first to the last sound, and never below 0.75 of its own speed. The takes are kept as they came, so another target is built from them again and spends nothing; `--rebuild [CLIP ...]` in place of `--limit` does that for released clips, keeping ids and texts; a rebuild that was killed leaves new sound beside old times until `--rebuild` runs again for that clip. The joined clip is heard line by line, each line in its own slot. The `speed` setting of ElevenLabs does nothing on `eleven_v4`: one clip recorded with 0.8 and without it came out the same length line for line. A line starts 0.3 s into its slot of whole seconds, with the pause of `docs/listening.md` §7.2 after it. A clip is released only when its recordings are heard as written, or their takes were picked by hand; one run at a time. The script says how takes are kept, retaken and picked.
