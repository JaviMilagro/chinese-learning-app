// Shared data and helpers for the Vocabulary section (docs/code-standards.md §6 rule 1).
// Synced into Vocabulary*.dc.html by `python3 scripts/passrule.py`.
// @unit VOCAB_AUDIO_SRC
// Recorded clips (ElevenLabs, voice Yun, uploaded to the canvas), keyed by the Chinese text they say.
// Lines without an entry run on playRecorded's fallback timer until recorded (docs/vocabulary.md §8).
var VOCAB_AUDIO_SRC = {
  '本': '/_blob/472d1abe1492a20e09dec0ba0507ab41',
  '苹果': '/_blob/7b5fb81050c382f2de22ea0f7bd37e83',
  '请问，这个苹果多少钱？': '/_blob/fc0a845ca611cc3b9c3078776a0f48d9',
  '运动': '/_blob/c911b8e5cf976a277dd4468663d1bbd1',
  '你最喜欢什么运动？': '/_blob/a5a912ede9cbdd5d3ff9d433ac53ff57',
  '谢谢': '/_blob/27e590c01e3e417da9b61cbe0b6733e5',
  '朋友': '/_blob/f760b7dcf2ef5b45f36dd7d233b96a5a',
  '睡觉': '/_blob/45cc2f1cdbe528de98a31b4a39744a6c',
  '老师': '/_blob/c4395ee8611e633f7caa5412a0b9386b',
  '工作': '/_blob/9b7b4c798d5b6b469c258739e685cd89',
  '站': '/_blob/0fef33725f985f47237a3902dcde92d6',
  '花': '/_blob/62ca4d66268e0deb5cd2da5e0f7caf23',
  '旅游': '/_blob/ca6133411e54c355439ef76056552a74',
  '帮忙': '/_blob/f0b57d5ddada3a1c55b5380f5884e6fb',
  '准备': '/_blob/f231d118535ab66c8faf1df16e1bd293',
  '过去': '/_blob/5fe08ca381dbfecfc8a039b0a1f05fb2',
  '见面': '/_blob/11f8c2b66a13cb84cc20d51652440de5',
  '字典': '/_blob/1ca1d70c2562e8ad7c033f6fa6e16679',
  '决定': '/_blob/865225b0d8d6cbd8aabe6d3088567467',
  '环境': '/_blob/79bb49577df8572551ce7f47a275ec1d',
  '天气': '/_blob/21fe100568fffc00dd31c6cf751aaef8',
  '说话': '/_blob/1456625080d7ff49b4f7d475bacf1a9e',
  '衣服': '/_blob/6088a7d6bd01dfd26b9bc5a4f467776b',
  '学习': '/_blob/e9c0ff6ef1a4a078c55647dd15adb95d',
  '书': '/_blob/6192422a88eb54946986cdd15d1ae2f0',
  '公司': '/_blob/e003ff11b0d51852f100340e894fe35c',
  '茶': '/_blob/7949d9cbcb9f610e6846b66294c2b148',
  '饺子': '/_blob/63ccea7fad4bc5396e68aa92d595d05f',
  '介绍': '/_blob/0ce853cd47b0f0176b15f9ea345b9a2c',
  '咖啡': '/_blob/c0a177977a67ef798053b20e925c216b',
  '地铁': '/_blob/c1640a71d213f77b2479ba34f267d455',
  '游泳': '/_blob/e22ffd38b2b6a44f7655207250fde728',
  '考试': '/_blob/479081960fcd5f5abbbce0b90aa5ad00',
  '事情': '/_blob/74b184c21cbe8488f3fcad824fa44144',
  '过年': '/_blob/88f550a431ad2fe6f2da68d26f419b43',
  '姓': '/_blob/4c7b07bd682e037931a723258db14b65',
  '习惯': '/_blob/dbe97b3521b5f727d67ea904422706d6',
  '方便': '/_blob/a85481528d01f6525e98c58da90b0c78',
  '洗澡': '/_blob/bdb2f654d9ada6daa367116cbc7a1a1a',
  '地图': '/_blob/68d41ccd9e6aaf2b263f8a8c53e990b8',
  '伞': '/_blob/0a83749110f0e40a4425ce8c850cd7a9',
  '行李': '/_blob/0f31a9d00ba1b1125f982ed294d51e4e',
  '护照': '/_blob/99d19e97b9137a3a3e796121a37c46a1',
  '选择': '/_blob/283a363cc0a692d3053fa48b5214e1b9',
  '简单': '/_blob/205eec4c2cc8de8d111f28a0545f0ab2',
  '图书馆': '/_blob/60deaef441939cab3e96dd045ec070bb',
  '解决': '/_blob/2b6d273570e03db1c5a50bdb91caaad9',
  '会议': '/_blob/0d65e7b109cc2389755472d9ab29985a',
  '同事': '/_blob/78edbdf07173b65e305d4584e23694e0',
  '大熊猫': '/_blob/f73a647e05cc8c8d96d00a1d16889abc',
  '比赛': '/_blob/32302c999b47d42e9471b7ebf8469097',
  '高铁': '/_blob/460b2ae653e9ae3fa760b74d5392f81f',
  '文化': '/_blob/0fecd9c8c98dba9401ce3ebdfb73ad3b',
  '节日': '/_blob/7c84706b7691766dc3db996a854af2b5',
  '筷子': '/_blob/363e7e4ceed2a6e3631812c208ea1796',
  '辣': '/_blob/d80c041f0fc7b1bf8f8f03b96192188f',
  '菜单': '/_blob/b29ecfbf4fc421794d4e6286f63d5d88',
  '碗': '/_blob/26de4064a347dc00a09b1ca027ae4ab8',
  '提高': '/_blob/8ee4a0e62498593359abf09afef2faf4',
  '坚持': '/_blob/46afc216b9b0be86b599a6acef74c899',
  '照顾': '/_blob/3894aa07308985f9e257e0f193972100',
  '便宜': '/_blob/e1d0a6d2503c8f814f24c2f0d63d7d8d',
  '过去我住得很远，现在住在学校附近。': '/_blob/fa9ad7a24db6d957a9c537bdb0dbf6d0',
  '我们明天上午十点在公园见面。': '/_blob/a24500320d82a8f9e5ed46cdc4c18102',
  '我买了一本新的汉语字典。': '/_blob/e8845520c1084079c62c2aa8d3a0d849',
  '我决定明年去中国工作。': '/_blob/28ea850651f2a2b99e3a796d2f452dad',
  '这个图书馆的环境非常安静。': '/_blob/1b8d54a171a212470fbf33769340250a',
  '请帮我拿一下那张地图。': '/_blob/7b7c900fe096d77824feda2e0d563215',
  '外面下雨了，记得带一把伞。': '/_blob/fc71a47b4f22eb48466c5cad9675293d',
  '你可以选择自己喜欢的颜色。': '/_blob/4eb326d977878cb1eee1867ca20c30d6',
  '我们一定能解决这个问题。': '/_blob/6dbb51bd59067edc3f4c0cd921c9554e',
  '这个问题很简单，不用担心。': '/_blob/9fd2a68f0fe76508a3c22e5446df5064',
  '他是我的好朋友。': '/_blob/896e6ac6fddca0de87179e7f52e152cb',
  '今天的天气很好。': '/_blob/7213cbf57c8d07a501cc309bbd2adb3a',
  '谢谢你来看我。': '/_blob/9ef92bcc41747b747c90c45ed1083054',
  '我晚上十点睡觉。': '/_blob/9bf569e3cd3926141ceb2809e523b61d',
  '请不要在这里说话。': '/_blob/5a6851d56ba6f41950d00a34ffea01af',
  '这件衣服很漂亮。': '/_blob/c46dfa9ded48fc2130807cc6707500cf',
  '我在学校学习汉语。': '/_blob/f65965aeb71ed0d57160017ad0e6e7fd',
  '我买了一本中文书。': '/_blob/153ec688e440d7d23d7c7bbd3297cd78',
  '她是我的汉语老师。': '/_blob/9ef44fb52b382273ebb9805207db33ed',
  '我爸爸在医院工作。': '/_blob/ee0cf65012aa9d7cb3baac3eeb2a89c8',
  '这家公司很大。': '/_blob/6b2e51f7c793c233584a3b842ce38437',
  '请喝一杯热茶。': '/_blob/a1a8f226c46d93756e6a8ec3cfb6fad2',
  '我很喜欢吃饺子。': '/_blob/d93d6a7c7769ec43f9671eab9c50e360',
  '这个苹果很便宜。': '/_blob/6a1b2ea246f68bd867a3fccac9314924',
  '我来介绍一下我的朋友。': '/_blob/46346d40b6c07b1ece526d63581d3148',
  '前面就是地铁站。': '/_blob/8542acd90038b638441a9a330507a62b',
  '桌子上的花很漂亮。': '/_blob/93e7ead910a2a7756371a299e602cbb6',
  '明年我想去中国旅游。': '/_blob/82425a56fbeb704121abeff7a69144fd',
  '我早上喝一杯咖啡。': '/_blob/3155fc81d2c32740d10e118e50f9c533',
  '我每天坐地铁上班。': '/_blob/b58ebe9518bc063b409ae348f76d2215',
  '谢谢你今天来帮忙。': '/_blob/c792e47812f1ce1ace84936fdcc90558',
  '天气很热，我们去游泳吧。': '/_blob/ade2a05bbe75d8c4fee0f88293515149',
  '下个星期我们有考试。': '/_blob/9835b19b60c4bfa3511e2e023306d4df',
  '今天我有很多事情。': '/_blob/516f221fb17b7e70b0815266e26dbad6',
  '我已经准备好考试了。': '/_blob/aa038b21b592acbb7462c474cc4897c3',
  '今年我回家和家人过年。': '/_blob/96760632cffdb04b59f5204b26c0706e',
  '你姓什么？': '/_blob/09eb963706cf56e7766e2649bef7b417',
  '他每天坚持跑步。': '/_blob/7ba01c0d621f071a72372453f3f519c0',
  '她在家照顾妈妈。': '/_blob/8ab91d4a174d17234612de0641d517ee',
  '这个菜有点儿辣。': '/_blob/c1aac3d08c4ce8d9185de196ebd8f780',
  '请问可以看菜单吗？': '/_blob/4ff5ab5ec52d210435084ba3ff10c337',
  '我要两碗米饭。': '/_blob/93c4c9089c3e1093fe2e23441a79da38',
  '我的汉语提高了很多。': '/_blob/8e30a30750c564c757507b435a5c6069'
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
// @unit VOCAB_SAVED_WORDS_BY_LEVEL
// Words saved from Talk To Me and Test Me while practising each level (the level is app-wide: an HSK 1 learner sees
// what the HSK 1 sections saved). HSK 1: 饺子 and 苹果 from Talk To Me feedback, 本 from the HSK 1 mock report;
// HSK 2: 准备 and 运动 from Talk To Me feedback, 介绍 from the HSK 2 mock report; HSK 3 as before (菜单 uses the
// HSK 3 classifier 张 from G3-012). A word keeps its own level badge.
var VOCAB_SAVED_WORDS_BY_LEVEL = {
  1: [
    {
      word: '饺子', pinyin: 'jiǎozi', level: 1, alsoInLevels: [], meanings: ['dumpling'], pos: 'noun', measureWords: [], topic: 'Culture & Traditions',
      source: 'talk', sourceLabel: 'From Talk To Me',
      parts: [{ c: '饺', p: 'jiǎo', g: 'dumpling' }, { c: '子', p: 'zi', g: 'noun suffix' }],
      exBefore: '我很喜欢吃', exAfter: '。', exPinyin: 'Wǒ hěn xǐhuan chī jiǎozi.', exEnglish: 'I really like eating dumplings.', sentAudio: true
    },
    {
      word: '苹果', pinyin: 'píngguǒ', level: 1, alsoInLevels: [], meanings: ['apple'], pos: 'noun', measureWords: ['个'], topic: 'Daily Life',
      source: 'talk', sourceLabel: 'From Talk To Me',
      parts: [{ c: '苹', p: 'píng', g: 'apple (in 苹果)' }, { c: '果', p: 'guǒ', g: 'fruit' }],
      exBefore: '请问，这个', exAfter: '多少钱？', exPinyin: 'Qǐngwèn, zhège píngguǒ duōshao qián?', exEnglish: 'Excuse me, how much is this apple?', sentAudio: true
    },
    {
      word: '本', pinyin: 'běn', level: 1, alsoInLevels: [], meanings: ['measure word for books'], pos: 'measure word', measureWords: [], topic: 'Education',
      grammarId: 'G1-012', source: 'test', sourceLabel: 'From Test Me',
      parts: [{ c: '本', p: 'běn', g: 'root; volume' }],
      exBefore: '我买了一', exAfter: '中文书。', exPinyin: 'Wǒ mǎi le yì běn Zhōngwén shū.', exEnglish: 'I bought a Chinese book.', sentAudio: true
    }
  ],
  2: [
    {
      word: '准备', pinyin: 'zhǔnbèi', level: 2, alsoInLevels: [], meanings: ['to prepare; preparation'], pos: 'verb', measureWords: [], topic: 'Workplace',
      source: 'talk', sourceLabel: 'From Talk To Me',
      parts: [{ c: '准', p: 'zhǔn', g: 'exact, ready' }, { c: '备', p: 'bèi', g: 'prepare, equip' }],
      exBefore: '我已经', exAfter: '好考试了。', exPinyin: 'Wǒ yǐjīng zhǔnbèi hǎo kǎoshì le.', exEnglish: 'I am already prepared for the exam.', sentAudio: true
    },
    {
      word: '运动', pinyin: 'yùndòng', level: 2, alsoInLevels: [], meanings: ['to exercise; sport'], pos: 'verb / noun', measureWords: [], topic: 'Daily Life',
      source: 'talk', sourceLabel: 'From Talk To Me',
      parts: [{ c: '运', p: 'yùn', g: 'move, carry' }, { c: '动', p: 'dòng', g: 'move' }],
      exBefore: '你最喜欢什么', exAfter: '？', exPinyin: 'Nǐ zuì xǐhuan shénme yùndòng?', exEnglish: 'What sport do you like best?', sentAudio: true
    },
    {
      word: '介绍', pinyin: 'jièshào', level: 2, alsoInLevels: [], meanings: ['to introduce'], pos: 'verb', measureWords: [], topic: 'Basic Info',
      source: 'test', sourceLabel: 'From Test Me',
      parts: [{ c: '介', p: 'jiè', g: 'between, introduce' }, { c: '绍', p: 'shào', g: 'connect, introduce' }],
      exBefore: '我来', exAfter: '一下我的朋友。', exPinyin: 'Wǒ lái jièshào yíxià wǒ de péngyou.', exEnglish: 'Let me introduce my friend.', sentAudio: true
    }
  ],
  3: [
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
  ]
};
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
        examBefore: '他在电话里和妈妈', examAfter: '。',
        examPinyinBefore: 'Tā zài diànhuà lǐ hé māma ', examPinyinAfter: '.',
        examPinyin: 'Tā zài diànhuà lǐ hé māma shuōhuà.',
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
function vocabWordPickFrom(val, level) {
  var saved = VOCAB_SAVED_WORDS_BY_LEVEL[level];
  if (!val || typeof val !== 'object') return null;
  if (val.mode === 'saved') {
    var src = (val.source === 'talk' || val.source === 'test') ? val.source : 'all';
    var words = saved.filter(function (sw) { return src === 'all' || sw.source === src; });
    return words.length ? { mode: 'saved', source: src, words: words } : null;
  }
  if (typeof val.word === 'string' && val.source === 'saved') {
    var swHit = saved.find(function (sw) { return sw.word === val.word; });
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
