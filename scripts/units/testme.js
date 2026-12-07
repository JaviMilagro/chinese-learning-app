// @unit TESTME_BLUEPRINTS
var TESTME_BLUEPRINTS = {
  1: {
    listenPlays: 2, transferMin: 3, computerOnly: false, readingPinyin: true,
    pinyinRule: 'Pinyin shown',
    pinyinDetail: 'Pinyin appears above printed Chinese, not on pictures.',
    sections: [
      { id: 'L', name: 'Listening', items: 20, min: 12, approx: true },
      { id: 'R', name: 'Reading', items: 20, min: 20, approx: false }
    ],
    miniSections: [
      { id: 'L', name: 'Listening', items: 6, min: 4, approx: true },
      { id: 'R', name: 'Reading', items: 6, min: 6, approx: false }
    ]
  },
  2: {
    listenPlays: 2, transferMin: 3, computerOnly: false, readingPinyin: true,
    pinyinRule: 'Pinyin shown',
    pinyinDetail: 'Pinyin appears above all printed Chinese.',
    sections: [
      { id: 'L', name: 'Listening', items: 25, min: 17, approx: true },
      { id: 'R', name: 'Reading', items: 25, min: 25, approx: false },
      { id: 'W', name: 'Writing', items: 10, min: 10, approx: false }
    ],
    miniSections: [
      { id: 'L', name: 'Listening', items: 7, min: 5, approx: true },
      { id: 'R', name: 'Reading', items: 7, min: 7, approx: false },
      { id: 'W', name: 'Writing', items: 3, min: 3, approx: false }
    ]
  },
  3: {
    listenPlays: 2, transferMin: 5, computerOnly: false, readingPinyin: false,
    pinyinRule: 'Pinyin on character gaps only',
    pinyinDetail: 'No pinyin in Listening, Reading, or sentences — only above character gaps.',
    sections: [
      { id: 'L', name: 'Listening', items: 30, min: 23, approx: true },
      { id: 'R', name: 'Reading', items: 30, min: 30, approx: false },
      { id: 'W', name: 'Writing', items: 10, min: 20, approx: false }
    ],
    miniSections: [
      { id: 'L', name: 'Listening', items: 8, min: 6, approx: true },
      { id: 'R', name: 'Reading', items: 8, min: 8, approx: false },
      { id: 'W', name: 'Writing', items: 4, min: 6, approx: false }
    ]
  },
  4: {
    listenPlays: 1, transferMin: 5, computerOnly: false, readingPinyin: false,
    pinyinRule: 'No pinyin',
    pinyinDetail: 'No pinyin anywhere in the exam.',
    sections: [
      { id: 'L', name: 'Listening', items: 32, min: 20, approx: true },
      { id: 'R', name: 'Reading', items: 32, min: 30, approx: false },
      { id: 'W', name: 'Writing', items: 6, min: 25, approx: false }
    ],
    miniSections: [
      { id: 'L', name: 'Listening', items: 8, min: 5, approx: true },
      { id: 'R', name: 'Reading', items: 8, min: 8, approx: false },
      { id: 'W', name: 'Writing', items: 3, min: 8, approx: false }
    ]
  },
  5: {
    listenPlays: 1, transferMin: 5, computerOnly: false, readingPinyin: false,
    pinyinRule: 'No pinyin',
    pinyinDetail: 'No pinyin anywhere in the exam.',
    sections: [
      { id: 'L', name: 'Listening', items: 35, min: 25, approx: true },
      { id: 'R', name: 'Reading', items: 35, min: 35, approx: false },
      { id: 'W', name: 'Writing', items: 2, min: 40, approx: false }
    ],
    miniSections: [
      { id: 'L', name: 'Listening', items: 9, min: 7, approx: true },
      { id: 'R', name: 'Reading', items: 9, min: 9, approx: false },
      { id: 'W', name: 'Writing', items: 2, min: 12, approx: false }
    ]
  },
  6: {
    listenPlays: 1, transferMin: 5, computerOnly: false, readingPinyin: false,
    pinyinRule: 'No pinyin',
    pinyinDetail: 'No pinyin anywhere in the exam.',
    sections: [
      { id: 'L', name: 'Listening', items: 40, min: 30, approx: true },
      { id: 'R', name: 'Reading', items: 40, min: 40, approx: false },
      { id: 'W', name: 'Writing', items: 2, min: 45, approx: false }
    ],
    miniSections: [
      { id: 'L', name: 'Listening', items: 10, min: 8, approx: true },
      { id: 'R', name: 'Reading', items: 10, min: 10, approx: false },
      { id: 'W', name: 'Writing', items: 2, min: 14, approx: false }
    ]
  },
  7: {
    listenPlays: 1, transferMin: 0, computerOnly: true, readingPinyin: false,
    pinyinRule: 'No pinyin',
    pinyinDetail: 'No pinyin anywhere in the exam.',
    sections: [
      { id: 'L', name: 'Listening', items: 40, min: 33, approx: true },
      { id: 'R', name: 'Reading', items: 40, min: 50, approx: false },
      { id: 'W', name: 'Writing', items: 2, min: 55, approx: false },
      { id: 'T', name: 'Translation', items: 4, min: 42, approx: true },
      { id: 'S', name: 'Speaking', items: 5, min: 20, approx: true }
    ],
    miniSections: [
      { id: 'L', name: 'Listening', items: 10, min: 9, approx: true },
      { id: 'R', name: 'Reading', items: 10, min: 13, approx: false },
      { id: 'W', name: 'Writing', items: 1, min: 14, approx: false },
      { id: 'T', name: 'Translation', items: 2, min: 9, approx: true },
      { id: 'S', name: 'Speaking', items: 1, min: 5, approx: true }
    ]
  }
};
// @unit TESTME_MOCK_FLOWS
// Ordered mock screens per level following docs/hsk-exam-format.md §12; screens for question types absent at a level are skipped.
var TESTME_MOCK_FLOWS = {
  1: [
    { file: 'TestMeMockListenPic.dc.html', label: 'Listening · Pictures' },
    { file: 'TestMeMockListenText.dc.html', label: 'Listening · Q&A' },
    { file: 'TestMeMockTransition.dc.html', label: 'Section break' },
    { file: 'TestMeMockPicMatch.dc.html', label: 'Picture match' },
    { file: 'TestMeMockReplyMatch.dc.html', label: 'Reply match' },
    { file: 'TestMeMockWordBank.dc.html', label: 'Word bank' },
    { file: 'TestMeMockReading.dc.html', label: '★ Reading' },
    { file: 'TestMeMockResults.dc.html', label: 'Score report' }
  ],
  2: [
    { file: 'TestMeMockListenPic.dc.html', label: 'Listening · Pictures' },
    { file: 'TestMeMockListenText.dc.html', label: 'Listening · Dialogue' },
    { file: 'TestMeMockTransition.dc.html', label: 'Section break' },
    { file: 'TestMeMockPicMatch.dc.html', label: 'Picture match' },
    { file: 'TestMeMockWordBank.dc.html', label: 'Word bank' },
    { file: 'TestMeMockReplyMatch.dc.html', label: 'Reply match' },
    { file: 'TestMeMockReading.dc.html', label: '★ Reading' },
    { file: 'TestMeMockWriteChar.dc.html', label: 'Write char' },
    { file: 'TestMeMockResults.dc.html', label: 'Score report' }
  ],
  3: [
    { file: 'TestMeMockListenText.dc.html', label: 'Listening · Passages' },
    { file: 'TestMeMockTransition.dc.html', label: 'Section break' },
    { file: 'TestMeMockReplyMatch.dc.html', label: 'Reply match' },
    { file: 'TestMeMockWordBank.dc.html', label: 'Word bank' },
    { file: 'TestMeMockReading.dc.html', label: '★ Reading' },
    { file: 'TestMeMockWriteChar.dc.html', label: 'Write char' },
    { file: 'TestMeMockWriteSentence.dc.html', label: 'Photo sentence' },
    { file: 'TestMeMockResults.dc.html', label: 'Score report' }
  ],
  4: [
    { file: 'TestMeMockListenText.dc.html', label: 'Listening · Passages' },
    { file: 'TestMeMockTransition.dc.html', label: 'Section break' },
    { file: 'TestMeMockWordBank.dc.html', label: 'Word bank' },
    { file: 'TestMeMockReading.dc.html', label: '★ Reading' },
    { file: 'TestMeMockWriteSentence.dc.html', label: 'Photo sentence' },
    { file: 'TestMeMockEssay.dc.html', label: 'Composition' },
    { file: 'TestMeMockResults.dc.html', label: 'Score report' }
  ],
  5: [
    { file: 'TestMeMockListenText.dc.html', label: 'Listening · Passages' },
    { file: 'TestMeMockTransition.dc.html', label: 'Section break' },
    { file: 'TestMeMockOrder.dc.html', label: 'Ordering' },
    { file: 'TestMeMockReading.dc.html', label: '★ Reading' },
    { file: 'TestMeMockEssay.dc.html', label: 'Composition' },
    { file: 'TestMeMockResults.dc.html', label: 'Score report' }
  ]
};
// @unit TESTME_ROUTE_LABELS
var TESTME_ROUTE_LABELS = {
  vocab:   { idle: 'Save to Vocabulary', done: 'Saved to Vocabulary ✓', name: 'Vocabulary' },
  writing: { idle: 'Add to Writing',     done: 'Added to Writing ✓',    name: 'Writing' },
  retest:  { idle: 'Add to Retest',      done: 'Added to Retest ✓',     name: 'Retest' }
};
// @unit TESTME_LAST_MOCKS
var TESTME_LAST_MOCKS = {
  1: {
    level: 1,
    elapsedFullSec: 1780,
    elapsedMiniSec: 500,
    sections: [
      { id: 'L', name: 'Listening', score: 75 },
      { id: 'R', name: 'Reading', score: 70 }
    ],
    parts: [
      { label: 'Listening · pictures', correct: 8, total: 10 },
      { label: 'Listening · Q&A', correct: 7, total: 10 },
      { label: 'Reading · matching', correct: 8, total: 10 },
      { label: 'Reading · gaps & ★', correct: 6, total: 10 }
    ],
    // The mini mock is scored on its own items (6 + 6), not the full paper's parts.
    mini: {
      sections: [
        { id: 'L', name: 'Listening', score: 67 },
        { id: 'R', name: 'Reading', score: 83 }
      ],
      parts: [
        { label: 'Listening · pictures', correct: 2, total: 3 },
        { label: 'Listening · Q&A', correct: 2, total: 3 },
        { label: 'Reading · matching', correct: 3, total: 3 },
        { label: 'Reading · gaps & ★', correct: 2, total: 3 }
      ]
    },
    missed: [
      { id: 'h1_ben', word: '本', pinyin: 'běn', part: 'Reading · word bank', dest: 'vocab', grammarId: 'G1-012',
        note: 'measure word for books — 一本书 (yì běn shū)' },
      { id: 'h1_xiayu', word: '下雨', pinyin: 'xiàyǔ', part: 'Listening · Q&A', dest: 'retest', grammarId: null,
        note: '明天会下雨 (míngtiān huì xiàyǔ, it will rain tomorrow)' },
      { id: 'h1_shudian', word: '书店', pinyin: 'shūdiàn', part: 'Reading · word bank', dest: 'vocab', grammarId: null,
        note: 'bookstore — 去书店买书 (qù shūdiàn mǎi shū)' }
    ],
    initialSent: { h1_ben: true, h1_xiayu: false, h1_shudian: false }
  },
  2: {
    level: 2,
    elapsedFullSec: 2895,
    elapsedMiniSec: 790,
    sections: [
      { id: 'L', name: 'Listening', score: 76 },
      { id: 'R', name: 'Reading', score: 72 },
      { id: 'W', name: 'Writing', score: 66 }
    ],
    parts: [
      { label: 'Listening · pictures', correct: 12, total: 15 },
      { label: 'Listening · dialogues', correct: 7, total: 10 },
      { label: 'Reading · matching & gaps', correct: 14, total: 20 },
      { label: 'Reading · ★ questions', correct: 4, total: 5 },
      { label: 'Writing', sectionId: 'W' }
    ],
    mini: {
      sections: [
        { id: 'L', name: 'Listening', score: 71 },
        { id: 'R', name: 'Reading', score: 71 },
        { id: 'W', name: 'Writing', score: 67 }
      ],
      parts: [
        { label: 'Listening · pictures', correct: 3, total: 4 },
        { label: 'Listening · dialogues', correct: 2, total: 3 },
        { label: 'Reading · matching & gaps', correct: 4, total: 5 },
        { label: 'Reading · ★ questions', correct: 1, total: 2 },
        { label: 'Writing', sectionId: 'W' }
      ]
    },
    missed: [
      { id: 'h2_jieshao', word: '介绍', pinyin: 'jièshào', part: 'Reading · word bank', dest: 'vocab', grammarId: null,
        note: 'to introduce — 介绍一下 (jièshào yíxià)' },
      { id: 'h2_chang', word: '长', pinyin: 'cháng', part: 'Writing · character', dest: 'writing', grammarId: null,
        note: '这条裤子很长 (zhè tiáo kùzi hěn cháng, these trousers are long)' },
      { id: 'h2_suiran', word: '但是', pinyin: 'dànshì', part: 'Reading · ★ question', dest: 'retest', grammarId: 'G2-069',
        note: 'pairs with 虽然 (suīrán, although) — picked 所以 (suǒyǐ, so)' }
    ],
    initialSent: { h2_jieshao: true, h2_chang: false, h2_suiran: true }
  },
  3: {
    level: 3,
    elapsedFullSec: 4275,
    elapsedMiniSec: 1110,
    sections: [
      { id: 'L', name: 'Listening', score: 63 },
      { id: 'R', name: 'Reading', score: 57 },
      { id: 'W', name: 'Writing', score: 48 }
    ],
    parts: [
      { label: 'Listening · pictures', correct: 8, total: 10 },
      { label: 'Dialogues & talks', correct: 11, total: 20 },
      { label: 'Reading · reply match', correct: 6, total: 10 },
      { label: 'Reading · word bank', correct: 5, total: 10 },
      { label: 'Reading · ★ reading', correct: 6, total: 10 },
      { label: 'Writing', sectionId: 'W' }
    ],
    mini: {
      sections: [
        { id: 'L', name: 'Listening', score: 63 },
        { id: 'R', name: 'Reading', score: 63 },
        { id: 'W', name: 'Writing', score: 50 }
      ],
      parts: [
        { label: 'Listening · pictures', correct: 3, total: 4 },
        { label: 'Dialogues & talks', correct: 2, total: 4 },
        { label: 'Reading · reply match', correct: 2, total: 3 },
        { label: 'Reading · word bank', correct: 1, total: 2 },
        { label: 'Reading · ★ reading', correct: 2, total: 3 },
        { label: 'Writing', sectionId: 'W' }
      ]
    },
    missed: [
      { id: 'tigao', word: '提高', pinyin: 'tígāo', part: 'Reading · word bank', dest: 'vocab', grammarId: null,
        note: 'to improve / raise' },
      { id: 'zhong', word: '重', pinyin: 'zhòng', part: 'Writing · character', dest: 'writing', grammarId: null,
        note: '重要 (zhòngyào, important)' },
      { id: 'r2q44', word: '应该', pinyin: 'yīnggāi', part: 'Reading · word bank', dest: 'retest', grammarId: 'G3-004',
        note: '应该 (yīnggāi, should) fits advice — picked 发现 (fāxiàn, discover)' }
    ],
    initialSent: { tigao: true, zhong: false, r2q44: true }
  }
};
// @unit TESTME_LAST_QUIZZES
// The learner's last Quick Quiz per level, as a 10-question quiz with every skill: how many questions each skill had
// and what was missed (each miss under the skill it tests). Scores, labels and tags are derived by testMeQuizResult.
var TESTME_LAST_QUIZZES = {
  1: {
    level: 1,
    elapsedSec: 115,
    skills: [
      { id: 'listening', total: 2 },
      { id: 'reading', total: 3 },
      { id: 'pinyin', total: 3 },
      { id: 'grammar', total: 2 }
    ],
    missed: [
      { id: 'h1_meiyou', skill: 'grammar', word: '没有', pinyin: 'méiyǒu', grammarId: 'G1-020', dest: 'retest',
        note: 'Picked 不 (bù) — use 没有 (méiyǒu) to negate past actions like 昨天没有去 (zuótiān méiyǒu qù).' },
      { id: 'h1_ban', skill: 'pinyin', word: '半', pinyin: 'bàn', dest: 'vocab',
        note: 'Picked 百 (bǎi, hundred) — 九点半 (jiǔ diǎn bàn) means half past nine.' }
    ],
    initialSent: { h1_meiyou: true, h1_ban: false }
  },
  2: {
    level: 2,
    elapsedSec: 140,
    skills: [
      { id: 'listening', total: 2 },
      { id: 'reading', total: 3 },
      { id: 'pinyin', total: 3 },
      { id: 'grammar', total: 2 }
    ],
    missed: [
      { id: 'h2_danshi', skill: 'grammar', word: '但是', pinyin: 'dànshì', grammarId: 'G2-069', dest: 'retest',
        note: 'Picked 所以 (suǒyǐ) — 虽然 (suīrán, although) pairs with 但是 (dànshì, but).' },
      { id: 'h2_guo', skill: 'pinyin', word: '过', pinyin: 'guò', dest: 'writing',
        note: 'Picked 国 (guó, country) — 过年 (guònián) uses 过 (guò, HSK 2 handwriting).' },
      { id: 'h2_bi', skill: 'reading', word: '比', pinyin: 'bǐ', dest: 'vocab',
        note: 'Picked 从 (cóng, from) — 比 (bǐ) compares two things: 今天比昨天冷 (jīntiān bǐ zuótiān lěng).' }
    ],
    initialSent: { h2_danshi: true, h2_guo: false, h2_bi: false }
  },
  3: {
    level: 3,
    elapsedSec: 160,
    skills: [
      { id: 'listening', total: 2 },
      { id: 'reading', total: 3 },
      { id: 'grammar', total: 3 },
      { id: 'chars', total: 2 }
    ],
    missed: [
      { id: 'huozhe', skill: 'grammar', word: '或者', pinyin: 'huòzhě', grammarId: 'G3-029', dest: 'retest',
        note: 'Picked 还是 (háishi) — 或者 (huòzhě) links alternatives in statements; 还是 (háishi) is for choice questions.' },
      { id: 'jing', skill: 'chars', word: '净', pinyin: 'jìng', dest: 'writing',
        note: 'Picked 静 (jìng, quiet) — 干净 (gānjìng, clean) uses 净 (jìng, ice radical 冫 liǎngdiǎnshuǐ).' },
      { id: 'jueding', skill: 'reading', word: '决定', pinyin: 'juédìng', dest: 'vocab',
        note: 'Picked 解决 (jiějué, to solve) — 决定 (juédìng) means "to decide" on an action.' }
    ],
    initialSent: { huozhe: true, jing: false, jueding: false }
  }
};
// @unit testMeReadLevel
// The level the Test Me hub handed over (testMe.level), valid only if it is unlocked (1..HIGHEST_UNLOCKED);
// otherwise the profile level.
function testMeReadLevel() {
  var raw = readSession('testMe.level');
  return (typeof raw === 'number' && raw >= 1 && raw <= HIGHEST_UNLOCKED && TESTME_BLUEPRINTS[raw]) ? raw : PROFILE_LEVEL;
}

// @unit testMeReadMockLevel
// The same level for a mock section screen. With nothing valid handed over, a screen that is not part of the
// profile level's mock opens on the lowest unlocked level whose mock includes it, so the canvas shows it with
// real content; if no unlocked mock includes it, the profile level (the screen then shows its notice).
function testMeReadMockLevel(screenFile) {
  var raw = readSession('testMe.level');
  if (typeof raw === 'number' && raw >= 1 && raw <= HIGHEST_UNLOCKED && TESTME_BLUEPRINTS[raw]) return raw;
  if (testMeMockNav(PROFILE_LEVEL, screenFile).inFlow) return PROFILE_LEVEL;
  for (var lv = 1; lv <= HIGHEST_UNLOCKED; lv++) {
    if (TESTME_MOCK_FLOWS[lv] && testMeMockNav(lv, screenFile).inFlow) return lv;
  }
  return PROFILE_LEVEL;
}
// @unit testMeReadMockLength
function testMeReadMockLength() {
  return readSession('testMe.mockLength') === 'mini' ? 'mini' : 'full';
}
// @unit testMeReadDelivery
function testMeReadDelivery(level) {
  var bp = TESTME_BLUEPRINTS[level];
  if (bp && bp.computerOnly) return 'computer';
  return readSession('testMe.delivery') === 'computer' ? 'computer' : 'paper';
}
// @unit testMeReadQuizSize
function testMeReadQuizSize() {
  var raw = readSession('testMe.quizSize');
  return (raw === 5 || raw === 10 || raw === 20) ? raw : 10;
}
// @unit testMeActiveSections
function testMeActiveSections(level, length) {
  var bp = TESTME_BLUEPRINTS[level];
  if (!bp) throw new Error('Unknown HSK level: ' + level);
  return length === 'mini' ? bp.miniSections : bp.sections;
}
// @unit testMeSumItems
function testMeSumItems(secs) {
  return secs.reduce(function (sum, s) { return sum + s.items; }, 0);
}
// @unit testMeSumMinutes
function testMeSumMinutes(secs, transferMin) {
  return secs.reduce(function (sum, s) { return sum + s.min; }, 0) + (transferMin || 0);
}
// @unit testMeExamSummary
function testMeExamSummary(secs, transferMin) {
  return testMeSumItems(secs) + ' questions · ~' + testMeSumMinutes(secs, transferMin) + ' min';
}
// @unit testMeSectionById
function testMeSectionById(secs, id) {
  var s = secs.find(function (x) { return x.id === id; });
  if (!s) throw new Error('Unknown exam section: ' + id);
  return s;
}
// @unit testMeMockNav
function testMeMockNav(level, file) {
  var flow = TESTME_MOCK_FLOWS[level];
  if (!flow) throw new Error('No mock flow for HSK level: ' + level);
  var idx = -1;
  for (var i = 0; i < flow.length; i++) {
    if (flow[i].file === file) { idx = i; break; }
  }
  if (idx === -1) {
    return {
      inFlow: false,
      firstHref: flow[0].file,
      prevHref: 'TestMeMockIntro.dc.html',
      prevLabel: 'Mock rules',
      nextHref: flow[0].file,
      nextLabel: 'Continue ' + levelById(level).label + ' mock →'
    };
  }
  var prev = idx > 0 ? flow[idx - 1] : { file: 'TestMeMockIntro.dc.html', label: 'Mock rules' };
  var next = idx < flow.length - 1 ? flow[idx + 1] : { file: 'TestMeMockResults.dc.html', label: 'Score report' };
  return {
    inFlow: true,
    firstHref: flow[0].file,
    prevHref: prev.file,
    prevLabel: prev.label,
    nextHref: next.file,
    nextLabel: next.file === 'TestMeMockResults.dc.html' ? 'Submit & view score report' : ('Next: ' + next.label + ' →')
  };
}
// @unit testMeFmtElapsed
function testMeFmtElapsed(sec) {
  var m = Math.floor(sec / 60);
  var s = sec % 60;
  return m + 'm ' + (s < 10 ? '0' : '') + s + 's';
}
// @unit testMeTimerStyle
function testMeTimerStyle(secLeft) {
  if (secLeft <= 60) return { bg: '#FDF0EF', border: '#B5333A', col: '#B5333A', stroke: '#B5333A' };
  if (secLeft <= 300) return { bg: '#FFF0E6', border: '#E07A4B', col: '#A8451B', stroke: '#B5481B' };
  return { bg: '#FFFFFF', border: '#F1C4AC', col: '#2A2640', stroke: '#B5481B' };
}

// @unit testMeSectionDeadline
// When a mock section's clock runs out (ms): `minutes` after the section started, which was `startedAgoSec` ago (each
// screen's demo fixture), capped so that at least a minute is left. The constructor and resetFor both use it.
function testMeSectionDeadline(minutes, startedAgoSec, now) {
  var ago = Math.min(startedAgoSec, Math.max(0, minutes * 60 - 60));
  return now + (minutes * 60 - ago) * 1000;
}

// @unit testMeStartSectionClock
// A mock screen's section clock: ticks state.now every second until state.deadline, then stops. Returns stop().
// Started on mount and again by resetFor (a new level, length or delivery sets a new deadline), so it never stays frozen.
function testMeStartSectionClock(screen) {
  var timer = setInterval(function () {
    var now = Date.now();
    screen.setState({ now: now });
    if (remainingSeconds(screen.state.deadline, now) === 0) clearInterval(timer);
  }, 1000);
  return function stop() { clearInterval(timer); };
}

// @unit TESTME_QUIZ_QUESTIONS
// Quick Quiz questions per level (TestMeQuiz): `skill` is the toggle that includes it (TESTME_QUIZ_SKILLS),
// `skillHeader` only the card's label.
var TESTME_QUIZ_QUESTIONS = {
  1: [
    {
      kind: 'mcq', dest: 'vocab', grammarId: 'G1-012', showPinyin: true, showOptPinyin: true,
      skillHeader: 'Reading & Vocab',
      skill: 'reading',
      beforeTokens: [{ py: 'Wǒ', zh: '我' }, { py: 'mǎi', zh: '买' }, { py: 'le', zh: '了' }, { py: 'yì', zh: '一' }],
      afterTokens: [{ py: 'shū', zh: '书' }, { py: '', zh: '。' }],
      gapPinyin: '',
      instruction: 'Pick the measure word for books',
      revealPinyin: 'Wǒ mǎi le yì běn shū.',
      revealEnglish: 'I bought a book.',
      correct: 0,
      options: [
        { word: '本', pinyin: 'běn', meaning: 'measure word for books',
          fbTitle: 'Right measure word!',
          fb: '本 (běn) counts books and notebooks: 一本书 (yì běn shū, one book).' },
        { word: '块', pinyin: 'kuài', meaning: 'yuan / piece',
          fbTitle: 'Used for money or pieces',
          fb: '块 (kuài) is for prices like 五块钱 (wǔ kuài qián) or pieces. Books take 本 (běn): 一本书 (yì běn shū).' },
        { word: '口', pinyin: 'kǒu', meaning: 'measure word for family members',
          fbTitle: 'Used for family size',
          fb: '口 (kǒu) counts people in a family, like 三口人 (sān kǒu rén). Books take 本 (běn).' }
      ],
      skipFb: '本 (běn) is the measure word for books: 我买了一本书 (Wǒ mǎi le yì běn shū).'
    },
    {
      kind: 'mcq', dest: 'vocab', grammarId: 'G1-070', showPinyin: true, showOptPinyin: false,
      skillHeader: 'Pinyin & Tones',
      skill: 'pinyin',
      beforeTokens: [{ py: 'Xiànzài', zh: '现在' }, { py: 'jiǔ', zh: '九' }, { py: 'diǎn', zh: '点' }],
      afterTokens: [{ py: '', zh: '。' }],
      gapPinyin: 'bàn',
      instruction: 'Pick the character matching the pinyin bàn',
      revealPinyin: 'Xiànzài jiǔ diǎn bàn.',
      revealEnglish: 'It is half past nine now.',
      correct: 0,
      options: [
        { word: '半', pinyin: 'bàn', meaning: 'half; half past',
          fbTitle: 'Spot on!',
          fb: '半 (bàn, 4th tone) means "half": 九点半 (jiǔ diǎn bàn, 9:30).' },
        { word: '百', pinyin: 'bǎi', meaning: 'hundred',
          fbTitle: 'Different final and tone',
          fb: '百 (bǎi, 3rd tone) means "hundred". "Half past" is 半 (bàn): 九点半 (jiǔ diǎn bàn).' },
        { word: '八', pinyin: 'bā', meaning: 'eight',
          fbTitle: 'Different tone and final',
          fb: '八 (bā, 1st tone) means "eight". "Half past nine" uses 半 (bàn): 九点半 (jiǔ diǎn bàn).' }
      ],
      skipFb: '九点半 (jiǔ diǎn bàn) means half past nine. 半 (bàn) is 4th tone; 百 (bǎi) is 3rd tone; 八 (bā) is 1st tone.'
    },
    {
      kind: 'order', dest: 'retest', grammarId: 'G1-021', showPinyin: true,
      skillHeader: 'Sentences',
      skill: 'grammar',
      instruction: 'Arrange the words into a sentence with 在 (zài)',
      revealPinyin: 'Wǒ zài xuéxiào kànshū.',
      revealEnglish: 'I read books at school.',
      pool: ['看书', '学校', '我', '在'],
      poolPy: { '看书': 'kànshū', '学校': 'xuéxiào', '我': 'wǒ', '在': 'zài' },
      correctOrder: ['我', '在', '学校', '看书'],
      rightTitle: 'Clean 在 (zài) word order!',
      rightFb: 'Location goes before the verb: 我 (wǒ) + 在 (zài) + 学校 (xuéxiào) + 看书 (kànshū).',
      wrongTitle: 'Put 在 (zài) + place before the verb',
      wrongFb: 'In Chinese, 在 (zài) + place comes before the action: 我在学校看书 (Wǒ zài xuéxiào kànshū).',
      skipFb: 'Pattern: Subject + 在 (zài) + Place + Verb → 我在学校看书 (Wǒ zài xuéxiào kànshū).'
    }
  ],
  2: [
    {
      kind: 'mcq', dest: 'vocab', grammarId: 'G2-061', showPinyin: true, showOptPinyin: true,
      skillHeader: 'Reading & Vocab',
      skill: 'reading',
      beforeTokens: [{ py: 'Jīntiān', zh: '今天' }, { py: 'de', zh: '的' }, { py: 'tiānqì', zh: '天气' }],
      afterTokens: [{ py: 'zuótiān', zh: '昨天' }, { py: 'lěng', zh: '冷' }, { py: '', zh: '。' }],
      gapPinyin: '',
      instruction: 'Pick the word that compares today and yesterday',
      revealPinyin: 'Jīntiān de tiānqì bǐ zuótiān lěng.',
      revealEnglish: "Today's weather is colder than yesterday's.",
      correct: 0,
      options: [
        { word: '比', pinyin: 'bǐ', meaning: 'compared with / than',
          fbTitle: 'Right comparison word!',
          fb: 'A 比 (bǐ) B + Adjective compares two things: 今天的天气比昨天冷 (Jīntiān de tiānqì bǐ zuótiān lěng).' },
        { word: '从', pinyin: 'cóng', meaning: 'from',
          fbTitle: 'Marks a starting point',
          fb: '从 (cóng) means "from" (a place or time). To compare two things, use 比 (bǐ).' },
        { word: '往', pinyin: 'wǎng', meaning: 'toward',
          fbTitle: 'Marks direction',
          fb: '往 (wǎng) gives direction, like 往左走 (wǎng zuǒ zǒu). Comparisons use 比 (bǐ).' }
      ],
      skipFb: 'Use 比 (bǐ) to compare: 今天的天气比昨天冷 (Jīntiān de tiānqì bǐ zuótiān lěng).'
    },
    {
      kind: 'mcq', dest: 'writing', grammarId: '', showPinyin: true, showOptPinyin: false,
      skillHeader: 'Pinyin & Tones',
      skill: 'pinyin',
      beforeTokens: [{ py: 'Wǒmen', zh: '我们' }, { py: 'yìqǐ', zh: '一起' }],
      afterTokens: [{ py: 'nián', zh: '年' }, { py: '', zh: '。' }],
      gapPinyin: 'guò',
      instruction: 'Pick the matching HSK 2 handwriting character',
      revealPinyin: 'Wǒmen yìqǐ guònián.',
      revealEnglish: 'We celebrate the New Year together.',
      correct: 0,
      options: [
        { word: '过', pinyin: 'guò', meaning: 'to spend / celebrate (过年 guònián · HSK 2 handwriting)',
          fbTitle: 'Spot on!',
          fb: '过 (guò, 6 strokes) is on the HSK 2 handwriting list and forms 过年 (guònián, celebrate the New Year).' },
        { word: '国', pinyin: 'guó', meaning: 'country (中国 Zhōngguó)',
          fbTitle: '2nd tone guó, not 4th tone guò',
          fb: '国 (guó) means "country", as in 中国 (Zhōngguó). 过年 (guònián) uses 过 (guò).' },
        { word: '贵', pinyin: 'guì', meaning: 'expensive',
          fbTitle: 'Different final guì',
          fb: '贵 (guì) means "expensive". "Spend/celebrate the New Year" is 过年 (guònián) with 过 (guò).' }
      ],
      skipFb: '过年 (guònián, celebrate the New Year) uses 过 (guò, 6 strokes, HSK 2 handwriting).'
    },
    {
      kind: 'order', dest: 'retest', grammarId: 'G2-061', showPinyin: true,
      skillHeader: 'Sentences',
      skill: 'grammar',
      instruction: 'Arrange the words into a 比 (bǐ) comparison: "My older brother is taller than me."',
      revealPinyin: 'Gēge bǐ wǒ gāo.',
      revealEnglish: 'My older brother is taller than me.',
      pool: ['高', '哥哥', '我', '比'],
      poolPy: { '高': 'gāo', '哥哥': 'gēge', '我': 'wǒ', '比': 'bǐ' },
      correctOrder: ['哥哥', '比', '我', '高'],
      rightTitle: 'Clean 比 (bǐ) comparison!',
      rightFb: 'Comparison pattern: A (哥哥 gēge) + 比 (bǐ) + B (我 wǒ) + Adjective (高 gāo).',
      wrongTitle: 'Check A + 比 (bǐ) + B + Adjective',
      wrongFb: 'Put the adjective at the end after 比 (bǐ) + B: 哥哥比我高 (Gēge bǐ wǒ gāo).',
      skipFb: 'Pattern: A + 比 (bǐ) + B + Adjective → 哥哥比我高 (Gēge bǐ wǒ gāo).'
    }
  ],
  3: [
    {
      kind: 'mcq', dest: 'vocab', grammarId: '', showPinyin: false, showOptPinyin: false,
      skillHeader: 'Vocabulary',
      skill: 'reading',
      beforeGap: '我',
      afterGap: '下个星期去图书馆准备考试。',
      gapPinyin: '',
      instruction: 'Pick the word that fits the sentence',
      revealPinyin: 'Wǒ juédìng xià gè xīngqī qù túshūguǎn zhǔnbèi kǎoshì.',
      revealEnglish: 'I have decided to go to the library next week to prepare for the exam.',
      correct: 0,
      options: [
        { word: '决定', pinyin: 'juédìng', meaning: 'to decide',
          fbTitle: 'Right verb!',
          fb: '决定 (juédìng) means "to decide": 决 (jué, decide) + 定 (dìng, set). It naturally takes a verb phrase like 去图书馆 (qù túshūguǎn).' },
        { word: '解决', pinyin: 'jiějué', meaning: 'to solve',
          fbTitle: 'Shared character 决 (jué)',
          fb: '解决 (jiějué) means "to solve" (a problem), not "to decide" on an action. Use 决定 (juédìng) before 去图书馆 (qù túshūguǎn).' },
        { word: '同意', pinyin: 'tóngyì', meaning: 'to agree',
          fbTitle: 'Needs someone else’s idea',
          fb: '同意 (tóngyì) means "to agree" with a proposal. Choosing your own study plan takes 决定 (juédìng, to decide).' }
      ],
      skipFb: '决定 (juédìng, to decide) fits a personal plan. Contrast with 解决 (jiějué, to solve) and 同意 (tóngyì, to agree).'
    },
    {
      kind: 'mcq', dest: 'writing', grammarId: '', showPinyin: false, showOptPinyin: false,
      skillHeader: 'Characters',
      skill: 'chars',
      beforeGap: '今天房间很干',
      afterGap: '，非常舒服。',
      gapPinyin: 'jìng',
      instruction: 'Pick the matching HSK 3 handwriting character',
      revealPinyin: 'Jīntiān fángjiān hěn gānjìng, fēicháng shūfu.',
      revealEnglish: 'Today the room is very clean and comfortable.',
      correct: 0,
      options: [
        { word: '净', pinyin: 'jìng', meaning: 'clean (干净 gānjìng · HSK 3 handwriting)',
          fbTitle: 'Spot on!',
          fb: '净 (jìng) has the ice radical 冫 (liǎngdiǎnshuǐ, two dots) and forms 干净 (gānjìng, clean). It is on the HSK 3 handwriting list (8 strokes).' },
        { word: '静', pinyin: 'jìng', meaning: 'quiet, still (安静 ānjìng)',
          fbTitle: 'Same sound jìng, different meaning',
          fb: '静 (jìng) means "still/quiet", as in 安静 (ānjìng). After 干 (gān), "clean" uses 净 (jìng) with the ice radical 冫 (liǎngdiǎnshuǐ): 干净 (gānjìng).' },
        { word: '境', pinyin: 'jìng', meaning: 'place, environment (环境 huánjìng)',
          fbTitle: 'Watch the 土 (tǔ) radical',
          fb: '境 (jìng) has the earth radical 土 (tǔ, place), used in 环境 (huánjìng, environment). "Clean" is 干净 (gānjìng).' }
      ],
      skipFb: '干净 (gānjìng, clean) uses 净 (jìng, ice radical 冫 liǎngdiǎnshuǐ). Contrast with 安静 (ānjìng, quiet) and 环境 (huánjìng, environment).'
    },
    {
      kind: 'order', dest: 'retest', grammarId: 'G3-067', showPinyin: false,
      skillHeader: 'Grammar',
      skill: 'grammar',
      instruction: 'Arrange the words into a 把 (bǎ) sentence',
      revealPinyin: 'Qǐng bǎ shǒujī fàng zài zhuōzi shàng.',
      revealEnglish: 'Please put your phone on the table.',
      pool: ['手机', '把', '桌子上', '请', '放在'],
      correctOrder: ['请', '把', '手机', '放在', '桌子上'],
      rightTitle: 'Clean 把 (bǎ) word order!',
      rightFb: '把 (bǎ) sentence: Subject + 把 (bǎ) + Object (手机 shǒujī) + Verb + 在/到 (zài/dào) + Place (放在桌子上 fàng zài zhuōzi shàng).',
      wrongTitle: 'Check 把 (bǎ) + Object + Verb + 在 (zài)',
      wrongFb: 'A 把 (bǎ) sentence puts the object right after 把 (bǎ) and the location after 放在 (fàng zài): 请把手机放在桌子上 (Qǐng bǎ shǒujī fàng zài zhuōzi shàng).',
      skipFb: '把 (bǎ) sentence: 请 (qǐng) + 把 (bǎ) + 手机 (shǒujī) + 放在 (fàng zài) + 桌子上 (zhuōzi shàng).'
    }
  ]
};

// @unit TESTME_QUIZ_SKILLS
// The Quick Quiz skill toggles: HSK 1–2 practise pinyin, HSK 3+ characters (docs/test-me.md, Quick Quiz).
var TESTME_QUIZ_SKILLS = {
  low: [
  { id: 'reading', label: 'Reading & Vocab' },
  { id: 'pinyin', label: 'Pinyin & Tones' },
  { id: 'grammar', label: 'Sentences' },
  { id: 'listening', label: 'Listening' }
],
  std: [
  { id: 'reading', label: 'Reading & Vocab' },
  { id: 'grammar', label: 'Grammar & Order' },
  { id: 'listening', label: 'Listening' },
  { id: 'chars', label: 'Chars & Writing' }
]
};


// @unit testMeSkillDefs
function testMeSkillDefs(level) {
  return level <= 2 ? TESTME_QUIZ_SKILLS.low : TESTME_QUIZ_SKILLS.std;
}

// @unit testMeReadSkills
// The skills ticked on the hub (testMe.skills, a list of ids), as { id: true }. Only ids of this level's toggles
// count; nothing valid (or nothing ticked) means every skill, as the hub starts.
function testMeReadSkills(level) {
  var ids = testMeSkillDefs(level).map(function (d) { return d.id; });
  var raw = readSession('testMe.skills');
  var on = Array.isArray(raw) ? raw.filter(function (id) { return ids.indexOf(id) !== -1; }) : [];
  var picked = on.length ? on : ids;
  var out = {};
  picked.forEach(function (id) { out[id] = true; });
  return out;
}

// @unit testMeQuizQuestions
// The level's Quick Quiz questions whose skill is ticked.
function testMeQuizQuestions(level, skills) {
  var ids = TESTME_QUIZ_SKILLS.low.concat(TESTME_QUIZ_SKILLS.std).map(function (d) { return d.id; });
  return TESTME_QUIZ_QUESTIONS[level].filter(function (q) {
    if (ids.indexOf(q.skill) === -1) throw new Error('Quiz question "' + q.skillHeader + '" has no skill toggle: ' + q.skill);
    return !!skills[q.skill];
  });
}

// @unit testMeQuizResult
// The Quick Quiz just taken, from the last-quiz fixture of its level (TESTME_LAST_QUIZZES) cut to what the hub
// handed over: `size` questions spread over the ticked skills (at least one each, the rest in the fixture's
// proportions), the fixture's misses of those skills only, and the time scaled to the size.
function testMeQuizResult(level, size, skills) {
  var base = TESTME_LAST_QUIZZES[level];
  var on = base.skills.filter(function (sk) { return skills[sk.id]; });
  if (!on.length) throw new Error('Quick Quiz result with no ticked skill at HSK ' + level);
  if (size < on.length) throw new Error('A ' + size + '-question quiz cannot cover ' + on.length + ' skills');
  var weight = on.reduce(function (sum, sk) { return sum + sk.total; }, 0);
  var spare = Math.max(0, size - on.length);
  var share = on.map(function (sk) { return spare * sk.total / weight; });
  var totals = share.map(function (x) { return 1 + Math.floor(x); });
  var left = size - totals.reduce(function (a, b) { return a + b; }, 0);
  share.map(function (x, i) { return { i: i, r: x - Math.floor(x) }; })
    .sort(function (a, b) { return b.r - a.r || a.i - b.i; })
    .slice(0, left).forEach(function (x) { totals[x.i] += 1; });
  var labels = {};
  testMeSkillDefs(level).forEach(function (d) { labels[d.id] = d.label; });
  var missed = base.missed.filter(function (m) { return skills[m.skill]; })
    .map(function (m) { return Object.assign({ tag: labels[m.skill] }, m); });
  return {
    elapsedSec: Math.round(base.elapsedSec * size / 10),
    skills: on.map(function (sk, i) {
      var wrong = Math.min(totals[i], missed.filter(function (m) { return m.skill === sk.id; }).length);
      return { id: sk.id, name: labels[sk.id], correct: totals[i] - wrong, total: totals[i] };
    }),
    missed: missed
  };
}

// @unit testMeQuizSampleNum
// The prototype walks a few sample questions of a `size`-question quiz, in the order of testMeQuizFlow (the
// TestMeQuiz set, then the grammar item, then the listening item, each only with its skill ticked). Sample `index` of
// `file` gets an evenly spread question number, so the last sample shown is size / size, right before Results.
function testMeQuizSampleNum(level, skills, size, file, index) {
  var samples = [];
  testMeQuizFlow(level, skills).forEach(function (screen) {
    if (screen === 'TestMeResults.dc.html') return;
    var count = screen === 'TestMeQuiz.dc.html' ? testMeQuizQuestions(level, skills).length : 1;
    for (var i = 0; i < count; i++) samples.push(screen + '#' + i);
  });
  if (size < samples.length) throw new Error('A ' + size + '-question quiz cannot hold ' + samples.length + ' samples');
  var at = samples.indexOf(file + '#' + index);
  if (at === -1) return index + 1; // the screen is open outside this quiz's flow (canvas view): plain numbering
  return Math.round((at + 1) * size / samples.length);
}

// @unit testMeQuizFlow
// The Quick Quiz screens in order, keeping only those with a ticked skill: the question set (TestMeQuiz), the
// sentence/grammar item (TestMeFeedback, skill 'grammar') and the listening item (TestMeListen); then the results.
function testMeQuizFlow(level, skills) {
  var flow = [];
  if (testMeQuizQuestions(level, skills).length) flow.push('TestMeQuiz.dc.html');
  if (skills.grammar) flow.push('TestMeFeedback.dc.html');
  if (skills.listening) flow.push('TestMeListen.dc.html');
  flow.push('TestMeResults.dc.html');
  return flow;
}

// @unit testMeQuizStep
// The screen after (step 1) or before (step -1) `file` in the flow: before the first screen is the hub.
function testMeQuizStep(level, skills, file, step) {
  var flow = testMeQuizFlow(level, skills);
  var i = flow.indexOf(file);
  if (i === -1) return step > 0 ? flow[0] : 'TestMe.dc.html';
  var j = i + step;
  return j < 0 ? 'TestMe.dc.html' : flow[Math.min(j, flow.length - 1)];
}

