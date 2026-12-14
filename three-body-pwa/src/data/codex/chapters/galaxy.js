/** 银河纪元：4 条（人物 1 · 事件 1 · 设定 1 · 地点 1） */

const entries = [
  {
    id: 'galaxy-chu-yan',
    title: '褚岩',
    category: 'person',
    era: '银河纪元',
    summary: '蓝色空间号舰长，在黑暗战役后带领两舰远航，为深空中的星舰文明奠基。',
    detail: '他指挥蓝色空间号在末日之战中脱离联合舰队，又在四维空间碎片中与万有引力号会合。两舰广播三体坐标后，他没有返航，而是带着船员驶向银河深处，在陌生行星上建立起不依赖母星的新文明。他始终相信，文明只要还在船上、还在人的记忆里，就不算灭亡。',
    related: [
      'gravity-ship',
      'gravitational-broadcast',
      'galaxy-star-fleet'
    ]
  },
  {
    id: 'galaxy-star-fleet',
    title: '星舰文明',
    category: 'event',
    era: '银河纪元',
    summary: '由蓝色空间号与万有引力号在银河深处建立的新人类文明，不再依赖母星。',
    detail: '两舰在黑暗战役后结伴远航，最终在一颗行星上落脚。星舰文明把飞船、种子库与知识一同保存下来，在银河各处建立隐蔽的聚居点；他们不把希望寄托于一颗恒星，而是学会在黑暗里长久生存，并把人类的火种分成许多份，藏进不同的航线。他们也没有忘记太阳系，只是不再回头。',
    related: [
      'gravity-ship',
      'galaxy-chu-yan',
      'galaxy-blue-planet'
    ]
  },
  {
    id: 'galaxy-dead-line',
    title: '死线',
    category: 'concept',
    era: '银河纪元',
    summary: '曲率驱动航迹留下的低光速区域，光速被压得极低，内部的时间近乎停滞。',
    detail: '曲率驱动会改变航迹上的空间，让一片区域里的光速降到极低，形成死线。外面的光进不来，里面的时间也几乎停住；飞船一旦误入，出来时外面可能已经过去千万年。在低光速区域里，方向仍然存在，速度却像被谁按住了；时间是相对的，走出来的人往往已经和出发时不在同一个年代。程心与关一帆正是在穿越死线之后，才找到 647 号宇宙的门。',
    related: [
      'galaxy-blue-planet',
      'universe-647',
      'light-speed-ship'
    ]
  },
  {
    id: 'galaxy-blue-planet',
    title: '蓝星',
    category: 'place',
    era: '银河纪元',
    summary: '星舰文明在银河深处落脚的行星，附近藏着一道被称为死线的低光速区域。',
    detail: '这颗行星有温和的光和可以耕种的土地，星舰文明曾在这里留下聚居地。程心与关一帆在死线附近停留，进入低光速区域；等他们回来时，蓝星已经过去千万年。后来，他们在行星附近找到一扇通往 647 号宇宙的门。蓝星不是故乡，却成了人类在银河另一端重新开始的地方。',
    related: [
      'galaxy-dead-line',
      'galaxy-star-fleet',
      'universe-647'
    ]
  }
];

export default entries;
