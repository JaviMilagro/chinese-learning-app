// @unit LISTENING_CLIPS
// Canonical Listening clip catalogue for HSK 1–3 (docs/listening.md §4.2, §6).
// Every clip is recorded (ElevenLabs: speaker A = Yun, B and N = Zen; assets/audio/README.md). Line startSec/endSec
// are each line's slot in the full recording, measured from the recording.
var LISTENING_CLIPS = {
  'hsk1-rest': {
    id: 'hsk1-rest',
    level: 1,
    type: 'dialogue',
    typeLabel: 'Dialogue',
    titleEn: 'At the restaurant',
    titleZh: '在饭店',
    titlePinyin: 'zài fàndiàn',
    status: 'Recommended',
    featured: true,
    missed: false,
    audio: {
      full: '/_blob/660f12ad96daf6d3e6af33e9bf7c80db',
      lines: {
        1: '/_blob/a9b043e0b37d9ad8397e49645fd0e508',
        2: '/_blob/7100328410e05f54219fd730222a052c',
        3: '/_blob/b7b698fb6047e83dac69d2f62609be8a',
        4: '/_blob/01ace485e3a1e66574624eea97a4504d'
      }
    },
    lines: [
      { id: 1, speaker: 'A', startSec: 0, endSec: 3, bars: [14, 28, 34, 18], zh: '你好！你想吃什么？', py: 'Nǐ hǎo! Nǐ xiǎng chī shénme?', en: 'Hello! What would you like to eat?' },
      { id: 2, speaker: 'B', startSec: 3, endSec: 6, bars: [18, 32, 26, 16], zh: '我要饺子和米饭。', py: 'Wǒ yào jiǎozi hé mǐfàn.', en: "I'd like dumplings and rice." },
      { id: 3, speaker: 'A', startSec: 6, endSec: 9, bars: [16, 30, 24, 14], zh: '好的。你想喝茶吗？', py: 'Hǎo de. Nǐ xiǎng hē chá ma?', en: 'Sure. Would you like some tea?' },
      { id: 4, speaker: 'B', startSec: 9, endSec: 13, bars: [20, 36, 28, 18], zh: '不喝茶，我要一杯水。谢谢！', py: 'Bù hē chá, wǒ yào yì bēi shuǐ. Xièxie!', en: "No tea, I'd like a glass of water. Thank you!" }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · FOOD',
        promptPractice: '问：男的想吃什么？',
        promptPracticePy: 'Wèn: Nán de xiǎng chī shénme?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['面包', '饺子和米饭', '面条儿'],
        optionPinyin: ['miànbāo', 'jiǎozi hé mǐfàn', 'miàntiáor'],
        evidenceLineIds: [2],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G1-005', 'G1-023'],
        grammarSummary: '要……和…… (yào … hé …)',
        explanation: 'he orders dumplings and rice ("I\'d like dumplings and rice").'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · DRINK',
        promptPractice: '问：男的要喝什么？',
        promptPracticePy: 'Wèn: Nán de yào hē shénme?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 2,
        options: ['茶', '牛奶', '水'],
        optionPinyin: ['chá', 'niúnǎi', 'shuǐ'],
        evidenceLineIds: [4],
        evidenceRange: [4, 9],
        evidenceQuotePy: 'Wǒ yào yì bēi shuǐ.',
        grammarIds: ['G1-013', 'G1-020'],
        grammarSummary: '不 + 动词 (bù + verb) · 一杯 (yì bēi)',
        explanation: 'he says no to tea and asks for a glass of water.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · PLACE',
        promptPractice: '问：他们在哪儿？',
        promptPracticePy: 'Wèn: Tāmen zài nǎr?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 0,
        options: ['饭店', '医院', '学校'],
        optionPinyin: ['fàndiàn', 'yīyuàn', 'xuéxiào'],
        evidenceLineIds: [1, 2],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G1-021'],
        grammarSummary: '在 + 地方 (zài + place)',
        explanation: 'they are ordering food and drinks at a restaurant.'
      }
    ]
  },
  'hsk1-weather': {
    id: 'hsk1-weather',
    level: 1,
    type: 'phrases',
    typeLabel: 'Phrases',
    titleEn: 'Weather today',
    titleZh: '今天的天气',
    titlePinyin: 'jīntiān de tiānqì',
    status: 'Unplayed',
    featured: false,
    missed: false,
    audio: {
      full: '/_blob/f4d9a5b858125c384128b022e0b476cf',
      lines: {
        1: '/_blob/3181776da1d3891e41e7e71225570f17',
        2: '/_blob/8e3f7270d81a8da58be117d464d313cc',
        3: '/_blob/675543ee7a486798bc08d4d722598753'
      }
    },
    lines: [
      { id: 1, speaker: 'A', startSec: 0, endSec: 4, bars: [16, 30, 36, 20], zh: '今天上午不下雨，天气很好。', py: 'Jīntiān shàngwǔ bú xià yǔ, tiānqì hěn hǎo.', en: "It isn't raining this morning; the weather is very nice." },
      { id: 2, speaker: 'A', startSec: 4, endSec: 8, bars: [20, 34, 28, 16], zh: '中午有点儿热，我想喝冷水。', py: 'Zhōngwǔ yǒudiǎnr rè, wǒ xiǎng hē lěng shuǐ.', en: "At noon it's a little hot, so I want to drink cold water." },
      { id: 3, speaker: 'A', startSec: 8, endSec: 12, bars: [18, 32, 26, 18], zh: '明天会下雨，也会有点儿冷。', py: 'Míngtiān huì xià yǔ, yě huì yǒudiǎnr lěng.', en: 'Tomorrow it will rain, and it will also be a little cold.' }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · MORNING',
        promptPractice: '问：今天上午天气怎么样？',
        promptPracticePy: 'Wèn: Jīntiān shàngwǔ tiānqì zěnmeyàng?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['下雨', '很好', '很冷'],
        optionPinyin: ['xià yǔ', 'hěn hǎo', 'hěn lěng'],
        evidenceLineIds: [1],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G1-020', 'G1-015'],
        grammarSummary: '很 + 形容词 (hěn + adj.)',
        explanation: 'it is not raining this morning and the weather is very nice.'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · NOON',
        promptPractice: '问：中午天气怎么样？',
        promptPracticePy: 'Wèn: Zhōngwǔ tiānqì zěnmeyàng?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 0,
        options: ['有点儿热', '有点儿冷', '太冷了'],
        optionPinyin: ['yǒudiǎnr rè', 'yǒudiǎnr lěng', 'tài lěng le'],
        evidenceLineIds: [2],
        evidenceRange: [0, 6],
        evidenceQuotePy: 'Zhōngwǔ yǒudiǎnr rè.',
        grammarIds: ['G1-015'],
        grammarSummary: '有点儿 + 形容词 (yǒudiǎnr + adj.)',
        explanation: 'at noon it is a little hot, which is why she wants cold water.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · TOMORROW',
        promptPractice: '问：明天天气怎么样？',
        promptPracticePy: 'Wèn: Míngtiān tiānqì zěnmeyàng?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 2,
        options: ['很热', '不下雨', '会下雨，有点儿冷'],
        optionPinyin: ['hěn rè', 'bú xià yǔ', 'huì xià yǔ, yǒudiǎnr lěng'],
        evidenceLineIds: [3],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G1-004', 'G1-019'],
        grammarSummary: '会……，也会…… (huì …, yě huì …)',
        explanation: 'tomorrow it will rain and also be a little cold.'
      }
    ]
  },
  'hsk1-fruit': {
    id: 'hsk1-fruit',
    level: 1,
    type: 'phrases',
    typeLabel: 'Spoken Q&A',
    titleEn: 'Buying fruit',
    titleZh: '买水果',
    titlePinyin: 'mǎi shuǐguǒ',
    status: 'Unplayed',
    featured: false,
    missed: false,
    audio: {
      full: '/_blob/b7fede433d86df31bd439c2b6333df5d',
      lines: {
        1: '/_blob/df8840215906ff6f13c7b24199d70676',
        2: '/_blob/ba84944daaf5e21c11458db308764651',
        3: '/_blob/a2e7081bd5ac0b16b810c2b41ed54223',
        4: '/_blob/823563df3dc0cc8e4e2d71f85c434a9c'
      }
    },
    lines: [
      { id: 1, speaker: 'A', startSec: 0, endSec: 3, bars: [16, 30, 26, 18], zh: '请问，这个苹果多少钱？', py: 'Qǐngwèn, zhège píngguǒ duōshao qián?', en: 'Excuse me, how much are these apples?' },
      { id: 2, speaker: 'B', startSec: 3, endSec: 7, bars: [22, 38, 30, 18], zh: '不贵，三块钱一个，非常好吃。', py: 'Bú guì, sān kuài qián yí gè, fēicháng hǎochī.', en: 'Not expensive—three yuan each, and very tasty.' },
      { id: 3, speaker: 'A', startSec: 7, endSec: 10, bars: [18, 34, 28, 16], zh: '太好了！我要五个苹果。', py: 'Tài hǎo le! Wǒ yào wǔ gè píngguǒ.', en: "Great! I'll take five apples." },
      { id: 4, speaker: 'B', startSec: 10, endSec: 13, bars: [20, 32, 26, 14], zh: '五个十五块钱。给您水果！', py: 'Wǔ gè shíwǔ kuài qián. Gěi nín shuǐguǒ!', en: 'Five is fifteen yuan. Here is your fruit!' }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · PRICE',
        promptPractice: '问：一个苹果多少钱？',
        promptPracticePy: 'Wèn: Yí gè píngguǒ duōshao qián?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 0,
        options: ['三块钱', '五块钱', '十五块钱'],
        optionPinyin: ['sān kuài qián', 'wǔ kuài qián', 'shíwǔ kuài qián'],
        evidenceLineIds: [2],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G1-008', 'G1-067'],
        grammarSummary: '多少钱 (duōshao qián) · 块 (kuài)',
        explanation: 'the shopkeeper says each apple costs three yuan.'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · QUANTITY',
        promptPractice: '问：女的要买几个苹果？',
        promptPracticePy: 'Wèn: Nǚ de yào mǎi jǐ gè píngguǒ?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['三个', '五个', '十个'],
        optionPinyin: ['sān gè', 'wǔ gè', 'shí gè'],
        evidenceLineIds: [3],
        evidenceRange: [4, 10],
        evidenceQuotePy: 'Wǒ yào wǔ gè píngguǒ.',
        grammarIds: ['G1-011', 'G1-012'],
        grammarSummary: '数词 + 个 + 名词 (number + gè + noun)',
        explanation: 'she asks to buy five apples.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · TOTAL',
        promptPractice: '问：五个苹果多少钱？',
        promptPracticePy: 'Wèn: Wǔ gè píngguǒ duōshao qián?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 2,
        options: ['十块钱', '十二块钱', '十五块钱'],
        optionPinyin: ['shí kuài qián', "shí'èr kuài qián", 'shíwǔ kuài qián'],
        evidenceLineIds: [4],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G1-067'],
        grammarSummary: '钱数表示法 (expressing prices)',
        explanation: 'five apples at three yuan each come to fifteen yuan.'
      }
    ]
  },
  'hsk2-subway': {
    id: 'hsk2-subway',
    level: 2,
    type: 'dialogue',
    typeLabel: 'Dialogue',
    titleEn: 'Taking the subway',
    titleZh: '坐地铁',
    titlePinyin: 'zuò dìtiě',
    status: 'Recommended',
    featured: true,
    missed: false,
    audio: {
      full: '/_blob/d1819a71001c844b981b1e8b303d6d44',
      lines: {
        1: '/_blob/dda29075405c95bf00b5e669a827385e',
        2: '/_blob/3b804df4a44844e7fbeae9a887fdd302',
        3: '/_blob/b5e6661278c1eff769894b616ad39217',
        4: '/_blob/27bcaf324cd33529d50f49172b70030b'
      }
    },
    lines: [
      { id: 1, speaker: 'A', startSec: 0, endSec: 5, bars: [16, 32, 38, 22], zh: '我们今天怎么去商场？坐公交车还是坐地铁？', py: 'Wǒmen jīntiān zěnme qù shāngchǎng? Zuò gōngjiāochē háishi zuò dìtiě?', en: 'How should we get to the mall today? Take the bus or the subway?' },
      { id: 2, speaker: 'B', startSec: 5, endSec: 10, bars: [20, 36, 30, 18], zh: '坐地铁吧。坐地铁比坐公交车快，也不远。', py: 'Zuò dìtiě ba. Zuò dìtiě bǐ zuò gōngjiāochē kuài, yě bù yuǎn.', en: "Let's take the subway. The subway is faster than the bus, and it's not far either." },
      { id: 3, speaker: 'A', startSec: 10, endSec: 14, bars: [18, 30, 26, 16], zh: '地铁站离这里近吗？要走几分钟？', py: 'Dìtiězhàn lí zhèlǐ jìn ma? Yào zǒu jǐ fēnzhōng?', en: "Is the subway station close to here? How many minutes' walk is it?" },
      { id: 4, speaker: 'B', startSec: 14, endSec: 19, bars: [22, 38, 32, 18], zh: '很近，从门口走路五分钟就到了。我们现在出门吧！', py: 'Hěn jìn, cóng ménkǒu zǒulù wǔ fēnzhōng jiù dào le. Wǒmen xiànzài chūmén ba!', en: "Very close—it's only a five-minute walk from the entrance. Let's head out now!" }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · DESTINATION',
        promptPractice: '问：他们今天要去哪儿？',
        promptPracticePy: 'Wèn: Tāmen jīntiān yào qù nǎr?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['机场', '商场', '饭馆'],
        optionPinyin: ['jīchǎng', 'shāngchǎng', 'fànguǎn'],
        evidenceLineIds: [1],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G2-056'],
        grammarSummary: '……还是…… (… háishi …)',
        explanation: 'she asks how they should get to the shopping mall today.'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · REASON',
        promptPractice: '问：男的为什么想坐地铁？',
        promptPracticePy: 'Wèn: Nán de wèi shénme xiǎng zuò dìtiě?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 0,
        options: ['比公交车快', '很便宜', '没有公交车'],
        optionPinyin: ['bǐ gōngjiāochē kuài', 'hěn piányi', 'méiyǒu gōngjiāochē'],
        evidenceLineIds: [2],
        evidenceRange: [5, 14],
        evidenceQuotePy: 'Zuò dìtiě bǐ zuò gōngjiāochē kuài.',
        grammarIds: ['G2-061'],
        grammarSummary: 'A比B + 形容词 (A bǐ B + adj.)',
        explanation: 'he says taking the subway is faster than taking the bus.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · TIME',
        promptPractice: '问：从门口走路到地铁站要几分钟？',
        promptPracticePy: 'Wèn: Cóng ménkǒu zǒulù dào dìtiězhàn yào jǐ fēnzhōng?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 0,
        options: ['五分钟', '十分钟', '十五分钟'],
        optionPinyin: ['wǔ fēnzhōng', 'shí fēnzhōng', 'shíwǔ fēnzhōng'],
        evidenceLineIds: [4],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G2-021', 'G2-019'],
        grammarSummary: '从……就…… (cóng … jiù …)',
        explanation: 'it takes just five minutes on foot from the entrance.'
      }
    ]
  },
  'hsk2-way': {
    id: 'hsk2-way',
    level: 2,
    type: 'dialogue',
    typeLabel: 'Dialogue',
    titleEn: 'Asking for directions',
    titleZh: '问路',
    titlePinyin: 'wèn lù',
    status: 'Unplayed',
    featured: false,
    missed: false,
    audio: {
      full: '/_blob/c479ba14ec54e57ac42824ddd9e3dfa7',
      lines: {
        1: '/_blob/3c0ec80e46ff3db71c98c628927b95bc',
        2: '/_blob/499f74f2d846850f9ea6a8e2d313dd48',
        3: '/_blob/a7ed9e51a5b54f3f75c62b73881a79c4',
        4: '/_blob/14558bf72aad3d02be7a8667175928f5'
      }
    },
    lines: [
      { id: 1, speaker: 'A', startSec: 0, endSec: 4, bars: [16, 30, 34, 18], zh: '不好意思，请问这儿旁边有药店吗？', py: 'Bù hǎoyìsi, qǐngwèn zhèr pángbiān yǒu yàodiàn ma?', en: 'Excuse me, is there a pharmacy near here?' },
      { id: 2, speaker: 'B', startSec: 4, endSec: 9, bars: [22, 38, 30, 18], zh: '有。你从这条路往前走，到前面再往左走。', py: 'Yǒu. Nǐ cóng zhè tiáo lù wǎng qián zǒu, dào qiánmiàn zài wǎng zuǒ zǒu.', en: 'Yes. Go straight ahead down this street, and when you reach the front, turn left.' },
      { id: 3, speaker: 'A', startSec: 9, endSec: 12, bars: [16, 28, 24, 14], zh: '药店在左边还是右边？', py: 'Yàodiàn zài zuǒbian háishi yòubian?', en: 'Is the pharmacy on the left or on the right?' },
      { id: 4, speaker: 'B', startSec: 12, endSec: 16, bars: [18, 34, 28, 16], zh: '在右边，就在一个饭馆后面，很好找。', py: 'Zài yòubian, jiù zài yí gè fànguǎn hòumiàn, hěn hǎo zhǎo.', en: "On the right, right behind a restaurant—it's very easy to find." }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · PLACE',
        promptPractice: '问：女的想去哪儿？',
        promptPracticePy: 'Wèn: Nǚ de xiǎng qù nǎr?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['书店', '药店', '酒店'],
        optionPinyin: ['shūdiàn', 'yàodiàn', 'jiǔdiàn'],
        evidenceLineIds: [1],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G1-055'],
        grammarSummary: '旁边有…… (pángbiān yǒu …)',
        explanation: 'she asks if there is a pharmacy nearby.'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · ROUTE',
        promptPractice: '问：男的让她到前面往哪边走？',
        promptPracticePy: 'Wèn: Nán de ràng tā dào qiánmiàn wǎng nǎ biān zǒu?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 0,
        options: ['往左走', '往右走', '往回走'],
        optionPinyin: ['wǎng zuǒ zǒu', 'wǎng yòu zǒu', 'wǎng huí zǒu'],
        evidenceLineIds: [2],
        evidenceRange: [11, 18],
        evidenceQuotePy: 'Dào qiánmiàn zài wǎng zuǒ zǒu.',
        grammarIds: ['G2-022', 'G2-002'],
        grammarSummary: '往 + 方向 + 走 (wǎng + direction + zǒu)',
        explanation: 'he tells her to walk forward and then turn left.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · LOCATION',
        promptPractice: '问：药店在哪儿？',
        promptPracticePy: 'Wèn: Yàodiàn zài nǎr?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['饭馆前面', '饭馆后面', '左边'],
        optionPinyin: ['fànguǎn qiánmiàn', 'fànguǎn hòumiàn', 'zuǒbian'],
        evidenceLineIds: [4],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G1-003', 'G2-001'],
        grammarSummary: '在……后面 (zài … hòumiàn)',
        explanation: 'the pharmacy is on the right, right behind a restaurant.'
      }
    ]
  },
  'hsk2-trip': {
    id: 'hsk2-trip',
    level: 2,
    type: 'monologue',
    typeLabel: 'Monologue',
    titleEn: 'A trip by plane',
    titleZh: '坐飞机去旅游',
    titlePinyin: 'zuò fēijī qù lǚyóu',
    status: 'Unplayed',
    featured: false,
    missed: false,
    audio: {
      full: '/_blob/249a19ce6cf062c6af184afe8208af35',
      lines: {
        1: '/_blob/75a398aebf54d2c28f9e9bad94708a10',
        2: '/_blob/4636bd31862f3f0af77f61dc7f686ec6',
        3: '/_blob/50e93d29990139de2a49b27f88cd3786',
        4: '/_blob/704d0374a23350e490c8ca24eb35b692'
      }
    },
    lines: [
      { id: 1, speaker: 'N', startSec: 0, endSec: 4, bars: [18, 34, 38, 22], zh: '我下个月要跟朋友一起坐飞机出国旅游。', py: 'Wǒ xià gè yuè yào gēn péngyou yìqǐ zuò fēijī chūguó lǚyóu.', en: "Next month I'm going to fly abroad to travel with a friend." },
      { id: 2, speaker: 'N', startSec: 4, endSec: 9, bars: [20, 32, 28, 16], zh: '机票和酒店都已经准备好了，我真高兴！', py: 'Jīpiào hé jiǔdiàn dōu yǐjīng zhǔnbèi hǎo le, wǒ zhēn gāoxìng!', en: "The plane tickets and hotel are both already arranged—I'm so happy!" },
      { id: 3, speaker: 'N', startSec: 9, endSec: 14, bars: [22, 38, 32, 20], zh: '因为飞机早上八点飞，所以我们六点就去机场。', py: 'Yīnwèi fēijī zǎoshang bā diǎn fēi, suǒyǐ wǒmen liù diǎn jiù qù jīchǎng.', en: "Because the plane leaves at eight in the morning, we're going to the airport at six." },
      { id: 4, speaker: 'N', startSec: 14, endSec: 18, bars: [16, 30, 26, 16], zh: '希望那几天天气不错，我们都玩得很高兴。', py: 'Xīwàng nà jǐ tiān tiānqì búcuò, wǒmen dōu wán de hěn gāoxìng.', en: 'I hope the weather is nice those days and we all have a great time.' }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · COMPANION',
        promptPractice: '问：他下个月要跟谁一起去旅游？',
        promptPracticePy: 'Wèn: Tā xià gè yuè yào gēn shéi yìqǐ qù lǚyóu?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['家人', '朋友', '同学'],
        optionPinyin: ['jiārén', 'péngyou', 'tóngxué'],
        evidenceLineIds: [1],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G2-026', 'G2-015'],
        grammarSummary: '跟……一起 (gēn … yìqǐ)',
        explanation: 'he says he is flying abroad to travel with a friend next month.'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · REASON',
        promptPractice: '问：他们为什么六点就去机场？',
        promptPracticePy: 'Wèn: Tāmen wèi shénme liù diǎn jiù qù jīchǎng?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['机场很远', '飞机早上八点飞', '还没有买机票'],
        optionPinyin: ['jīchǎng hěn yuǎn', 'fēijī zǎoshang bā diǎn fēi', 'hái méiyǒu mǎi jīpiào'],
        evidenceLineIds: [3],
        evidenceRange: [0, 9],
        evidenceQuotePy: 'Yīnwèi fēijī zǎoshang bā diǎn fēi.',
        grammarIds: ['G2-070'],
        grammarSummary: '因为……，所以…… (yīnwèi …, suǒyǐ …)',
        explanation: 'they head to the airport at six because the flight leaves at eight in the morning.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · DETAIL',
        promptPractice: '问：什么已经准备好了？',
        promptPracticePy: 'Wèn: Shénme yǐjīng zhǔnbèi hǎo le?',
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 2,
        options: ['衣服和书包', '门票和药', '机票和酒店'],
        optionPinyin: ['yīfu hé shūbāo', 'ménpiào hé yào', 'jīpiào hé jiǔdiàn'],
        evidenceLineIds: [2],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G2-016', 'G2-048'],
        grammarSummary: '已经……好了 (yǐjīng … hǎo le)',
        explanation: 'both the plane tickets and the hotel are already arranged.'
      }
    ]
  },
  'hsk3-dialogue-cafe': {
    id: 'hsk3-dialogue-cafe',
    level: 3,
    type: 'dialogue',
    typeLabel: 'Dialogue',
    titleEn: 'At the coffee shop',
    titleZh: '在咖啡店',
    titlePinyin: 'zài kāfēidiàn',
    status: '2 / 3 · Review',
    featured: true,
    missed: true,
    audio: {
      full: '/_blob/f4f315df76501dfadf4c33a65c8b70e4',
      lines: {
        1: '/_blob/9a7dd35376058bd57fe723fad1faa1eb',
        2: '/_blob/5f9f834cf6d620be4bd52a13c9cda56e',
        3: '/_blob/48e62ea9cbbff7f5da4d5ac746ce686f',
        4: '/_blob/224a4996074804fc0ce2549a7a5e2060',
        5: '/_blob/9b13b3200468cd17b72dba0b39911718',
        6: '/_blob/dc9aaea9ba44edf8d89dd609b2a9618b'
      }
    },
    lines: [
      { id: 1, speaker: 'A', startSec: 0, endSec: 7, bars: [14, 28, 38, 22], zh: '这里不但很安静，而且环境特别干净，我们坐在这儿吧。', py: 'Zhèlǐ búdàn hěn ānjìng, érqiě huánjìng tèbié gānjìng, wǒmen zuò zài zhèr ba.', en: "Not only is it very quiet here, the atmosphere is really clean too—let's sit here." },
      { id: 2, speaker: 'B', startSec: 7, endSec: 14, bars: [18, 32, 24, 16], zh: '好啊。你先看看菜单，想喝咖啡还是喝茶？', py: 'Hǎo a. Nǐ xiān kànkan càidān, xiǎng hē kāfēi háishi hē chá?', en: 'Sure. Take a look at the menu first—do you want coffee or tea?' },
      { id: 3, speaker: 'A', startSec: 14, endSec: 21, bars: [22, 40, 34, 20], zh: '我点一杯绿茶吧。下午喝咖啡的话，我晚上就睡不好。', py: 'Wǒ diǎn yì bēi lǜchá ba. Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang jiù shuì bu hǎo.', en: "I'll order a cup of green tea. If I drink coffee in the afternoon, I can't sleep well at night." },
      { id: 4, speaker: 'B', startSec: 21, endSec: 28, bars: [16, 36, 28, 18], zh: '我跟你一样，也喝绿茶。再来两块蛋糕，怎么样？', py: 'Wǒ gēn nǐ yíyàng, yě hē lǜchá. Zài lái liǎng kuài dàngāo, zěnmeyàng?', en: "Same as you, I'll have green tea too. Let's also get two pieces of cake—how does that sound?" },
      { id: 5, speaker: 'A', startSec: 28, endSec: 35, bars: [24, 38, 30, 16], zh: '太好了！喝完茶以后，你今天下午还有别的打算吗？', py: 'Tài hǎo le! Hē wán chá yǐhòu, nǐ jīntiān xiàwǔ hái yǒu biéde dǎsuàn ma?', en: 'Great! After we finish our tea, do you have any other plans this afternoon?' },
      { id: 6, speaker: 'B', startSec: 35, endSec: 42, bars: [20, 34, 26, 14], zh: '我们先去旁边的书店看看新书，然后一起去吃晚饭吧。', py: 'Wǒmen xiān qù pángbiān de shūdiàn kànkan xīn shū, ránhòu yìqǐ qù chī wǎnfàn ba.', en: "Let's first go to the bookstore next door to look at new books, and then go get dinner together." }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · DETAIL',
        promptPractice: '问：他们最后决定喝什么？',
        promptPracticePy: null,
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['咖啡', '绿茶', '牛奶'],
        optionPinyin: null,
        evidenceLineIds: [3, 4],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G3-074'],
        grammarSummary: 'A跟B一样 (A gēn B yíyàng)',
        explanation: 'both speakers order green tea ("Same as you, I\'ll have green tea too").'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · REASON',
        promptPractice: '问：女的为什么不喝咖啡？',
        promptPracticePy: null,
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['这里没有咖啡', '下午喝了晚上睡不好', '咖啡太贵了'],
        optionPinyin: null,
        evidenceLineIds: [3],
        evidenceRange: [8, 23],
        evidenceQuotePy: 'Xiàwǔ hē kāfēi dehuà, wǒ wǎnshang jiù shuì bu hǎo.',
        grammarIds: ['G3-090', 'G3-061'],
        grammarSummary: '……的话，就…… (… dehuà, jiù …) · 睡不好 (shuì bu hǎo)',
        explanation: 'if she drinks coffee in the afternoon, she cannot sleep well at night.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: false,
        tag: 'QUESTION 3 · NEXT PLAN',
        promptPractice: 'What do they plan to do after finishing their tea?',
        promptPracticePy: null,
        promptExam: 'What do they plan to do after finishing their tea?',
        hintPractice: 'Listen for the sequence in the final line (先……，然后…… · xiān …, ránhòu …).',
        hintExam: 'Listen to the final turn.',
        correct: 1,
        options: [
          'Go back to the office',
          'Visit the bookstore next door, then have dinner together',
          'Take the subway home',
          'Go for a walk in the park'
        ],
        optionPinyin: null,
        evidenceLineIds: [6],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G3-082'],
        grammarSummary: '先……，然后…… (xiān …, ránhòu …)',
        explanation: 'first visit the bookstore next door, then have dinner together.'
      }
    ]
  },
  'hsk3-dialogue-office': {
    id: 'hsk3-dialogue-office',
    level: 3,
    type: 'dialogue',
    typeLabel: 'Dialogue',
    titleEn: 'At the office',
    titleZh: '在办公室',
    titlePinyin: 'zài bàngōngshì',
    status: 'Unplayed',
    featured: false,
    missed: false,
    audio: {
      full: '/_blob/f131a98e2cbf8b3e759364845f327323',
      lines: {
        1: '/_blob/297c02ed64ea2bb73c1e52521a9103c7',
        2: '/_blob/51e971c0429be9096a7a3eb2b747e876',
        3: '/_blob/d9d3acae409052991f2b87c86046b051',
        4: '/_blob/5de8979df325e761a770f8ab328a5781',
        5: '/_blob/c7759aeba3692bfb87b8e0eabda2d574',
        6: '/_blob/a6acdcc4c999e5373d564fc90e701298'
      }
    },
    lines: [
      { id: 1, speaker: 'A', startSec: 0, endSec: 5, bars: [16, 30, 36, 20], zh: '你刚才看见我的雨伞了吗？我到处找都找不到。', py: 'Nǐ gāngcái kànjiàn wǒ de yǔsǎn le ma? Wǒ dàochù zhǎo dōu zhǎo bu dào.', en: "Did you see my umbrella just now? I've looked everywhere and can't find it." },
      { id: 2, speaker: 'B', startSec: 5, endSec: 11, bars: [20, 36, 28, 18], zh: '是不是忘在会议室里了？上午开会的时候，你带着伞进去的。', py: 'Shì bu shì wàng zài huìyìshì lǐ le? Shàngwǔ kāihuì de shíhou, nǐ dài zhe sǎn jìnqù de.', en: 'Could you have left it in the meeting room? You carried it in during the morning meeting.' },
      { id: 3, speaker: 'A', startSec: 11, endSec: 17, bars: [18, 34, 30, 16], zh: '对！我把伞放在桌子旁边了，开完会就忘记拿了。', py: 'Duì! Wǒ bǎ sǎn fàng zài zhuōzi pángbiān le, kāi wán huì jiù wàngjì ná le.', en: 'Right! I put the umbrella next to the table and forgot to grab it after the meeting.' },
      { id: 4, speaker: 'B', startSec: 17, endSec: 22, bars: [22, 38, 32, 18], zh: '外面已经开始刮风了，下午可能会下大雨，你快去拿吧。', py: 'Wàimiàn yǐjīng kāishǐ guā fēng le, xiàwǔ kěnéng huì xià dàyǔ, nǐ kuài qù ná ba.', en: "It's already starting to get windy outside and it might rain heavily this afternoon—go grab it quickly." },
      { id: 5, speaker: 'A', startSec: 22, endSec: 27, bars: [18, 32, 26, 16], zh: '谢谢你告诉我！明天去上海的高铁票你买好了吗？', py: 'Xièxie nǐ gàosu wǒ! Míngtiān qù Shànghǎi de gāotiě piào nǐ mǎi hǎo le ma?', en: 'Thanks for telling me! Have you bought the high-speed rail tickets to Shanghai for tomorrow?' },
      { id: 6, speaker: 'B', startSec: 27, endSec: 34, bars: [24, 40, 34, 20], zh: '早就买好了，手机上就能看。坐高铁虽然比坐飞机慢一点儿，可是更方便。', py: 'Zǎo jiù mǎi hǎo le, shǒujī shàng jiù néng kàn. Zuò gāotiě suīrán bǐ zuò fēijī màn yìdiǎnr, kěshì gèng fāngbiàn.', en: "Bought them ages ago—you can view them right on your phone. High-speed rail is a bit slower than flying, yet it's more convenient." }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · DETAIL',
        promptPractice: '问：女的在找什么？',
        promptPracticePy: null,
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['手机', '雨伞', '高铁票'],
        optionPinyin: null,
        evidenceLineIds: [1],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G3-061'],
        grammarSummary: '找不到 (zhǎo bu dào)',
        explanation: 'she asks whether he saw her umbrella because she cannot find it anywhere.'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · LOCATION',
        promptPractice: '问：她把东西忘在哪里了？',
        promptPracticePy: null,
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 0,
        options: ['会议室里', '桌子上面', '车站旁边'],
        optionPinyin: null,
        evidenceLineIds: [2],
        evidenceRange: [3, 10],
        evidenceQuotePy: 'Wàng zài huìyìshì lǐ le.',
        grammarIds: ['G3-067'],
        grammarSummary: '把……放在…… (bǎ … fàng zài …)',
        explanation: 'she left her umbrella next to the table in the meeting room.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · OPINION',
        promptPractice: '问：男的觉得坐高铁怎么样？',
        promptPracticePy: null,
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['比坐飞机快', '更方便', '票很难买'],
        optionPinyin: null,
        evidenceLineIds: [6],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G3-088', 'G3-073'],
        grammarSummary: '虽然……，可是…… (suīrán …, kěshì …) · 比……更…… (bǐ … gèng …)',
        explanation: 'he thinks high-speed rail is a bit slower than flying, yet more convenient.'
      }
    ]
  },
  'hsk3-monologue-train': {
    id: 'hsk3-monologue-train',
    level: 3,
    type: 'monologue',
    typeLabel: 'Monologue',
    titleEn: 'The train to Shanghai',
    titleZh: '去上海的火车',
    titlePinyin: 'qù Shànghǎi de huǒchē',
    status: 'Unplayed',
    featured: false,
    missed: false,
    audio: {
      full: '/_blob/f1256f00fedc2924e1cf7b2a9dab6acd',
      lines: {
        1: '/_blob/9c9e195df0197508bb35ced6de73e22e',
        2: '/_blob/818ee6c63a591276ccb9c55f8ec255c5',
        3: '/_blob/ec3c217725945798aaa3a2d9e50d4a5c',
        4: '/_blob/6e6af3487bd2c2fafca2c5519c7cab1d',
        5: '/_blob/4eb3bbad54fdcb243b83cadea3d1b3e2'
      }
    },
    lines: [
      { id: 1, speaker: 'N', startSec: 0, endSec: 7, bars: [18, 34, 40, 22], zh: '大家好，请注意：今天因为下大雨，去上海的火车要晚二十分钟开。', py: 'Dàjiā hǎo, qǐng zhùyì: jīntiān yīnwèi xià dàyǔ, qù Shànghǎi de huǒchē yào wǎn èrshí fēnzhōng kāi.', en: 'Hello everyone, please pay attention: because of heavy rain today, the train to Shanghai will depart twenty minutes late.' },
      { id: 2, speaker: 'N', startSec: 7, endSec: 12, bars: [20, 36, 28, 16], zh: '这班火车应该十点十分开，现在十点半才开。', py: 'Zhè bān huǒchē yīnggāi shí diǎn shí fēn kāi, xiànzài shí diǎn bàn cái kāi.', en: 'This train was scheduled to depart at 10:10, and will now leave at 10:30.' },
      { id: 3, speaker: 'N', startSec: 12, endSec: 18, bars: [22, 38, 32, 18], zh: '请大家带好自己的行李，先在三号门旁边休息一会儿，不用着急。', py: 'Qǐng dàjiā dài hǎo zìjǐ de xíngli, xiān zài sān hào mén pángbiān xiūxi yíhuìr, búyòng zháojí.', en: "Please keep your luggage with you, rest for a moment next to Gate 3 first, and don't worry." },
      { id: 4, speaker: 'N', startSec: 18, endSec: 24, bars: [16, 32, 26, 16], zh: '如果大家渴了，三号门旁边就有商店，可以买水和饮料。', py: 'Rúguǒ dàjiā kě le, sān hào mén pángbiān jiù yǒu shāngdiàn, kěyǐ mǎi shuǐ hé yǐnliào.', en: 'If anyone is thirsty, there is a shop right next to Gate 3 where you can buy water and drinks.' },
      { id: 5, speaker: 'N', startSec: 24, endSec: 29, bars: [18, 30, 24, 14], zh: '如果还有其他问题，可以去三号门前面问我们。谢谢大家！', py: 'Rúguǒ hái yǒu qítā wèntí, kěyǐ qù sān hào mén qiánmiàn wèn wǒmen. Xièxie dàjiā!', en: 'If you have any other questions, you can come to the front of Gate 3 and ask us. Thank you everyone!' }
    ],
    questions: [
      {
        id: 'q1',
        label: 'Q1',
        isChineseOptions: true,
        tag: 'QUESTION 1 · REASON',
        promptPractice: '问：去上海的火车为什么晚开？',
        promptPracticePy: null,
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 0,
        options: ['今天下大雨', '行李太多了', '车票卖完了'],
        optionPinyin: null,
        evidenceLineIds: [1],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G2-070'],
        grammarSummary: '因为……，……晚二十分钟开 (yīnwèi …, … wǎn èrshí fēnzhōng kāi)',
        explanation: 'the train is delayed twenty minutes because of heavy rain today.'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · TIME',
        promptPractice: '问：火车现在几点开？',
        promptPracticePy: null,
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 2,
        options: ['十点十分', '十点二十分', '十点半'],
        optionPinyin: null,
        evidenceLineIds: [2],
        evidenceRange: [12, 19],
        evidenceQuotePy: 'Xiànzài shí diǎn bàn cái kāi.',
        grammarIds: ['G3-004', 'G3-018'],
        grammarSummary: '应该……，现在……才…… (yīnggāi …, xiànzài … cái …)',
        explanation: 'it was due to depart at 10:10, and now will not leave until 10:30.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · PLACE',
        promptPractice: '问：有问题的话，大家应该去哪儿问？',
        promptPracticePy: null,
        promptExam: 'Listen to the spoken question (问 · wèn: …)',
        hintPractice: null,
        hintExam: 'Question is spoken in the audio',
        correct: 1,
        options: ['商店里面', '三号门前面', '车站外面'],
        optionPinyin: null,
        evidenceLineIds: [5],
        evidenceRange: null,
        evidenceQuotePy: null,
        grammarIds: ['G3-089', 'G3-011'],
        grammarSummary: '如果……，可以…… (rúguǒ …, kěyǐ …) · 其他 (qítā)',
        explanation: 'passengers with other questions can ask staff in front of Gate 3.'
      }
    ]
  }
};

// @unit listeningClipById
function listeningClipById(id) {
  if (id === null) return null;
  if (!Object.prototype.hasOwnProperty.call(LISTENING_CLIPS, id)) {
    throw new Error('Unknown listening clip: ' + id);
  }
  return LISTENING_CLIPS[id];
}

// @unit listeningClipIdFrom
function listeningClipIdFrom(v) {
  return (typeof v === 'string' && Object.prototype.hasOwnProperty.call(LISTENING_CLIPS, v))
    ? v
    : 'hsk3-dialogue-cafe';
}

// @unit listeningClipDurationSec
function listeningClipDurationSec(clip) {
  return clip.lines.length ? clip.lines[clip.lines.length - 1].endSec : 0;
}

// @unit listeningClipsForLevel
function listeningClipsForLevel(level) {
  return Object.keys(LISTENING_CLIPS)
    .map(function (id) { return LISTENING_CLIPS[id]; })
    .filter(function (c) { return c.level === level; });
}

// @unit listeningLevelFrom
// The level picked on the Listening hub (listening.level), valid only if unlocked; else the profile level.
function listeningLevelFrom(v) {
  return typeof v === 'number' && v >= 1 && v <= HIGHEST_UNLOCKED && Math.floor(v) === v ? v : PROFILE_LEVEL;
}
