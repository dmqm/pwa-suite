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
      color: '#e9953f',
      face: 'round',
      pattern: 'stripes',
      eye: { color: '#d9822b', shape: 'round' },
      ear: 'tufted',
    },
    {
      id: 'cow',
      name: '奶牛猫',
      color: '#f7f2e7',
      face: 'wide',
      pattern: 'cowPatch',
      eye: { color: '#d9b23a', shape: 'round' },
      ear: 'round',
    },
    {
      id: 'black',
      name: '黑猫',
      color: '#34343f',
      face: 'wedge',
      pattern: 'plain',
      eye: { color: '#f5ce4b', shape: 'almond' },
      ear: 'pointed',
    },
    {
      id: 'white',
      name: '白猫',
      color: '#fbf7ee',
      face: 'fluff',
      pattern: 'innerEar',
      eye: { color: '#5aa9e6', shape: 'round' },
      ear: 'tufted',
    },
    {
      id: 'siamese',
      name: '暹罗猫',
      color: '#ead9bd',
      face: 'wedge',
      pattern: 'pointMask',
      eye: { color: '#4f9bd9', shape: 'almond' },
      ear: 'triangular',
    },
    {
      id: 'calico',
      name: '三花猫',
      color: '#fbf8f3',
      face: 'wide',
      pattern: 'calicoPatch',
      eye: { color: '#7bc47f', shape: 'round' },
      ear: 'round',
    },
    {
      id: 'ragdoll',
      name: '布偶猫',
      color: '#f2e8d9',
      face: 'fluff',
      pattern: 'ragdollMask',
      eye: { color: '#6aa8e8', shape: 'wide' },
      ear: 'fluffyDrop',
    },
    {
      id: 'tabby',
      name: '美短',
      color: '#aeb6c3',
      face: 'wide',
      pattern: 'tabbyBands',
      eye: { color: '#79c07a', shape: 'round' },
      ear: 'triangular',
    },
  ],
};
