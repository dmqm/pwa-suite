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
    name: '生活簿',
    subtitle: '个人记录与收藏',
    description: '日记 · 物品 · 影音 · 健康',
    url: './life-log-pwa/',
    color: '#2F5D50',
    icon: './icons/apps/life-log.svg',
    emoji: '📒',
    tags: ['生活', '日记', '收纳', '影音', '健康', '记录']
  },
  {
    id: 'habit-tracker',
    name: '小日常',
    subtitle: '习惯追踪',
    description: '热力图统计 · 加密备份 · 通知提醒',
    url: './habit-tracker-pwa/',
    color: '#34C759',
    icon: './icons/apps/habit-tracker.svg',
    emoji: '☘️',
    tags: ['习惯', '打卡']
  },
  {
    id: 'my-things',
    name: '收纳簿',
    subtitle: '物品收纳管理',
    description: '层级空间 · 保质期预警 · 图片压缩',
    url: './my-things-pwa/',
    color: '#007AFF',
    icon: './icons/apps/my-things.svg',
    emoji: '📦',
    tags: ['收纳', '清单']
  },
  {
    id: 'diary',
    name: '一页日记',
    subtitle: '私人日记',
    description: '心情天气 · 标签检索 · 本地备份',
    url: './diary-pwa/',
    color: '#E07A5F',
    icon: './icons/apps/diary.svg',
    emoji: '📔',
    tags: ['日记', '记录']
  },
  {
    id: 'animal-match',
    name: '喵汪消消乐',
    subtitle: '猫狗主题三消',
    description: '主题切换 · 无尽关卡 · 离线可玩',
    url: './animal-match-pwa/',
    color: '#F59E0B',
    icon: './icons/apps/animal-match.svg',
    emoji: '🐾',
    tags: ['游戏', '消除']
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
    id: 'video-log',
    name: '光影簿',
    subtitle: '影视记录与统计',
    description: '电影剧集 · 追剧进度 · 年度统计',
    url: './video-log-pwa/',
    color: '#6D28D9',
    icon: './icons/apps/video-log.svg',
    emoji: '🎬',
    tags: ['影视', '记录']
  },
  {
    id: 'health-log',
    name: '健康簿',
    subtitle: '健康记录与梳理',
    description: '指标趋势 · 语音日志 · 自动周报',
    url: './health-log-pwa/',
    color: '#10B981',
    icon: './icons/apps/health-log.svg',
    emoji: '💚',
    tags: ['健康', '记录']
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
