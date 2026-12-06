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
      { label: 'Reading · word bank', correct: 5, total: 10 },
      { label: 'Writing', sectionId: 'W' }
    ],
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
var TESTME_LAST_QUIZZES = {
  1: {
    level: 1,
    elapsedSec: 115,
    skills: [
      { name: 'Listening', correct: 2, total: 2 },
      { name: 'Reading & Vocab', correct: 3, total: 3 },
      { name: 'Pinyin & Tones', correct: 2, total: 3 },
      { name: 'Sentences', correct: 1, total: 2 }
    ],
    missed: [
      { id: 'h1_meiyou', word: '没有', pinyin: 'méiyǒu', tag: 'Sentences', grammarId: 'G1-020', dest: 'retest',
        note: 'Picked 不 (bù) — use 没有 (méiyǒu) to negate past actions like 昨天没有去 (zuótiān méiyǒu qù).' },
      { id: 'h1_ban', word: '半', pinyin: 'bàn', tag: 'Pinyin & Tones', dest: 'vocab',
        note: 'Picked 百 (bǎi, hundred) — 九点半 (jiǔ diǎn bàn) means half past nine.' }
    ],
    initialSent: { h1_meiyou: true, h1_ban: false }
  },
  2: {
    level: 2,
    elapsedSec: 140,
    skills: [
      { name: 'Listening', correct: 2, total: 2 },
      { name: 'Reading & Vocab', correct: 2, total: 3 },
      { name: 'Pinyin & Tones', correct: 2, total: 3 },
      { name: 'Sentences', correct: 1, total: 2 }
    ],
    missed: [
      { id: 'h2_danshi', word: '但是', pinyin: 'dànshì', tag: 'Sentences', grammarId: 'G2-069', dest: 'retest',
        note: 'Picked 所以 (suǒyǐ) — 虽然 (suīrán, although) pairs with 但是 (dànshì, but).' },
      { id: 'h2_guo', word: '过', pinyin: 'guò', tag: 'Character', dest: 'writing',
        note: 'Picked 国 (guó, country) — 过年 (guònián) uses 过 (guò, HSK 2 handwriting).' },
      { id: 'h2_bi', word: '比', pinyin: 'bǐ', tag: 'Word', dest: 'vocab',
        note: 'Picked 从 (cóng, from) — 比 (bǐ) compares two things: 今天比昨天冷 (jīntiān bǐ zuótiān lěng).' }
    ],
    initialSent: { h2_danshi: true, h2_guo: false, h2_bi: false }
  },
  3: {
    level: 3,
    elapsedSec: 160,
    skills: [
      { name: 'Listening', correct: 2, total: 2 },
      { name: 'Reading & Vocab', correct: 2, total: 3 },
      { name: 'Grammar & Order', correct: 2, total: 3 },
      { name: 'Chars & Writing', correct: 1, total: 2 }
    ],
    missed: [
      { id: 'huozhe', word: '或者', pinyin: 'huòzhě', tag: 'Grammar', grammarId: 'G3-029', dest: 'retest',
        note: 'Picked 还是 (háishi) — 或者 (huòzhě) links alternatives in statements; 还是 (háishi) is for choice questions.' },
      { id: 'jing', word: '净', pinyin: 'jìng', tag: 'Character', dest: 'writing',
        note: 'Picked 静 (jìng, quiet) — 干净 (gānjìng, clean) uses 净 (jìng, ice radical 冫 liǎngdiǎnshuǐ).' },
      { id: 'jueding', word: '决定', pinyin: 'juédìng', tag: 'Word', dest: 'vocab',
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
