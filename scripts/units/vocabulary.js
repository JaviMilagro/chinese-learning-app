// Shared data and helpers for the Vocabulary section (docs/code-standards.md §6 rule 1).
// Synced into Vocabulary*.dc.html by `python3 scripts/passrule.py`.
// @unit VOCAB_AUDIO_SRC
// Recorded clips (ElevenLabs, voice Yun, uploaded to the canvas), keyed by the Chinese text they say.
// Lines without an entry run on playRecorded's fallback timer until recorded (docs/vocabulary.md §8).
var VOCAB_AUDIO_SRC = {
  '谢谢': '/_blob/7860df99aa2fbd78ae8edaa289af7c92',
  '朋友': '/_blob/8e10537dc0657357134913388f4a20e8',
  '睡觉': '/_blob/2c263ca76014acc69a2e19aea683c3fd',
  '老师': '/_blob/e0611cf15910dd56b0f62507bfb36278',
  '工作': '/_blob/dc56efe52f4f36d86347d5e8e29d46fa',
  '站': '/_blob/a0e698f9e715d8cb5c97a3888cc45622',
  '花': '/_blob/5a9ea901461d3e4cd27670d173f6ad86',
  '旅游': '/_blob/331bf695f8839c4879755b72d283809e',
  '帮忙': '/_blob/bce5687e4ae44433000d8b2675454313',
  '准备': '/_blob/efaaa83aeec9a40249de9f97be3b0a8a',
  '过去': '/_blob/b6eeb86504c095e21d4b15c5d7887fca',
  '见面': '/_blob/a4166b02858502e83ae1d97e047f20de',
  '字典': '/_blob/b78bca28f949c84a0dc12633ecb6aa3f',
  '决定': '/_blob/fccb9c87eac438a2511dc975e8ec3834',
  '环境': '/_blob/c59d630e061a60bc83c3831d4f55a662',
  '天气': '/_blob/4cbe7d881052cb41c7e5dea8a2c780eb',
  '说话': '/_blob/53c714ea6d97046b0468c444dd737fd7',
  '衣服': '/_blob/10e6c8e46e3afea6661638db5306d370',
  '学习': '/_blob/e8310e79c61a2d312369a37fd34f3f5a',
  '书': '/_blob/85cea7cacb3423cf737043f73df181cd',
  '公司': '/_blob/d16e7417c984e0e6824ce13003e98b4d',
  '茶': '/_blob/208c2b28e84927082cf6c1c019824eaf',
  '饺子': '/_blob/f19e47017b5458b314f19d8269235865',
  '介绍': '/_blob/41ae5b93e689b97bb5b4153577c37ae9',
  '咖啡': '/_blob/9dffe836c0ef95470605cd1595cf03c8',
  '地铁': '/_blob/37d20889e48c180d6d292e668b98feaf',
  '游泳': '/_blob/e75545cc7c16023e45a43502f853e009',
  '考试': '/_blob/bf49591fe866b40cc1f819f1e6da03e3',
  '事情': '/_blob/65f60772b172f3d70058237254aac3dc',
  '过年': '/_blob/fe11dc2b5d4a4f61849e92531f52b28b',
  '姓': '/_blob/7915b22160c8a9cc989ab965d8038975',
  '习惯': '/_blob/9bb252f05c7f5346136616fdc5320cab',
  '方便': '/_blob/b7e1002ee61bc2cbac87b8a51de43607',
  '洗澡': '/_blob/982fe356e334c3398a75977d587c3efd',
  '地图': '/_blob/ff50bc198f1dfcff0e193e933f6b2f75',
  '伞': '/_blob/8260d4609182819f6077b7425cbec581',
  '行李': '/_blob/e4ef1d5f43c2db8c79df4a97ccde4463',
  '护照': '/_blob/84e5c3df5ecc01fd94efd19c3cf807c1',
  '选择': '/_blob/c12c44a803aa0dcc91f382ca1fa0214f',
  '简单': '/_blob/7926d9096efd90240e4258f7615fcd22',
  '图书馆': '/_blob/bdc4b1b3acbe581499ca0ba86cc8f466',
  '解决': '/_blob/f13522bf22d1262ea05e4f0ef2af0da6',
  '会议': '/_blob/f5767e8f68e8c18940a14f3496ccd6ab',
  '同事': '/_blob/ede6052c5a4b1fd8aab6c6c548763bd7',
  '大熊猫': '/_blob/cced8ec09428fe3fd272cf6579323a0b',
  '比赛': '/_blob/af7a3348529b51a5c01245098568929c',
  '高铁': '/_blob/10dfee9fcad69c9a2f860a153fac6493',
  '文化': '/_blob/7ab93eaa50bb5fc42791a788351130bc',
  '节日': '/_blob/281468ffb66514bed544f336ccf3e54f',
  '筷子': '/_blob/589039a721e35714c4a72005506d3e5b',
  '辣': '/_blob/1845b3e3038929f3adabfb95100e1025',
  '菜单': '/_blob/da17ee2f2ea05243f27bd6393d6a5a10',
  '碗': '/_blob/83a51d58446a7c744078a073508673d0',
  '提高': '/_blob/512cd57444d6b7a1a512834340c9aa0d',
  '坚持': '/_blob/3bc8d2ae52f833abcb40022ef66b7b04',
  '照顾': '/_blob/d3c29998a995297262ddcdac487dab72',
  '便宜': '/_blob/641b44c12a1ae54993bf3eee1383569c',
  '过去我住得很远，现在住在学校附近。': '/_blob/5a92d94200ede24ab491c7e684fde127',
  '我们明天上午十点在公园见面。': '/_blob/063a4316a1b0c072e12411ff1dfd2e60',
  '我买了一本新的汉语字典。': '/_blob/e5b5c067a2d214dc5d7edb3b844908bf',
  '我决定明年去中国工作。': '/_blob/146a689a3587b8378bc37cf9ca6ce8a6',
  '这个图书馆的环境非常安静。': '/_blob/19579203d41ca12b2d72f3ed0de3ea0b',
  '请帮我拿一下那张地图。': '/_blob/6493fe2a4bdbc5e322704fce3048162f',
  '外面下雨了，记得带一把伞。': '/_blob/e6955a1d65b1d8208d4aaba5b49fd0ac',
  '你可以选择自己喜欢的颜色。': '/_blob/b66f8eb211f35c59e354642f20d68d1f',
  '我们一定能解决这个问题。': '/_blob/492aba3710074cb9eb0d26a696c9faca',
  '这个问题很简单，不用担心。': '/_blob/bed9688fbb2a4eaf1510b7980665fa66',
  '他是我的好朋友。': '/_blob/1b999a7049c36b8f9b80ce656dd92765',
  '今天的天气很好。': '/_blob/655f8ca91a35d7d7d061232ec0030df7',
  '谢谢你来看我。': '/_blob/aab85177d7f7df691f1d026ab78b0e62',
  '我晚上十点睡觉。': '/_blob/09138399f05b2312dde4c49db0029cb8',
  '请不要在这里说话。': '/_blob/2dc2b23710843ac1658102ba256ecbb6',
  '这件衣服很漂亮。': '/_blob/fc0e5f33ce222275b7122417949908b9',
  '我在学校学习汉语。': '/_blob/042ef34e5da39506bbc00591afd4e0ac',
  '我买了一本中文书。': '/_blob/f6d618e7a39517740387a1156d726e70',
  '她是我的汉语老师。': '/_blob/f03a132417414a733a244c92943d20d5',
  '我爸爸在医院工作。': '/_blob/a881214d46b51a7a19f53a66cbaed657',
  '这家公司很大。': '/_blob/d4de3bced9e3e0991fb1aa94276573ff',
  '请喝一杯热茶。': '/_blob/ad026419e6f3c04a817b332c08eb02e3',
  '我很喜欢吃饺子。': '/_blob/c84c51e4ccde7011816978f9e9ba452c',
  '这个苹果很便宜。': '/_blob/c90d7e817fc2640c38f764bcf3c720c7',
  '我来介绍一下我的朋友。': '/_blob/2811f9fd5a52be6e45ce1e6234f4380b',
  '前面就是地铁站。': '/_blob/950280cb934cc931db22a861913dc2de',
  '桌子上的花很漂亮。': '/_blob/bd0d99da5afdf7686d68161610b1da15',
  '明年我想去中国旅游。': '/_blob/2a2c3d14edaeffd79996434334fd8093',
  '我早上喝一杯咖啡。': '/_blob/5c5c0c8f6f4d8414bd04ea592ca13c18',
  '我每天坐地铁上班。': '/_blob/3805c7670fa6e5c698b857da825aaad6',
  '谢谢你今天来帮忙。': '/_blob/da1cb340cf1bab23f22dfe5c65e088c1',
  '天气很热，我们去游泳吧。': '/_blob/35a5edd3b581102156265286f1163a9b',
  '下个星期我们有考试。': '/_blob/d31d9ee2a3d50c674f7c7eda0cb77b8d',
  '今天我有很多事情。': '/_blob/cf708cc64aaffb912f6d5cbfd246460e',
  '我已经准备好考试了。': '/_blob/a6b3846a708bbd952de8daa8fad81239',
  '今年我回家和家人过年。': '/_blob/3313d52ee5e7868304e061807fccd46d',
  '你姓什么？': '/_blob/105a4e9e66afd54adfe3401780506c87',
  '他每天坚持跑步。': '/_blob/ff3ad6502129665e9ce4b4e8352ecf52',
  '她在家照顾妈妈。': '/_blob/4741b81c329ef170878da1dd041b9e76',
  '这个菜有点儿辣。': '/_blob/6e494e947b7bd64115259f768d1bb013',
  '请问可以看菜单吗？': '/_blob/5643dbbbd7573caf8fb63fe098798130',
  '我要两碗米饭。': '/_blob/b1c59273851e0e63b2ab20342fd7d32f',
  '我的汉语提高了很多。': '/_blob/cadbadcbfd0a11d8c10553a20e1cff36'
};
// @unit VOCAB_MW_PINYIN
var VOCAB_MW_PINYIN = { '本': 'běn', '张': 'zhāng', '把': 'bǎ', '件': 'jiàn', '家': 'jiā', '杯': 'bēi', '次': 'cì', '双': 'shuāng' };
// @unit VOCAB_TOPICS_BY_LEVEL
var VOCAB_TOPICS_BY_LEVEL = {
  1: ['All', 'Basic Info', 'Daily Life', 'Education', 'Workplace', 'Culture & Traditions'],
  2: ['All', 'Basic Info', 'Daily Life', 'Education', 'Workplace', 'Culture & Traditions'],
  3: ['All', 'Daily Life', 'Education', 'Workplace', 'Nature & Environment', 'Contemporary Society', 'Culture & Traditions']
};
// @unit VOCAB_LEVEL_PROGRESS
var VOCAB_LEVEL_PROGRESS = {
  1: { overdue: 1, mastered: 180, learning: 48, dailyDone: 0, newSubtitle: 'Daily Life & Study' },
  2: { overdue: 1, mastered: 260, learning: 64, dailyDone: 0, newSubtitle: 'Daily Life & Work' },
  3: { overdue: 1, mastered: 420, learning: 96, dailyDone: 0, newSubtitle: 'Daily Life to Nature' }
};
// @unit VOCAB_CATALOG_BY_LEVEL
// Single master word catalogue per unlocked HSK level (data/hsk/2025/ field names, V2 curriculum order, V4 level-gated measure words).
var VOCAB_CATALOG_BY_LEVEL = {
  1: [
    {
      word: '朋友', pinyin: 'péngyou', level: 1, alsoInLevels: [], meanings: ['friend'], pos: 'noun', measureWords: [], topic: 'Basic Info', status: 'new',
      parts: [{ c: '朋', p: 'péng', g: 'companion' }, { c: '友', p: 'yǒu', g: 'friend' }],
      exBefore: '他是我的好', exAfter: '。', exPinyin: 'Tā shì wǒ de hǎo péngyou.', exEnglish: 'He is my good friend.', sentAudio: true
    },
    {
      word: '天气', pinyin: 'tiānqì', level: 1, alsoInLevels: [], meanings: ['weather'], pos: 'noun', measureWords: [], topic: 'Basic Info', status: 'due',
      parts: [{ c: '天', p: 'tiān', g: 'sky, day' }, { c: '气', p: 'qì', g: 'air, weather' }],
      exBefore: '今天的', exAfter: '很好。', exPinyin: 'Jīntiān de tiānqì hěn hǎo.', exEnglish: "Today's weather is very nice.", sentAudio: true
    },
    {
      word: '谢谢', pinyin: 'xièxie', level: 1, alsoInLevels: [], meanings: ['to thank, thanks'], pos: 'verb', measureWords: [], topic: 'Daily Life', status: 'new',
      parts: [{ c: '谢', p: 'xiè', g: 'to thank' }, { c: '谢', p: 'xie', g: 'neutral tone' }],
      exBefore: '', exAfter: '你来看我。', exPinyin: 'Xièxie nǐ lái kàn wǒ.', exEnglish: 'Thank you for coming to see me.', sentAudio: true
    },
    {
      word: '睡觉', pinyin: 'shuìjiào', level: 1, alsoInLevels: [], meanings: ['to sleep, go to bed'], pos: 'verb', measureWords: [], topic: 'Daily Life',
      separable: true, grammarId: 'G1-007',
      grammarNote: 'Separable verb: put 了 (le) or a duration inside — 我睡了八个小时觉 (wǒ shuì le bā gè xiǎoshí jiào).',
      noteTone: 'green', status: 'new',
      parts: [{ c: '睡', p: 'shuì', g: 'sleep' }, { c: '觉', p: 'jiào', g: 'sleep, nap' }],
      exBefore: '我晚上十点', exAfter: '。', exPinyin: 'Wǒ wǎnshang shí diǎn shuìjiào.', exEnglish: 'I go to bed at 10 p.m.', sentAudio: true
    },
    {
      word: '说话', pinyin: 'shuōhuà', level: 1, alsoInLevels: [], meanings: ['to speak, to talk'], pos: 'verb', measureWords: [], topic: 'Daily Life',
      separable: true, grammarId: 'G1-007',
      grammarNote: 'Separable verb: insert 了 (le) or a modifier inside — 他和朋友说了很多话 (tā hé péngyou shuō le hěn duō huà).',
      noteTone: 'green', status: 'due',
      parts: [{ c: '说', p: 'shuō', g: 'speak, say' }, { c: '话', p: 'huà', g: 'speech, words' }],
      exBefore: '请不要在这里', exAfter: '。', exPinyin: 'Qǐng búyào zài zhèlǐ shuōhuà.', exEnglish: 'Please do not talk here.', sentAudio: true
    },
    {
      word: '衣服', pinyin: 'yīfu', level: 1, alsoInLevels: [], meanings: ['clothes'], pos: 'noun', measureWords: ['件'], topic: 'Daily Life', status: 'due',
      parts: [{ c: '衣', p: 'yī', g: 'clothing' }, { c: '服', p: 'fú', g: 'garment' }],
      exBefore: '这件', exAfter: '很漂亮。', exPinyin: 'Zhè jiàn yīfu hěn piàoliang.', exEnglish: 'This piece of clothing is very pretty.', sentAudio: true
    },
    {
      word: '学习', pinyin: 'xuéxí', level: 1, alsoInLevels: [], meanings: ['to learn, to study'], pos: 'verb', measureWords: [], topic: 'Education', status: 'due',
      parts: [{ c: '学', p: 'xué', g: 'study' }, { c: '习', p: 'xí', g: 'practice' }],
      exBefore: '我在学校', exAfter: '汉语。', exPinyin: 'Wǒ zài xuéxiào xuéxí Hànyǔ.', exEnglish: 'I study Chinese at school.', sentAudio: true
    },
    {
      word: '书', pinyin: 'shū', level: 1, alsoInLevels: [], meanings: ['book'], pos: 'noun', measureWords: ['本'], topic: 'Education', status: 'mastered',
      parts: [{ c: '书', p: 'shū', g: 'book' }],
      exBefore: '我买了一本中文', exAfter: '。', exPinyin: 'Wǒ mǎi le yì běn Zhōngwén shū.', exEnglish: 'I bought a Chinese book.', sentAudio: true
    },
    {
      word: '老师', pinyin: 'lǎoshī', level: 1, alsoInLevels: [], meanings: ['teacher'], pos: 'noun', measureWords: [], topic: 'Education', status: 'new',
      parts: [{ c: '老', p: 'lǎo', g: 'senior, respectful' }, { c: '师', p: 'shī', g: 'teacher, master' }],
      exBefore: '她是我的汉语', exAfter: '。', exPinyin: 'Tā shì wǒ de Hànyǔ lǎoshī.', exEnglish: 'She is my Chinese teacher.', sentAudio: true
    },
    {
      word: '工作', pinyin: 'gōngzuò', level: 1, alsoInLevels: [], meanings: ['to work; job'], pos: 'verb / noun', measureWords: [], topic: 'Workplace', status: 'new',
      parts: [{ c: '工', p: 'gōng', g: 'work, craft' }, { c: '作', p: 'zuò', g: 'do, make' }],
      exBefore: '我爸爸在医院', exAfter: '。', exPinyin: 'Wǒ bàba zài yīyuàn gōngzuò.', exEnglish: 'My dad works at a hospital.', sentAudio: true
    },
    {
      word: '公司', pinyin: 'gōngsī', level: 1, alsoInLevels: [], meanings: ['company, firm'], pos: 'noun', measureWords: ['家'], topic: 'Workplace', status: 'learning',
      parts: [{ c: '公', p: 'gōng', g: 'public, joint' }, { c: '司', p: 'sī', g: 'manage, office' }],
      exBefore: '这家', exAfter: '很大。', exPinyin: 'Zhè jiā gōngsī hěn dà.', exEnglish: 'This company is very big.', sentAudio: true
    },
    {
      word: '茶', pinyin: 'chá', level: 1, alsoInLevels: [], meanings: ['tea'], pos: 'noun', measureWords: ['杯'], topic: 'Culture & Traditions', status: 'mastered',
      parts: [{ c: '茶', p: 'chá', g: 'tea' }],
      exBefore: '请喝一杯热', exAfter: '。', exPinyin: 'Qǐng hē yì bēi rè chá.', exEnglish: 'Please have a cup of hot tea.', sentAudio: true
    },
    {
      word: '饺子', pinyin: 'jiǎozi', level: 1, alsoInLevels: [], meanings: ['dumpling'], pos: 'noun', measureWords: [], topic: 'Culture & Traditions', status: 'mistake',
      parts: [{ c: '饺', p: 'jiǎo', g: 'dumpling' }, { c: '子', p: 'zi', g: 'noun suffix' }],
      exBefore: '我很喜欢吃', exAfter: '。', exPinyin: 'Wǒ hěn xǐhuan chī jiǎozi.', exEnglish: 'I really like eating dumplings.', sentAudio: true
    },
    {
      word: '便宜', pinyin: 'piányi', level: 1, alsoInLevels: [], meanings: ['cheap, inexpensive'], pos: 'adjective', measureWords: [], topic: 'Daily Life', status: 'mistake',
      parts: [{ c: '便', p: 'pián', g: 'cheap (in this word)' }, { c: '宜', p: 'yi', g: 'suitable' }],
      exBefore: '这个苹果很', exAfter: '。', exPinyin: 'Zhège píngguǒ hěn piányi.', exEnglish: 'This apple is very cheap.', sentAudio: true
    }
  ],
  2: [
    {
      word: '介绍', pinyin: 'jièshào', level: 2, alsoInLevels: [], meanings: ['to introduce'], pos: 'verb', measureWords: [], topic: 'Basic Info', status: 'due',
      parts: [{ c: '介', p: 'jiè', g: 'between, introduce' }, { c: '绍', p: 'shào', g: 'connect, introduce' }],
      exBefore: '我来', exAfter: '一下我的朋友。', exPinyin: 'Wǒ lái jièshào yíxià wǒ de péngyou.', exEnglish: 'Let me introduce my friend.', sentAudio: true
    },
    {
      word: '站', pinyin: 'zhàn', level: 2, alsoInLevels: [3], meanings: ['station, stop'], pos: 'noun', measureWords: [], topic: 'Daily Life', status: 'new',
      parts: [{ c: '站', p: 'zhàn', g: 'station, stop' }],
      exBefore: '前面就是地铁', exAfter: '。', exPinyin: 'Qiánmiàn jiù shì dìtiě zhàn.', exEnglish: 'The subway station is right ahead.', sentAudio: true
    },
    {
      word: '花', pinyin: 'huā', level: 2, alsoInLevels: [6], meanings: ['flower, blossom'], pos: 'noun', measureWords: [], topic: 'Daily Life', status: 'new',
      parts: [{ c: '花', p: 'huā', g: 'flower, blossom' }],
      exBefore: '桌子上的', exAfter: '很漂亮。', exPinyin: 'Zhuōzi shàng de huā hěn piàoliang.', exEnglish: 'The flowers on the table are very pretty.', sentAudio: true
    },
    {
      word: '旅游', pinyin: 'lǚyóu', level: 2, alsoInLevels: [], meanings: ['to travel; trip'], pos: 'verb', measureWords: [], topic: 'Daily Life', status: 'new',
      parts: [{ c: '旅', p: 'lǚ', g: 'travel, journey' }, { c: '游', p: 'yóu', g: 'tour, roam' }],
      exBefore: '明年我想去中国', exAfter: '。', exPinyin: 'Míngnián wǒ xiǎng qù Zhōngguó lǚyóu.', exEnglish: 'Next year I want to travel to China.', sentAudio: true
    },
    {
      word: '咖啡', pinyin: 'kāfēi', level: 2, alsoInLevels: [], meanings: ['coffee'], pos: 'noun', measureWords: ['杯'], topic: 'Daily Life', status: 'due',
      parts: [{ c: '咖', p: 'kā', g: 'coffee (phonetic)' }, { c: '啡', p: 'fēi', g: 'coffee (phonetic)' }],
      exBefore: '我早上喝一杯', exAfter: '。', exPinyin: 'Wǒ zǎoshang hē yì bēi kāfēi.', exEnglish: 'I drink a cup of coffee in the morning.', sentAudio: true
    },
    {
      word: '地铁', pinyin: 'dìtiě', level: 2, alsoInLevels: [], meanings: ['subway, metro'], pos: 'noun', measureWords: [], topic: 'Daily Life', status: 'mastered',
      parts: [{ c: '地', p: 'dì', g: 'earth, ground' }, { c: '铁', p: 'tiě', g: 'iron, rail' }],
      exBefore: '我每天坐', exAfter: '上班。', exPinyin: 'Wǒ měi tiān zuò dìtiě shàngbān.', exEnglish: 'I take the subway to work every day.', sentAudio: true
    },
    {
      word: '帮忙', pinyin: 'bāngmáng', level: 2, alsoInLevels: [], meanings: ['to help, lend a hand'], pos: 'verb', measureWords: [], topic: 'Daily Life',
      separable: true, grammarId: 'G2-005',
      grammarNote: 'Separable verb: put an object or measure word inside — 谢谢你帮了我一个大忙 (xièxie nǐ bāng le wǒ yí gè dà máng).',
      noteTone: 'green', status: 'new',
      parts: [{ c: '帮', p: 'bāng', g: 'help, assist' }, { c: '忙', p: 'máng', g: 'busy, task' }],
      exBefore: '谢谢你今天来', exAfter: '。', exPinyin: 'Xièxie nǐ jīntiān lái bāngmáng.', exEnglish: 'Thank you for coming to help today.', sentAudio: true
    },
    {
      word: '游泳', pinyin: 'yóuyǒng', level: 2, alsoInLevels: [], meanings: ['to swim; swimming'], pos: 'verb', measureWords: [], topic: 'Daily Life',
      separable: true, grammarId: 'G2-005',
      grammarNote: 'Separable verb: insert 了 (le) and a duration inside — 我游了一个小时泳 (wǒ yóu le yí gè xiǎoshí yǒng).',
      noteTone: 'green', status: 'mistake',
      parts: [{ c: '游', p: 'yóu', g: 'swim' }, { c: '泳', p: 'yǒng', g: 'swim' }],
      exBefore: '天气很热，我们去', exAfter: '吧。', exPinyin: 'Tiānqì hěn rè, wǒmen qù yóuyǒng ba.', exEnglish: 'The weather is hot; let us go swimming.', sentAudio: true
    },
    {
      word: '考试', pinyin: 'kǎoshì', level: 2, alsoInLevels: [], meanings: ['exam; to take an exam'], pos: 'verb / noun', measureWords: ['次'], topic: 'Education', status: 'due',
      parts: [{ c: '考', p: 'kǎo', g: 'test, examine' }, { c: '试', p: 'shì', g: 'try, exam' }],
      exBefore: '下个星期我们有', exAfter: '。', exPinyin: 'Xià gè xīngqī wǒmen yǒu kǎoshì.', exEnglish: 'We have an exam next week.', sentAudio: true
    },
    {
      word: '事情', pinyin: 'shìqing', level: 2, alsoInLevels: [], meanings: ['matter, affair, task'], pos: 'noun', measureWords: ['件'], topic: 'Workplace', status: 'learning',
      parts: [{ c: '事', p: 'shì', g: 'matter, business' }, { c: '情', p: 'qing', g: 'situation' }],
      exBefore: '今天我有很多', exAfter: '。', exPinyin: 'Jīntiān wǒ yǒu hěn duō shìqing.', exEnglish: 'I have many things to do today.', sentAudio: true
    },
    {
      word: '准备', pinyin: 'zhǔnbèi', level: 2, alsoInLevels: [], meanings: ['to prepare; preparation'], pos: 'verb', measureWords: [], topic: 'Workplace', status: 'new',
      parts: [{ c: '准', p: 'zhǔn', g: 'exact, ready' }, { c: '备', p: 'bèi', g: 'prepare, equip' }],
      exBefore: '我已经', exAfter: '好考试了。', exPinyin: 'Wǒ yǐjīng zhǔnbèi hǎo kǎoshì le.', exEnglish: 'I am already prepared for the exam.', sentAudio: true
    },
    {
      word: '过年', pinyin: 'guònián', level: 2, alsoInLevels: [], meanings: ['to celebrate Spring Festival'], pos: 'verb', measureWords: [], topic: 'Culture & Traditions', status: 'due',
      parts: [{ c: '过', p: 'guò', g: 'spend, celebrate' }, { c: '年', p: 'nián', g: 'year, New Year' }],
      exBefore: '今年我回家和家人', exAfter: '。', exPinyin: 'Jīnnián wǒ huí jiā hé jiārén guònián.', exEnglish: 'This year I am going home to celebrate Spring Festival with family.', sentAudio: true
    },
    {
      word: '姓', pinyin: 'xìng', level: 2, alsoInLevels: [], meanings: ['surname; to be surnamed'], pos: 'noun / verb', measureWords: [], topic: 'Culture & Traditions', status: 'mastered',
      parts: [{ c: '姓', p: 'xìng', g: 'surname' }],
      exBefore: '你', exAfter: '什么？', exPinyin: 'Nǐ xìng shénme?', exEnglish: 'What is your surname?', sentAudio: true
    }
  ],
  3: [
    {
      word: '过去', pinyin: 'guòqù', level: 2, alsoInLevels: [3], newSenseAt: 3, meanings: ['the past'], pos: 'noun', measureWords: [], topic: 'Daily Life',
      grammarNote: 'Earlier at HSK 2: verb "to go over, pass by". At HSK 3 you add the noun sense.',
      noteTone: 'purple', status: 'new',
      parts: [{ c: '过', p: 'guò', g: 'pass, cross' }, { c: '去', p: 'qù', g: 'go' }],
      exBefore: '', exAfter: '我住得很远，现在住在学校附近。',
      exPinyin: 'Guòqù wǒ zhù de hěn yuǎn, xiànzài zhù zài xuéxiào fùjìn.',
      exEnglish: 'In the past I lived far away; now I live near the school.', sentAudio: true
    },
    {
      word: '站', pinyin: 'zhàn', level: 2, alsoInLevels: [3], newSenseAt: 3, meanings: ['to stand'], pos: 'verb', measureWords: [], topic: 'Daily Life',
      grammarNote: 'Earlier at HSK 2: noun "station, stop". At HSK 3 you add the verb sense.',
      noteTone: 'purple', status: 'learning',
      parts: [{ c: '站', p: 'zhàn', g: 'stand, halt' }],
      exBefore: '请大家', exAfter: '起来。', exPinyin: 'Qǐng dàjiā zhàn qǐlái.', exEnglish: 'Please everyone stand up.', sentAudio: false
    },
    {
      word: '习惯', pinyin: 'xíguàn', level: 3, alsoInLevels: [], meanings: ['habit; to be used to'], pos: 'noun / verb', measureWords: [], topic: 'Daily Life', status: 'learning',
      parts: [{ c: '习', p: 'xí', g: 'practice, habit' }, { c: '惯', p: 'guàn', g: 'accustomed' }],
      exBefore: '我', exAfter: '早睡早起。', exPinyin: 'Wǒ xíguàn zǎo shuì zǎo qǐ.', exEnglish: 'I am used to going to bed early and getting up early.', sentAudio: false
    },
    {
      word: '方便', pinyin: 'fāngbiàn', level: 3, alsoInLevels: [], meanings: ['convenient'], pos: 'adjective', measureWords: [], topic: 'Daily Life', status: 'mastered',
      parts: [{ c: '方', p: 'fāng', g: 'way, method' }, { c: '便', p: 'biàn', g: 'handy, convenient' }],
      exBefore: '坐地铁上班很', exAfter: '。', exPinyin: 'Zuò dìtiě shàngbān hěn fāngbiàn.', exEnglish: 'Taking the subway to work is very convenient.', sentAudio: false
    },
    {
      word: '见面', pinyin: 'jiànmiàn', level: 3, alsoInLevels: [], meanings: ['to meet, see each other'], pos: 'verb', measureWords: [], topic: 'Daily Life',
      separable: true, grammarId: 'G3-005',
      grammarNote: 'Separable verb: insert 过 (guò) / 了 (le) or a measure word inside — 我们只见过一次面 (wǒmen zhǐ jiàn guo yí cì miàn).',
      noteTone: 'green', status: 'new',
      parts: [{ c: '见', p: 'jiàn', g: 'see, meet' }, { c: '面', p: 'miàn', g: 'face, side' }],
      exBefore: '我们明天上午十点在公园', exAfter: '。',
      exPinyin: 'Wǒmen míngtiān shàngwǔ shí diǎn zài gōngyuán jiànmiàn.',
      exEnglish: 'We are meeting at the park at 10 a.m. tomorrow.', sentAudio: true
    },
    {
      word: '洗澡', pinyin: 'xǐzǎo', level: 3, alsoInLevels: [], meanings: ['to take a shower, bathe'], pos: 'verb', measureWords: [], topic: 'Daily Life',
      separable: true, grammarId: 'G3-005',
      grammarNote: 'Separable verb: insert 了 (le) and a measure word inside — 我洗了一个澡 (wǒ xǐ le yí gè zǎo).',
      noteTone: 'green', status: 'learning',
      parts: [{ c: '洗', p: 'xǐ', g: 'wash' }, { c: '澡', p: 'zǎo', g: 'bath' }],
      exBefore: '我晚上先', exAfter: '再睡觉。', exPinyin: 'Wǒ wǎnshang xiān xǐzǎo zài shuìjiào.', exEnglish: 'In the evening I shower first and then go to bed.', sentAudio: false
    },
    {
      word: '地图', pinyin: 'dìtú', level: 3, alsoInLevels: [], meanings: ['map'], pos: 'noun', measureWords: ['张'], topic: 'Daily Life', status: 'due',
      parts: [{ c: '地', p: 'dì', g: 'earth, ground' }, { c: '图', p: 'tú', g: 'picture, chart' }],
      exBefore: '请帮我拿一下那张', exAfter: '。',
      exPinyin: 'Qǐng bāng wǒ ná yíxià nà zhāng dìtú.',
      exEnglish: 'Please hand me that map.', sentAudio: true
    },
    {
      word: '伞', pinyin: 'sǎn', level: 3, alsoInLevels: [], meanings: ['umbrella'], pos: 'noun', measureWords: ['把'], topic: 'Daily Life', status: 'mistake',
      parts: [{ c: '伞', p: 'sǎn', g: 'umbrella' }],
      exBefore: '外面下雨了，记得带一把', exAfter: '。',
      exPinyin: 'Wàimiàn xiàyǔ le, jìde dài yì bǎ sǎn.',
      exEnglish: 'It is raining outside; remember to bring an umbrella.', sentAudio: true
    },
    {
      word: '行李', pinyin: 'xíngli', level: 3, alsoInLevels: [], meanings: ['luggage'], pos: 'noun', measureWords: ['件'], topic: 'Daily Life', status: 'mastered',
      parts: [{ c: '行', p: 'xíng', g: 'travel' }, { c: '李', p: 'li', g: 'luggage' }],
      exBefore: '请拿好你的', exAfter: '。', exPinyin: 'Qǐng ná hǎo nǐ de xíngli.', exEnglish: 'Please hold on to your luggage.', sentAudio: false
    },
    {
      word: '护照', pinyin: 'hùzhào', level: 3, alsoInLevels: [], meanings: ['passport'], pos: 'noun', measureWords: ['本'], topic: 'Daily Life', status: 'mastered',
      parts: [{ c: '护', p: 'hù', g: 'protect' }, { c: '照', p: 'zhào', g: 'permit, photo' }],
      exBefore: '出国别忘了带', exAfter: '。', exPinyin: 'Chūguó bié wàng le dài hùzhào.', exEnglish: 'Do not forget to bring your passport when going abroad.', sentAudio: false
    },
    {
      word: '选择', pinyin: 'xuǎnzé', level: 3, alsoInLevels: [], meanings: ['to choose; choice'], pos: 'verb / noun', measureWords: [], topic: 'Education', status: 'due',
      parts: [{ c: '选', p: 'xuǎn', g: 'select' }, { c: '择', p: 'zé', g: 'pick, choose' }],
      exBefore: '你可以', exAfter: '自己喜欢的颜色。',
      exPinyin: 'Nǐ kěyǐ xuǎnzé zìjǐ xǐhuan de yánsè.',
      exEnglish: 'You can choose the color you like.', sentAudio: true
    },
    {
      word: '简单', pinyin: 'jiǎndān', level: 3, alsoInLevels: [], meanings: ['simple, easy'], pos: 'adjective', measureWords: [], topic: 'Education', status: 'due',
      parts: [{ c: '简', p: 'jiǎn', g: 'brief, simple' }, { c: '单', p: 'dān', g: 'single' }],
      exBefore: '这个问题很', exAfter: '，不用担心。',
      exPinyin: 'Zhège wèntí hěn jiǎndān, búyòng dānxīn.',
      exEnglish: 'This question is very simple, no need to worry.', sentAudio: true
    },
    {
      word: '图书馆', pinyin: 'túshūguǎn', level: 3, alsoInLevels: [], meanings: ['library'], pos: 'noun', measureWords: ['家'], topic: 'Education', status: 'mastered',
      parts: [{ c: '图', p: 'tú', g: 'chart, book' }, { c: '书', p: 'shū', g: 'book' }, { c: '馆', p: 'guǎn', g: 'hall, building' }],
      exBefore: '我常去', exAfter: '看书。', exPinyin: 'Wǒ cháng qù túshūguǎn kàn shū.', exEnglish: 'I often go to the library to read.', sentAudio: false
    },
    {
      word: '字典', pinyin: 'zìdiǎn', level: 3, alsoInLevels: [], meanings: ['dictionary'], pos: 'noun', measureWords: ['本'], topic: 'Education', status: 'new',
      parts: [{ c: '字', p: 'zì', g: 'character' }, { c: '典', p: 'diǎn', g: 'canon, book' }],
      exBefore: '我买了一本新的汉语', exAfter: '。',
      exPinyin: 'Wǒ mǎi le yì běn xīn de Hànyǔ zìdiǎn.',
      exEnglish: 'I bought a new Chinese dictionary.', sentAudio: true
    },
    {
      word: '解决', pinyin: 'jiějué', level: 3, alsoInLevels: [], meanings: ['to solve, resolve'], pos: 'verb', measureWords: [], topic: 'Workplace', status: 'due',
      parts: [{ c: '解', p: 'jiě', g: 'untie, solve' }, { c: '决', p: 'jué', g: 'decide' }],
      exBefore: '我们一定能', exAfter: '这个问题。',
      exPinyin: 'Wǒmen yídìng néng jiějué zhège wèntí.',
      exEnglish: 'We can definitely solve this problem.', sentAudio: true
    },
    {
      word: '决定', pinyin: 'juédìng', level: 3, alsoInLevels: [], meanings: ['to decide; decision'], pos: 'verb / noun', measureWords: [], topic: 'Workplace', status: 'new',
      parts: [{ c: '决', p: 'jué', g: 'decide' }, { c: '定', p: 'dìng', g: 'settle, fix' }],
      exBefore: '我', exAfter: '明年去中国工作。',
      exPinyin: 'Wǒ juédìng míngnián qù Zhōngguó gōngzuò.',
      exEnglish: 'I decided to go work in China next year.', sentAudio: true
    },
    {
      word: '会议', pinyin: 'huìyì', level: 3, alsoInLevels: [], meanings: ['meeting, conference'], pos: 'noun', measureWords: [], topic: 'Workplace', status: 'learning',
      parts: [{ c: '会', p: 'huì', g: 'gather, meeting' }, { c: '议', p: 'yì', g: 'discuss' }],
      exBefore: '下午三点有一个', exAfter: '。', exPinyin: 'Xiàwǔ sān diǎn yǒu yí gè huìyì.', exEnglish: 'There is a meeting at 3 p.m.', sentAudio: false
    },
    {
      word: '同事', pinyin: 'tóngshì', level: 3, alsoInLevels: [], meanings: ['colleague, co-worker'], pos: 'noun', measureWords: [], topic: 'Workplace', status: 'mastered',
      parts: [{ c: '同', p: 'tóng', g: 'same, together' }, { c: '事', p: 'shì', g: 'work, affair' }],
      exBefore: '他是我公司的', exAfter: '。', exPinyin: 'Tā shì wǒ gōngsī de tóngshì.', exEnglish: 'He is a colleague at my company.', sentAudio: false
    },
    {
      word: '环境', pinyin: 'huánjìng', level: 3, alsoInLevels: [], meanings: ['environment, surroundings'], pos: 'noun', measureWords: [], topic: 'Nature & Environment', status: 'new',
      parts: [{ c: '环', p: 'huán', g: 'surround' }, { c: '境', p: 'jìng', g: 'place, area' }],
      exBefore: '这个图书馆的', exAfter: '非常安静。',
      exPinyin: 'Zhège túshūguǎn de huánjìng fēicháng ānjìng.',
      exEnglish: 'The environment of this library is very quiet.', sentAudio: true
    },
    {
      word: '大熊猫', pinyin: 'dàxióngmāo', level: 3, alsoInLevels: [], meanings: ['giant panda'], pos: 'noun', measureWords: [], topic: 'Nature & Environment', status: 'learning',
      parts: [{ c: '大', p: 'dà', g: 'big, giant' }, { c: '熊', p: 'xióng', g: 'bear' }, { c: '猫', p: 'māo', g: 'cat' }],
      exBefore: '孩子们都喜欢', exAfter: '。', exPinyin: 'Háizimen dōu xǐhuan dàxióngmāo.', exEnglish: 'Children all like giant pandas.', sentAudio: false
    },
    {
      word: '比赛', pinyin: 'bǐsài', level: 3, alsoInLevels: [], meanings: ['match, competition'], pos: 'noun / verb', measureWords: ['次'], topic: 'Contemporary Society', status: 'mastered',
      parts: [{ c: '比', p: 'bǐ', g: 'compare, compete' }, { c: '赛', p: 'sài', g: 'match, race' }],
      exBefore: '明天有足球', exAfter: '。', exPinyin: 'Míngtiān yǒu zúqiú bǐsài.', exEnglish: 'There is a football match tomorrow.', sentAudio: false
    },
    {
      word: '高铁', pinyin: 'gāotiě', level: 3, alsoInLevels: [], meanings: ['high-speed rail'], pos: 'noun', measureWords: [], topic: 'Contemporary Society', status: 'learning',
      parts: [{ c: '高', p: 'gāo', g: 'high' }, { c: '铁', p: 'tiě', g: 'iron, railway' }],
      exBefore: '坐', exAfter: '去旅游很快。', exPinyin: 'Zuò gāotiě qù lǚyóu hěn kuài.', exEnglish: 'Taking the high-speed rail to travel is very fast.', sentAudio: false
    },
    {
      word: '文化', pinyin: 'wénhuà', level: 3, alsoInLevels: [], meanings: ['culture, civilization'], pos: 'noun', measureWords: [], topic: 'Culture & Traditions', status: 'mastered',
      parts: [{ c: '文', p: 'wén', g: 'writing, culture' }, { c: '化', p: 'huà', g: 'transform, -ization' }],
      exBefore: '我对中国', exAfter: '很感兴趣。', exPinyin: 'Wǒ duì Zhōngguó wénhuà hěn gǎn xìngqù.', exEnglish: 'I am very interested in Chinese culture.', sentAudio: false
    },
    {
      word: '节日', pinyin: 'jiérì', level: 3, alsoInLevels: [], meanings: ['festival, holiday'], pos: 'noun', measureWords: [], topic: 'Culture & Traditions', status: 'learning',
      parts: [{ c: '节', p: 'jié', g: 'festival, season' }, { c: '日', p: 'rì', g: 'day' }],
      exBefore: '过年是中国重要的', exAfter: '。', exPinyin: 'Guònián shì Zhōngguó zhòngyào de jiérì.', exEnglish: 'Spring Festival is an important festival in China.', sentAudio: false
    },
    {
      word: '筷子', pinyin: 'kuàizi', level: 3, alsoInLevels: [], meanings: ['chopsticks'], pos: 'noun', measureWords: ['双'], topic: 'Culture & Traditions', status: 'mastered',
      parts: [{ c: '筷', p: 'kuài', g: 'chopsticks' }, { c: '子', p: 'zi', g: 'noun suffix' }],
      exBefore: '我会用', exAfter: '吃米饭。', exPinyin: 'Wǒ huì yòng kuàizi chī mǐfàn.', exEnglish: 'I know how to eat rice with chopsticks.', sentAudio: false
    },
    {
      word: '坚持', pinyin: 'jiānchí', level: 3, alsoInLevels: [], meanings: ['to persist, keep at'], pos: 'verb', measureWords: [], topic: 'Daily Life', status: 'mistake',
      parts: [{ c: '坚', p: 'jiān', g: 'firm' }, { c: '持', p: 'chí', g: 'hold' }],
      exBefore: '他每天', exAfter: '跑步。', exPinyin: 'Tā měitiān jiānchí pǎobù.', exEnglish: 'He keeps running every day.', sentAudio: true
    },
    {
      word: '照顾', pinyin: 'zhàogù', level: 3, alsoInLevels: [], meanings: ['to take care of, look after'], pos: 'verb', measureWords: [], topic: 'Daily Life', status: 'mistake',
      parts: [{ c: '照', p: 'zhào', g: 'look after' }, { c: '顾', p: 'gù', g: 'attend to' }],
      exBefore: '她在家', exAfter: '妈妈。', exPinyin: 'Tā zài jiā zhàogù māma.', exEnglish: 'She looks after her mother at home.', sentAudio: true
    }
  ]
};
// @unit VOCAB_SAVED_WORDS
// Saved words from Talk To Me & Test Me (菜单 uses HSK 3 classifier 张 from G3-012).
var VOCAB_SAVED_WORDS = [
  {
    word: '辣', pinyin: 'là', level: 4, alsoInLevels: [], meanings: ['spicy, hot'], pos: 'adjective', measureWords: [], topic: 'Daily Life',
    source: 'talk', sourceLabel: 'From Talk To Me',
    parts: [{ c: '辣', p: 'là', g: 'spicy, hot' }],
    exBefore: '这个菜有点儿', exAfter: '。', exPinyin: 'Zhège cài yǒudiǎnr là.', exEnglish: 'This dish is a little spicy.', sentAudio: true
  },
  {
    word: '菜单', pinyin: 'càidān', level: 3, alsoInLevels: [], meanings: ['menu'], pos: 'noun', measureWords: ['张'], topic: 'Daily Life',
    source: 'talk', sourceLabel: 'From Talk To Me',
    parts: [{ c: '菜', p: 'cài', g: 'dish, food' }, { c: '单', p: 'dān', g: 'list, sheet' }],
    exBefore: '请问可以看', exAfter: '吗？', exPinyin: 'Qǐngwèn kěyǐ kàn càidān ma?', exEnglish: 'Excuse me, may I see the menu?', sentAudio: true
  },
  {
    word: '碗', pinyin: 'wǎn', level: 3, alsoInLevels: [], meanings: ['bowl (also measure word)'], pos: 'noun / measure word', measureWords: [], topic: 'Daily Life',
    grammarId: 'G3-013', source: 'talk', sourceLabel: 'From Talk To Me',
    parts: [{ c: '碗', p: 'wǎn', g: 'bowl' }],
    exBefore: '我要两', exAfter: '米饭。', exPinyin: 'Wǒ yào liǎng wǎn mǐfàn.', exEnglish: 'I would like two bowls of rice.', sentAudio: true
  },
  {
    word: '提高', pinyin: 'tígāo', level: 3, alsoInLevels: [], meanings: ['to raise, to improve'], pos: 'verb', measureWords: [], topic: 'Education',
    source: 'test', sourceLabel: 'From Test Me',
    parts: [{ c: '提', p: 'tí', g: 'lift, raise' }, { c: '高', p: 'gāo', g: 'high' }],
    exBefore: '我的汉语', exAfter: '了很多。', exPinyin: 'Wǒ de Hànyǔ tígāo le hěn duō.', exEnglish: 'My Chinese has improved a lot.', sentAudio: true
  }
];
// @unit VOCAB_LEARN_ORDER
// Daily 5 new words per level in V2 curriculum order (resolved from VOCAB_CATALOG_BY_LEVEL).
var VOCAB_LEARN_ORDER = {
  1: ['谢谢', '朋友', '睡觉', '老师', '工作'],
  2: ['站', '花', '旅游', '帮忙', '准备'],
  3: ['过去', '见面', '字典', '决定', '环境']
};
// @unit VOCAB_REVIEW_BY_LEVEL
// 5 due words + shared 6-word bank (A–F, 1 spare) per level; word metadata is merged from VOCAB_CATALOG_BY_LEVEL.
var VOCAB_REVIEW_BY_LEVEL = {
  1: {
    bank: [
      { letter: 'A', word: '说话', pinyin: 'shuōhuà' },
      { letter: 'B', word: '衣服', pinyin: 'yīfu' },
      { letter: 'C', word: '饺子', pinyin: 'jiǎozi' },
      { letter: 'D', word: '天气', pinyin: 'tiānqì' },
      { letter: 'E', word: '学习', pinyin: 'xuéxí' },
      { letter: 'F', word: '茶', pinyin: 'chá' }
    ],
    items: [
      {
        word: '说话', srs: { reps: 0, intervalDays: 0, ease: 2.5, lapses: 0 }, defaultRating: 'hard',
        examLetter: 'A',
        examBefore: '他在电话里跟妈妈', examAfter: '。',
        examPinyinBefore: 'Tā zài diànhuà lǐ gēn māma ', examPinyinAfter: '.',
        examPinyin: 'Tā zài diànhuà lǐ gēn māma shuōhuà.',
        examEnglish: 'He is talking to his mom on the phone.'
      },
      {
        word: '饺子', srs: { reps: 0, intervalDays: 1, ease: 2.3, lapses: 1 }, defaultRating: 'again',
        examLetter: 'C',
        examBefore: '今天晚上我们吃', examAfter: '。',
        examPinyinBefore: 'Jīntiān wǎnshang wǒmen chī ', examPinyinAfter: '.',
        examPinyin: 'Jīntiān wǎnshang wǒmen chī jiǎozi.',
        examEnglish: 'We are eating dumplings tonight.'
      },
      {
        word: '衣服', srs: { reps: 1, intervalDays: 2, ease: 2.5, lapses: 0 }, defaultRating: 'good',
        examLetter: 'B',
        examBefore: '妈妈给我买了一件新', examAfter: '。',
        examPinyinBefore: 'Māma gěi wǒ mǎi le yí jiàn xīn ', examPinyinAfter: '.',
        examPinyin: 'Māma gěi wǒ mǎi le yí jiàn xīn yīfu.',
        examEnglish: 'Mom bought me a new piece of clothing.'
      },
      {
        word: '天气', srs: { reps: 2, intervalDays: 4, ease: 2.5, lapses: 0 }, defaultRating: 'good',
        examLetter: 'D',
        examBefore: '明天的', examAfter: '很冷。',
        examPinyinBefore: 'Míngtiān de ', examPinyinAfter: ' hěn lěng.',
        examPinyin: 'Míngtiān de tiānqì hěn lěng.',
        examEnglish: "Tomorrow's weather is very cold."
      },
      {
        word: '学习', srs: { reps: 3, intervalDays: 10, ease: 2.35, lapses: 0 }, defaultRating: 'easy',
        examLetter: 'E',
        examBefore: '他在中国', examAfter: '中文。',
        examPinyinBefore: 'Tā zài Zhōngguó ', examPinyinAfter: ' Zhōngwén.',
        examPinyin: 'Tā zài Zhōngguó xuéxí Zhōngwén.',
        examEnglish: 'He studies Chinese in China.'
      }
    ]
  },
  2: {
    bank: [
      { letter: 'A', word: '咖啡', pinyin: 'kāfēi' },
      { letter: 'B', word: '游泳', pinyin: 'yóuyǒng' },
      { letter: 'C', word: '考试', pinyin: 'kǎoshì' },
      { letter: 'D', word: '介绍', pinyin: 'jièshào' },
      { letter: 'E', word: '过年', pinyin: 'guònián' },
      { letter: 'F', word: '地铁', pinyin: 'dìtiě' }
    ],
    items: [
      {
        word: '咖啡', srs: { reps: 0, intervalDays: 0, ease: 2.5, lapses: 0 }, defaultRating: 'hard',
        examLetter: 'A',
        examBefore: '你想喝茶还是喝', examAfter: '？',
        examPinyinBefore: 'Nǐ xiǎng hē chá háishi hē ', examPinyinAfter: '?',
        examPinyin: 'Nǐ xiǎng hē chá háishi hē kāfēi?',
        examEnglish: 'Would you like to drink tea or coffee?'
      },
      {
        word: '游泳', srs: { reps: 0, intervalDays: 1, ease: 2.3, lapses: 1 }, defaultRating: 'again',
        examLetter: 'B',
        examBefore: '他每个星期都去', examAfter: '。',
        examPinyinBefore: 'Tā měi gè xīngqī dōu qù ', examPinyinAfter: '.',
        examPinyin: 'Tā měi gè xīngqī dōu qù yóuyǒng.',
        examEnglish: 'He goes swimming every week.'
      },
      {
        word: '考试', srs: { reps: 1, intervalDays: 2, ease: 2.5, lapses: 0 }, defaultRating: 'good',
        examLetter: 'C',
        examBefore: '她准备好了明天的', examAfter: '。',
        examPinyinBefore: 'Tā zhǔnbèi hǎo le míngtiān de ', examPinyinAfter: '.',
        examPinyin: 'Tā zhǔnbèi hǎo le míngtiān de kǎoshì.',
        examEnglish: "She is ready for tomorrow's exam."
      },
      {
        word: '介绍', srs: { reps: 2, intervalDays: 4, ease: 2.5, lapses: 0 }, defaultRating: 'good',
        examLetter: 'D',
        examBefore: '请你', examAfter: '一下你的家人。',
        examPinyinBefore: 'Qǐng nǐ ', examPinyinAfter: ' yíxià nǐ de jiārén.',
        examPinyin: 'Qǐng nǐ jièshào yíxià nǐ de jiārén.',
        examEnglish: 'Please introduce your family.'
      },
      {
        word: '过年', srs: { reps: 3, intervalDays: 10, ease: 2.35, lapses: 0 }, defaultRating: 'easy',
        examLetter: 'E',
        examBefore: '快', examAfter: '了，我们买新衣服吧。',
        examPinyinBefore: 'Kuài ', examPinyinAfter: ' le, wǒmen mǎi xīn yīfu ba.',
        examPinyin: 'Kuài guònián le, wǒmen mǎi xīn yīfu ba.',
        examEnglish: 'Spring Festival is almost here; let us buy new clothes.'
      }
    ]
  },
  3: {
    bank: [
      { letter: 'A', word: '地图', pinyin: 'dìtú' },
      { letter: 'B', word: '伞', pinyin: 'sǎn' },
      { letter: 'C', word: '选择', pinyin: 'xuǎnzé' },
      { letter: 'D', word: '解决', pinyin: 'jiějué' },
      { letter: 'E', word: '简单', pinyin: 'jiǎndān' },
      { letter: 'F', word: '方便', pinyin: 'fāngbiàn' }
    ],
    items: [
      {
        word: '地图', srs: { reps: 0, intervalDays: 0, ease: 2.5, lapses: 0 }, defaultRating: 'hard',
        examLetter: 'A',
        examBefore: '去新地方旅游时，带一张', examAfter: '很有用。',
        examPinyin: 'Qù xīn dìfang lǚyóu shí, dài yì zhāng dìtú hěn yǒuyòng.',
        examEnglish: 'When travelling to a new place, bringing a map is very useful.'
      },
      {
        word: '伞', srs: { reps: 0, intervalDays: 1, ease: 2.3, lapses: 1 }, defaultRating: 'again',
        examLetter: 'B',
        examBefore: '下午可能会下雨，出门别忘了带一把', examAfter: '。',
        examPinyin: 'Xiàwǔ kěnéng huì xiàyǔ, chūmén bié wàng le dài yì bǎ sǎn.',
        examEnglish: 'It might rain this afternoon; do not forget an umbrella when going out.'
      },
      {
        word: '选择', srs: { reps: 1, intervalDays: 2, ease: 2.5, lapses: 0 }, defaultRating: 'good',
        examLetter: 'C',
        examBefore: '这家饭馆的菜很多，你可以自己', examAfter: '。',
        examPinyin: 'Zhè jiā fànguǎn de cài hěn duō, nǐ kěyǐ zìjǐ xuǎnzé.',
        examEnglish: 'This restaurant has many dishes; you can choose for yourself.'
      },
      {
        word: '解决', srs: { reps: 2, intervalDays: 4, ease: 2.5, lapses: 0 }, defaultRating: 'good',
        examLetter: 'D',
        examBefore: '别着急，我们一起想办法', examAfter: '这个问题。',
        examPinyin: 'Bié zháojí, wǒmen yìqǐ xiǎng bànfǎ jiějué zhège wèntí.',
        examEnglish: 'Do not worry; let us figure out a way to solve this problem together.'
      },
      {
        word: '简单', srs: { reps: 3, intervalDays: 10, ease: 2.35, lapses: 0 }, defaultRating: 'easy',
        examLetter: 'E',
        examBefore: '今天的作业很', examAfter: '，我十分钟就写完了。',
        examPinyin: 'Jīntiān de zuòyè hěn jiǎndān, wǒ shí fēnzhōng jiù xiě wán le.',
        examEnglish: "Today's homework is very simple; I finished it in ten minutes."
      }
    ]
  }
};
// @unit VOCAB_QUIZ_BY_LEVEL
// Word quiz questions per level (verified against data/hsk/2025/hsk1..3.json).
// Distractors match level and part of speech with zero synonyms; Quiz results derive from these tables.
var VOCAB_QUIZ_BY_LEVEL = {
  1: {
    defaultMissedIdxs: [1, 4, 8],
    questions: [
      {
        level: 1, answerIdx: 1,
        options: [
          { word: '医生', pinyin: 'yīshēng', gloss: 'doctor' },
          { word: '朋友', pinyin: 'péngyou', gloss: 'friend' },
          { word: '学生', pinyin: 'xuéshēng', gloss: 'student' },
          { word: '孩子', pinyin: 'háizi', gloss: 'child' }
        ]
      },
      {
        level: 1, answerIdx: 0,
        options: [
          { word: '睡觉', pinyin: 'shuìjiào', gloss: 'to sleep' },
          { word: '起床', pinyin: 'qǐchuáng', gloss: 'to get up' },
          { word: '读书', pinyin: 'dúshū', gloss: 'to read' },
          { word: '开车', pinyin: 'kāichē', gloss: 'to drive' }
        ]
      },
      {
        level: 1, answerIdx: 2,
        options: [
          { word: '电话', pinyin: 'diànhuà', gloss: 'telephone' },
          { word: '电脑', pinyin: 'diànnǎo', gloss: 'computer' },
          { word: '衣服', pinyin: 'yīfu', gloss: 'clothes' },
          { word: '飞机', pinyin: 'fēijī', gloss: 'airplane' }
        ]
      },
      {
        level: 1, answerIdx: 3,
        options: [
          { word: '苹果', pinyin: 'píngguǒ', gloss: 'apple' },
          { word: '牛奶', pinyin: 'niúnǎi', gloss: 'milk' },
          { word: '面包', pinyin: 'miànbāo', gloss: 'bread' },
          { word: '饺子', pinyin: 'jiǎozi', gloss: 'dumpling' }
        ]
      },
      {
        level: 1, answerIdx: 1,
        options: [
          { word: '看见', pinyin: 'kànjiàn', gloss: 'to see' },
          { word: '说话', pinyin: 'shuōhuà', gloss: 'to speak' },
          { word: '听见', pinyin: 'tīngjiàn', gloss: 'to hear' },
          { word: '喜欢', pinyin: 'xǐhuan', gloss: 'to like' }
        ]
      },
      {
        level: 1, answerIdx: 2,
        options: [
          { word: '漂亮', pinyin: 'piàoliang', gloss: 'pretty' },
          { word: '高兴', pinyin: 'gāoxìng', gloss: 'happy' },
          { word: '便宜', pinyin: 'piányi', gloss: 'cheap' },
          { word: '忙', pinyin: 'máng', gloss: 'busy' }
        ]
      },
      {
        level: 1, answerIdx: 0,
        options: [
          { word: '公司', pinyin: 'gōngsī', gloss: 'company' },
          { word: '学校', pinyin: 'xuéxiào', gloss: 'school' },
          { word: '医院', pinyin: 'yīyuàn', gloss: 'hospital' },
          { word: '大学', pinyin: 'dàxué', gloss: 'university' }
        ]
      },
      {
        level: 1, answerIdx: 3,
        options: [
          { word: '认识', pinyin: 'rènshi', gloss: 'to know (someone)' },
          { word: '上班', pinyin: 'shàngbān', gloss: 'to go to work' },
          { word: '看病', pinyin: 'kànbìng', gloss: 'to see a doctor' },
          { word: '学习', pinyin: 'xuéxí', gloss: 'to study' }
        ]
      },
      {
        level: 1, answerIdx: 1,
        options: [
          { word: '名字', pinyin: 'míngzi', gloss: 'name' },
          { word: '天气', pinyin: 'tiānqì', gloss: 'weather' },
          { word: '时间', pinyin: 'shíjiān', gloss: 'time' },
          { word: '问题', pinyin: 'wèntí', gloss: 'question' }
        ]
      },
      {
        level: 1, answerIdx: 0,
        options: [
          { word: '茶', pinyin: 'chá', gloss: 'tea' },
          { word: '书', pinyin: 'shū', gloss: 'book' },
          { word: '车', pinyin: 'chē', gloss: 'car' },
          { word: '猫', pinyin: 'māo', gloss: 'cat' }
        ]
      }
    ]
  },
  2: {
    defaultMissedIdxs: [2, 4, 8],
    questions: [
      {
        level: 2, answerIdx: 1,
        options: [
          { word: '跑步', pinyin: 'pǎobù', gloss: 'to run' },
          { word: '旅游', pinyin: 'lǚyóu', gloss: 'to travel' },
          { word: '跳舞', pinyin: 'tiàowǔ', gloss: 'to dance' },
          { word: '上网', pinyin: 'shàngwǎng', gloss: 'to go online' }
        ]
      },
      {
        level: 2, answerIdx: 0,
        options: [
          { word: '咖啡', pinyin: 'kāfēi', gloss: 'coffee' },
          { word: '裤子', pinyin: 'kùzi', gloss: 'trousers' },
          { word: '书包', pinyin: 'shūbāo', gloss: 'schoolbag' },
          { word: '手表', pinyin: 'shǒubiǎo', gloss: 'wristwatch' }
        ]
      },
      {
        level: 2, answerIdx: 2,
        options: [
          { word: '告诉', pinyin: 'gàosu', gloss: 'to tell' },
          { word: '希望', pinyin: 'xīwàng', gloss: 'to hope' },
          { word: '帮忙', pinyin: 'bāngmáng', gloss: 'to help' },
          { word: '记得', pinyin: 'jìde', gloss: 'to remember' }
        ]
      },
      {
        level: 2, answerIdx: 3,
        options: [
          { word: '机场', pinyin: 'jīchǎng', gloss: 'airport' },
          { word: '酒店', pinyin: 'jiǔdiàn', gloss: 'hotel' },
          { word: '商场', pinyin: 'shāngchǎng', gloss: 'shopping mall' },
          { word: '地铁', pinyin: 'dìtiě', gloss: 'subway' }
        ]
      },
      {
        level: 2, answerIdx: 1,
        options: [
          { word: '开始', pinyin: 'kāishǐ', gloss: 'to begin' },
          { word: '准备', pinyin: 'zhǔnbèi', gloss: 'to prepare' },
          { word: '打开', pinyin: 'dǎkāi', gloss: 'to open' },
          { word: '出国', pinyin: 'chūguó', gloss: 'to go abroad' }
        ]
      },
      {
        level: 1, answerIdx: 0,
        options: [
          { word: '老师', pinyin: 'lǎoshī', gloss: 'teacher' },
          { word: '医生', pinyin: 'yīshēng', gloss: 'doctor' },
          { word: '学生', pinyin: 'xuéshēng', gloss: 'student' },
          { word: '同学', pinyin: 'tóngxué', gloss: 'classmate' }
        ]
      },
      {
        level: 2, answerIdx: 2,
        options: [
          { word: '走路', pinyin: 'zǒulù', gloss: 'to walk' },
          { word: '打车', pinyin: 'dǎchē', gloss: 'to take a taxi' },
          { word: '游泳', pinyin: 'yóuyǒng', gloss: 'to swim' },
          { word: '出门', pinyin: 'chūmén', gloss: 'to go out' }
        ]
      },
      {
        level: 2, answerIdx: 3,
        options: [
          { word: '生日', pinyin: 'shēngrì', gloss: 'birthday' },
          { word: '爱好', pinyin: 'àihào', gloss: 'hobby' },
          { word: '颜色', pinyin: 'yánsè', gloss: 'color' },
          { word: '考试', pinyin: 'kǎoshì', gloss: 'exam' }
        ]
      },
      {
        level: 2, answerIdx: 1,
        options: [
          { word: '回来', pinyin: 'huílái', gloss: 'to come back' },
          { word: '介绍', pinyin: 'jièshào', gloss: 'to introduce' },
          { word: '进去', pinyin: 'jìnqù', gloss: 'to go in' },
          { word: '开学', pinyin: 'kāixué', gloss: 'to start school' }
        ]
      },
      {
        level: 2, answerIdx: 0,
        options: [
          { word: '事情', pinyin: 'shìqing', gloss: 'matter, affair' },
          { word: '身体', pinyin: 'shēntǐ', gloss: 'body' },
          { word: '眼睛', pinyin: 'yǎnjing', gloss: 'eye' },
          { word: '意思', pinyin: 'yìsi', gloss: 'meaning' }
        ]
      },
      {
        level: 1, answerIdx: 2,
        options: [
          { word: '谢谢', pinyin: 'xièxie', gloss: 'to thank' },
          { word: '睡觉', pinyin: 'shuìjiào', gloss: 'to sleep' },
          { word: '工作', pinyin: 'gōngzuò', gloss: 'to work' },
          { word: '开车', pinyin: 'kāichē', gloss: 'to drive' }
        ]
      },
      {
        level: 2, answerIdx: 3,
        options: [
          { word: '运动', pinyin: 'yùndòng', gloss: 'to exercise' },
          { word: '跳舞', pinyin: 'tiàowǔ', gloss: 'to dance' },
          { word: '上网', pinyin: 'shàngwǎng', gloss: 'to go online' },
          { word: '过年', pinyin: 'guònián', gloss: 'to celebrate Spring Festival' }
        ]
      }
    ]
  },
  3: {
    defaultMissedIdxs: [1, 4, 10, 11],
    questions: [
      {
        level: 3, answerIdx: 1,
        options: [
          { word: '护照', pinyin: 'hùzhào', gloss: 'passport' },
          { word: '地图', pinyin: 'dìtú', gloss: 'map' },
          { word: '报纸', pinyin: 'bàozhǐ', gloss: 'newspaper' },
          { word: '照片', pinyin: 'zhàopiàn', gloss: 'photograph' }
        ]
      },
      {
        level: 3, answerIdx: 0,
        options: [
          { word: '坚持', pinyin: 'jiānchí', gloss: 'to persist' },
          { word: '忘记', pinyin: 'wàngjì', gloss: 'to forget' },
          { word: '离开', pinyin: 'líkāi', gloss: 'to leave' },
          { word: '同意', pinyin: 'tóngyì', gloss: 'to agree' }
        ]
      },
      {
        level: 3, answerIdx: 2,
        options: [
          { word: '安静', pinyin: 'ānjìng', gloss: 'quiet' },
          { word: '年轻', pinyin: 'niánqīng', gloss: 'young' },
          { word: '方便', pinyin: 'fāngbiàn', gloss: 'convenient' },
          { word: '新鲜', pinyin: 'xīnxiān', gloss: 'fresh' }
        ]
      },
      {
        level: 2, answerIdx: 3,
        options: [
          { word: '机场', pinyin: 'jīchǎng', gloss: 'airport' },
          { word: '教室', pinyin: 'jiàoshì', gloss: 'classroom' },
          { word: '生日', pinyin: 'shēngrì', gloss: 'birthday' },
          { word: '地铁', pinyin: 'dìtiě', gloss: 'subway' }
        ]
      },
      {
        level: 3, answerIdx: 1,
        options: [
          { word: '礼物', pinyin: 'lǐwù', gloss: 'gift' },
          { word: '行李', pinyin: 'xíngli', gloss: 'luggage' },
          { word: '冰箱', pinyin: 'bīngxiāng', gloss: 'refrigerator' },
          { word: '黑板', pinyin: 'hēibǎn', gloss: 'blackboard' }
        ]
      },
      {
        level: 3, answerIdx: 2,
        options: [
          { word: '参加', pinyin: 'cānjiā', gloss: 'to take part' },
          { word: '回答', pinyin: 'huídá', gloss: 'to reply' },
          { word: '解决', pinyin: 'jiějué', gloss: 'to solve' },
          { word: '出发', pinyin: 'chūfā', gloss: 'to set off' }
        ]
      },
      {
        level: 1, answerIdx: 0,
        options: [
          { word: '饺子', pinyin: 'jiǎozi', gloss: 'dumpling' },
          { word: '苹果', pinyin: 'píngguǒ', gloss: 'apple' },
          { word: '牛奶', pinyin: 'niúnǎi', gloss: 'milk' },
          { word: '面包', pinyin: 'miànbāo', gloss: 'bread' }
        ]
      },
      {
        level: 3, answerIdx: 3,
        options: [
          { word: '奇怪', pinyin: 'qíguài', gloss: 'strange' },
          { word: '重要', pinyin: 'zhòngyào', gloss: 'important' },
          { word: '聪明', pinyin: 'cōngmíng', gloss: 'clever' },
          { word: '简单', pinyin: 'jiǎndān', gloss: 'simple' }
        ]
      },
      {
        level: 3, answerIdx: 1,
        options: [
          { word: '邻居', pinyin: 'línjū', gloss: 'neighbor' },
          { word: '同事', pinyin: 'tóngshì', gloss: 'colleague' },
          { word: '司机', pinyin: 'sījī', gloss: 'driver' },
          { word: '病人', pinyin: 'bìngrén', gloss: 'patient' }
        ]
      },
      {
        level: 2, answerIdx: 2,
        options: [
          { word: '希望', pinyin: 'xīwàng', gloss: 'to hope' },
          { word: '记得', pinyin: 'jìde', gloss: 'to remember' },
          { word: '介绍', pinyin: 'jièshào', gloss: 'to introduce' },
          { word: '打开', pinyin: 'dǎkāi', gloss: 'to open' }
        ]
      },
      {
        level: 3, answerIdx: 0,
        options: [
          { word: '习惯', pinyin: 'xíguàn', gloss: 'habit' },
          { word: '历史', pinyin: 'lìshǐ', gloss: 'history' },
          { word: '声音', pinyin: 'shēngyīn', gloss: 'sound' },
          { word: '季节', pinyin: 'jìjié', gloss: 'season' }
        ]
      },
      {
        level: 3, answerIdx: 3,
        options: [
          { word: '选择', pinyin: 'xuǎnzé', gloss: 'to choose' },
          { word: '害怕', pinyin: 'hàipà', gloss: 'to be afraid' },
          { word: '结婚', pinyin: 'jiéhūn', gloss: 'to get married' },
          { word: '照顾', pinyin: 'zhàogù', gloss: 'to take care of' }
        ]
      },
      {
        level: 3, answerIdx: 1,
        options: [
          { word: '铅笔', pinyin: 'qiānbǐ', gloss: 'pencil' },
          { word: '筷子', pinyin: 'kuàizi', gloss: 'chopsticks' },
          { word: '伞', pinyin: 'sǎn', gloss: 'umbrella' },
          { word: '空调', pinyin: 'kōngtiáo', gloss: 'air conditioner' }
        ]
      },
      {
        level: 1, answerIdx: 2,
        options: [
          { word: '漂亮', pinyin: 'piàoliang', gloss: 'pretty' },
          { word: '高兴', pinyin: 'gāoxìng', gloss: 'happy' },
          { word: '便宜', pinyin: 'piányi', gloss: 'cheap' },
          { word: '忙', pinyin: 'máng', gloss: 'busy' }
        ]
      },
      {
        level: 3, answerIdx: 0,
        options: [
          { word: '图书馆', pinyin: 'túshūguǎn', gloss: 'library' },
          { word: '银行', pinyin: 'yínháng', gloss: 'bank' },
          { word: '公园', pinyin: 'gōngyuán', gloss: 'park' },
          { word: '办公室', pinyin: 'bàngōngshì', gloss: 'office' }
        ]
      }
    ]
  }
};
// @unit vocabLevelFrom
function vocabLevelFrom(val) {
  return (val === 1 || val === 2 || val === 3) ? val : PROFILE_LEVEL;
}
// @unit vocabLookupCatalogWord
function vocabLookupCatalogWord(level, word) {
  var list = VOCAB_CATALOG_BY_LEVEL[level];
  if (!list) throw new Error('No Vocabulary catalog for HSK ' + level);
  var hit = list.find(function (w) { return w.word === word; });
  if (!hit) throw new Error('Unknown Vocabulary word "' + word + '" at HSK ' + level);
  return hit;
}
// @unit vocabLearnWords
function vocabLearnWords(level) {
  var order = VOCAB_LEARN_ORDER[level];
  if (!order) throw new Error('No Vocabulary learn set for HSK ' + level);
  return order.map(function (w) { return vocabLookupCatalogWord(level, w); });
}
// @unit vocabWordPickFrom
function vocabWordPickFrom(val) {
  if (!val || typeof val !== 'object') return null;
  if (val.mode === 'saved') {
    var src = (val.source === 'talk' || val.source === 'test') ? val.source : 'all';
    var words = VOCAB_SAVED_WORDS.filter(function (sw) { return src === 'all' || sw.source === src; });
    return words.length ? { mode: 'saved', source: src, words: words } : null;
  }
  if (typeof val.word === 'string' && val.source === 'saved') {
    var swHit = VOCAB_SAVED_WORDS.find(function (sw) { return sw.word === val.word; });
    return swHit ? { mode: 'word', source: 'saved', level: swHit.level, words: [swHit] } : null;
  }
  if (typeof val.word === 'string' && Object.prototype.hasOwnProperty.call(VOCAB_CATALOG_BY_LEVEL, val.level)) {
    var catHit = VOCAB_CATALOG_BY_LEVEL[val.level].find(function (w) { return w.word === val.word; });
    return catHit ? { mode: 'word', source: 'browse', level: val.level, words: [catHit] } : null;
  }
  return null;
}
// @unit vocabReviewFocusFrom
// The words Quiz results hands over with "Review these" (vocabulary.reviewFocus = { level, words: [{ word, level }] }).
// Kept only for the same level's review and only words that have a catalogue card; anything else means no focus.
function vocabReviewFocusFrom(val, level) {
  if (!val || val.level !== level || !Array.isArray(val.words)) return [];
  return val.words.filter(function (f) {
    return f && typeof f.word === 'string' && Object.prototype.hasOwnProperty.call(VOCAB_CATALOG_BY_LEVEL, f.level) &&
      VOCAB_CATALOG_BY_LEVEL[f.level].some(function (w) { return w.word === f.word; });
  }).map(function (f) { return { word: f.word, level: f.level }; });
}

// @unit vocabReviewSet
// The level's due set, with the handed-over focus words (just missed in the quiz) first. A focus card has no
// exam gap-fill, so it is reviewed as a flashcard; it is due again tomorrow (missed = 'again').
function vocabReviewSet(level, focus) {
  var def = VOCAB_REVIEW_BY_LEVEL[level];
  if (!def) throw new Error('No Vocabulary review set for HSK ' + level);
  var breakdownOf = function (base) {
    return base.parts.length === 1
      ? (base.parts[0].c + ' (' + base.parts[0].p + ') ' + base.parts[0].g + ' · single-character ' + base.pos)
      : base.parts.map(function (pt) { return pt.c + ' (' + pt.p + ') ' + pt.g; }).join(' · ');
  };
  var focusWords = (focus || []).map(function (f) {
    var base = vocabLookupCatalogWord(f.level, f.word);
    return Object.assign({}, base, {
      srs: { reps: 1, intervalDays: 1, ease: 2.5, lapses: 0 },
      defaultRating: 'again',
      breakdown: breakdownOf(base),
      fromQuiz: true,
      examLetter: null, examBefore: null, examAfter: null, examPinyinBefore: '', examPinyinAfter: '', examPinyin: '', examEnglish: ''
    });
  });
  var focused = focusWords.map(function (w) { return w.word; });
  var words = def.items.filter(function (it) { return focused.indexOf(it.word) === -1; }).map(function (it) {
    var base = vocabLookupCatalogWord(level, it.word);
    return Object.assign({}, base, {
      srs: it.srs,
      defaultRating: it.defaultRating,
      breakdown: breakdownOf(base),
      fromQuiz: false,
      examLetter: it.examLetter,
      examBefore: it.examBefore,
      examAfter: it.examAfter,
      examPinyinBefore: it.examPinyinBefore || '',
      examPinyinAfter: it.examPinyinAfter || '',
      examPinyin: it.examPinyin,
      examEnglish: it.examEnglish
    });
  });
  return { words: focusWords.concat(words), bank: def.bank };
}
// @unit vocabReviewSessionFrom
// The ratings Review hands to Summary (vocabulary.reviewSession = { level, ratings, focus }), with the same focus
// words so Summary rebuilds the same set; a value that does not fit means the set's default ratings.
function vocabReviewSessionFrom(val, level) {
  var focus = vocabReviewFocusFrom({ level: val && val.level, words: val && val.focus }, level);
  var rSet = vocabReviewSet(level, focus);
  var valid = ['again', 'hard', 'good', 'easy'];
  if (val && val.level === level && Array.isArray(val.ratings) && val.ratings.length === rSet.words.length
      && val.ratings.every(function (r) { return valid.indexOf(r) !== -1; })) {
    return { ratings: val.ratings, focus: focus };
  }
  return { ratings: rSet.words.map(function (w) { return w.defaultRating; }), focus: focus };
}
// @unit vocabQuizSet
function vocabQuizSet(level) {
  var qSet = VOCAB_QUIZ_BY_LEVEL[level];
  if (!qSet) throw new Error('No Vocabulary quiz for HSK ' + level);
  return qSet;
}
// @unit vocabQuizResultFrom
function vocabQuizResultFrom(val, level) {
  var qSet = vocabQuizSet(level);
  var total = qSet.questions.length;
  var idxs = qSet.defaultMissedIdxs;
  if (val && val.level === level && Array.isArray(val.missedIdxs)) {
    var ok = val.missedIdxs.every(function (i) { return typeof i === 'number' && i >= 0 && i < total && Math.floor(i) === i; });
    if (ok) {
      idxs = val.missedIdxs.filter(function (i, p, arr) { return arr.indexOf(i) === p; });
    }
  }
  var missed = idxs.map(function (i) {
    var q = qSet.questions[i];
    var ans = q.options[q.answerIdx];
    return { word: ans.word, pinyin: ans.pinyin, gloss: ans.gloss, level: q.level };
  });
  return { total: total, missed: missed };
}
