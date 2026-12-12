/**
 * 猫主题：恰好 6 个品种。
 * 顺序有意义：索引 0–4 是前 10 关使用的 5 种，索引 5 是第 11 关起解锁的第 6 种（三花猫，辨识度最低）。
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
  ],
};
