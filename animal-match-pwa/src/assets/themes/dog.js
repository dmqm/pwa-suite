/**
 * 狗主题：恰好 6 个品种。
 * 顺序有意义：索引 0–4 是前 10 关使用的 5 种，索引 5 是第 11 关起解锁的第 6 种（法斗，辨识度最低）。
 */
export default {
  id: 'dog',
  name: '狗',
  icon: '🐶',
  species: [
    {
      id: 'shiba',
      name: '柴犬',
      color: '#e8a65c',
      pattern: 'browMark',
      eye: { color: '#4a3a2a', shape: 'soft' },
      ear: 'triangular',
    },
    {
      id: 'corgi',
      name: '柯基',
      color: '#e99a4c',
      pattern: 'bib',
      eye: { color: '#4a3a2a', shape: 'soft' },
      ear: 'big',
    },
    {
      id: 'husky',
      name: '哈士奇',
      color: '#c9cdd4',
      pattern: 'mask',
      eye: { color: '#5aa9e6', shape: 'almond' },
      ear: 'triangular',
    },
    {
      id: 'border',
      name: '边牧',
      color: '#2e2e36',
      pattern: 'collar',
      eye: { color: '#8a5a34', shape: 'soft' },
      ear: 'halfDrop',
    },
    {
      id: 'golden',
      name: '金毛',
      color: '#e4b45e',
      pattern: 'plain',
      eye: { color: '#8a6034', shape: 'soft' },
      ear: 'drop',
    },
    {
      id: 'frenchie',
      name: '法斗',
      color: '#b9bec7',
      pattern: 'blaze',
      eye: { color: '#3a3a44', shape: 'wide' },
      ear: 'shortRound',
    },
  ],
};
