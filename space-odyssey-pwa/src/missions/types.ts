/**
 * 任务脚本 DSL 类型。本文件与 missions/ 下所有模块都不依赖 three，
 * 便于在 Node 中直接对判定逻辑做断言。
 */

export type MissionId = 'starship' | 'apollo' | 'buran' | 'tianwen' | 'shenzhou' | 'jwst';

/** 每关三枚固定挑战勋章的稳定标识 */
export type ChallengeId = 'precision' | 'decisive' | 'special';

export interface MissionChallenge {
  id: ChallengeId;
  name: string;
  description: string;
}

/** 机位：跟随 / 追尾 / 塔架固定 / 舱内 / 电影（按阶段预设）/ 结构物固定（同时容纳塔架与飞行器） */
export type CameraShot = 'follow' | 'chase' | 'pad' | 'cockpit' | 'cinematic' | 'tower';

/** 阶段通过后触发的表现动作（由场景层解释，不参与判定） */
export type StageAction =
  | 'ignition'
  | 'liftoff'
  | 'maxq'
  | 'hotstage'
  | 'boostback'
  | 'reentry'
  | 'landingburn'
  | 'capture'
  | 'pdi'
  | 'braking'
  | 'alarm1202'
  | 'lowgate'
  | 'manual'
  | 'engine-stop'
  | 'touchdown'
  | 'booster-sep'
  | 'core-sep'
  | 'orbit'
  | 'deorbit'
  | 'approach'
  | 'flare'
  // 扩展动作：新关卡可使用自定义动作字面量，由本关场景解释
  | (string & {});

export interface ParamField {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  /** 目标值；通过区间 = target ± tolerance（含边界） */
  target: number;
  tolerance: number;
}

export interface StageOption {
  id: string;
  label: string;
  /** 正确项 */
  correct?: boolean;
  /** 次优项：不判失败，但只按该比例计入阶段得分（用于「干预扣分」） */
  partial?: number;
  /** 错误项/次优项的后果说明，失败页与重选提示展示 */
  consequence?: string;
  actions?: StageAction[];
}

export interface StageBase {
  id: string;
  title: string;
  /** 指令卡标题 / 通话字幕 */
  prompt: string;
  hint?: string;
  /** 相对任务开始的秒数（任务时钟，可为负） */
  enterAt: number;
  camera: CameraShot;
  /** cinematic 机位预设名 */
  shot?: string;
  weight: number;
  /** 真实出处（结算页展示，设计文档 §5 取值表） */
  note: string;
  actions?: StageAction[];
  /** 允许玩家快进时间（暴风雪号绕地两圈） */
  fastForward?: boolean;
}

export interface CommandStage extends StageBase {
  kind: 'command';
  options: StageOption[];
  /** 指令窗口（秒），超时判失败；不填则不限时 */
  windowSec?: number;
}

export interface ParamStage extends StageBase {
  kind: 'param';
  /** 1~2 个参数项；任一超窗即失败，得分取各项系数的平均值 */
  fields: ParamField[];
  /** 提交窗口（秒），超时判失败 */
  windowSec: number;
}

export interface PilotAxis {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  /** 目标值，默认位于量程中段附近 */
  target: number;
  /** 通过区间 = target ± tolerance（含边界） */
  tolerance: number;
  /** 满舵每秒可改变的量（与 unit 一致） */
  speed: number;
  /** 恒定扰动速度（单位/秒），正负表示方向 */
  drift?: number;
  /** 周期扰动速度幅值（单位/秒） */
  gust?: number;
  /** 周期扰动频率（Hz），默认 0.35 */
  gustHz?: number;
  /** 初始偏移（相对 target 的单位值） */
  initialOffset?: number;
  /** 读数保留小数位，默认 1 */
  decimals?: number;
}

export interface PilotStage extends StageBase {
  kind: 'pilot';
  /** 控制轴；第一个轴对应左右/AD，第二个轴对应上下/WS */
  axes: PilotAxis[];
  /** 所有轴都在容差窗口内累计达到多少秒后通过 */
  holdSec: number;
  /** 总窗口（秒），超时未达标判失败 */
  windowSec: number;
  /** 每次尝试的扰动随机幅度（0~1），默认 0.15；0 表示固定 */
  variance?: number;
}

export type Stage = CommandStage | ParamStage | PilotStage;

/** 环境通话（不参与判定，仅字幕/音效） */
export interface MissionCallout {
  t: number;
  text: string;
}

export interface MissionUnits {
  altitude: 'km' | 'ft';
  velocity: 'km/h' | 'ft/s';
}

/** 飞行剖面关键帧：遥测用国际单位（米、米/秒），HUD 再换算显示 */
export interface Keyframe {
  t: number;
  altitude: number;
  velocity: number;
  fuel: number;
  pitch: number;
  downrange: number;
}

export interface FlightProfile {
  frames: Keyframe[];
}

/** 任务专精判定的输入：只要求 MissionSummary 的结构子集 */
export interface SpecialContext {
  results: ReadonlyArray<{
    stageId: string;
    kind: Stage['kind'];
    status: 'resolved' | 'failed';
    factor: number;
    weight: number;
    score: number;
  }>;
  interventions: number;
  practice: boolean;
}

export interface SpecialCheckResult {
  earned: boolean;
  reason: string;
}

export interface Mission {
  id: MissionId;
  order: number;
  name: string;
  subtitle: string;
  emoji: string;
  /** 关卡说明里的一句话定位 */
  pilotRole: string;
  units: MissionUnits;
  startTime: number;
  endTime: number;
  /** 2 星 / 3 星阈值（总分 0~100） */
  starThresholds: [number, number];
  stages: Stage[];
  /** 三枚可选挑战勋章；不改变总分与星级 */
  challenges: MissionChallenge[];
  /** 任务专精判定（纯函数）：缺省时 challenges.ts 返回未获得 */
  specialCheck?: (summary: SpecialContext) => SpecialCheckResult;
  /** HUD 阶段标签：clock < until 时显示该标签，最后一项覆盖之后的时间 */
  phases?: Array<{ until: number; label: string }>;
  /** 起飞前（clock < 0）HUD 阶段标签，缺省按既有分支回退 */
  preLabel?: string;
  /** 发动机音效推力等级时间窗（秒），命中后返回 level */
  thrust?: Array<{ from: number; to: number; level: number }>;
  callouts: MissionCallout[];
  /** 视觉尺度压缩说明，结算页展示 */
  scaleNote: string;
  /** 历史参考时间线说明（与玩法压缩时钟分开标注，简报与结算页展示） */
  timelineNote?: string;
  /**
   * 终局判定：在指定阶段结算时检查触地状态，并把剩余推进剂与着陆点偏差计入该阶段得分。
   */
  terminal?: {
    /** 承载终局判定的阶段 id（通常是「关机/接地确认」卡） */
    stageId: string;
    /** 分支点：高于它算「未接地」失败（米） */
    touchdownAltitude: number;
    /** 失败文案里的动作名（默认「关闭发动机」；暴风雪用「判定着陆」） */
    verb?: string;
    /** 失败文案是否追加「硬着陆」（默认 true；暴风雪为 false） */
    hardLanding?: boolean;
    /** 满分对应的剩余推进剂百分比 */
    fuelNominal: number;
    /** 剩余推进剂在终局系数中的权重（0~1） */
    fuelWeight: number;
    /** 着陆点偏差代理：取某个先前参数阶段的提交值换算成米 */
    deviation?: {
      stageId: string;
      fieldId: string;
      /** 1 个参数单位对应的偏移米数 */
      metersPerUnit: number;
      /** 偏差在终局系数中的权重（0~1） */
      weight: number;
    };
  };
  profile: FlightProfile;
  /**
   * 收尾演示：全部阶段判定完成后不立刻结算，任务时钟继续推进到 `until`（秒），
   * `at` 起切到 `camera`（通常是能同时看到结构物与飞行器的固定机位），到点再进结算。
   */
  epilogue?: {
    at: number;
    until: number;
    camera?: CameraShot;
    shot?: string;
  };
}
