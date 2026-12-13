/**
 * 狗主题：8 个品种的品种池。
 * 每关由 activeSpeciesIds() 按关卡号从池中抽 5 或 6 个，池内顺序不代表解锁顺序。
 * 区分靠「底色 + 花纹 + 眼睛/耳形」三项组合，任意两个品种至少两项不同。
 */
export default {
  id: 'dog',
  name: '狗',
  icon: '🐶',
  species: [
    {
      id: 'shiba',
      name: '柴犬',
      color: '#dc9850',
      face: 'round',
      pattern: 'browMark',
      eye: { color: '#4a3a2a', shape: 'soft' },
      ear: 'triangular',
    },
    {
      id: 'corgi',
      name: '柯基',
      color: '#e5a052',
      face: 'wide',
      pattern: 'bib',
      eye: { color: '#4a3a2a', shape: 'soft' },
      ear: 'big',
    },
    {
      id: 'husky',
      name: '哈士奇',
      color: '#bfc5cf',
      face: 'wedge',
      pattern: 'mask',
      eye: { color: '#5aa9e6', shape: 'almond' },
      ear: 'pointed',
    },
    {
      id: 'border',
      name: '边牧',
      color: '#30313a',
      face: 'wedge',
      pattern: 'borderBlaze',
      eye: { color: '#8a5a34', shape: 'soft' },
      ear: 'halfDrop',
    },
    {
      id: 'golden',
      name: '金毛',
      color: '#dba85c',
      face: 'round',
      pattern: 'plain',
      eye: { color: '#8a6034', shape: 'soft' },
      ear: 'drop',
    },
    {
      id: 'frenchie',
      name: '法斗',
      color: '#aeb5c0',
      face: 'wide',
      pattern: 'blaze',
      eye: { color: '#3a3a44', shape: 'wide' },
      ear: 'bat',
    },
    {
      id: 'samoyed',
      name: '萨摩耶',
      color: '#fbf7ef',
      face: 'fluff',
      pattern: 'samoyedSmile',
      eye: { color: '#3b3b45', shape: 'round' },
      ear: 'big',
    },
    {
      id: 'teddy',
      name: '泰迪',
      color: '#a66d3e',
      face: 'fluff',
      pattern: 'curly',
      eye: { color: '#35291f', shape: 'soft' },
      ear: 'fluffyDrop',
    },
  ],
};
