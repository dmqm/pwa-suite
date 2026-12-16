/**
 * 关卡二：阿波罗登月（Apollo 11 · 鹰号动力下降）
 *
 * 时序与关键参数以 NASA Apollo 11 ALSJ 动力下降逐字稿与任务报告为准：
 * PDI 102:33:07、首个 1202 约 102:38:22（早于 High Gate）、
 * High Gate 约 102:41:32 / 7,515 ft / 506 ft·s⁻¹、Low Gate 约 500 ft、
 * 约 410 ft 转 P66 手动接管、接触灯 102:45:40、Engine Stop 102:45:44（接地后）。
 * 玩法时钟把 PDI→着陆压缩成约 13 分钟，与历史时间戳分开标注。
 */

import type { Mission } from './types.ts';
import {
  DECISIVE_CHALLENGE,
  PRECISION_CHALLENGE,
  specialChallenge
} from './challenges.ts';

export const apolloMission: Mission = {
  id: 'apollo',
  order: 2,
  name: '阿波罗登月',
  subtitle: 'Apollo 11 · 鹰号动力下降与着陆',
  emoji: '🌕',
  pilotRole: '你是登月舱驾驶员：从 PDI 开始盯着下降率与高度，在 1202 警报和 410 英尺手动接管两个节点做决断；接触灯亮起后要等箭体接地再关机。',
  units: { altitude: 'ft', velocity: 'ft/s' },
  startTime: -45,
  endTime: 772,
  starThresholds: [70, 88],
  challenges: [
    PRECISION_CHALLENGE,
    DECISIVE_CHALLENGE,
    specialChallenge('Low Gate 与接地判定的阶段系数均 ≥ 0.80')
  ],
  specialCheck: (summary) => {
    const lowgate = summary.results.find((result) => result.stageId === 'lowgate');
    const contact = summary.results.find((result) => result.stageId === 'contact');
    if (!lowgate || !contact) {
      return { earned: false, reason: '缺少 Low Gate 或接地阶段结果' };
    }
    return {
      earned: lowgate.factor >= 0.8 && contact.factor >= 0.8,
      reason: `Low Gate ${lowgate.factor.toFixed(2)} / 需要 0.80，接地 ${contact.factor.toFixed(
        2
      )} / 需要 0.80`
    };
  },
  scaleNote: '月面尺度按 1/5 压缩（登月舱 7 m ≈ 1.4 单位），遥测高度/速度为真实英尺与英尺每秒。',
  timelineNote:
    '玩法压缩时钟：PDI→着陆共约 13 分钟（历史为 102:33:07→102:45:44）。历史参考：首个 1202 约 102:38:22、High Gate 约 102:41:32（7,515 ft / 506 ft·s⁻¹）、Low Gate 约 500 ft、接触灯 102:45:40、Engine Stop 102:45:44（接地后关机）。',
  profile: {
    frames: [
      { t: -45, altitude: 15240, velocity: 516.6, fuel: 100, pitch: 0, downrange: 0 },
      { t: 0, altitude: 15240, velocity: 516.6, fuel: 100, pitch: 0, downrange: 0 },
      { t: 60, altitude: 14300, velocity: 494, fuel: 93, pitch: 2, downrange: 600 },
      { t: 300, altitude: 10120, velocity: 400, fuel: 78, pitch: 5, downrange: 4000 },
      { t: 450, altitude: 8000, velocity: 260, fuel: 66, pitch: 8, downrange: 7600 },
      { t: 510, altitude: 2291, velocity: 154, fuel: 58, pitch: 8, downrange: 9000 },
      { t: 600, altitude: 700, velocity: 60, fuel: 45, pitch: 6, downrange: 10200 },
      { t: 680, altitude: 152, velocity: 18.3, fuel: 33, pitch: 4, downrange: 10800 },
      { t: 738, altitude: 125, velocity: 13.7, fuel: 20, pitch: 3, downrange: 11000 },
      { t: 750, altitude: 3.7, velocity: 1.8, fuel: 12, pitch: 1, downrange: 11050 },
      { t: 753, altitude: 0.9, velocity: 0.6, fuel: 11.6, pitch: 0, downrange: 11058 },
      { t: 755, altitude: 0, velocity: 0, fuel: 11.2, pitch: 0, downrange: 11060 },
      { t: 772, altitude: 0, velocity: 0, fuel: 11.2, pitch: 0, downrange: 11060 }
    ]
  },
  terminal: {
    stageId: 'contact',
    touchdownAltitude: 0.5,
    verb: '关闭发动机',
    hardLanding: true,
    fuelNominal: 12,
    fuelWeight: 0.7,
    deviation: { stageId: 'lowgate', fieldId: 'descent-rate', metersPerUnit: 2.5, weight: 0.3 }
  },
  callouts: [
    { t: -42, text: 'PDI 前：下降发动机预冷完成，导航计算机对准。' },
    { t: 20, text: '制动段：反推建立，高度与速度按剖面收敛。' },
    { t: 290, text: '程序警报：1202（执行溢出）反复出现。' },
    { t: 320, text: '休斯顿：1202 不影响下降，继续。' },
    { t: 512, text: 'High Gate：进入接近段包线，着陆雷达锁定。' },
    { t: 705, text: '自动程序转入 P64，前方出现巨石区。' },
    { t: 742, text: '约 410 英尺，姿态控制需要人工介入。' },
    { t: 750, text: '接触灯亮起（探头触月），箭体还在下沉。' },
    { t: 755, text: 'CONTACT：箭体接地，立刻关闭下降发动机！' }
  ],
  stages: [
    {
      id: 'pdi',
      kind: 'command',
      title: '动力下降点火 PDI',
      prompt: '下降轨道点火时刻到达，如何点火？',
      hint: '真实任务以 10% 节流起步，随后逐步加大。',
      enterAt: -20,
      windowSec: 25,
      camera: 'follow',
      weight: 14,
      note: 'NASA Apollo 11：动力下降点火（PDI）约 102:33:07（任务报告口径），下降发动机以 10% 节流点火。',
      actions: ['pdi'],
      options: [
        {
          id: 'pdi-10',
          label: 'PDI：10% 节流点火',
          correct: true,
          actions: ['pdi']
        },
        {
          id: 'wait',
          label: '继续待机，等待下一次窗口',
          consequence: '错过动力下降窗口，下降轨道衰减，任务终止'
        },
        {
          id: 'full',
          label: '直接全推力点火',
          consequence: '推力阶跃导致姿态超调，导航平台失准'
        }
      ]
    },
    {
      id: 'alarm1202',
      kind: 'command',
      title: '1202 程序警报',
      prompt: '导航计算机报 1202（执行溢出），下降仍在继续。',
      hint: '休斯顿的判断是：1202 只是执行溢出，下降可以继续。',
      enterAt: 300,
      windowSec: 12,
      camera: 'cinematic',
      shot: 'alarm',
      weight: 14,
      note: 'NASA Apollo 11 / ALSJ：首个 1202 程序警报约 102:38:22（PDI 后约 5 分钟），任务控制中心判定为执行溢出、可继续下降。本关把该节点排在 High Gate 之前，与真实时序一致。',
      actions: ['alarm1202'],
      options: [
        {
          id: 'continue',
          label: '继续下降，保持程序运行',
          correct: true,
          actions: ['alarm1202']
        },
        {
          id: 'abort',
          label: '中止任务，转中止级点火',
          consequence: '中止程序启动，登月舱不再具备着陆条件'
        },
        {
          id: 'reset',
          label: '重置导航计算机',
          consequence: '下降程序被清零，姿态参考丢失'
        }
      ]
    },
    {
      id: 'highgate',
      kind: 'param',
      title: '制动段 → High Gate',
      prompt: '接近 High Gate，把前进速度调进包线。',
      hint: '真实值：约 7,515 ft 高度、前进速度 506 ft·s⁻¹。',
      enterAt: 510,
      windowSec: 30,
      camera: 'follow',
      weight: 16,
      note: 'NASA Apollo 11 / ALSJ / Bennett 报告：High Gate 约 102:41:32，高度 7,515 ft、前进速度 506 ft·s⁻¹。',
      actions: ['braking'],
      fields: [
        {
          id: 'forward-speed',
          label: '前进速度',
          unit: 'ft/s',
          min: 380,
          max: 640,
          step: 5,
          target: 506,
          tolerance: 45
        }
      ]
    },
    {
      id: 'descent-lateral',
      kind: 'pilot',
      title: '下降段 · 横向修正',
      prompt: '动力下降段横向漂移正在累积，持续修正登月舱横向偏移，保持在预定着陆走廊内。',
      hint: '按住 ←/→ 或 A/D 修正横向偏差；把偏差保持在 ±1.8 m 内累计 3.5 秒即通过。',
      enterAt: 610,
      windowSec: 22,
      camera: 'cockpit',
      weight: 12,
      note: 'NASA Apollo 11：动力下降接近段由航天员持续监视并修正横向偏移，为 Low Gate 与 P66 手动接管做准备；本段为玩法手操（压缩时钟）。',
      axes: [
        {
          id: 'lateral',
          label: '横向偏差',
          unit: 'm',
          min: -8,
          max: 8,
          target: 0,
          tolerance: 1.8,
          speed: 5,
          drift: 1.1,
          gust: 0.55,
          gustHz: 0.32,
          initialOffset: 4,
          decimals: 1
        }
      ],
      holdSec: 3.5,
      variance: 0.15
    },
    {
      id: 'lowgate',
      kind: 'param',
      title: 'Low Gate',
      prompt: '进入 Low Gate，把垂直速度调进包线。',
      hint: '真实值：约 500 ft 高度、16 ft·s⁻¹ 下降率。',
      enterAt: 680,
      windowSec: 24,
      camera: 'follow',
      weight: 16,
      note: 'NASA Apollo 11：Low Gate 约 500 ft 高度（ALSJ 约 102:44:56），前进速度约 60 ft·s⁻¹、下降率约 16 ft·s⁻¹；提交值同时作为着陆点偏差的依据。',
      actions: ['lowgate'],
      fields: [
        {
          id: 'descent-rate',
          label: '垂直速度',
          unit: 'ft/s',
          min: 0,
          max: 40,
          step: 0.5,
          target: 16,
          tolerance: 6
        }
      ]
    },
    {
      id: 'manual',
      kind: 'command',
      title: '约 410 ft 手动接管',
      prompt: '前方是巨石区，自动程序仍在下降。是否接管？',
      hint: '真实任务在此高度把控制权交给航天员（P66），改平后寻找平坦点。',
      enterAt: 738,
      windowSec: 12,
      camera: 'cockpit',
      weight: 18,
      note: 'NASA Apollo 11：约 410 ft 高度转 P66 手动控制，航天员改平飞越巨石区后重新下降。',
      actions: ['manual'],
      options: [
        {
          id: 'takeover',
          label: '接管为手动（P66），改平避障',
          correct: true,
          actions: ['manual']
        },
        {
          id: 'auto',
          label: '继续自动下降',
          consequence: '自动驾驶直冲巨石区，着陆腿与下降级受损'
        },
        {
          id: 'climb',
          label: '拉升起飞，重新选点',
          consequence: '上升级推进剂不足以再次下降，任务终止'
        }
      ]
    },
    {
      id: 'contact',
      kind: 'command',
      title: '接触灯 → 接地后关机',
      prompt: '接触灯亮起（探头触月），箭体还在下沉：等接地后立刻关机。',
      hint: '接触灯只说明下降级触到月面；等字幕「CONTACT：箭体接地」或 HUD 高度到 0.0 ft 再关机，否则是硬着陆。',
      enterAt: 750,
      windowSec: 14,
      camera: 'cinematic',
      shot: 'touchdown',
      weight: 22,
      note: 'NASA Apollo 11：接触灯 102:45:40 亮起，Engine Stop 约 102:45:44（接地后关机），「鹰」号着陆静海；提前关机是硬着陆事故。',
      actions: ['engine-stop', 'touchdown'],
      options: [
        {
          id: 'stop',
          label: 'Engine Stop：接地后关闭下降发动机',
          correct: true,
          actions: ['engine-stop', 'touchdown']
        },
        {
          id: 'keep',
          label: '让发动机继续工作',
          consequence: '推力把下降级压向月面，缓冲支柱压缩过度，硬着陆'
        },
        {
          id: 'rcs',
          label: '先切姿态控制再关机',
          consequence: '切换延误，姿态漂移，着陆侧翻'
        }
      ]
    }
  ]
};
