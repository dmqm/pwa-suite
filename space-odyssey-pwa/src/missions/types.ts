/**
 * 任务脚本 DSL 类型。本文件与 missions/ 下所有模块都不依赖 three，
 * 便于在 Node 中直接对判定逻辑做断言。
 */

export type MissionId = 'starship' | 'apollo' | 'buran';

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
  | 'flare';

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

export type Stage = CommandStage | ParamStage;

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
