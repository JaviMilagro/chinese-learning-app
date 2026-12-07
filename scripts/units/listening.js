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
      full: '/_blob/3e768fbc13b3efa2036254364e624de7',
      lines: {
        1: '/_blob/e1f220cba92dcd65c98b25e8adef1ca7',
        2: '/_blob/e4472532b7703b275cef80dd58574b26',
        3: '/_blob/11ecee4ae45348712f8ce59434ac0f76',
        4: '/_blob/437ae4d766db675ffd8ee586a2963a2e'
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
        spoken: { src: '/_blob/28d6d9c4490d5c95b8eee582f9a43a2b', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/2378c80221e5a63839208c71989146ab', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        grammarSummary: '不 + verb (bù + verb) · 一杯 (yì bēi)',
        explanation: 'he says no to tea and asks for a glass of water.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · PLACE',
        promptPractice: '问：他们在哪儿？',
        spoken: { src: '/_blob/913905ae1895a02010b14d0fb0095665', sec: 2 }, // the question as the exam speaks it (exam mode)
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
        grammarSummary: '在 + place (zài + place)',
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
      full: '/_blob/da283a24e35a760afc82bbb905a448e5',
      lines: {
        1: '/_blob/732609cbcb76db85a7d17a1919409b6b',
        2: '/_blob/c78df29c5e41a63817e3fc3608f27d7f',
        3: '/_blob/eb34b9ac02b5af9aef876ff474fef288'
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
        spoken: { src: '/_blob/a26408b86ad6189c8324cf60d43d7c6d', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        grammarSummary: '很 + adjective (hěn + adj.)',
        explanation: 'it is not raining this morning and the weather is very nice.'
      },
      {
        id: 'q2',
        label: 'Q2',
        isChineseOptions: true,
        tag: 'QUESTION 2 · NOON',
        promptPractice: '问：中午天气怎么样？',
        spoken: { src: '/_blob/4de93da0d7ce76bea41ab8b7689c3d08', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        grammarSummary: '有点儿 + adjective (yǒudiǎnr + adj.)',
        explanation: 'at noon it is a little hot, which is why she wants cold water.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · TOMORROW',
        promptPractice: '问：明天天气怎么样？',
        spoken: { src: '/_blob/9522da5c3034ba31b893fd4e9c456876', sec: 3 }, // the question as the exam speaks it (exam mode)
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
      full: '/_blob/6b776202f03523ad64b9e25c3249f413',
      lines: {
        1: '/_blob/fc0a845ca611cc3b9c3078776a0f48d9',
        2: '/_blob/fb919d8c66ea41831d37f54a4671bd72',
        3: '/_blob/c6423bbe4e998c786287ac439f72b94a',
        4: '/_blob/31adec9e0f3cd37e78c90a93843575ce'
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
        spoken: { src: '/_blob/11cfc84f3d6e698a060ff833cf12d0ad', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/8c15d44d846d2711f1470d8a14f76cb4', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        grammarSummary: 'number + 个 + noun (number + gè + noun)',
        explanation: 'she asks to buy five apples.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · TOTAL',
        promptPractice: '问：五个苹果多少钱？',
        spoken: { src: '/_blob/c6a443372b7b05d9c8ce1bffb1daab4a', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        grammarSummary: 'prices: 三块钱 (sān kuài qián)',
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
      full: '/_blob/b6fe41b46283b0aafaa1b8c6495b3c3f',
      lines: {
        1: '/_blob/eca31468d7dc25fd30ef6e19a2a4f45d',
        2: '/_blob/fdac9f455e6f5cc78744bb3b7ff47ed5',
        3: '/_blob/604a868d9d43ca2ef5c7f5333661fe2e',
        4: '/_blob/595315364b7838601499b13f79db8579'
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
        spoken: { src: '/_blob/51e6fd42b6462b8aa617ea61b890c0ce', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/fe79ea7a57d62a8fb1a69a31389d9691', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        grammarSummary: 'A比B + adjective (A bǐ B + adj.)',
        explanation: 'he says taking the subway is faster than taking the bus.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · TIME',
        promptPractice: '问：从门口走路到地铁站要几分钟？',
        spoken: { src: '/_blob/4793dee030f2b1c1ff31e73b1113ffaf', sec: 4 }, // the question as the exam speaks it (exam mode)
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
      full: '/_blob/172d6e68eff5344d20723c0272e62737',
      lines: {
        1: '/_blob/4495bbe6c523688ed5df087cf458e8c4',
        2: '/_blob/a4209148d65e8edaf301fb87c37ed236',
        3: '/_blob/27b1372cc51ea809a7da9eb6e3299e6e',
        4: '/_blob/09a34303388ac4e09dc24b978c2bc252'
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
        spoken: { src: '/_blob/f677a322e5f2e59468daa42a193c3b47', sec: 2 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/149bb3b422b43c7f320bb2893f28fcd9', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        grammarSummary: '往 + direction + 走 (wǎng + direction + zǒu)',
        explanation: 'he tells her to walk forward and then turn left.'
      },
      {
        id: 'q3',
        label: 'Q3',
        isChineseOptions: true,
        tag: 'QUESTION 3 · LOCATION',
        promptPractice: '问：药店在哪儿？',
        spoken: { src: '/_blob/1b1c07fcebe28eb30fb8f7ddc47e7307', sec: 2 }, // the question as the exam speaks it (exam mode)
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
      full: '/_blob/fb9b69a8309f64aacac98147dd3cb102',
      lines: {
        1: '/_blob/7b1f7084c18b1cdcbdde2eadb70bf551',
        2: '/_blob/71995cbf675d34ea950ea133c5e784fc',
        3: '/_blob/df3ce8a08f07944dc4eca0dfbc636be5',
        4: '/_blob/404e71a7a70c6b87dd37987fee9eac80'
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
        spoken: { src: '/_blob/20b74a6ef641ddfa09d729d38b92f469', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/00ce2aa61ff8d1d71d65ea53e30b2ac6', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/0bef4954eed59202bbcf1e2eb06e0800', sec: 3 }, // the question as the exam speaks it (exam mode)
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
      full: '/_blob/a252a015361a8bb146aef841f87d584a',
      lines: {
        1: '/_blob/88d1bdc31149b504a4d29d6662c533f1',
        2: '/_blob/3e11e2d283a489710b01865315ebe12a',
        3: '/_blob/50ed8be27ff8bc498e6029e9383817bc',
        4: '/_blob/71a488344202b34941d9c86c8ee4ce37',
        5: '/_blob/903ed7bb570034563462ca76e630e337',
        6: '/_blob/4c5b94d6a6433a8c868add87c8dd7996'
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
        spoken: { src: '/_blob/fcf59685e0b54a61b034fd3712aa894b', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/b599111b94e1cd03fe9b31cb109b73d2', sec: 3 }, // the question as the exam speaks it (exam mode)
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
      full: '/_blob/47affb57b4ea40feac24a1eeee73369e',
      lines: {
        1: '/_blob/694147f6d2c0333dd277ed791486eb24',
        2: '/_blob/af8469f8e5d1d08ae6b0a8bda07e4c83',
        3: '/_blob/edd4859b1ff7942d7cbf7d6adf96d095',
        4: '/_blob/a6fe2eb068cf625e842bb6c31d217561',
        5: '/_blob/8c5caf9429d69974a67fc0920fdb5a8a',
        6: '/_blob/993516f5fdfac3844b21f7bc5eb926f5'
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
        spoken: { src: '/_blob/2882f41149eb929c92dc52c6cf39b065', sec: 2 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/2787037911b4d1960c015f33e24473de', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/975b8931d9d385d85c8083c77760509c', sec: 3 }, // the question as the exam speaks it (exam mode)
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
      full: '/_blob/56e31d01405aaa5e4f303bc22443aff3',
      lines: {
        1: '/_blob/82d76c9524821de0be13bf74ca136a29',
        2: '/_blob/998d1036375021ffe917843a6dd1c195',
        3: '/_blob/06274e67a5f39333fdc91b1be7b074e2',
        4: '/_blob/04feb813b014a03c551f8ffc287d00a3',
        5: '/_blob/d616ad0d854ab6e432b959438655f5de'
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
        spoken: { src: '/_blob/d78877a3708cde9cc4b25af6f0db40f3', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/d993d1f9b658be24123891f5b5522244', sec: 3 }, // the question as the exam speaks it (exam mode)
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
        spoken: { src: '/_blob/f24a296d06ec09655a7349eb2e951ba1', sec: 4 }, // the question as the exam speaks it (exam mode)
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
// The clip handed over in listening.clip, if it belongs to `level` (the Listening level the screen renders); otherwise
// the level's first clip, so a screen opened at HSK 1 never shows an HSK 3 clip.
function listeningClipIdFrom(v, level) {
  var ok = typeof v === 'string' && Object.prototype.hasOwnProperty.call(LISTENING_CLIPS, v) && LISTENING_CLIPS[v].level === level;
  return ok ? v : listeningClipsForLevel(level)[0].id;
}

// @unit listeningTranscriptStageFrom
// The deepest transcript stage the Player showed for this clip (listening.transcriptStage = { clipId, max }):
// 1 Hanzi, 2 + pinyin, 3 + English; 0 when none was handed over. Feeds the attempt's rating (docs/listening.md §4.4).
function listeningTranscriptStageFrom(v, clipId) {
  return v && v.clipId === clipId && (v.max === 1 || v.max === 2 || v.max === 3) ? v.max : 0;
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
// The app-wide level as Listening reads it (listening.level, written only by writeProfileLevel), valid only if
// unlocked; else the profile level.
function listeningLevelFrom(v) {
  return typeof v === 'number' && v >= 1 && v <= HIGHEST_UNLOCKED && Math.floor(v) === v ? v : PROFILE_LEVEL;
}
