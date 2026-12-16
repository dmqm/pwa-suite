/**
 * 关卡一：星舰起飞与回收（Starship / Super Heavy · 塔架「筷子」捕获）
 *
 * 历史参考：SpaceX Flight 5（2024-10-13，首次成功用发射塔「筷子」捕获超重型助推器）
 * Max-Q ≈ T+01:02、热分离 ≈ T+02:41、返航点火 ≈ T+02:48、着陆点火 ≈ T+06:30、捕获 ≈ T+06:54。
 * 玩法把再入段压缩到约 3 分钟：阶段卡按压缩后的任务时钟触发，注释与结算页分别标注
 * 「玩法压缩时钟」与「Flight 5 历史参考」，不把合成时间线写成史实。
 */

import type { Mission } from './types.ts';
import {
  DECISIVE_CHALLENGE,
  PRECISION_CHALLENGE,
  specialChallenge
} from './challenges.ts';

export const starshipMission: Mission = {
  id: 'starship',
  order: 1,
  name: '星舰起飞与回收',
  subtitle: 'Starship / Super Heavy · 塔架「筷子」捕获',
  emoji: '🚀',
  pilotRole: '你只负责超重型助推器：从终结局起飞，经热分离、返航点火、再入与着陆点火，最后被发射塔「筷子」夹住。',
  units: { altitude: 'km', velocity: 'km/h' },
  startTime: -30,
  endTime: 432,
  starThresholds: [70, 88],
  challenges: [
    PRECISION_CHALLENGE,
    DECISIVE_CHALLENGE,
    specialChallenge('捕获横向偏移与姿态角的平均系数 ≥ 0.90')
  ],
  specialCheck: (summary) => {
    const offset = summary.results.find((result) => result.stageId === 'catch-offset');
    const attitude = summary.results.find((result) => result.stageId === 'catch-attitude');
    if (!offset || !attitude) {
      return { earned: false, reason: '缺少捕获对准阶段结果' };
    }
    const factor = (offset.factor + attitude.factor) / 2;
    return {
      earned: factor >= 0.9,
      reason: `捕获双参数平均系数 ${factor.toFixed(2)} / 需要 0.90`
    };
  },
  scaleNote: '视觉距离按比例压缩（助推器箭体 71 m 按 1/10 缩放），遥测高度/速度为真实量级参考值。',
  timelineNote:
    '玩法压缩时钟：点火→捕获约 7 分钟（再入段被压缩）。历史参考：SpaceX Flight 5（2024-10-13，首次成功塔架捕获）Max-Q ≈ T+1:02、热分离 ≈ T+2:41、返航点火 ≈ T+2:48、着陆点火 ≈ T+6:30、捕获 ≈ T+6:54。',
  profile: {
    frames: [
      { t: -30, altitude: 0, velocity: 0, fuel: 100, pitch: 0, downrange: 0 },
      { t: 0, altitude: 0, velocity: 0, fuel: 100, pitch: 0, downrange: 0 },
      { t: 10, altitude: 200, velocity: 110, fuel: 97, pitch: 2, downrange: 150 },
      { t: 62, altitude: 11000, velocity: 460, fuel: 78, pitch: 20, downrange: 22000 },
      { t: 100, altitude: 30000, velocity: 1100, fuel: 62, pitch: 32, downrange: 55000 },
      { t: 161, altitude: 66000, velocity: 1560, fuel: 45, pitch: 50, downrange: 105000 },
      { t: 168, altitude: 70000, velocity: 1500, fuel: 40, pitch: 52, downrange: 112000 },
      { t: 200, altitude: 84000, velocity: 1140, fuel: 33, pitch: 40, downrange: 140000 },
      { t: 260, altitude: 96000, velocity: 530, fuel: 28, pitch: 12, downrange: 165000 },
      { t: 330, altitude: 71000, velocity: 640, fuel: 25, pitch: 2, downrange: 145000 },
      { t: 380, altitude: 14000, velocity: 750, fuel: 22, pitch: 0, downrange: 55000 },
      { t: 390, altitude: 3000, velocity: 390, fuel: 20, pitch: 0, downrange: 12000 },
      { t: 400, altitude: 700, velocity: 200, fuel: 18, pitch: 0, downrange: 1600 },
      { t: 408, altitude: 200, velocity: 40, fuel: 16, pitch: 0, downrange: 200 },
      { t: 412, altitude: 90, velocity: 8, fuel: 16, pitch: 0, downrange: 80 },
      { t: 414, altitude: 80, velocity: 0, fuel: 16, pitch: 0, downrange: 60 },
      { t: 418, altitude: 80, velocity: 0, fuel: 16, pitch: 0, downrange: 40 }
    ]
  },
  // 判定完成后继续演到 T+06:58：助推器降到塔架捕获高度、筷子臂合拢、悬停，再进结算
  epilogue: { at: 412, until: 418, camera: 'tower' },
  callouts: [
    { t: -28, text: '终结局 · 推进剂加注完成，塔架清空，捕获臂张开。' },
    { t: -8, text: 'T−10 秒：进入终结局自动序列。' },
    { t: 20, text: '飞行正常，助推器通过音障。' },
    { t: 70, text: '最大动压已过，结构载荷回落。' },
    { t: 150, text: '一级主发动机关机准备，热分离倒计时。' },
    { t: 205, text: '助推器翻转完成，栅格舵展开，返航点火。' },
    { t: 305, text: '再入点火：等离子鞘包裹箭体，遥测短暂中断。' },
    { t: 385, text: '着陆点火准备，塔架捕获臂已张开到位。' },
    { t: 412, text: '捕获臂合拢，助推器悬停于塔架之间（Flight 5 首次成功捕获）。' }
  ],
  stages: [
    {
      id: 'prelaunch',
      kind: 'command',
      title: '加注完成与终结局',
      prompt: '加注完成检查单已到位，是否进入终结局？',
      hint: '终结局之后不可中止，只有 30 秒决策窗口。',
      enterAt: -30,
      windowSec: 28,
      camera: 'pad',
      weight: 10,
      note: 'SpaceX Flight 5（2024-10-13）：加注与终结局在 T−10 秒前完成，终结局内不可再中止。本关把「加注完成确认」前置到 T−30 供玩家决策；时间为玩法时钟。',
      actions: ['ignition'],
      options: [
        {
          id: 'confirm',
          label: '确认加注完成，进入终结局',
          correct: true,
          actions: ['ignition']
        },
        {
          id: 'skip',
          label: '跳过终结局，直接点火',
          consequence: '推进剂未达飞行液位，起飞推力不足，一级在 Max-Q 前结构失效'
        },
        {
          id: 'weather',
          label: '等待天气评估再决定',
          consequence: '错过当日发射窗口，任务判为未执行'
        }
      ]
    },
    {
      id: 'ignition',
      kind: 'param',
      title: '点火起飞',
      prompt: '33 台猛禽同时点火，把节流推到起飞推力。',
      hint: '真实任务在 T+0 全推力起飞，节流必须贴近 100%。',
      enterAt: 0,
      windowSec: 14,
      camera: 'follow',
      weight: 12,
      note: 'SpaceX Flight 5：T+00:00 点火起飞，超重型 33 台猛禽全开（100% 节流）。',
      actions: ['liftoff'],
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
      id: 'maxq',
      kind: 'command',
      title: '最大动压 Max-Q',
      prompt: '动压接近峰值，结构载荷接近上限，如何处置？',
      hint: '真实时间线约 T+01:02 通过 Max-Q。',
      enterAt: 62,
      windowSec: 12,
      camera: 'follow',
      weight: 12,
      note: 'SpaceX Flight 5：最大动压 Max-Q 约 T+01:02。',
      actions: ['maxq'],
      options: [
        {
          id: 'hold',
          label: '保持节流，按剖面通过 Max-Q',
          correct: true,
          actions: ['maxq']
        },
        {
          id: 'up',
          label: '提高节流冲过动压区',
          consequence: '气动载荷超限，箭体结构受损，飞行终止'
        },
        {
          id: 'shutdown',
          label: '关发动机等待动压回落',
          consequence: '推力中断，助推器失速下坠'
        }
      ]
    },
    {
      id: 'hotstage',
      kind: 'command',
      title: '热分离',
      prompt: '一级即将关机，执行热分离：二级在级间仍相连时点火。',
      hint: '真实时间线（Flight 5）约 T+2:41。',
      enterAt: 161,
      windowSec: 14,
      camera: 'cinematic',
      shot: 'separation',
      weight: 16,
      note: 'SpaceX Flight 5：热分离约 T+02:41——二级点火与一级关机几乎同时完成。',
      actions: ['hotstage'],
      options: [
        {
          id: 'hot',
          label: '二级点火 + 一级关机，热分离',
          correct: true,
          actions: ['hotstage']
        },
        {
          id: 'cold',
          label: '先分离，再点火二级',
          consequence: '级间无推力时分离，二级推进剂沉底失败，点火未建立'
        },
        {
          id: 'burn',
          label: '保持一级推力继续爬升',
          consequence: '错过热分离窗口，二级推进剂不足，无法入轨'
        }
      ]
    },
    {
      id: 'boostback',
      kind: 'param',
      title: '助推器返航点火',
      prompt: '助推器翻转完成。设定热分离后多久点火返航。',
      hint: '真实飞行在热分离后数秒内开始返航点火。',
      enterAt: 168,
      windowSec: 20,
      camera: 'follow',
      weight: 12,
      note: 'SpaceX Flight 5：助推器返航点火约 T+02:48（热分离后数秒），本关以「分离后点火延迟」为参数，目标 6 秒。',
      actions: ['boostback'],
      fields: [
        {
          id: 'delay',
          label: '分离后点火延迟',
          unit: 's',
          min: 0,
          max: 20,
          step: 0.5,
          target: 6,
          tolerance: 4
        }
      ]
    },
    {
      id: 'reentry-trim',
      kind: 'pilot',
      title: '再入段 · 栅格舵配平',
      prompt: '再入气流与等离子鞘扰动箭体，持续修正栅格舵横滚偏差，把箭体稳定在容差带内。',
      hint: '按住 ←/→ 或 A/D 抵消横滚扰动；把偏差保持在 ±1.5° 内累计 3.5 秒即通过。',
      enterAt: 300,
      windowSec: 22,
      camera: 'chase',
      weight: 12,
      note: 'SpaceX Flight 5：再入段由栅格舵持续修正箭体滚转与姿态，本关把再入姿态配平做成实时手操（玩法时钟）。',
      axes: [
        {
          id: 'roll',
          label: '横滚偏差',
          unit: '°',
          min: -6,
          max: 6,
          target: 0,
          tolerance: 1.5,
          speed: 4.5,
          drift: 0.7,
          gust: 0.45,
          gustHz: 0.3,
          initialOffset: 3.2,
          decimals: 1
        }
      ],
      holdSec: 3.5,
      variance: 0.15
    },
    {
      id: 'landingburn',
      kind: 'param',
      title: '再入与着陆点火',
      prompt: '再入段结束，设定着陆点火开始高度。',
      hint: '点火过早浪费推进剂，过晚来不及减速。',
      enterAt: 390,
      windowSec: 18,
      camera: 'cinematic',
      shot: 'landing',
      weight: 12,
      note: 'SpaceX Flight 5：着陆点火约 T+06:30 开始（塔架捕获前约 24 秒），本关把点火高度设为约 3 km；玩法时钟把再入段压缩。',
      actions: ['reentry', 'landingburn'],
      fields: [
        {
          id: 'ignition-alt',
          label: '着陆点火高度',
          unit: 'km',
          min: 0.5,
          max: 8,
          step: 0.1,
          target: 3,
          tolerance: 1
        }
      ]
    },
    {
      id: 'catch-offset',
      kind: 'param',
      title: '捕获对准 · 横向偏移',
      prompt: '捕获臂合拢前，修正横向偏移。',
      hint: '真实捕获要求助推器落在塔架中心附近。',
      enterAt: 402,
      windowSec: 16,
      camera: 'chase',
      weight: 13,
      note: 'SpaceX Flight 5（2024-10-13，首次成功塔架捕获）：捕获约 T+06:54，捕获臂在箭体两侧合拢。',
      fields: [
        {
          id: 'offset',
          label: '横向偏移',
          unit: 'm',
          min: -4,
          max: 4,
          step: 0.1,
          target: 0.5,
          tolerance: 0.8
        }
      ]
    },
    {
      id: 'catch-attitude',
      kind: 'param',
      title: '捕获对准 · 姿态角',
      prompt: '修正箭体姿态角，让捕获臂贴住箭体。',
      hint: '偏移与姿态必须同时落在窗口内，否则判捕获失败。',
      enterAt: 408,
      windowSec: 16,
      camera: 'cinematic',
      shot: 'capture',
      weight: 13,
      note: 'SpaceX Flight 5：捕获前助推器以近乎垂直姿态悬停在塔架之间，捕获臂合拢完成回收。',
      fields: [
        {
          id: 'attitude',
          label: '姿态角',
          unit: '°',
          min: 0,
          max: 12,
          step: 0.2,
          target: 2,
          tolerance: 2
        }
      ]
    }
  ]
};
