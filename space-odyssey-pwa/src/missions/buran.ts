/**
 * 关卡三：暴风雪号（Buran · 1988-11-15 唯一一次无人飞行）
 *
 * 玩家角色是「监控与放行」：自动程序完全可用，玩家在每个节点做放行决策，
 * 过早或过多干预会扣减该阶段得分（次优项），强行干预关键程序则判失败。
 *
 * 时序参考：1988-11-15 03:00 UTC（莫斯科时间 06:00）发射，
 * 四助推器分离约 T+02:20、芯级关机与入轨约 T+08:30，
 * 绕地两圈后自动再入，全程约 3 小时 25 分，侧风 15–20 m/s 下自动着陆。
 */

import type { Mission } from './types.ts';
import {
  DECISIVE_CHALLENGE,
  PRECISION_CHALLENGE,
  specialChallenge
} from './challenges.ts';

export const buranMission: Mission = {
  id: 'buran',
  order: 3,
  name: '暴风雪号',
  subtitle: 'Buran · 能源号发射与自动着陆',
  emoji: '🛰️',
  pilotRole: '你是任务控制中心的监控员：自动程序全程可用，你的工作是逐节点放行、复核遥测；不必要的接管会扣分。',
  units: { altitude: 'km', velocity: 'km/h' },
  startTime: -30,
  endTime: 920,
  starThresholds: [70, 90],
  challenges: [
    PRECISION_CHALLENGE,
    DECISIVE_CHALLENGE,
    specialChallenge('指令阶段全程放行自动程序，手动干预次数为 0（手操侧风配平不计入）')
  ],
  specialCheck: (summary) => ({
    earned: summary.interventions === 0,
    reason: `手动干预 ${summary.interventions} 次 / 需要 0 次`
  }),
  scaleNote: '轨道高度与地面距离按比例压缩（暴风雪号 36 m 机身按 1/10 缩放），遥测为真实量级参考值。',
  timelineNote:
    '玩法压缩时钟：点火→着陆约 15 分钟。历史参考：1988-11-15 03:00 UTC 发射、约 T+02:20 四助推器分离、约 T+08:30 入轨、绕地两圈后自动再入、全程约 3 小时 25 分、侧风 15–20 m/s 自动着陆。绕地两圈在游戏里用 ×20 快进表示，放行后保持快进直到再入节点。',
  profile: {
    frames: [
      { t: -30, altitude: 0, velocity: 0, fuel: 100, pitch: 0, downrange: 0 },
      { t: 0, altitude: 0, velocity: 0, fuel: 100, pitch: 0, downrange: 0 },
      { t: 60, altitude: 12000, velocity: 528, fuel: 78, pitch: 8, downrange: 20000 },
      { t: 140, altitude: 46000, velocity: 1667, fuel: 50, pitch: 25, downrange: 120000 },
      { t: 300, altitude: 120000, velocity: 4444, fuel: 30, pitch: 45, downrange: 480000 },
      { t: 510, altitude: 180000, velocity: 7222, fuel: 12, pitch: 55, downrange: 1100000 },
      { t: 530, altitude: 250000, velocity: 7500, fuel: 8, pitch: 0, downrange: 1400000 },
      { t: 560, altitude: 250000, velocity: 7500, fuel: 8, pitch: 0, downrange: 1950000 },
      { t: 590, altitude: 250000, velocity: 7500, fuel: 8, pitch: 0, downrange: 2500000 },
      { t: 620, altitude: 250000, velocity: 7500, fuel: 8, pitch: 0, downrange: 3050000 },
      { t: 700, altitude: 120000, velocity: 6944, fuel: 6, pitch: 30, downrange: 900000 },
      { t: 800, altitude: 30000, velocity: 833, fuel: 4, pitch: 50, downrange: 60000 },
      { t: 850, altitude: 4000, velocity: 153, fuel: 2, pitch: 10, downrange: 12000 },
      { t: 880, altitude: 200, velocity: 89, fuel: 1, pitch: 2, downrange: 1500 },
      { t: 890, altitude: 60, velocity: 20, fuel: 1, pitch: 0, downrange: 800 },
      { t: 898, altitude: 8, velocity: 2, fuel: 1, pitch: 0, downrange: 380 },
      { t: 902, altitude: 0, velocity: 0, fuel: 1, pitch: 0, downrange: 300 },
      { t: 915, altitude: 0, velocity: 0, fuel: 1, pitch: 0, downrange: 200 }
    ]
  },
  terminal: {
    stageId: 'landing',
    touchdownAltitude: 0.5,
    verb: '判定着陆',
    hardLanding: false,
    fuelNominal: 1,
    fuelWeight: 1
  },
  callouts: [
    { t: -28, text: '发射场：暴风雪号与能源号完成加注，地面阵风 15–20 m/s。' },
    { t: 15, text: '起飞正常，通过塔架。' },
    { t: 100, text: '四台助推器工作正常，芯级节流稳定。' },
    { t: 200, text: '四台助推器已分离，芯级继续工作。' },
    { t: 480, text: '芯级即将关机，轨道器准备入轨。' },
    { t: 560, text: '第一圈：轨道器绕地飞行，自动程序监控各系统。' },
    { t: 600, text: '第二圈：离轨程序装订完毕，准备再入。' },
    { t: 720, text: '再入开始：机腹防热瓦受热，遥测短暂中断。' },
    { t: 830, text: '进场：侧风 15–20 m/s，自动着陆程序接管。' },
    { t: 880, text: '拉平，放减速伞，起落架放下。' },
    { t: 902, text: '接地：主轮触地，自动刹车与减速伞展开。' }
  ],
  stages: [
    {
      id: 'ignition',
      kind: 'param',
      title: '能源号点火',
      prompt: '能源号芯级与四台助推器同时点火，把节流推到起飞值。',
      hint: '真实任务按全推力起飞。',
      enterAt: 0,
      windowSec: 14,
      camera: 'follow',
      weight: 12,
      note: '1988-11-15 03:00 UTC（莫斯科时间 06:00）暴风雪号发射；能源号芯级与四台助推器同时点火。',
      actions: ['ignition', 'liftoff'],
      fields: [
        {
          id: 'throttle',
          label: '发动机节流',
          unit: '%',
          min: 40,
          max: 100,
          step: 1,
          target: 100,
          tolerance: 3
        }
      ]
    },
    {
      id: 'boosters',
      kind: 'command',
      title: '四助推器分离',
      prompt: '四台助推器到达分离条件，如何处置？',
      hint: '自动分离程序完全可用；手动接管只会增加风险。',
      enterAt: 140,
      windowSec: 14,
      camera: 'cinematic',
      shot: 'separation',
      weight: 15,
      note: '暴风雪号飞行剖面：四台助推器约 T+02:20 分离，随后芯级继续把轨道器送入轨道。',
      actions: ['booster-sep'],
      options: [
        {
          id: 'release',
          label: '放行：由自动程序执行分离',
          correct: true,
          actions: ['booster-sep']
        },
        {
          id: 'manual',
          label: '手动接管助推器分离',
          partial: 0.5,
          consequence: '自动程序本可精确完成分离，手动接管只增加风险，本阶段得分折半',
          actions: ['booster-sep']
        },
        {
          id: 'early',
          label: '提前发出分离指令',
          consequence: '分离时序提前，芯级推力瞬间失衡，轨道器结构过载'
        }
      ]
    },
    {
      id: 'corestage',
      kind: 'command',
      title: '芯级分离与入轨',
      prompt: '芯级即将关机，轨道器准备入轨。',
      hint: '真实任务由自动程序完成关机与分离。',
      enterAt: 510,
      windowSec: 16,
      camera: 'cinematic',
      shot: 'core',
      weight: 15,
      note: '暴风雪号飞行剖面：约 T+08:30 芯级关机/分离，轨道器进入约 250 km 轨道。',
      actions: ['core-sep', 'orbit'],
      options: [
        {
          id: 'release',
          label: '放行：自动关机、分离、入轨',
          correct: true,
          actions: ['core-sep', 'orbit']
        },
        {
          id: 'manual',
          label: '手动接管关机与分离',
          partial: 0.4,
          consequence: '自动程序更优，手动接管按干预扣分',
          actions: ['core-sep', 'orbit']
        },
        {
          id: 'cut',
          label: '提前关机节省推进剂',
          consequence: '入轨速度不足，轨道器再入大气层，任务终止'
        }
      ]
    },
    {
      id: 'twolaps',
      kind: 'command',
      title: '绕地两圈',
      prompt: '轨道器将绕地两圈后自动再入，是否放行？',
      hint: '可用「快进」加速时间；真实任务绕地两圈、全程约 3 小时 25 分。',
      enterAt: 540,
      windowSec: 60,
      camera: 'follow',
      weight: 16,
      fastForward: true,
      note: '1988-11-15 暴风雪号：绕地两圈后由自动程序执行离轨与再入，全程约 3 小时 25 分；游戏用 ×20 快进表示，放行后保持快进直到再入节点。',
      options: [
        {
          id: 'release',
          label: '放行：按计划绕两圈后自动再入',
          correct: true
        },
        {
          id: 'manual',
          label: '手动接管离轨与再入程序',
          partial: 0.25,
          consequence: '自动程序更优，接管后本阶段得分大幅折减'
        },
        {
          id: 'early',
          label: '立即提前再入',
          consequence: '轨道高度不足，再入角过陡，轨道器解体'
        }
      ]
    },
    {
      id: 'reentry',
      kind: 'command',
      title: '自动再入',
      prompt: '再入段开始，机腹防热瓦受热。',
      hint: '自动再入程序按预定滚转剖面控制升力。',
      enterAt: 700,
      windowSec: 24,
      camera: 'cinematic',
      shot: 'reentry',
      weight: 14,
      note: '暴风雪号：再入由自动程序按预定滚转剖面完成，航天员不参与（本次为无人飞行）。',
      actions: ['deorbit', 'reentry'],
      options: [
        {
          id: 'release',
          label: '放行自动再入程序',
          correct: true,
          actions: ['deorbit', 'reentry']
        },
        {
          id: 'manual',
          label: '接管再入姿态控制',
          partial: 0.3,
          consequence: '自动程序更优，手动接管存在防热瓦过载风险，按干预扣分'
        },
        {
          id: 'bank',
          label: '加大滚转角减速',
          consequence: '热流超限，机翼前缘受损'
        }
      ]
    },
    {
      id: 'approach',
      kind: 'command',
      title: '侧风进场',
      prompt: '跑道侧风 15–20 m/s，自动着陆程序已接管。',
      hint: '真实任务在侧风下由自动程序完成进场与拉平。',
      enterAt: 820,
      windowSec: 24,
      camera: 'cinematic',
      shot: 'approach',
      weight: 14,
      note: '暴风雪号：侧风约 15–20 m/s 条件下由自动程序进场，接地后停在跑道中线附近。',
      actions: ['approach'],
      options: [
        {
          id: 'monitor',
          label: '监控放行：让自动程序着陆',
          correct: true,
          actions: ['approach']
        },
        {
          id: 'manual',
          label: '手动接管着陆',
          partial: 0.4,
          consequence: '自动程序更优，手动接管按干预扣分',
          actions: ['approach']
        },
        {
          id: 'goaround',
          label: '指令复飞重新进场',
          consequence: '轨道器无动力，无法复飞，冲出跑道'
        }
      ]
    },
    {
      id: 'crosswind-align',
      kind: 'pilot',
      title: '侧风进场 · 跑道中线修正',
      prompt: '15–20 m/s 侧风把轨道器推离跑道中线，持续修正偏差，保持在自动着陆允许的走廊内。',
      hint: '按住 ←/→ 或 A/D 抵消侧风；把中线偏差保持在 ±1.0 m 内累计 3.5 秒即通过。',
      enterAt: 856,
      windowSec: 22,
      camera: 'cinematic',
      shot: 'approach',
      weight: 12,
      note: '暴风雪号 1988-11-15：侧风约 15–20 m/s，自动着陆程序接管进场；本段把监控席上的侧风中线修正做成实时手操（玩法压缩时钟）。',
      axes: [
        {
          id: 'centerline',
          label: '跑道中线偏差',
          unit: 'm',
          min: -5,
          max: 5,
          target: 0,
          tolerance: 1,
          speed: 3.5,
          drift: 0.85,
          gust: 0.45,
          gustHz: 0.3,
          initialOffset: -2.6,
          decimals: 1
        }
      ],
      holdSec: 3.5,
      variance: 0.15
    },
    {
      id: 'landing',
      kind: 'command',
      title: '自动着陆',
      prompt: '拉平、放减速伞；等主轮接地后确认着陆。',
      hint: '等字幕出现「接地」（约 T+15:02）或高度降到 0.00 km 后再确认；接地前确认算未完成着陆。',
      enterAt: 890,
      windowSec: 26,
      camera: 'cinematic',
      shot: 'landing',
      weight: 14,
      note: '暴风雪号 1988-11-15：自动着陆成功，主轮接地后放减速伞并刹车，停在跑道中线附近（约 3 m 偏差）。',
      actions: ['flare', 'touchdown'],
      options: [
        {
          id: 'confirm',
          label: '确认接地，监控自动刹车',
          correct: true,
          actions: ['flare', 'touchdown']
        },
        {
          id: 'brake',
          label: '手动介入刹车与减速伞',
          partial: 0.5,
          consequence: '自动程序更优，人工介入按干预扣分',
          actions: ['flare', 'touchdown']
        },
        {
          id: 'noop',
          label: '不做任何确认，等待自动程序',
          consequence: '放行确认缺失，任务控制中心未记录着陆，任务判定未完成'
        }
      ]
    }
  ]
};
