/**
 * 挑战勋章的纯逻辑判定：只读 Mission 与 MissionSummary，不依赖 DOM、three 或存储。
 */

import type {
  ChallengeId,
  Mission,
  MissionChallenge
} from './types.ts';
import type { MissionSummary, StageOutcome } from './runner.ts';

export interface ChallengeResult extends MissionChallenge {
  earned: boolean;
  reason: string;
}

export const PRECISION_CHALLENGE: MissionChallenge = {
  id: 'precision',
  name: '精准指挥',
  description: '所有参数阶段的平均得分系数 ≥ 0.85'
};

export const DECISIVE_CHALLENGE: MissionChallenge = {
  id: 'decisive',
  name: '果断决策',
  description: '每个有时限的阶段都在剩余窗口 ≥ 50% 时解决'
};

export function specialChallenge(description: string): MissionChallenge {
  return { id: 'special', name: '任务专精', description };
}

const FALLBACK: Record<ChallengeId, MissionChallenge> = {
  precision: PRECISION_CHALLENGE,
  decisive: DECISIVE_CHALLENGE,
  special: specialChallenge('完成本关专项目标')
};

function averageFactor(results: StageOutcome[]): number {
  if (results.length === 0) return 0;
  return results.reduce((sum, result) => sum + result.factor, 0) / results.length;
}

function specialResult(
  mission: Mission,
  summary: MissionSummary
): { earned: boolean; reason: string } {
  if (!mission.specialCheck) return { earned: false, reason: '本关未定义专精判定' };
  return mission.specialCheck(summary);
}

export function evaluateChallenges(mission: Mission, summary: MissionSummary): ChallengeResult[] {
  const specs = mission.challenges.length > 0 ? mission.challenges : Object.values(FALLBACK);

  if (summary.practice) {
    return specs.map((spec) => ({
      ...spec,
      earned: false,
      reason: '练习模式不记录勋章'
    }));
  }

  const paramResults = summary.results.filter((result) => result.kind === 'param');
  const paramAverage = averageFactor(paramResults);
  const precisionEarned = paramResults.length > 0 && paramAverage >= 0.85;
  const precisionReason =
    paramResults.length > 0
      ? `参数平均系数 ${paramAverage.toFixed(2)} / 需要 0.85`
      : '本局没有参数阶段';

  const timed = summary.results
    .map((result) => ({
      result,
      stage: mission.stages.find((candidate) => candidate.id === result.stageId)
    }))
    .filter(
      (entry): entry is { result: StageOutcome; stage: NonNullable<typeof entry.stage> } =>
        Boolean(entry.stage && entry.stage.windowSec !== undefined)
    )
    .map(({ result, stage }) => {
      const limit = stage.windowSec ?? 0;
      const ratio = limit > 0 ? Math.max(0, result.windowRemaining ?? 0) / limit : 1;
      return { ratio, limit, stage };
    });

  const decisiveEarned = timed.length > 0 && timed.every((entry) => entry.ratio >= 0.5);
  const minRatio = timed.length > 0 ? Math.min(...timed.map((entry) => entry.ratio)) : 0;
  const decisiveReason =
    timed.length > 0
      ? `最短剩余窗口 ${(minRatio * 100).toFixed(0)}% / 需要 50%`
      : '本局没有可判定的时限阶段';

  const special = specialResult(mission, summary);

  return specs.map((spec) => {
    switch (spec.id) {
      case 'precision':
        return { ...spec, earned: precisionEarned, reason: precisionReason };
      case 'decisive':
        return { ...spec, earned: decisiveEarned, reason: decisiveReason };
      case 'special':
        return { ...spec, earned: special.earned, reason: special.reason };
      default:
        return { ...spec, earned: false, reason: '未知挑战' };
    }
  });
}
