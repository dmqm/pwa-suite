/**
 * 关卡四：天问一号 · 祝融号火星着陆（Tianwen-1 · 2021-05-15 乌托邦平原软着陆）
 *
 * 历史参考（据公开报道与公开任务流程，保守取值）：
 * 2020-07-23 发射；2021-02-10 进入环火轨道；2021-05-15 凌晨着陆巡视器与环绕器分离，
 * 进入火星大气时速度约 4.8 km/s，气动减速约 5 分钟、伞降减速约 3 分钟（约 10 km 高度开伞），
 * 随后抛防热大底、抛背罩，动力减速并在约 100 m 高度悬停避障，最终于 7 时 18 分确认
 * 着陆于乌托邦平原南部预选着陆区；2021-05-22 祝融号火星车驶离着陆平台。
 * 玩法把分离后的滑行、9 分钟进入下降与着陆后的检查压缩进约 12 分钟任务时钟，
 * 「玩法压缩时钟」与「历史参考」分开标注，不把合成时间线写成史实。
 */

import type { Mission } from './types.ts';
import {
  DECISIVE_CHALLENGE,
  PRECISION_CHALLENGE,
  specialChallenge
} from './challenges.ts';

export const tianwenMission: Mission = {
  id: 'tianwen',
  order: 4,
  name: '天问一号 · 祝融号火星着陆',
  subtitle: 'Tianwen-1 · 火星进入、下降与着陆（EDL）',
  emoji: '🔴',
  pilotRole:
    '你是北京航天飞行控制中心的着陆巡视器指挥：从两器分离、建立进入姿态，到开伞、抛大底与背罩、悬停避障，再到着陆确认与祝融号驶离平台，每一步都要按真实流程卡准节点。',
  units: { altitude: 'km', velocity: 'km/h' },
  startTime: -30,
  endTime: 680,
  starThresholds: [70, 88],
  challenges: [
    PRECISION_CHALLENGE,
    DECISIVE_CHALLENGE,
    specialChallenge('悬停避障与着陆确认的阶段系数均 ≥ 0.85')
  ],
  specialCheck: (summary) => {
    const hover = summary.results.find((result) => result.stageId === 'hover');
    const touchdown = summary.results.find((result) => result.stageId === 'touchdown');
    if (!hover || !touchdown) {
      return { earned: false, reason: '缺少悬停避障或着陆确认阶段结果' };
    }
    return {
      earned: hover.factor >= 0.85 && touchdown.factor >= 0.85,
      reason: `悬停避障 ${hover.factor.toFixed(2)} / 需要 0.85，着陆确认 ${touchdown.factor.toFixed(
        2
      )} / 需要 0.85`
    };
  },
  scaleNote:
    '视觉尺度：着陆巡视器约 3 m 级，场景按 1 单位 = 5 m 建模并适度放大细节；高度按 0.2 单位/米压缩，航程另行压缩，遥测高度/速度为真实量级参考值。',
  timelineNote:
    '玩法压缩时钟：两器分离→祝融号驶离平台约 12 分钟（滑行段与着陆后检查被压缩，进入大气→着陆保留约 9 分钟的节奏）。历史参考：2021-05-15 凌晨两器分离，进入大气速度约 4.8 km/s，气动减速约 5 分钟、伞降约 3 分钟，约 7 时 18 分确认着陆于乌托邦平原南部预选着陆区；2021-05-22 祝融号火星车驶离着陆平台。',
  profile: {
    frames: [
      { t: -30, altitude: 125000, velocity: 4800, fuel: 100, pitch: 0, downrange: 0 },
      { t: -20, altitude: 125000, velocity: 4800, fuel: 100, pitch: 0, downrange: 0 },
      { t: 0, altitude: 125000, velocity: 4800, fuel: 100, pitch: 10, downrange: 0 },
      { t: 60, altitude: 95000, velocity: 3900, fuel: 100, pitch: 12, downrange: 50000 },
      { t: 120, altitude: 55000, velocity: 1900, fuel: 100, pitch: 12, downrange: 140000 },
      { t: 165, altitude: 17000, velocity: 600, fuel: 100, pitch: 6, downrange: 240000 },
      { t: 180, altitude: 10000, velocity: 350, fuel: 100, pitch: 2, downrange: 265000 },
      { t: 230, altitude: 8000, velocity: 180, fuel: 100, pitch: 0, downrange: 280000 },
      { t: 300, altitude: 5000, velocity: 110, fuel: 100, pitch: 0, downrange: 295000 },
      { t: 330, altitude: 3000, velocity: 80, fuel: 100, pitch: 0, downrange: 300000 },
      { t: 350, altitude: 2200, velocity: 55, fuel: 88, pitch: 0, downrange: 304000 },
      { t: 400, altitude: 600, velocity: 25, fuel: 55, pitch: 0, downrange: 308000 },
      { t: 430, altitude: 100, velocity: 2, fuel: 32, pitch: 0, downrange: 310000 },
      { t: 500, altitude: 100, velocity: 1, fuel: 18, pitch: 0, downrange: 310000 },
      { t: 525, altitude: 60, velocity: 3, fuel: 10, pitch: 0, downrange: 310000 },
      { t: 536, altitude: 5, velocity: 2, fuel: 5, pitch: 0, downrange: 310000 },
      { t: 540, altitude: 0.5, velocity: 0, fuel: 4, pitch: 0, downrange: 310000 },
      { t: 680, altitude: 0.5, velocity: 0, fuel: 4, pitch: 0, downrange: 310000 }
    ]
  },
  terminal: {
    stageId: 'touchdown',
    touchdownAltitude: 1,
    verb: '关闭发动机',
    hardLanding: true,
    fuelNominal: 4,
    fuelWeight: 0.75,
    // 开伞高度偏差会改变后续减速与下降轨迹，作为着陆点偏差的代理量
    deviation: { stageId: 'chute', fieldId: 'deploy-alt', metersPerUnit: 500, weight: 0.25 }
  },
  phases: [
    { until: 0, label: '两器分离' },
    { until: 180, label: '进入大气' },
    { until: 330, label: '降落伞减速' },
    { until: 430, label: '抛大底/背罩' },
    { until: 540, label: '悬停避障' },
    { until: 600, label: '着陆确认' },
    { until: 680, label: '驶离平台' }
  ],
  preLabel: '两器分离准备',
  // 本关没有发射推力窗口：只有背罩分离后的动力减速/悬停反推段
  thrust: [
    { from: 340, to: 500, level: 0.55 },
    { from: 500, to: 541, level: 0.75 }
  ],
  callouts: [
    { t: -28, text: '北京中心：两器分离检查单就绪，等待分离指令。' },
    { t: -12, text: '两器分离：着陆巡视器与环绕器分离，建立进入姿态。' },
    { t: 2, text: '进入火星大气：进入速度约 4.8 km/s，气动减速开始。' },
    { t: 168, text: '气动减速接近尾声，准备开伞。' },
    { t: 182, text: '降落伞打开：伞降减速段开始（历史参考：约 10 km 高度开伞）。' },
    { t: 334, text: '抛防热大底，随后抛背罩与降落伞，转入动力减速。' },
    { t: 432, text: '悬停避障：高度约 100 m，敏感器扫描并选择平坦着陆区。' },
    { t: 538, text: '缓速下降至触地，缓冲机构吸收冲击，准备着陆确认。' },
    { t: 543, text: '着陆确认：天问一号着陆巡视器安全着陆（历史参考：2021-05-15 7 时 18 分）。' },
    { t: 604, text: '祝融号火星车驶离着陆平台，到达火星表面（历史参考：2021-05-22）。' }
  ],
  stages: [
    {
      id: 'separation',
      kind: 'command',
      title: '两器分离与建立进入姿态',
      prompt: '两器分离时刻到达。分离后如何建立进入姿态？',
      hint: '着陆巡视器分离后要建立配平攻角并对准进入走廊；分离后的滑行在玩法时钟里被压缩。',
      enterAt: -20,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'separation',
      weight: 12,
      note: '2021-05-15 凌晨，天问一号着陆巡视器与环绕器分离（据公开报道），随后着陆巡视器建立进入姿态、准备进入火星大气；本关把分离后的数小时滑行压缩到任务时钟前段。',
      actions: ['separation', 'entry-attitude'],
      options: [
        {
          id: 'separate',
          label: '分离并建立配平攻角，对准进入走廊',
          correct: true,
          actions: ['separation', 'entry-attitude']
        },
        {
          id: 'stay',
          label: '保持与环绕器连接，等待下一圈',
          consequence: '错过当日进入窗口，着陆巡视器未能进入火星大气，任务终止'
        },
        {
          id: 'tumble',
          label: '分离后不控姿态，自由翻滚进入',
          consequence: '再入姿态失稳，防热大底无法正对来流，气动加热超限'
        }
      ]
    },
    {
      id: 'entry',
      kind: 'param',
      title: '进入火星大气 · 配平攻角',
      prompt: '进入火星大气，气动减速段开始。设定配平攻角。',
      hint: '进入速度约 4.8 km/s；据公开任务流程，以约 10° 的配平攻角进行升力式进入。',
      enterAt: 0,
      windowSec: 16,
      camera: 'follow',
      weight: 15,
      note: '2021-05-15，天问一号着陆巡视器进入火星大气，进入速度约 4.8 km/s，气动减速段约 5 分钟（据公开报道口径）；据公开任务流程，巡视器以配平攻角进行升力式进入，本关以配平攻角 10° 为目标（近似取值）。',
      actions: ['entry', 'aerobrake'],
      fields: [
        {
          id: 'trim-angle',
          label: '配平攻角',
          unit: '°',
          min: 0,
          max: 20,
          step: 0.5,
          target: 10,
          tolerance: 4
        }
      ]
    },
    {
      id: 'chute',
      kind: 'param',
      title: '降落伞减速 · 开伞高度',
      prompt: '气动减速接近尾声，设定开伞高度。',
      hint: '公开任务流程约在 10 km 高度开伞，随后伞降减速约 3 分钟。',
      enterAt: 180,
      windowSec: 18,
      camera: 'cinematic',
      shot: 'chute',
      weight: 14,
      note: '据公开任务流程，气动减速后于约 10 km 高度打开降落伞，伞降减速段约 3 分钟；公开资料未给出逐秒高度，本关以开伞高度 10 km 为目标（约数）。',
      actions: ['parachute'],
      fields: [
        {
          id: 'deploy-alt',
          label: '开伞高度',
          unit: 'km',
          min: 4,
          max: 20,
          step: 0.5,
          target: 10,
          tolerance: 2
        }
      ]
    },
    {
      id: 'jettison',
      kind: 'command',
      title: '抛防热大底与背罩',
      prompt: '伞降减速进行中，防热大底与背罩已完成使命。如何处置？',
      hint: '按公开流程，先抛防热大底，再抛背罩与降落伞，随后转入动力减速。',
      enterAt: 330,
      windowSec: 18,
      camera: 'cinematic',
      shot: 'backshell',
      weight: 15,
      note: '据公开任务流程，伞降段抛掉防热大底，随后在数公里高度抛掉背罩与降落伞，转入动力减速段；公开报道未公布逐秒高度，本关把两个分离动作合并在约 3 km 高度的同一节点。',
      actions: ['heatshield-sep', 'backshell-sep'],
      options: [
        {
          id: 'jettison',
          label: '依次抛防热大底、抛背罩与降落伞',
          correct: true,
          actions: ['heatshield-sep', 'backshell-sep']
        },
        {
          id: 'keep-shell',
          label: '保持大底与背罩，随伞降落到地面',
          consequence: '防热大底阻挡反推发动机点火，动力减速无法建立，硬着陆'
        },
        {
          id: 'reverse-order',
          label: '先抛背罩，再抛防热大底',
          consequence: '背罩脱离时防热大底仍相连，分离机构干涉，着陆巡视器姿态失稳'
        }
      ]
    },
    {
      id: 'hover',
      kind: 'param',
      title: '悬停避障 · 悬停高度',
      prompt: '进入悬停避障段，设定悬停高度。',
      hint: '公开任务流程约在 100 m 高度悬停，敏感器扫描并选择平坦着陆区。',
      enterAt: 430,
      windowSec: 18,
      camera: 'chase',
      weight: 16,
      note: '据公开任务流程，着陆巡视器在约 100 米高度悬停，使用敏感器自主避障并选择平坦着陆区，随后缓速下降；本关以悬停高度 100 m 为目标（公开口径约数）。',
      actions: ['hover'],
      fields: [
        {
          id: 'hover-alt',
          label: '悬停高度',
          unit: 'm',
          min: 20,
          max: 200,
          step: 1,
          target: 100,
          tolerance: 30
        }
      ]
    },
    {
      id: 'hover-translate',
      kind: 'pilot',
      title: '悬停避障 · 平移对准',
      prompt: '着陆巡视器在约 100 m 高度悬停，持续修正平移偏差，对准平坦着陆区。',
      hint: '按住 ←/→ 或 A/D 修正横向偏移；把偏差保持在 ±1.2 m 内累计 3.5 秒即通过。',
      enterAt: 450,
      windowSec: 22,
      camera: 'chase',
      weight: 12,
      note: '据公开任务流程，天问一号着陆巡视器在约 100 m 高度悬停避障并平移至平坦着陆区，随后缓速下降；本段为玩法手操。',
      axes: [
        {
          id: 'lateral',
          label: '横向偏差',
          unit: 'm',
          min: -6,
          max: 6,
          target: 0,
          tolerance: 1.2,
          speed: 4.5,
          drift: 1,
          gust: 0.5,
          gustHz: 0.3,
          initialOffset: 3,
          decimals: 1
        }
      ],
      holdSec: 3.5,
      variance: 0.15
    },
    {
      id: 'touchdown',
      kind: 'command',
      title: '关机与着陆确认',
      prompt: '悬停避障完成，着陆巡视器转入缓速下降。确认关机与着陆。',
      hint: '按真实流程，触地前关闭反推发动机，由缓冲机构吸收冲击；等 HUD 高度降到约 0.001 km（≤ 1 m）或字幕「着陆确认」后再确认。',
      enterAt: 540,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'touchdown',
      weight: 17,
      note: '2021-05-15 7 时 18 分，天问一号着陆巡视器成功着陆于火星乌托邦平原南部预选着陆区（据公开报道）；着陆前关闭反推发动机，由缓冲机构吸收触地冲击。本关把「缓速下降→触地→关机确认」合并为终局判定。',
      actions: ['freefall', 'engine-stop', 'landing', 'touchdown'],
      options: [
        {
          id: 'confirm',
          label: '关闭反推发动机，确认着陆',
          correct: true,
          actions: ['freefall', 'engine-stop', 'landing', 'touchdown']
        },
        {
          id: 'keep-burn',
          label: '保持反推，悬停等待地面指令',
          consequence: '推进剂余量耗尽，着陆巡视器在接地前失去反推，硬着陆'
        },
        {
          id: 'late-stop',
          label: '推迟关机，触地后再关闭发动机',
          consequence: '反推推力把着陆平台压向地面，缓冲机构过载，硬着陆'
        }
      ]
    },
    {
      id: 'rover-roll',
      kind: 'command',
      title: '祝融号驶离着陆平台',
      prompt: '着陆平台稳定，祝融号火星车解锁。执行驶离平台程序。',
      hint: '真实任务在着陆后先完成状态检查，约一周后祝融号才驶离平台；本关把该节点压缩到着陆确认之后。',
      enterAt: 600,
      windowSec: 20,
      camera: 'pad',
      weight: 11,
      note: '2021-05-22，祝融号火星车驶离着陆平台到达火星表面（着陆后约一周，据公开报道）；本关把该节点压缩到着陆确认之后作为收尾。',
      actions: ['rover-roll'],
      options: [
        {
          id: 'roll',
          label: '解锁并沿坡道驶离着陆平台',
          correct: true,
          actions: ['rover-roll']
        },
        {
          id: 'stay',
          label: '原地展开载荷，不驶离平台',
          consequence: '祝融号未驶离着陆平台，巡视探测任务未启动，收尾阶段判定失败'
        },
        {
          id: 'wait',
          label: '等待环绕器转发指令再行动',
          consequence: '中继窗口安排延迟，任务窗口结束前未完成驶离'
        }
      ]
    }
  ]
};
