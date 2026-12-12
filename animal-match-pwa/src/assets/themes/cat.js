/**
 * 猫主题：8 个品种的品种池。
 * 每关由 activeSpeciesIds() 按关卡号从池中抽 5 或 6 个，池内顺序不代表解锁顺序。
 * 区分靠「底色 + 花纹 + 眼睛/耳形」三项组合，任意两个品种至少两项不同。
 */
export default {
  id: 'cat',
  name: '猫',
  icon: '🐱',
  species: [
    {
      id: 'orange',
      name: '橘猫',
      color: '#f2a64b',
      pattern: 'stripes',
      eye: { color: '#d9822b', shape: 'round' },
      ear: 'round',
    },
    {
      id: 'cow',
      name: '奶牛猫',
      color: '#f4f1ea',
      pattern: 'cowPatch',
      eye: { color: '#d9b23a', shape: 'round' },
      ear: 'round',
    },
    {
      id: 'black',
      name: '黑猫',
      color: '#3f3f4d',
      pattern: 'plain',
      eye: { color: '#f5ce4b', shape: 'almond' },
      ear: 'pointed',
    },
    {
      id: 'white',
      name: '白猫',
      color: '#faf7f2',
      pattern: 'innerEar',
      eye: { color: '#5aa9e6', shape: 'round' },
      ear: 'pointed',
    },
    {
      id: 'siamese',
      name: '暹罗猫',
      color: '#e8d9c0',
      pattern: 'pointMask',
      eye: { color: '#4f9bd9', shape: 'almond' },
      ear: 'pointed',
    },
    {
      id: 'calico',
      name: '三花猫',
      color: '#fbf8f3',
      pattern: 'calicoPatch',
      eye: { color: '#7bc47f', shape: 'round' },
      ear: 'round',
    },
    {
      id: 'ragdoll',
      name: '布偶猫',
      color: '#f6efe4',
      pattern: 'ragdollMask',
      eye: { color: '#6aa8e8', shape: 'wide' },
      ear: 'shortRound',
    },
    {
      id: 'tabby',
      name: '美短',
      color: '#b9bec9',
      pattern: 'tabbyBands',
      eye: { color: '#79c07a', shape: 'round' },
      ear: 'triangular',
    },
  ],
};
