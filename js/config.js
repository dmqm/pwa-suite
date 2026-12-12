/**
 * Monorepo 子应用配置（相对路径，适用于 GitHub Pages 子目录部署）
 */
export const APPS = [
  {
    id: 'habit-tracker',
    name: '小日常打卡',
    subtitle: '习惯追踪',
    description: '热力图统计 · 加密备份 · 通知提醒',
    url: './habit-tracker-pwa/',
    color: '#34C759',
    icon: '☘️',
    tags: ['习惯', '打卡']
  },
  {
    id: 'my-things',
    name: '我的物品',
    subtitle: '物品收纳管理',
    description: '层级空间 · 保质期预警 · 图片压缩',
    url: './my-things-pwa/',
    color: '#007AFF',
    icon: '📦',
    tags: ['收纳', '清单']
  },
  {
    id: 'image-hub',
    name: 'ImageHub',
    subtitle: '图像工具工坊',
    description: '搜图生图 · 表情包 · 滤镜涂鸦',
    url: './image-hub-pwa/',
    color: '#6366F1',
    icon: '🖼️',
    tags: ['图像', '创意']
  },
  {
    id: 'diary',
    name: '小日记',
    subtitle: '私人日记',
    description: '心情天气 · 标签检索 · 本地备份',
    url: './diary-pwa/',
    color: '#E07A5F',
    icon: '📔',
    tags: ['日记', '记录']
  },
  {
    id: 'animal-match',
    name: '动物消除',
    subtitle: '猫狗主题三消',
    description: '主题切换 · 无尽关卡 · 离线可玩',
    url: './animal-match-pwa/',
    color: '#F59E0B',
    icon: '🐾',
    tags: ['游戏', '消除']
  },
  {
    id: 'travel-spots',
    name: '全国景点收集',
    subtitle: '5A 打卡小游戏',
    description: '360 家 5A · 省份进度 · 成就徽章',
    url: './travel-spots-pwa/',
    color: '#2E8B57',
    icon: '🧭',
    tags: ['旅行', '收集']
  }
];
