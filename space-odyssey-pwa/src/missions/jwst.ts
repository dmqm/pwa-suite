/**
 * 关卡六：詹姆斯·韦伯太空望远镜 · L2 部署（JWST / Ariane 5 VA256）
 *
 * 历史参考：2021-12-25 12:20 UTC 由阿丽亚娜 5 号 VA256 从库鲁发射；
 * 约 27 分钟后与上面级分离、约 29 分钟太阳翼展开；
 * 2022-01-04 五层遮阳罩全部张紧；2022-01-05 次镜三脚支架展开；
 * 2022-01-05 至 01-08 主镜左右镜翼依次展开并锁定；
 * 2022-01-24 执行 MCC2 末次轨道插入点火（约 297–298 秒、速度增量约 1.6 m/s），
 * 进入 L2 晕轨道；随后数月完成镜段波前校正，2022-07-11 发布首批全彩图像。
 *
 * 玩法把数周至数月的展开过程压缩到约 12 分钟的任务时钟，
 * 结算页的 timelineNote 把「玩法压缩时钟」与真实历史时间线分开标注。
 */

import type { Mission } from './types.ts';
import {
  DECISIVE_CHALLENGE,
  PRECISION_CHALLENGE,
  specialChallenge
} from './challenges.ts';

export const jwstMission: Mission = {
  id: 'jwst',
  order: 6,
  name: '詹姆斯·韦伯太空望远镜',
  subtitle: 'JWST · L2 部署与轨道插入',
  emoji: '🔭',
  pilotRole: '你是 JWST 的部署指挥员：从星箭分离开始，按正确顺序展开太阳翼、五层遮阳罩、次镜支架与主镜镜翼，最后执行 L2 轨道插入点火并校正光轴。',
  units: { altitude: 'km', velocity: 'km/h' },
  startTime: -30,
  endTime: 720,
  starThresholds: [70, 88],
  challenges: [
    PRECISION_CHALLENGE,
    DECISIVE_CHALLENGE,
    specialChallenge('L2 插入与主镜校正两个参数阶段系数均 ≥ 0.90')
  ],
  specialCheck: (summary) => {
    const insertion = summary.results.find((result) => result.stageId === 'l2-insertion');
    const alignment = summary.results.find((result) => result.stageId === 'alignment');
    if (!insertion || !alignment) {
      return { earned: false, reason: '缺少 L2 插入或主镜校正阶段结果' };
    }
    return {
      earned: insertion.factor >= 0.9 && alignment.factor >= 0.9,
      reason: `L2 插入 ${insertion.factor.toFixed(2)} / 需要 0.90，主镜校正 ${alignment.factor.toFixed(
        2
      )} / 需要 0.90`
    };
  },
  phases: [
    { until: -1, label: '发射准备' },
    { until: 40, label: '发射与入轨' },
    { until: 120, label: '星箭分离 / 太阳翼' },
    { until: 200, label: '遮阳罩张紧' },
    { until: 290, label: '次镜支架' },
    { until: 480, label: '主镜展开锁紧' },
    { until: 580, label: 'L2 插入点火' },
    { until: 720, label: '镜段校正' }
  ],
  preLabel: '发射前准备',
  thrust: [
    { from: 0, to: 36, level: 0.85 },
    { from: 480, to: 540, level: 0.4 }
  ],
  scaleNote:
    '视觉尺度：主镜口径 6.5 m ≈ 6.5 单位，遮阳罩约 21.2 m × 14.2 m 按 1 单位 = 1 m 建模；地球与 L2 的真实距离约 150 万 km，场景只保留远景地球，不做真实轨道尺度。',
  timelineNote:
    '玩法压缩时钟：发射→L2 插入约 12 分钟。历史参考：2021-12-25 12:20 UTC 阿丽亚娜 5 号 VA256 发射；约 27 分钟后星箭分离、约 29 分钟太阳翼展开；2022-01-04 五层遮阳罩张紧完成；2022-01-05 次镜三脚支架展开；2022-01-05 至 01-08 主镜镜翼依次展开并锁定；2022-01-24 MCC2 点火约 297–298 秒（速度增量约 1.6 m/s）进入 L2 晕轨道；此后数月完成镜段波前校正，2022-07-11 发布首批全彩图像。实际展开历时数周，游戏压缩为分钟级时钟。',
  profile: {
    frames: [
      { t: -30, altitude: 0, velocity: 0, fuel: 100, pitch: 0, downrange: 0 },
      { t: 0, altitude: 0, velocity: 0, fuel: 100, pitch: 0, downrange: 0 },
      { t: 10, altitude: 1800, velocity: 380, fuel: 94, pitch: 14, downrange: 1200 },
      { t: 25, altitude: 38000, velocity: 2400, fuel: 80, pitch: 32, downrange: 30000 },
      { t: 40, altitude: 320000, velocity: 9800, fuel: 66, pitch: 52, downrange: 260000 },
      { t: 70, altitude: 12000000, velocity: 8200, fuel: 60, pitch: 38, downrange: 8000000 },
      { t: 120, altitude: 120000000, velocity: 5400, fuel: 56, pitch: 18, downrange: 120000000 },
      { t: 200, altitude: 420000000, velocity: 3100, fuel: 53, pitch: 8, downrange: 420000000 },
      { t: 290, altitude: 820000000, velocity: 1800, fuel: 51, pitch: 4, downrange: 820000000 },
      { t: 400, altitude: 1240000000, velocity: 900, fuel: 49, pitch: 1, downrange: 1240000000 },
      { t: 470, altitude: 1470000000, velocity: 420, fuel: 48, pitch: 0, downrange: 1450000000 },
      { t: 480, altitude: 1490000000, velocity: 410, fuel: 48, pitch: 0, downrange: 1470000000 },
      { t: 500, altitude: 1500000000, velocity: 300, fuel: 42, pitch: 0, downrange: 1490000000 },
      { t: 540, altitude: 1500000000, velocity: 180, fuel: 36, pitch: 0, downrange: 1500000000 },
      { t: 580, altitude: 1500000000, velocity: 160, fuel: 35, pitch: 0, downrange: 1505000000 },
      { t: 640, altitude: 1500000000, velocity: 160, fuel: 35, pitch: 0, downrange: 1512000000 },
      { t: 720, altitude: 1500000000, velocity: 160, fuel: 35, pitch: 0, downrange: 1520000000 }
    ]
  },
  callouts: [
    { t: -28, text: '阿丽亚娜 5 号 VA256：库鲁发射场，推进剂加注完成，倒计时正常。' },
    { t: -5, text: 'T−1 分钟：发射程序进入自动序列，JWST 保持收拢构型。' },
    { t: 8, text: '起飞：阿丽亚娜 5 号离开发射台，上面级持续加速。' },
    { t: 34, text: '约 T+27 分钟：JWST 接近星箭分离窗口，太阳翼即将展开。' },
    { t: 50, text: '星箭分离完成，太阳翼锁定，供电建立；飞行控制中心确认状态正常。' },
    { t: 110, text: '遮阳罩托盘与伸缩杆展开，五层薄膜准备逐层张紧。' },
    { t: 150, text: '第一层张紧完成，其余四层按程序依次张紧。' },
    { t: 190, text: '五层遮阳罩全部张紧到位（历史约 2022-01-04 完成）。' },
    { t: 235, text: '次镜三脚支架解锁、展开并锁定到位。' },
    { t: 300, text: '主镜左右镜翼依次解锁展开，18 块六边形镜段锁紧。' },
    { t: 380, text: '主镜展开完成，望远镜转入校正与仪器加电阶段。' },
    { t: 480, text: 'L2 轨道插入点火：MCC2 点火约 298 秒，速度增量约 1.6 m/s。' },
    { t: 560, text: '点火关机，JWST 进入 L2 晕轨道，转入长期观测轨道。' },
    { t: 620, text: '波前传感校正：18 块镜段逐段对齐，光轴趋于收敛。' }
  ],
  stages: [
    {
      id: 'launch',
      kind: 'command',
      title: '发射与星箭分离',
      prompt: '阿丽亚娜 5 号 VA256 倒计时进入末段：是否按计划发射，并在上面级关机后分离？',
      hint: 'JWST 于 2021-12-25 发射；约 27 分钟后与上面级分离，随后展开太阳翼。',
      enterAt: -20,
      windowSec: 18,
      camera: 'cinematic',
      shot: 'launch',
      weight: 11,
      note: '2021-12-25 12:20 UTC，阿丽亚娜 5 号 VA256 从法属圭亚那库鲁发射 JWST；据公开任务流程，约 27 分钟后星箭分离，太阳翼随后展开。',
      actions: ['ignition', 'liftoff'],
      options: [
        {
          id: 'commit',
          label: '按 VA256 时序发射，上面级关机后分离',
          correct: true,
          actions: ['ignition', 'liftoff']
        },
        {
          id: 'early-sep',
          label: '提前分离，节省上面级推进剂',
          consequence: '星箭分离过早，JWST 未获得进入地日 L2 转移轨道所需的速度，任务无法抵达 L2'
        },
        {
          id: 'stay',
          label: '保持连接，等待地面二次点火指令',
          consequence: '错过分离与太阳翼展开窗口，JWST 无法按计划进入 L2 转移轨道'
        }
      ]
    },
    {
      id: 'separation',
      kind: 'command',
      title: '星箭分离与太阳翼展开',
      prompt: '上面级关机，分离条件满足。先分离还是先展开太阳翼？',
      hint: '分离后约 2 分钟展开太阳翼；太阳翼是后续数周部署的供电前提。',
      enterAt: 40,
      windowSec: 16,
      camera: 'cinematic',
      shot: 'separation',
      weight: 12,
      note: 'JWST 发射约 27 分钟后与阿丽亚娜 5 号上面级分离；据公开任务流程，约 29 分钟（分离后约 2 分钟）太阳翼展开，飞行控制中心确认供电。',
      actions: ['ariane-sep', 'solar-deploy'],
      options: [
        {
          id: 'sep-then-solar',
          label: '按程序分离，随后展开太阳翼并确认供电',
          correct: true,
          actions: ['ariane-sep', 'solar-deploy']
        },
        {
          id: 'solar-first',
          label: '先展开太阳翼，再执行分离',
          consequence: '太阳翼在分离前展开，可能与上面级/适配器干涉，分离冲量还会损伤展开机构'
        },
        {
          id: 'stay',
          label: '保持连接，利用上面级继续加速',
          consequence: '上面级已完成末次关机，继续连接只会错过太阳翼展开与后续部署窗口'
        }
      ]
    },
    {
      id: 'sunshield',
      kind: 'command',
      title: '遮阳罩五层张紧',
      prompt: '遮阳罩托盘与伸缩杆已展开，如何完成五层薄膜张紧？',
      hint: '五层薄膜必须逐层张紧；遮阳罩把望远镜冷面与太阳面隔开。',
      enterAt: 120,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'sunshield',
      weight: 15,
      note: 'JWST 遮阳罩由五层 Kapton 薄膜组成，展开跨度约 21.2 m × 14.2 m；据 NASA 任务日志，五层薄膜于 2022-01-04 全部张紧完成。',
      actions: ['sunshield-deploy'],
      options: [
        {
          id: 'layer-by-layer',
          label: '展开伸缩杆到位，再逐层张紧五层薄膜',
          correct: true,
          actions: ['sunshield-deploy']
        },
        {
          id: 'outer-first',
          label: '先张紧最外层，再展开其余层',
          consequence: '张紧顺序颠倒，薄膜受力不均，伸缩杆与层间间隙被卡住'
        },
        {
          id: 'all-at-once',
          label: '五层同时张紧以节省时间',
          consequence: '层间未留出间隙，薄膜相互摩擦并撕裂，遮阳罩无法达到热隔离要求'
        },
        {
          id: 'skip-layers',
          label: '跳过前四层，只张紧最外层',
          consequence: '缺少五层隔热，仪器无法冷却到工作温度，红外观测被自身热辐射淹没'
        }
      ]
    },
    {
      id: 'secondary',
      kind: 'command',
      title: '次镜支架展开',
      prompt: '遮阳罩张紧完成，次镜三脚支架准备展开。',
      hint: '次镜支架先于主镜镜翼展开，避免与收拢的镜翼干涉。',
      enterAt: 200,
      windowSec: 18,
      camera: 'cinematic',
      shot: 'secondary',
      weight: 14,
      note: '据 NASA 任务日志，JWST 次镜三脚支架于 2022-01-05 解锁、展开并锁定；主镜镜翼在此后展开。',
      actions: ['secondary-deploy'],
      options: [
        {
          id: 'unlock-slow',
          label: '解锁锁定销，缓慢展开三脚支架并锁定',
          correct: true,
          actions: ['secondary-deploy']
        },
        {
          id: 'mirror-first',
          label: '先展开主镜镜翼，再展开次镜支架',
          consequence: '展开时序颠倒，镜翼可能与收拢的次镜支架发生干涉'
        },
        {
          id: 'fast',
          label: '快速弹开支架，缩短展开时间',
          consequence: '展开冲量过大，支架锁扣未啮合，次镜位置失准'
        }
      ]
    },
    {
      id: 'mirror',
      kind: 'command',
      title: '主镜镜翼展开锁紧',
      prompt: '主镜左右镜翼解锁，选择正确的展开与锁紧顺序。',
      hint: '主镜 18 块六边形镜段组成 6.5 m 口径，发射时折叠为中央段与两片镜翼。',
      enterAt: 290,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'mirror',
      weight: 18,
      note: 'JWST 主镜口径 6.5 m，由 18 块六边形铍镜段组成，发射时折叠为中央 12 段与左右各 3 段的两片镜翼；据 NASA 任务日志，两侧镜翼于 2022-01-05 至 01-08 间依次展开并锁定。',
      actions: ['mirror-deploy'],
      options: [
        {
          id: 'sequential',
          label: '解锁一侧镜翼 → 展开并锁定 → 再展开另一侧 → 复核 18 段锁到位',
          correct: true,
          actions: ['mirror-deploy']
        },
        {
          id: 'both',
          label: '两侧镜翼同时解锁并展开',
          consequence: '两侧同时展开造成配重与热控瞬变，锁扣机构受力冲突，镜翼可能卡滞'
        },
        {
          id: 'before-secondary',
          label: '先展开镜翼，再回收次镜支架',
          consequence: '时序颠倒，展开的镜翼会与次镜支架干涉，锁紧面无法贴合'
        },
        {
          id: 'skip-check',
          label: '跳过锁扣复核，直接进入校正',
          consequence: '镜翼未锁紧，后续执行器校正会带着结构间隙漂移，波前无法收敛'
        }
      ]
    },
    {
      id: 'l2-insertion',
      kind: 'param',
      title: 'L2 轨道插入点火',
      prompt: 'JWST 抵达 L2 附近，执行 MCC2 末次轨道插入点火。设定点火时长与速度增量。',
      hint: '公开任务日志：点火约 5 分钟，速度增量约 1.6 m/s。',
      enterAt: 480,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'l2burn',
      weight: 16,
      note: '2022-01-24，JWST 执行第二次也是最后一次中途修正点火（MCC2），点火约 297–298 秒，速度增量约 1.6 m/s，随后进入 L2 晕轨道；这是任务最后一次大规模轨道机动。',
      actions: ['l2-burn'],
      fields: [
        {
          id: 'duration',
          label: '点火时长',
          unit: 's',
          min: 200,
          max: 400,
          step: 2,
          target: 298,
          tolerance: 20
        },
        {
          id: 'delta-v',
          label: '速度增量',
          unit: 'm/s',
          min: 0,
          max: 4,
          step: 0.1,
          target: 1.6,
          tolerance: 0.4
        }
      ]
    },
    {
      id: 'alignment',
      kind: 'param',
      title: '镜段校正与光轴对齐',
      prompt: '18 块主镜镜段已锁紧，执行首次波前校正。设定镜段执行器单步微调量。',
      hint: 'NASA 公开口径：镜段执行器单步约 10 nm；真实对齐持续数月。',
      enterAt: 580,
      windowSec: 20,
      camera: 'cinematic',
      shot: 'alignment',
      weight: 14,
      note: 'JWST 每块主镜镜段由 6 个位置执行器微调（另有曲率执行器），单步微调精度约 10 nm（NASA 公开口径）；2022 年 1 月完成展开后，团队用数月波前传感迭代完成镜段对齐与光轴校正，2022-04 底宣布望远镜完成对准，2022-07-11 发布首批全彩图像。本阶段以「单步约 10 nm」为玩法参数，把数月迭代压缩为一次确认。',
      actions: ['mirror-align'],
      fields: [
        {
          id: 'step',
          label: '镜段执行器单步微调',
          unit: 'nm',
          min: 0,
          max: 50,
          step: 1,
          target: 10,
          tolerance: 5
        }
      ]
    },
    {
      id: 'mirror-lock',
      kind: 'pilot',
      title: '镜段校正 · 光轴微调',
      prompt: '18 块主镜镜段已锁紧，波前传感器仍在读出光轴漂移；持续修正镜段执行器偏差，把光轴稳定在容差内。',
      hint: '按住 ←/→ 或 A/D 修正光轴偏差；把偏差保持在 ±5 nm 内累计 3.5 秒即通过。',
      enterAt: 620,
      windowSec: 22,
      camera: 'cinematic',
      shot: 'alignment',
      weight: 12,
      note: 'JWST 每块主镜镜段由 6 个位置执行器微调（另有曲率执行器），单步微调精度约 10 nm（NASA 公开口径）；本段把波前校正中的持续微调做成实时手操（玩法压缩时钟）。',
      axes: [
        {
          id: 'optic',
          label: '光轴偏差',
          unit: 'nm',
          min: -30,
          max: 30,
          target: 0,
          tolerance: 5,
          speed: 20,
          drift: 4.5,
          gust: 2.4,
          gustHz: 0.4,
          initialOffset: 13,
          decimals: 1
        }
      ],
      holdSec: 3.5,
      variance: 0.15
    }
  ]
};
