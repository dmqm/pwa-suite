/**
 * 图鉴档案：人物、事件、设定、地点四类。
 * 正文为原创概述，只保留概念性名词，不复制原著段落。
 */

export const CODEX_CATEGORIES = [
  { id: 'person', name: '人物' },
  { id: 'event', name: '事件' },
  { id: 'concept', name: '设定' },
  { id: 'place', name: '地点' },
];

export const CODEX = [
  // ---------- 人物 ----------
  {
    id: 'ye-wenjie',
    title: '叶文洁',
    category: 'person',
    summary: '天体物理学家，红岸基地的监听员。',
    detail: '她在绝望中向宇宙发出人类的第一声呼唤，也把三体世界的坐标带进了人类历史。此后的一切，都可以从那个深夜算起。',
  },
  {
    id: 'luo-ji',
    title: '罗辑',
    category: 'person',
    summary: '面壁者，后来的执剑人。',
    detail: '他用一句「咒语」验证了黑暗森林法则，并以半个世纪的孤独守住了对三体世界的威慑。',
  },
  {
    id: 'zhang-beihai',
    title: '章北海',
    category: 'person',
    summary: '太空军军官，星舰文明的播种者。',
    detail: '他最早判断人类必败，以逃亡主义者的姿态为人类保留了最后的火种。',
  },
  {
    id: 'cheng-xin',
    title: '程心',
    category: 'person',
    summary: '执剑人，光速飞船计划的关键决策者。',
    detail: '她的每一次选择都出于善意，却一再把文明的命运推向另一条岔路。',
  },
  {
    id: 'wei-de',
    title: '维德',
    category: 'person',
    summary: '星环城领袖，极端生存主义者。',
    detail: '他相信为了生存可以放弃一切，与程心构成三部曲里最尖锐的价值对立。',
  },
  {
    id: 'guan-yifan',
    title: '关一帆',
    category: 'person',
    summary: '引力波天线专家。',
    detail: '他与程心一起穿过死线，进入 647 号宇宙，见证宇宙的终局。',
  },
  {
    id: 'yun-tianming',
    title: '云天明',
    category: 'person',
    summary: '被送入三体舰队的人类大脑。',
    detail: '他用三个童话向人类传递了曲率驱动的秘密，是黑暗年代里最孤独的信使。',
  },
  {
    id: 'singer',
    title: '歌者',
    category: 'person',
    summary: '负责清理低熵体的宇宙文明成员。',
    detail: '它随手投出的一片二向箔，终结了太阳系与整个人类文明。',
  },
  {
    id: 'zeroer',
    title: '归零者',
    category: 'person',
    summary: '呼吁宇宙归还质量的文明。',
    detail: '它们向所有小宇宙广播，请求归还从大宇宙带走的质量，让宇宙有机会重新坍缩、重启。',
  },

  // ---------- 事件 ----------
  {
    id: 'do-not-answer',
    title: '不要回答',
    category: 'event',
    summary: '三体监听员发回的警告。',
    detail: '一个三体世界的和平主义者冒险发出警告，提醒人类不要回应。人类最终仍然回答了。',
  },
  {
    id: 'guzheng-operation',
    title: '古筝行动',
    category: 'event',
    summary: '用纳米丝切开审判日号的行动。',
    detail: '人类借此获得地球三体组织与三体世界的通讯记录，也第一次看见了三体世界的信息。',
  },
  {
    id: 'doomsday-battle',
    title: '末日之战',
    category: 'event',
    summary: '水滴穿过人类联合舰队的战斗。',
    detail: '两千艘恒星级战舰在短时间内被摧毁，只有少数战舰逃向深空。',
  },
  {
    id: 'wallfacer-plan',
    title: '面壁计划',
    category: 'event',
    summary: '利用思维不可被智子读取的战略。',
    detail: '人类选出四位面壁者，允许他们不解释地调动资源，秘密制定对抗三体世界的计划。',
  },
  {
    id: 'spell',
    title: '咒语',
    category: 'event',
    summary: '罗辑对恒星 187J3X1 的坐标广播。',
    detail: '多年后那颗恒星被摧毁，人类第一次直观地看见黑暗森林法则在宇宙尺度上生效。',
  },
  {
    id: 'dark-forest-deterrence',
    title: '黑暗森林威慑',
    category: 'event',
    summary: '以广播三体坐标为筹码的恐怖平衡。',
    detail: '罗辑以执剑人的身份维持了半个世纪，三体世界因此停下脚步。',
  },
  {
    id: 'swordholder',
    title: '执剑人',
    category: 'event',
    summary: '掌握引力波广播开关的人。',
    detail: '威慑是否有效，取决于对手是否相信他会在最后一刻按下按钮。',
  },
  {
    id: 'gravitational-broadcast',
    title: '引力波广播',
    category: 'event',
    summary: '万有引力号公布三体坐标的事件。',
    detail: '三体星系坐标被广播后，黑暗森林打击随即降临。',
  },
  {
    id: 'dark-forest-strike',
    title: '黑暗森林打击',
    category: 'event',
    summary: '宇宙文明对暴露坐标者的清理。',
    detail: '打击通常以光粒或二向箔完成，快速、干净，且没有警告。',
  },
  {
    id: 'three-fairy-tales',
    title: '三个童话',
    category: 'event',
    summary: '云天明编给程心的三个故事。',
    detail: '故事里藏着曲率驱动与光速飞船的关键线索，只有读懂隐喻的人才能取出。',
  },
  {
    id: 'bunker-plan',
    title: '掩体计划',
    category: 'event',
    summary: '在巨行星背后建造太空城。',
    detail: '三体星系毁灭后，人类把生存希望寄托在木星、土星等巨行星的阴影里。',
  },
  {
    id: 'dimension-strike',
    title: '降维打击',
    category: 'event',
    summary: '用二向箔把三维空间降为二维。',
    detail: '被击中的空间会向二维跌落，边界以光速扩张，任何三维物体都无法幸免。',
  },
  {
    id: 'solar-system-flattened',
    title: '太阳系二维化',
    category: 'event',
    summary: '太阳系被二向箔吞噬的事件。',
    detail: '行星、恒星与人类文明一起变成一幅不断展开的二维巨画。',
  },
  {
    id: 'universe-zero',
    title: '宇宙归零',
    category: 'event',
    summary: '归零者呼吁归还质量的终局。',
    detail: '只有所有小宇宙归还质量，宇宙才可能停止膨胀、重新坍缩并重启。',
  },

  // ---------- 设定 ----------
  {
    id: 'chaotic-stable-era',
    title: '乱纪元与恒纪元',
    category: 'concept',
    summary: '三体世界太阳运行的两种状态。',
    detail: '恒纪元里文明繁荣，乱纪元里气候极端，三体人必须脱水休眠才能熬过去。',
  },
  {
    id: 'dehydration',
    title: '脱水与浸泡',
    category: 'concept',
    summary: '三体人保存身体的方式。',
    detail: '脱水后变成一张可以卷起的皮，浸泡后重新恢复人形。',
  },
  {
    id: 'nano-material',
    title: '纳米材料',
    category: 'concept',
    summary: '「飞刃」的原料。',
    detail: '细到几乎看不见，却足以把巨轮连同船上的人一起切开。',
  },
  {
    id: 'dark-forest-law',
    title: '黑暗森林法则',
    category: 'concept',
    summary: '宇宙社会学的核心推论。',
    detail: '文明要生存就必须隐藏；一旦暴露坐标，就会被更高级的文明清理。',
  },
  {
    id: 'droplet',
    title: '水滴',
    category: 'concept',
    summary: '三体世界的强相互作用力探测器。',
    detail: '外形像一滴水银，表面绝对光滑，能轻易穿透人类战舰。',
  },
  {
    id: 'photoid',
    title: '光粒',
    category: 'concept',
    summary: '接近光速的小质量武器。',
    detail: '它小得几乎无法观测，却携带足以摧毁恒星的能量。',
  },
  {
    id: 'gravitational-antenna',
    title: '引力波天线',
    category: 'concept',
    summary: '向全宇宙广播坐标的装置。',
    detail: '它是威慑纪元与广播纪元的核心技术，也是执剑人手中唯一的筹码。',
  },
  {
    id: 'deterrence-value',
    title: '威慑度',
    category: 'concept',
    summary: '衡量执剑人是否真的会按下按钮。',
    detail: '程心接任执剑人时，这一数值骤降，三体世界立刻读懂了信号。',
  },
  {
    id: 'curvature-drive',
    title: '曲率驱动',
    category: 'concept',
    summary: '改变飞船后方空间曲率的推进技术。',
    detail: '它是光速飞船的基础，也是人类逃出二维化边界的唯一希望。',
  },
  {
    id: 'dual-vector-foil',
    title: '二向箔',
    category: 'concept',
    summary: '歌者投出的降维武器。',
    detail: '一片透明的小纸片，展开后让三维空间向二维跌落，边界以光速扩张。',
  },
  {
    id: 'light-speed-ship',
    title: '光速飞船',
    category: 'concept',
    summary: '以曲率驱动达到光速的飞船。',
    detail: '只有接近光速，才能跑赢以光速扩张的二维化边界。',
  },

  // ---------- 地点 ----------
  {
    id: 'red-coast',
    title: '红岸基地',
    category: 'place',
    summary: '大兴安岭雷达峰上的秘密监听站。',
    detail: '人类第一次与三体世界发生接触的地方，也是整部故事的起点。',
  },
  {
    id: 'three-body-game',
    title: '三体游戏',
    category: 'place',
    summary: '以三体世界历史为背景的沉浸式游戏。',
    detail: '它也是地球三体组织招募成员、筛选同类的工具。',
  },
  {
    id: 'judgment-day',
    title: '审判日号',
    category: 'place',
    summary: '地球三体组织领袖伊文斯的座船。',
    detail: '古筝行动的目标，船上的硬盘保存着三体世界与 ETO 的通讯记录。',
  },
  {
    id: 'star-187j3x1',
    title: '187J3X1',
    category: 'place',
    summary: '罗辑「咒语」实验选中的恒星。',
    detail: '它的毁灭验证了黑暗森林法则，也让罗辑成为三体世界最忌惮的人。',
  },
  {
    id: 'gravity-ship',
    title: '万有引力号',
    category: 'place',
    summary: '装备引力波天线的战舰。',
    detail: '三体坐标广播的发生地，也是威慑纪元之后人类最后的战略资产之一。',
  },
  {
    id: 'space-city',
    title: '太空城',
    category: 'place',
    summary: '掩体计划中建在巨行星背后的城市。',
    detail: '人类把最后的聚居地建在木星、土星等巨行星的阴影里，希望躲过黑暗森林打击。',
  },
  {
    id: 'pluto',
    title: '冥王星',
    category: 'place',
    summary: '太阳系边缘的矮行星。',
    detail: '罗辑在这里守望着地球文明博物馆，直到太阳系被二维化。',
  },
  {
    id: 'ring-city',
    title: '星环城',
    category: 'place',
    summary: '维德主持的光速飞船基地。',
    detail: '程心与维德在这里发生关键冲突，人类最后一次有机会大规模建造光速飞船。',
  },
  {
    id: 'universe-647',
    title: '647 号宇宙',
    category: 'place',
    summary: '程心与关一帆进入的小宇宙。',
    detail: '编号 647，有草地、房子和永远温和的光，像宇宙尽头的一座农庄。',
  },
];

export const CODEX_BY_ID = new Map(CODEX.map((entry) => [entry.id, entry]));

export const CATEGORY_NAME = new Map(CODEX_CATEGORIES.map((c) => [c.id, c.name]));

export const CODEX_COUNTS = CODEX_CATEGORIES.reduce((acc, category) => {
  acc[category.id] = CODEX.filter((entry) => entry.category === category.id).length;
  return acc;
}, {});
