/**
 * 关卡五：神舟十二号（Shenzhou-12 · 2021-06-17 发射并与天和核心舱自主快速交会对接）
 *
 * 历史参考：2021-06-17 09:22（北京时间）在酒泉卫星发射中心由长征二号F遥十二火箭发射，
 * 乘组聂海胜、刘伯明、汤洪波；约 6.5 小时后与天和核心舱
 * 完成自主快速交会对接，随后约 3 小时开启舱门、乘组进驻天和。轨道高度约 390 km、轨道速度约 7.7 km/s。
 * 玩法把「点火→进驻」压缩成约 11 分钟，停泊等待用 ×20 快进表示；注释与结算页分别标注
 * 「玩法压缩时钟」与「2021-06-17 历史参考」，不把合成时间线写成史实。
 */

import type { Mission } from './types.ts';
import {
  DECISIVE_CHALLENGE,
  PRECISION_CHALLENGE,
  specialChallenge
} from './challenges.ts';

export const shenzhouMission: Mission = {
  id: 'shenzhou',
  order: 5,
  name: '神舟十二号',
  subtitle: 'Shenzhou-12 · 天和核心舱交会对接',
  emoji: '🧑‍🚀',
  pilotRole:
    '你是神舟十二号乘组的指令长：从酒泉点火起飞，经船箭分离与远距离自主导引，在停泊点等待地面放行，最终完成与天和核心舱的对接、锁紧与进驻。',
  units: { altitude: 'km', velocity: 'km/h' },
  startTime: -30,
  endTime: 660,
  starThresholds: [70, 88],
  challenges: [
    PRECISION_CHALLENGE,
    DECISIVE_CHALLENGE,
    specialChallenge('最终逼近与对接锁紧的参数平均系数 ≥ 0.85')
  ],
  specialCheck: (summary) => {
    const approach = summary.results.find((result) => result.stageId === 'approach');
    const dock = summary.results.find((result) => result.stageId === 'dock');
    if (!approach || !dock) {
      return { earned: false, reason: '缺少最终逼近或对接锁紧阶段结果' };
    }
    const factor = (approach.factor + dock.factor) / 2;
    return {
      earned: factor >= 0.85,
      reason: `逼近与对接平均系数 ${factor.toFixed(2)} / 需要 0.85`
    };
  },
  scaleNote:
    '舱段与飞船按 1 单位 ≈ 2 m 建模（天和核心舱 16.6 m ≈ 8.3 单位，神舟飞船约 9 m ≈ 4.5 单位）；相对距离与地球半径按视觉压缩，遥测高度/速度为真实量级（米、米/秒）换算显示。',
  timelineNote:
    '玩法压缩时钟：点火→进驻约 11 分钟，停泊等待用 ×20 快进表示。历史参考：2021-06-17 09:22（北京时间）酒泉发射，约 6.5 小时后与天和核心舱完成自主快速交会对接，随后约 3 小时开启舱门、乘组进驻天和；轨道高度约 390 km、轨道速度约 7.7 km/s。',
  phases: [
    { until: 150, label: '上升段' },
    { until: 330, label: '远距离导引' },
    { until: 450, label: '停泊点保持' },
    { until: 540, label: '最终逼近' },
    { until: 600, label: '对接与锁紧' },
    { until: 660, label: '进驻天和' }
  ],
  preLabel: '发射倒计时',
  thrust: [{ from: 0, to: 150, level: 0.8 }],
  profile: {
    frames: [
      { t: -30, altitude: 0, velocity: 0, fuel: 100, pitch: 0, downrange: 0 },
      { t: 0, altitude: 0, velocity: 0, fuel: 100, pitch: 0, downrange: 0 },
      { t: 15, altitude: 1200, velocity: 220, fuel: 96, pitch: 4, downrange: 300 },
      { t: 40, altitude: 9000, velocity: 700, fuel: 88, pitch: 18, downrange: 9000 },
      { t: 70, altitude: 32000, velocity: 1700, fuel: 76, pitch: 40, downrange: 45000 },
      { t: 100, altitude: 80000, velocity: 3300, fuel: 60, pitch: 60, downrange: 160000 },
      { t: 130, altitude: 160000, velocity: 5800, fuel: 32, pitch: 78, downrange: 430000 },
      { t: 150, altitude: 190000, velocity: 7000, fuel: 18, pitch: 86, downrange: 700000 },
      { t: 170, altitude: 300000, velocity: 7600, fuel: 14, pitch: 90, downrange: 1100000 },
      { t: 200, altitude: 390000, velocity: 7700, fuel: 12, pitch: 90, downrange: 1600000 },
      { t: 240, altitude: 390000, velocity: 7700, fuel: 11, pitch: 90, downrange: 2200000 },
      { t: 330, altitude: 390000, velocity: 7700, fuel: 10, pitch: 90, downrange: 3600000 },
      { t: 450, altitude: 390000, velocity: 7700, fuel: 9, pitch: 90, downrange: 5000000 },
      { t: 540, altitude: 390000, velocity: 7700, fuel: 8, pitch: 90, downrange: 6200000 },
      { t: 600, altitude: 390000, velocity: 7700, fuel: 7.5, pitch: 90, downrange: 7000000 },
      { t: 660, altitude: 390000, velocity: 7700, fuel: 7, pitch: 90, downrange: 7800000 }
    ]
  },
  callouts: [
    { t: -28, text: '酒泉发射场：长征二号F遥十二火箭与神舟十二号完成加注，乘组聂海胜、刘伯明、汤洪波就位。' },
    { t: -10, text: 'T−10 秒：进入自动点火程序。' },
    { t: 20, text: '起飞正常，火箭通过塔架。' },
    { t: 75, text: '通过最大动压区，飞行正常。' },
    { t: 140, text: '船箭分离准备，飞船准备入轨。' },
    { t: 152, text: '船箭分离，神舟十二号进入预定轨道，太阳翼准备展开。' },
    { t: 200, text: '太阳翼展开到位，飞船各系统状态正常。' },
    { t: 260, text: '远距离自主导引：飞船按计划执行变轨，逐步逼近天和核心舱。' },
    { t: 340, text: '进入约 5 km 停泊点：保持相对位置，等待地面放行。' },
    { t: 430, text: '地面放行：转入近距离自主控制，开始最终逼近。' },
    { t: 480, text: '接近至数百米，对接机构准备就绪。' },
    { t: 525, text: '对接环接触，对接机构开始锁紧。' },
    { t: 560, text: '对接锁紧完成，乘组进行气密性检查。' },
    { t: 610, text: '舱门开启，乘组依次进入天和核心舱。' },
    { t: 650, text: '三名航天员进驻天和，中国空间站迎来首批进驻乘组。' }
  ],
  stages: [
    {
      id: 'ignition',
      kind: 'param',
      title: '点火与起飞',
      prompt: '长征二号F遥十二火箭进入自动点火程序，把节流推到起飞值。',
      hint: '真实任务按全推力起飞；上升段在玩法里被压缩到约 2.5 分钟。',
      enterAt: 0,
      windowSec: 14,
      camera: 'pad',
      weight: 14,
      note: '2021-06-17 09:22（北京时间）神舟十二号在酒泉卫星发射中心由长征二号F遥十二火箭发射，乘组聂海胜、刘伯明、汤洪波。',
      actions: ['ignition', 'liftoff'],
      fields: [
        {
          id: 'throttle',
          label: '起飞节流',
          unit: '%',
          min: 40,
          max: 100,
          step: 1,
          target: 97,
          tolerance: 3
        }
      ]
    },
    {
      id: 'separation',
      kind: 'command',
      title: '船箭分离与入轨',
      prompt: '末级即将关机，飞船准备与火箭分离并展开太阳翼。',
      hint: '据公开报道，船箭分离发生在起飞后约 10 分钟；分离后由飞船自主完成入轨与太阳翼展开。',
      enterAt: 150,
      windowSec: 16,
      camera: 'cinematic',
      shot: 'separation',
      weight: 15,
      note: '据公开报道，神舟十二号在起飞约 10 分钟后与长征二号F遥十二火箭分离并进入预定轨道，随后展开太阳翼。玩法时钟把上升段压缩到约 2.5 分钟。',
      actions: ['ship-sep'],
      options: [
        {
          id: 'confirm',
          label: '确认船箭分离，展开太阳翼',
          correct: true,
          actions: ['ship-sep', 'solar-deploy']
        },
        {
          id: 'manual',
          label: '手动接管分离与入轨',
          partial: 0.5,
          consequence: '自动程序本可精确完成分离，手动接管只增加风险，本阶段得分折半',
          actions: ['ship-sep', 'solar-deploy']
        },
        {
          id: 'early',
          label: '提前发出分离指令',
          consequence: '分离过早，飞船入轨速度不足，再入大气层，任务终止'
        }
      ]
    },
    {
      id: 'guidance',
      kind: 'command',
      title: '远距离自主导引',
      prompt: '飞船需要多次变轨逼近天和核心舱，如何执行导引？',
      hint: '自主快速交会对接由飞船自主完成远距离导引，地面与乘组监控。',
      enterAt: 250,
      windowSec: 18,
      camera: 'cinematic',
      shot: 'guidance',
      weight: 15,
      note: '据公开报道，神舟十二号采用自主快速交会对接：远距离段由飞船自主执行多次变轨，逐步调整轨道高度与相位逼近天和核心舱；从发射到对接约 6.5 小时。公开报道未逐一列出每次变轨的时刻，本关只做策略层判定。',
      actions: ['orbit-adjust'],
      options: [
        {
          id: 'auto',
          label: '放行自主导引，按计划执行变轨',
          correct: true,
          actions: ['orbit-adjust']
        },
        {
          id: 'manual',
          label: '手动接管每一次变轨',
          partial: 0.5,
          consequence: '自主导引更优，频繁手动接管按干预扣分',
          actions: ['orbit-adjust']
        },
        {
          id: 'skip',
          label: '跳过变轨直接接近',
          consequence: '轨道相位与高度不匹配，相对速度过大，无法建立对接走廊'
        }
      ]
    },
    {
      id: 'parking',
      kind: 'command',
      title: '停泊点保持',
      prompt: '飞船在约 5 km 停泊点保持，等待地面放行；可按 HUD「快进 ×20」加速等待。',
      hint: '要使用 ×20 快进：先按 HUD「快进 ×20」，再立即确认放行；快进会保持到最终逼近节点（注意窗口按游戏时钟计时）。',
      enterAt: 340,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'parking',
      weight: 14,
      fastForward: true,
      note: '据公开报道，神舟十二号在交会对接前会在停泊点保持，等待地面放行后转入近距离自主控制；从发射到对接约 6.5 小时。游戏用 ×20 快进表示这段数小时等待，放行后保持快进直到最终逼近节点。',
      options: [
        {
          id: 'hold',
          label: '保持停泊点，等待地面放行',
          correct: true
        },
        {
          id: 'manual',
          label: '手动反复修正停泊位置',
          partial: 0.5,
          consequence: '自主控制更稳，频繁手动修正按干预扣分'
        },
        {
          id: 'early',
          label: '提前转入近距离接近',
          consequence: '未获地面放行，接近走廊未清空，任务终止'
        }
      ]
    },
    {
      id: 'approach',
      kind: 'param',
      title: '最终逼近',
      prompt: '转入近距离自主控制：设定逼近速度与横向偏移，平移靠拢。',
      hint: '逼近速度过快会触发避碰，横向偏移过大则无法对准对接机构。',
      enterAt: 450,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'approach',
      weight: 15,
      note: '据公开报道，神舟十二号在近距离段由飞船自主控制，以厘米/秒级相对速度平移靠拢，地面与乘组监控；对接前需把横向偏移收敛到对接机构允许范围。本关滑块目标为玩法设定。',
      actions: ['approach'],
      fields: [
        {
          id: 'closing-speed',
          label: '逼近速度',
          unit: 'm/s',
          min: 0.05,
          max: 0.5,
          step: 0.01,
          target: 0.2,
          tolerance: 0.06
        },
        {
          id: 'lateral-offset',
          label: '横向偏移',
          unit: 'm',
          min: -2,
          max: 2,
          step: 0.1,
          target: 0.2,
          tolerance: 0.5
        }
      ]
    },
    {
      id: 'final-align',
      kind: 'pilot',
      title: '最终逼近 · 平移对准',
      prompt: '神舟飞船沿对接走廊平移靠拢，同时修正横向与纵向偏移，把对接环对准天和核心舱。',
      hint: '←/→ 或 A/D 控制横向，↑/↓ 或 W/S 控制纵向；两轴偏差都保持在 ±0.35 m 内累计 3.5 秒即通过。',
      enterAt: 490,
      windowSec: 22,
      camera: 'cinematic',
      shot: 'approach',
      weight: 12,
      note: '据公开报道，神舟十二号在近距离段以厘米/秒级相对速度平移靠拢，对接前需把横向与纵向偏移收敛到对接机构允许范围；本段为玩法手操（压缩时钟）。',
      axes: [
        {
          id: 'lateral',
          label: '横向偏移',
          unit: 'm',
          min: -1.5,
          max: 1.5,
          target: 0,
          tolerance: 0.35,
          speed: 1.5,
          drift: 0.28,
          gust: 0.14,
          gustHz: 0.32,
          initialOffset: 0.85,
          decimals: 2
        },
        {
          id: 'vertical',
          label: '纵向偏移',
          unit: 'm',
          min: -1.5,
          max: 1.5,
          target: 0,
          tolerance: 0.35,
          speed: 1.5,
          drift: -0.23,
          gust: 0.12,
          gustHz: 0.27,
          initialOffset: -0.75,
          decimals: 2
        }
      ],
      holdSec: 3.5,
      variance: 0.12
    },
    {
      id: 'dock',
      kind: 'param',
      title: '对接环接触与锁紧',
      prompt: '对接环即将接触，设定接触相对速度与姿态偏差，完成锁紧。',
      hint: '接触速度过大可能弹开，姿态偏差过大会导致锁紧失败。',
      enterAt: 540,
      windowSec: 18,
      camera: 'cinematic',
      shot: 'dock',
      weight: 15,
      note: '据公开报道，神舟十二号与天和核心舱采用自主交会对接，对接环接触后由对接机构完成锁紧，随后乘组进行气密性检查。公开资料未给出本关量化的接触参数，滑块目标为玩法设定。',
      actions: ['dock'],
      fields: [
        {
          id: 'contact-speed',
          label: '接触相对速度',
          unit: 'm/s',
          min: 0.02,
          max: 0.4,
          step: 0.01,
          target: 0.1,
          tolerance: 0.04
        },
        {
          id: 'attitude-offset',
          label: '对接姿态偏差',
          unit: '°',
          min: 0,
          max: 5,
          step: 0.1,
          target: 1.2,
          tolerance: 0.8
        }
      ]
    },
    {
      id: 'hatch',
      kind: 'command',
      title: '舱门开启与进驻',
      prompt: '对接锁紧完成，乘组准备开启舱门进入天和核心舱。',
      hint: '据公开报道，对接后约 3 小时舱门开启；开启前需确认气密性与压力平衡。',
      enterAt: 600,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'hatch',
      weight: 12,
      note: '据公开报道，神舟十二号对接约 3 小时后，舱门开启，聂海胜、刘伯明、汤洪波先后进入天和核心舱，中国空间站迎来首批进驻乘组；玩法时钟把这段压缩到数分钟。',
      actions: ['hatch-open'],
      options: [
        {
          id: 'equalize',
          label: '确认气密性与压力平衡后开启舱门',
          correct: true,
          actions: ['hatch-open', 'crew-enter']
        },
        {
          id: 'quick',
          label: '立即打开舱门',
          consequence: '舱内压力未平衡，舱门无法正常开启，任务终止'
        },
        {
          id: 'wait',
          label: '继续等待，不做进驻确认',
          consequence: '舱门保持关闭，乘组未能进驻，任务判定未完成'
        }
      ]
    }
  ]
};
