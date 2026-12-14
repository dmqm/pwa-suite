/**
 * 成就定义：24 个，全部由存档中的场景、观察记录、已见结局派生。
 * kind / target 由 src/logic.js 的 achievementSnapshot 解释。
 */

export const ACHIEVEMENT_CATEGORIES = [
  { id: 'progress', name: '纪元推进' },
  { id: 'collection', name: '档案收集' },
  { id: 'puzzle', name: '解谜' },
  { id: 'exploration', name: '场景观察' },
  { id: 'cutscene', name: '过场' },
  { id: 'ending', name: '结局' },
];

export const ACHIEVEMENTS = [
  // 纪元推进（8）
  { id: 'chapter-prologue', title: '红岸的回声', description: '完成序章「红岸往事」的全部场景', category: 'progress', kind: 'chapter', target: 'prologue' },
  { id: 'chapter-crisis', title: '危机纪元', description: '完成危机纪元的全部场景', category: 'progress', kind: 'chapter', target: 'crisis' },
  { id: 'chapter-deterrence', title: '执剑人', description: '完成威慑纪元的全部场景', category: 'progress', kind: 'chapter', target: 'deterrence' },
  { id: 'chapter-dark-forest', title: '黑暗森林', description: '完成黑暗森林的全部场景', category: 'progress', kind: 'chapter', target: 'dark-forest' },
  { id: 'chapter-broadcast', title: '广播纪元', description: '完成广播纪元的全部场景', category: 'progress', kind: 'chapter', target: 'broadcast' },
  { id: 'chapter-bunker', title: '掩体纪元', description: '完成掩体纪元的全部场景', category: 'progress', kind: 'chapter', target: 'bunker' },
  { id: 'chapter-galaxy', title: '银河纪元', description: '完成银河纪元的全部场景', category: 'progress', kind: 'chapter', target: 'galaxy' },
  { id: 'chapter-zero', title: '宇宙尽头', description: '完成归零章的全部场景', category: 'progress', kind: 'chapter', target: 'zero' },

  // 档案收集（4）
  { id: 'codex-25', title: '初入档案馆', description: '图鉴解锁达到 25%', category: 'collection', kind: 'codex', target: 25 },
  { id: 'codex-50', title: '半个纪元', description: '图鉴解锁达到 50%', category: 'collection', kind: 'codex', target: 50 },
  { id: 'codex-75', title: '博闻强识', description: '图鉴解锁达到 75%', category: 'collection', kind: 'codex', target: 75 },
  { id: 'codex-100', title: '档案馆馆长', description: '图鉴全部解锁', category: 'collection', kind: 'codex', target: 100 },

  // 解谜（4）
  { id: 'first-try-5', title: '直觉敏锐', description: '首次作答即完成 5 个场景', category: 'puzzle', kind: 'firstTry', target: 5 },
  { id: 'first-try-10', title: '洞察先机', description: '首次作答即完成 10 个场景', category: 'puzzle', kind: 'firstTry', target: 10 },
  { id: 'first-try-20', title: '先知', description: '首次作答即完成 20 个场景', category: 'puzzle', kind: 'firstTry', target: 20 },
  { id: 'six-types', title: '六艺俱全', description: '完成全部六种交互类型的场景', category: 'puzzle', kind: 'types', target: 6 },

  // 场景观察（4）
  { id: 'observe-20', title: '细心的观察员', description: '累计观察 20 个场景观察点', category: 'exploration', kind: 'observed', target: 20 },
  { id: 'observe-50', title: '不放过细节', description: '累计观察 50 个场景观察点', category: 'exploration', kind: 'observed', target: 50 },
  { id: 'observe-80', title: '考据癖', description: '累计观察 80 个场景观察点', category: 'exploration', kind: 'observed', target: 80 },
  { id: 'observe-all', title: '全景观测', description: '观察全部场景观察点', category: 'exploration', kind: 'observedAll', target: 0 },

  // 过场（2）
  { id: 'cutscene-4', title: '四幕经典', description: '完成 4 个带过场的场景', category: 'cutscene', kind: 'cutscenes', target: 4 },
  { id: 'cutscene-8', title: '八幕全览', description: '完成全部 8 个带过场的场景', category: 'cutscene', kind: 'cutscenes', target: 8 },

  // 结局（2）
  { id: 'ending-1', title: '一种可能', description: '见证第一个纪元结局', category: 'ending', kind: 'endings', target: 1 },
  { id: 'ending-all', title: '三种未来', description: '见证全部 3 个纪元结局', category: 'ending', kind: 'endings', target: 3 },
];

export const ACHIEVEMENTS_BY_ID = new Map(ACHIEVEMENTS.map((item) => [item.id, item]));
