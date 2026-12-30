/**
 * PWA Suite 子应用配置（相对路径，适用于 GitHub Pages 子目录部署）
 *
 * 字段说明：
 * - icon:  卡片主图标，独立 SVG 文件，加载失败时回退到 emoji
 * - emoji: 图标资源异常时的回退字符，正常渲染时不显示
 * - tags:  搜索关键词（与 subtitle、description 一样只参与搜索，不在磁贴上显示）
 *
 * 门户目录按本数组顺序全量渲染，不分页、不设 Dock；新增或删除应用只改这里。
 */
export const APPS = [
  {
    id: 'life-log',
    name: '岁时记',
    subtitle: '个人记录与收藏',
    description: '日记 · 物品 · 影音 · 健康 · 打卡',
    url: './life-log-pwa/',
    color: '#2F5D50',
    icon: './icons/apps/life-log.svg',
    emoji: '📒',
    tags: ['生活', '日记', '收纳', '影音', '健康', '打卡', '记录']
  },
  {
    id: 'animal-match',
    name: '动物消消乐',
    subtitle: '动物主题三消',
    description: '猫、狗、鸟三套主题 · 无尽关卡 · 离线可玩',
    url: './animal-match-pwa/',
    color: '#F59E0B',
    icon: './icons/apps/animal-match.svg',
    emoji: '🐾',
    tags: ['游戏', '消除']
  },
  {
    id: 'sudoku',
    name: '九章数独',
    subtitle: '每日数独推演',
    description: '四档难度 · 每日一题 · 笔记与提示 · 离线可玩',
    url: './sudoku-pwa/',
    color: '#1E5B63',
    icon: './icons/apps/sudoku.svg',
    emoji: '🔢',
    tags: ['游戏', '数独', '益智', '逻辑', '每日', '九宫']
  },
  {
    id: 'stellar-2048',
    name: '星合 2048',
    subtitle: '深空星块合成',
    description: '经典与每日星图 · 连合粒子 · 星阶图鉴 · 离线可玩',
    url: './stellar-2048-pwa/',
    color: '#5B4BE8',
    icon: './icons/apps/stellar-2048.svg',
    emoji: '✨',
    tags: ['游戏', '2048', '合成', '益智', '每日', '星图']
  },
  {
    id: 'travel-spots',
    name: '山河集章',
    subtitle: '5A 打卡小游戏',
    description: '地图开雾 · 5A 打卡 · 省份进度',
    url: './travel-spots-pwa/',
    color: '#2E8B57',
    icon: './icons/apps/travel-spots.svg',
    emoji: '🧭',
    tags: ['旅行', '收集']
  },
  {
    id: 'space-odyssey',
    name: '太空奥德赛',
    subtitle: '3D 航天任务',
    description: '星舰回收 · 阿波罗登月 · 暴风雪号',
    url: './space-odyssey-pwa/',
    color: '#0EA5E9',
    icon: './icons/apps/space-odyssey.svg',
    emoji: '🚀',
    tags: ['游戏', '3D']
  },
  {
    id: 'three-body',
    name: '三体 · 纪元回响',
    subtitle: '叙事解谜探索',
    description: '8 章 50 场景 · 六类谜题 · 120 档案 · 8 过场',
    url: './three-body-pwa/',
    color: '#5FD4FF',
    icon: './icons/apps/three-body.svg',
    emoji: '🌌',
    tags: ['探索', '解谜']
  }
];
