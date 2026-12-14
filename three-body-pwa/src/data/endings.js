/**
 * 纪元结局：由威慑、广播、银河三章的纪元抉择组合决定。
 * 抉择不影响观测值与档案，只影响结局页的结语。
 */

export const ENDINGS = [
  {
    id: 'swordbearer',
    eyebrow: '结局 · 执剑',
    title: '执剑人',
    subtitle: '把剑握在手里，也把恐惧留给宇宙',
    paragraphs: [
      '你选择了继续握紧那柄剑。广播纪元之后，人类依然在黑暗中屏住呼吸，但至少没有人敢轻易扣动扳机。',
      '执剑人的房间里没有窗。墙上的倒计时与远方的星图一起跳动，提醒着每一个走进来的人：和平不是善意换来的，是相互毁灭的能力换来的。',
      '多年以后，有人在档案馆的边角写下这样一行字：他们害怕的从来不是人类，而是那个愿意按下按钮的人。',
    ],
  },
  {
    id: 'wanderer',
    eyebrow: '结局 · 远航',
    title: '远航者',
    subtitle: '不把文明押在一颗星球上',
    paragraphs: [
      '你选择了离开。飞船的尾焰掠过太阳系边缘时，地球上的人还在争论该不该出发，而你已经把答案写进了航迹。',
      '星舰文明没有故乡。每一艘船都是一座移动的城市，每一代人都在新的星图下出生，把旧世界的故事讲给下一代听。',
      '宇宙很大，大到足以容纳所有失败者。只要还有人继续向前，文明就还没有结束。',
    ],
  },
  {
    id: 'zeroer',
    eyebrow: '结局 · 归零',
    title: '归零者',
    subtitle: '把借来的质量还给宇宙',
    paragraphs: [
      '你选择了归还。小宇宙的门在身后合上，草地、灯光与那段短暂的田园生活一起缩成记忆里的一粒光。',
      '归零者的广播没有承诺任何回报。它只是告诉所有幸存者：宇宙曾经属于所有人，现在需要有人先放手。',
      '也许很多年后，某处新的星空会再次亮起。没有人知道那是不是同一个宇宙，但总有人愿意相信，归还比占有更接近答案。',
    ],
  },
];

export function resolveEnding(flags = {}) {
  const deterrence = flags.deterrence || '';
  const broadcast = flags.broadcast || '';
  const galaxy = flags.galaxy || '';
  const scores = { swordbearer: 0, wanderer: 0, zeroer: 0 };

  if (deterrence === 'hold') scores.swordbearer += 2;
  else if (deterrence === 'mercy') scores.zeroer += 1;
  else if (deterrence === 'escape') scores.wanderer += 2;

  if (broadcast === 'broadcast') {
    scores.swordbearer += 1;
    scores.zeroer += 2;
  } else if (broadcast === 'silence') scores.swordbearer += 1;
  else if (broadcast === 'escape') scores.wanderer += 2;

  if (galaxy === 'return') scores.zeroer += 2;
  else if (galaxy === 'stay') scores.swordbearer += 1;
  else if (galaxy === 'explore') scores.wanderer += 2;

  const order = ['swordbearer', 'wanderer', 'zeroer'];
  let best = order[0];
  for (const id of order) {
    if (scores[id] > scores[best]) best = id;
  }
  return ENDINGS.find((entry) => entry.id === best) || ENDINGS[0];
}
