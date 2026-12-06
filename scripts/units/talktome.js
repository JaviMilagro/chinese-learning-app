// @unit TTM_TOPICS_BY_LEVEL
// Optional syllabus topics per level (docs/talk-to-me.md §5.2 & §7.2).
// targetGrammarIds stay in data/prompts only, never rendered; firstMessage is 小雅's verified opener.
var TTM_TOPICS_BY_LEVEL = {
  1: [
    { id: 'l1_classmate', zh: '认识新同学', pinyin: 'rènshi xīn tóngxué', title: 'Meet a new classmate', scene: 'Say hello to someone new in your class.', targetGrammarIds: ['G1-047', 'G1-053'],
      firstMessage: { zh: '你好！我是新同学，你叫什么名字？', pinyin: 'Nǐ hǎo! Wǒ shì xīn tóngxué, nǐ jiào shénme míngzi?', en: 'Hi! I\'m a new classmate — what\'s your name?' } },
    { id: 'l1_food', zh: '吃饺子喝茶', pinyin: 'chī jiǎozi hē chá', title: 'Order dumplings & tea', scene: 'Pick a simple meal and drink at a small café.', targetGrammarIds: ['G1-005', 'G1-012'],
      firstMessage: { zh: '你好！今天想吃饺子吗？', pinyin: 'Nǐ hǎo! Jīntiān xiǎng chī jiǎozi ma?', en: 'Hi! Would you like to eat dumplings today?' } },
    { id: 'l1_shop', zh: '在超市买东西', pinyin: 'zài chāoshì mǎi dōngxi', title: 'Ask prices at a shop', scene: 'Browse snacks at a shop and ask what things cost.', targetGrammarIds: ['G1-012', 'G1-015'],
      firstMessage: { zh: '你好！今天想买什么东西？', pinyin: 'Nǐ hǎo! Jīntiān xiǎng mǎi shénme dōngxi?', en: 'Hi! What would you like to buy today?' } },
    { id: 'l1_movie', zh: '什么时候看电影', pinyin: 'shénme shíhou kàn diànyǐng', title: 'Ask movie time & date', scene: 'Plan a movie outing with a friend.', targetGrammarIds: ['G1-047', 'G1-056'],
      firstMessage: { zh: '我们什么时候去看电影？', pinyin: 'Wǒmen shénme shíhou qù kàn diànyǐng?', en: 'When shall we go watch a movie?' } },
    { id: 'l1_sick', zh: '生病了去医院', pinyin: 'shēngbìng le qù yīyuàn', title: 'Tell a friend you are sick', scene: 'Let a friend know you are under the weather.', targetGrammarIds: ['G1-020', 'G1-026'],
      firstMessage: { zh: '你怎么了？生病了吗？', pinyin: 'Nǐ zěnme le? Shēngbìng le ma?', en: 'What\'s wrong? Are you sick?' } },
    { id: 'l1_sunday', zh: '星期天做什么', pinyin: 'xīngqītiān zuò shénme', title: 'Sunday plans', scene: 'Chat about how you like to spend Sunday.', targetGrammarIds: ['G1-005', 'G1-057'],
      firstMessage: { zh: '星期天你想做什么？', pinyin: 'Xīngqītiān nǐ xiǎng zuò shénme?', en: 'What do you want to do on Sunday?' } }
  ],
  2: [
    { id: 'l2_route', zh: '问路坐地铁', pinyin: 'wèn lù zuò dìtiě', title: 'Ask & give directions', scene: 'Find your way to the nearest subway station.', targetGrammarIds: ['G2-050', 'G2-070'],
      firstMessage: { zh: '你好！你要去地铁站吗？我帮你。', pinyin: 'Nǐ hǎo! Nǐ yào qù dìtiě zhàn ma? Wǒ bāng nǐ.', en: 'Hi! Are you heading to the subway station? I\'ll help you.' } },
    { id: 'l2_compare', zh: '买衣服比颜色', pinyin: 'mǎi yīfu bǐ yánsè', title: 'Compare clothes shopping', scene: 'Try on a couple of colours at a clothing store.', targetGrammarIds: ['G2-061', 'G2-056'],
      firstMessage: { zh: '你喜欢红色还是白色的衣服？', pinyin: 'Nǐ xǐhuan hóngsè háishi báisè de yīfu?', en: 'Do you prefer red or white clothes?' } },
    { id: 'l2_family', zh: '家人和帮忙做饭', pinyin: 'jiārén hé bāngmáng zuò fàn', title: 'Family routines & chores', scene: 'Talk about who cooks and helps out at home.', targetGrammarIds: ['G2-069', 'G2-016'],
      firstMessage: { zh: '在家谁经常做饭？你也帮忙吗？', pinyin: 'Zài jiā shéi jīngcháng zuò fàn? Nǐ yě bāngmáng ma?', en: 'Who usually cooks at home? Do you help out too?' } },
    { id: 'l2_doctor', zh: '看病和吃药', pinyin: 'kànbìng hé chī yào', title: 'Doctor & medicine doses', scene: 'Visit a clinic and check how to take your medicine.', targetGrammarIds: ['G2-070', 'G2-013'],
      firstMessage: { zh: '你好！你哪儿不舒服？头疼吗？', pinyin: 'Nǐ hǎo! Nǐ nǎr bù shūfu? Tóu téng ma?', en: 'Hello! Where aren\'t you feeling well? Do you have a headache?' } },
    { id: 'l2_newyear', zh: '过年去朋友家', pinyin: 'guònián qù péngyou jiā', title: 'Spring Festival visit', scene: 'Drop by a friend\'s place for Spring Festival.', targetGrammarIds: ['G2-074', 'G2-042'],
      firstMessage: { zh: '过年好！快进来坐，想喝茶吗？', pinyin: 'Guònián hǎo! Kuài jìnlái zuò, xiǎng hē chá ma?', en: 'Happy New Year! Come on in and sit down — would you like some tea?' } },
    { id: 'l2_titles', zh: '怎么叫老师和爷爷', pinyin: 'zěnme jiào lǎoshī hé yéye', title: 'Using polite titles', scene: 'Greet teachers and elders politely at a gathering.', targetGrammarIds: ['G2-056', 'G2-068'],
      firstMessage: { zh: '你好！那是你的老师吗？你怎么叫他？', pinyin: 'Nǐ hǎo! Nà shì nǐ de lǎoshī ma? Nǐ zěnme jiào tā?', en: 'Hi! Is that your teacher? What do you call him?' } }
  ],
  3: [
    { id: 'dining', zh: '点菜和外卖', pinyin: 'diǎncài hé wàimài', title: 'Ordering food & takeout', scene: 'Look over the menu and order lunch at a restaurant.', targetGrammarIds: ['G3-013', 'G3-029', 'G3-082'],
      firstMessage: { zh: '你好！欢迎！请问今天想先看菜单，还是马上点菜？', pinyin: 'Nǐ hǎo! Huānyíng! Qǐngwèn jīntiān xiǎng xiān kàn càidān, háishi mǎshàng diǎncài?', en: 'Hi! Welcome! Would you like to look at the menu first today, or order right away?' } },
    { id: 'errands', zh: '请假和找东西', pinyin: 'qǐngjià hé zhǎo dōngxi', title: 'Leave & lost items', scene: 'Ask for a day off or track down a lost umbrella.', targetGrammarIds: ['G3-067', 'G3-070', 'G3-057'],
      firstMessage: { zh: '你好！你看起来有点儿着急，是东西丢了，还是想请假？', pinyin: 'Nǐ hǎo! Nǐ kàn qǐlái yǒudiǎnr zháojí, shì dōngxi diū le, háishi xiǎng qǐngjià?', en: 'Hi! You look a bit worried. Have you lost something, or do you want to ask for time off?' } },
    { id: 'bank', zh: '办银行卡', pinyin: 'bàn yínhángkǎ', title: 'Opening a bank card', scene: 'Set up a new bank card at the counter.', targetGrammarIds: ['G3-004', 'G3-082', 'G3-050'],
      firstMessage: { zh: '您好！欢迎来到银行。请问您今天要办银行卡吗？带护照了吗？', pinyin: 'Nín hǎo! Huānyíng láidào yínháng. Qǐngwèn nín jīntiān yào bàn yínhángkǎ ma? Dài hùzhào le ma?', en: 'Hello! Welcome to the bank. Would you like to open a bank card today? Did you bring your passport?' } },
    { id: 'shopping', zh: '买鞋和衣服', pinyin: 'mǎi xié hé yīfu', title: 'Shopping & bargaining', scene: 'Try on shoes and ask politely about the price.', targetGrammarIds: ['G3-012', 'G3-073', 'G3-089'],
      firstMessage: { zh: '你好！欢迎！你想看鞋还是看衣服？这双鞋很舒服，要试一下吗？', pinyin: 'Nǐ hǎo! Huānyíng! Nǐ xiǎng kàn xié háishi kàn yīfu? Zhè shuāng xié hěn shūfu, yào shì yíxià ma?', en: 'Hi! Welcome! Would you like to look at shoes or clothes? These shoes are really comfortable. Want to try them on?' } },
    { id: 'housing', zh: '搬家和新房子', pinyin: 'bānjiā hé xīn fángzi', title: 'Apartment & moving', scene: 'Tell a friend about your new flat and neighbourhood.', targetGrammarIds: ['G3-087', 'G3-044', 'G3-074'],
      firstMessage: { zh: '你搬家了吗？新房子附近方便吗？', pinyin: 'Nǐ bānjiā le ma? Xīn fángzi fùjìn fāngbiàn ma?', en: 'Have you moved yet? Is the neighbourhood around your new flat convenient?' } },
    { id: 'office', zh: '办公室开会', pinyin: 'bàngōngshì kāihuì', title: 'Office scheduling', scene: 'Line up a meeting time with a colleague.', targetGrammarIds: ['G3-018', 'G3-023', 'G3-092'],
      firstMessage: { zh: '明天办公室开会，你上午还是下午方便？', pinyin: 'Míngtiān bàngōngshì kāihuì, nǐ shàngwǔ háishi xiàwǔ fāngbiàn?', en: 'For tomorrow\'s office meeting, is morning or afternoon better for you?' } },
    { id: 'modern', zh: '坐高铁和骑自行车', pinyin: 'zuò gāotiě hé qí zìxíngchē', title: 'High-speed rail & cycling', scene: 'Compare getting around by train and by bike.', targetGrammarIds: ['G3-039', 'G3-087', 'G3-016'],
      firstMessage: { zh: '你更喜欢坐高铁还是骑自行车？', pinyin: 'Nǐ gèng xǐhuan zuò gāotiě háishi qí zìxíngchē?', en: 'Do you prefer taking high-speed rail or riding a bicycle?' } },
    { id: 'seasons', zh: '季节和节日', pinyin: 'jìjié hé jiérì', title: 'Seasons & holidays', scene: 'Swap stories about favourite seasons and holidays.', targetGrammarIds: ['G3-049', 'G3-088', 'G3-063'],
      firstMessage: { zh: '你最喜欢哪个季节？喜欢什么节日？', pinyin: 'Nǐ zuì xǐhuan nǎge jìjié? Xǐhuan shénme jiérì?', en: 'Which season do you like best? What holidays do you like?' } }
  ]
};
// @unit TTM_FREE_OPENERS
// Free-chat opening line from 小雅 per HSK level (docs/talk-to-me.md §7.2). HSK 3 keeps id 'f1' (recorded).
var TTM_FREE_OPENERS = {
  1: { id: 'f1_l1', speaker: 'agent', zh: '你好！你今天忙吗？', pinyin: 'Nǐ hǎo! Nǐ jīntiān máng ma?', en: 'Hi! Are you busy today?' },
  2: { id: 'f1_l2', speaker: 'agent', zh: '你好！今天天气不错，你准备做什么？', pinyin: 'Nǐ hǎo! Jīntiān tiānqì búcuò, nǐ zhǔnbèi zuò shénme?', en: 'Hi! The weather is nice today — what are you planning to do?' },
  3: { id: 'f1', speaker: 'agent', zh: '你好！最近怎么样？周末去哪儿玩了？', pinyin: 'Nǐ hǎo! Zuìjìn zěnmeyàng? Zhōumò qù nǎr wán le?', en: 'Hi! How have you been lately? Where did you go over the weekend?' }
};
// @unit ttmSessionFrom
// Validates { level, topic } read from 'talkToMe.session'; falls back to defaultLevel (PROFILE_LEVEL) and free chat.
function ttmSessionFrom(v, defaultLevel) {
  var level = v && typeof v.level === 'number' && v.level >= 1 && v.level <= 7 && Math.floor(v.level) === v.level ? v.level : defaultLevel;
  var t = v && v.topic;
  var topic = null;
  if (t && typeof t.id === 'string' && typeof t.zh === 'string' && typeof t.pinyin === 'string') {
    var list = TTM_TOPICS_BY_LEVEL[level] || [];
    var catalog = list.find(function (x) { return x.id === t.id; });
    topic = catalog
      ? { id: catalog.id, level: level, zh: catalog.zh, pinyin: catalog.pinyin, title: catalog.title, scene: catalog.scene, firstMessage: catalog.firstMessage || null }
      : t;
  }
  return { level: level, topic: topic };
}
// @unit ttmTopicOpener
// Builds 小雅's opening turn for a chosen topic: uses its verified firstMessage, or falls back to naming the topic.
function ttmTopicOpener(topic) {
  var fm = topic.firstMessage;
  if (fm && fm.zh) return { id: 'topic_open', speaker: 'agent', zh: fm.zh, pinyin: fm.pinyin, en: fm.en };
  return {
    id: 'topic_open', speaker: 'agent',
    zh: '好啊，今天我们就聊聊“' + topic.zh + '”吧！你想先说什么？',
    pinyin: 'Hǎo a, jīntiān wǒmen jiù liáoliao “' + topic.pinyin + '” ba! Nǐ xiǎng xiān shuō shénme?',
    en: 'Sure, let\'s talk about “' + topic.title + '” today! What would you like to say first?'
  };
}
// @unit speakingLevelFrom
// Validates the HSK level handed over from TestMe.dc.html under 'testMe.level' (integer 1..7, or { level }).
// Falls back to defaultLevel (PROFILE_LEVEL) when nothing valid was handed over.
function speakingLevelFrom(v, defaultLevel) {
  var raw = v && typeof v === 'object' ? v.level : v;
  return typeof raw === 'number' && raw >= 1 && raw <= 7 && Math.floor(raw) === raw ? raw : defaultLevel;
}
// @unit speakingLevelLabel
// Display label for an integer HSK level 1..7 (7 = HSK 7–9).
function speakingLevelLabel(level) {
  return level === 7 ? 'HSK 7–9' : ('HSK ' + level);
}
