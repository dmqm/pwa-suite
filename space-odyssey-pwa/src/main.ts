/**
 * 应用入口与全局状态机（菜单 / 简报 / 任务 / 失败 / 结算）。
 *
 * 判定与渲染解耦：
 * - GameLoop 以 60 Hz 固定步推进 MissionRunner（任务时钟），暂停即冻结；
 * - 场景与镜头在渲染帧里更新，只是表现的插值，不参与判定。
 */

import './styles.css';
import * as THREE from 'three';

import { MISSIONS, getMission } from './missions/index.ts';
import { evaluateChallenges } from './missions/challenges.ts';
import { MissionRunner } from './missions/runner.ts';
import type { MissionSummary, RunnerEvent } from './missions/runner.ts';
import { sampleProfile } from './flight/profile.ts';
import type { Telemetry } from './flight/profile.ts';
import { createRendererBundle } from './engine/renderer.ts';
import type { RendererBundle } from './engine/renderer.ts';
import { GameLoop } from './engine/loop.ts';
import { QualityManager } from './engine/quality.ts';
import type { QualityLevel } from './engine/quality.ts';
import { CameraRig, makeFraming } from './engine/camera.ts';
import { loadScene } from './scenes/index.ts';
import { createBackdrop } from './scenes/backdrop.ts';
import type { Backdrop } from './scenes/backdrop.ts';
import type { LevelScene } from './scenes/types.ts';
import { Hud } from './ui/hud.ts';
import { Screens } from './ui/cards.ts';
import { GameAudio } from './audio.ts';
import {
  loadProgress,
  loadSettings,
  recordMissionResult,
  saveProgress,
  saveSettings
} from './storage.ts';
import type { Progress, QualityPref, Settings } from './storage.ts';
import type { Mission, MissionId, StageAction } from './missions/types.ts';
import type { PilotSnapshot } from './missions/pilot.ts';

type View = 'menu' | 'brief' | 'running' | 'failed' | 'complete' | 'degraded';

interface DebugSnapshot {
  view: View;
  missionId: MissionId | null;
  clock: number | null;
  status: string;
  stageId: string | null;
  stageTitle: string | null;
  stageKind: 'command' | 'param' | 'pilot' | null;
  remaining: number | null;
  options: Array<{ id: string; label: string }>;
  fields: Array<{ id: string; target: number; min: number; max: number; step: number; unit: string }>;
  pilot: PilotSnapshot | null;
  paused: boolean;
  timeScale: number;
  fastForward: boolean;
  cruiseActive: boolean;
  quality: QualityLevel;
  qualityPref: QualityPref;
  stageStates: Record<string, string>;
  score: number | null;
  stars: number | null;
  nextStageId: string | null;
  nextStageRemaining: number | null;
  practice: boolean;
  medals: Progress['medals'];
  progress: Progress;
  overlayOpen: boolean;
  hudClock: string | null;
  hudFuel: string | null;
  hudAltitude: string | null;
  logicSteps: number;
  timeScaleActual: number;
  audioReady: boolean;
  muted: boolean;
  gpu: { geometries: number; textures: number };
}

interface DebugApi {
  snapshot(): DebugSnapshot;
  start(id: MissionId): Promise<void>;
  retry(): Promise<void>;
  next(): Promise<void>;
  menu(): void;
  choose(optionId: string): void;
  submit(values: Record<string, number>): void;
  pilot(input: Record<string, number>): void;
  setTimeScale(scale: number): void;
  pause(): void;
  resume(): void;
  setQuality(pref: QualityPref): void;
  mute(muted: boolean): void;
}

declare global {
  interface Window {
    __spaceOdyssey?: DebugApi;
  }
}

const stageHost = document.getElementById('stage');
const hudRoot = document.getElementById('hud');
const overlay = document.getElementById('overlay');
const fallbackEl = document.getElementById('fallback');

if (!stageHost || !hudRoot || !overlay || !fallbackEl) {
  throw new Error('页面缺少必要的挂载节点');
}

// 收窄后的常量再交给闭包使用（TS 的收窄不会跨函数体传播）
const stageHostEl: HTMLElement = stageHost;
const hudEl: HTMLElement = hudRoot;
const overlayEl: HTMLElement = overlay;

const settings: Settings = loadSettings();
let progress: Progress = loadProgress();
const screens = new Screens(overlay, fallbackEl);

function boot(renderer: RendererBundle): void {
  const audio = new GameAudio(settings.muted);
  const rig = new CameraRig(renderer.camera, makeFraming());
  const hud = new Hud(hudEl, {
    onPause: togglePause,
    onMute: toggleMute,
    onQuality: toggleQuality,
    onFastForward: toggleFastForward
  });
  const quality = new QualityManager(settings.quality, (level) => {
    applyQualityLevel(level);
    hud.toast('帧率持续偏低，已自动切换到低画质（减少阴影、粒子与星空）', 4200);
  });

  let view: View = 'menu';
  let mission: Mission | null = null;
  let runner: MissionRunner | null = null;
  let scene: LevelScene | null = null;
  let backdrop: Backdrop | null = null;
  let summary: MissionSummary | null = null;
  let paused = false;
  let fastForward = false;
  let ffAvailable = false;
  /** 玩家希望在没有阶段卡时保持 ×5 巡航 */
  let cruiseWanted = false;
  /** 当前是否实际以 ×5 巡航（阶段卡出现时临时关闭） */
  let cruiseActive = false;
  /** 调试接口指定的时间倍率；非 null 时优先于巡航/快进（自动化走查用） */
  let debugScale: number | null = null;
  /** 放行后保持快进的截止任务时刻（暴风雪号两圈 → 再入），0 表示不保持 */
  let ffHoldUntil = 0;
  /** 收尾演示机位是否已经切过（每局重置） */
  let epilogueCameraApplied = false;
  /** WebGL 上下文丢失后的兜底计时器 */
  let lossTimer: number | null = null;
  /** 是否因为上下文丢失而暂停（恢复时只恢复这种暂停） */
  let lossPaused = false;
  /** 手操阶段当前按住的键盘 / 屏幕按钮 / 调试输入 */
  const heldKeys = new Set<string>();
  let touchInputs: Record<string, number> = {};
  let debugPilotInputs: Record<string, number> | null = null;
  let lastTelemetry: Telemetry = {
    t: 0,
    altitude: 0,
    velocity: 0,
    fuel: 100,
    pitch: 0,
    downrange: 0
  };

  hud.setMuted(settings.muted);
  hud.setQuality(quality.current);

  const loop = new GameLoop({
    step: (dt) => stepLogic(dt),
    render: (dt) => renderFrame(dt),
    onFps: (fps) => {
      quality.sampleFps(fps);
    }
  });

  // ---------- WebGL 上下文丢失 / 恢复 ----------

  /**
   * 运行中上下文丢失：先暂停任务时钟（不得继续消耗任务时间），
   * 5 秒内恢复则继续；未恢复进入降级说明（全部关卡简报 + 返回门户）。
   */
  renderer.onContextLost(() => {
    if (view === 'running') {
      lossPaused = true;
      setPaused(true);
      hud.log('WebGL 上下文丢失：任务已暂停，等 5 秒内恢复…', 'bad');
    } else {
      hud.toast('WebGL 上下文丢失，正在等待恢复…', 4000);
    }
    if (lossTimer !== null) window.clearTimeout(lossTimer);
    lossTimer = window.setTimeout(() => {
      lossTimer = null;
      enterDegraded();
    }, 5000);
  });

  renderer.onContextRestored(() => {
    if (lossTimer !== null) {
      window.clearTimeout(lossTimer);
      lossTimer = null;
    }
    if (lossPaused) {
      lossPaused = false;
      setPaused(false);
      hud.log('WebGL 上下文已恢复，任务继续', 'good');
    }
  });

  function enterDegraded(): void {
    if (view === 'degraded') return;
    view = 'degraded';
    lossPaused = false;
    resetPilotLocalInputs();
    loop.stop();
    loop.setPaused(false);
    audio.setEngine(0);
    screens.close();
    hud.setVisible(false);
    detachScene();
    disposeBackdrop();
    try {
      renderer.dispose();
    } catch {
      // 上下文已丢失时 dispose 可能抛错，降级界面不依赖它
    }
    screens.showFallback(
      MISSIONS,
      () => {
        window.location.href = '../';
      },
      '运行中的 WebGL 上下文丢失且 5 秒内未恢复（可能显存不足或驱动重置）。'
    );
  }

  // ---------- 场景生命周期 ----------

  /**
   * 场景按关卡缓存在会话内复用：换关只做「摘挂 + reset」，不再重复 dispose/重建。
   * 这样反复换关时 renderer.info.memory 完全稳定（three r187 在重建材质路径上
   * 会残留少量纹理计数），同时切换是瞬时的。
   */
  const sceneCache = new Map<MissionId, LevelScene>();

  function detachScene(): void {
    if (!scene) return;
    renderer.scene.remove(scene.root);
    scene = null;
  }

  function disposeAllScenes(): void {
    detachScene();
    for (const cached of sceneCache.values()) cached.dispose();
    sceneCache.clear();
  }

  function disposeBackdrop(): void {
    if (!backdrop) return;
    renderer.scene.remove(backdrop.root);
    backdrop.dispose();
    backdrop = null;
  }

  async function buildScene(next: Mission): Promise<LevelScene | null> {
    const cached = sceneCache.get(next.id);
    if (!cached) {
      const created = await loadScene(next.id, {
        quality: quality.current,
        lights: renderer.lights
      });
      const raced = sceneCache.get(next.id);
      if (raced) {
        created.dispose();
        return buildScene(next);
      }
      sceneCache.set(next.id, created);
    }
    const level = sceneCache.get(next.id);
    if (!level) return null;

    detachScene();
    disposeBackdrop();
    renderer.scene.fog = level.fog ?? null;
    if (!level.root.parent) renderer.scene.add(level.root);
    // 重挂缓存场景：恢复本关灯光/阴影视锥与演出状态（不是每次换关都重建）
    level.reset();
    level.setQuality(quality.current);
    return level;
  }

  // ---------- 界面流程 ----------

  function showMenu(): void {
    view = 'menu';
    mission = null;
    runner = null;
    summary = null;
    paused = false;
    fastForward = false;
    ffAvailable = false;
    cruiseWanted = false;
    cruiseActive = false;
    debugScale = null;
    ffHoldUntil = 0;
    resetPilotLocalInputs();
    overlayEl.dataset.paused = 'false';
    loop.setTimeScale(1);
    loop.setPaused(false);
    screens.close();
    detachScene();
    hud.setVisible(false);
    hud.setFastForward('hidden');
    audio.setEngine(0);

    renderer.scene.fog = null;
    if (!backdrop) {
      backdrop = createBackdrop({ quality: quality.current, lights: renderer.lights });
      renderer.scene.add(backdrop.root);
    }
    rig.setFraming(
      makeFraming({
        follow: new THREE.Vector3(0, 70, 470),
        lookHeight: 0,
        minDistance: 60
      })
    );
    rig.reset();
    rig.setShot('follow');

    screens.showMenu(MISSIONS, progress, {
      onStart: (next) => {
        void openMission(next.id);
      }
    });
  }

  async function openMission(id: MissionId): Promise<void> {
    const next = getMission(id);
    mission = next;
    const created = await buildScene(next);
    if (!created) return;
    scene = created;
    rig.setFraming(scene.framing);
    rig.reset();
    rig.setShot('follow');

    runner = new MissionRunner(next);
    lastTelemetry = sampleProfile(next.profile, next.startTime);
    summary = null;
    paused = false;
    fastForward = false;
    ffAvailable = false;
    cruiseWanted = false;
    cruiseActive = false;
    debugScale = null;
    ffHoldUntil = 0;
    epilogueCameraApplied = false;
    resetPilotLocalInputs();
    overlayEl.dataset.paused = 'false';
    loop.setTimeScale(1);
    loop.setPaused(false);

    hud.setMission(next);
    hud.setVisible(false);
    hud.setFastForward('hidden');
    hud.syncStages(runner.stageStates);

    view = 'brief';
    screens.showBrief(next, {
      onStart: () => {
        void beginRun();
      },
      onBack: showMenu
    });
  }

  async function beginRun(options: { stageId?: string; practice?: boolean } = {}): Promise<void> {
    if (!mission) return;
    const next = mission;
    const startStage = options.stageId
      ? next.stages.find((stage) => stage.id === options.stageId)
      : undefined;
    screens.close();
    const created = await buildScene(next);
    if (!created) return;
    scene = created;
    scene.reset();
    rig.setFraming(scene.framing);
    rig.reset();
    rig.setShot('follow');

    runner = new MissionRunner(next, {
      startStageId: startStage?.id,
      practice: options.practice
    });
    lastTelemetry = sampleProfile(next.profile, startStage?.enterAt ?? next.startTime);
    summary = null;
    view = 'running';
    paused = false;
    fastForward = false;
    ffAvailable = false;
    cruiseWanted = false;
    cruiseActive = false;
    debugScale = null;
    ffHoldUntil = 0;
    epilogueCameraApplied = false;
    resetPilotLocalInputs();
    overlayEl.dataset.paused = 'false';
    loop.setTimeScale(1);
    loop.setPaused(false);

    hud.setMission(next);
    hud.setVisible(true);
    hud.syncStages(runner.stageStates);
    hud.setFastForward('hidden');
    hud.setMuted(settings.muted);
    hud.log(
      runner.practice
        ? `练习模式：从「${startStage?.title ?? '当前阶段'}」继续，不记录正式成绩`
        : `${next.name}：${next.pilotRole}`,
      runner.practice ? 'callout' : 'good'
    );
    audio.unlock();
    updateHud();
  }

  // ---------- 主循环 ----------

  function canCruise(): boolean {
    return (
      view === 'running' &&
      !paused &&
      runner?.status === 'running' &&
      runner.activeStage === null
    );
  }

  function syncAccelerationButton(): void {
    if (fastForward) {
      hud.setFastForward('active', 20);
    } else if (ffAvailable) {
      hud.setFastForward('ready', 20);
    } else if (cruiseActive) {
      hud.setFastForward('active', 5);
    } else if (canCruise()) {
      hud.setFastForward('ready', 5);
    } else {
      hud.setFastForward('hidden');
    }
  }

  function applyPlaybackRate(): void {
    loop.setTimeScale(debugScale ?? (fastForward ? 20 : cruiseActive ? 5 : 1));
    syncAccelerationButton();
  }

  function resetCruise(): void {
    cruiseWanted = false;
    cruiseActive = false;
  }

  const PILOT_KEY_CODES = new Set([
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'KeyA',
    'KeyD',
    'KeyW',
    'KeyS'
  ]);

  function resetPilotLocalInputs(): void {
    heldKeys.clear();
    touchInputs = {};
    debugPilotInputs = null;
  }

  function keyboardPilotAxis(axisIndex: number): number {
    if (axisIndex === 0) {
      const positive = heldKeys.has('ArrowRight') || heldKeys.has('KeyD') ? 1 : 0;
      const negative = heldKeys.has('ArrowLeft') || heldKeys.has('KeyA') ? 1 : 0;
      return positive - negative;
    }
    if (axisIndex === 1) {
      const positive = heldKeys.has('ArrowUp') || heldKeys.has('KeyW') ? 1 : 0;
      const negative = heldKeys.has('ArrowDown') || heldKeys.has('KeyS') ? 1 : 0;
      return positive - negative;
    }
    return 0;
  }

  function applyPilotInputs(): void {
    const active = runner?.activeStage;
    if (!runner || view !== 'running' || !active || active.kind !== 'pilot') return;
    if (debugPilotInputs) {
      runner.setPilotInput(debugPilotInputs);
      return;
    }
    const inputs: Record<string, number> = {};
    active.axes.forEach((axis, index) => {
      const key = keyboardPilotAxis(index);
      const touch = touchInputs[axis.id] ?? 0;
      inputs[axis.id] = Math.max(-1, Math.min(1, key + touch));
    });
    runner.setPilotInput(inputs);
  }

  function syncCruiseState(): void {
    if (canCruise() && cruiseWanted && !fastForward) {
      cruiseActive = true;
    } else if (!canCruise()) {
      cruiseActive = false;
    }
    applyPlaybackRate();
  }

  function stepLogic(dt: number): void {
    if (view !== 'running' || !runner) return;
    applyPilotInputs();
    const events = runner.tick(dt);
    lastTelemetry = sampleProfile(runner.mission.profile, runner.clock);
    if (events.length > 0) handleEvents(events);
    syncCruiseState();
    applyEpilogueCamera();
    if (runner.status === 'running' || runner.status === 'paused') {
      screens.updateStageTimer(runner.remainingWindow());
    }
    const pilotSnapshot = runner.pilotSnapshot();
    if (pilotSnapshot) screens.updatePilot(pilotSnapshot);
    updateHud();
  }

  /** 收尾演示段：到点把镜头切到能同时看到塔架与箭体的固定机位 */
  function applyEpilogueCamera(): void {
    const epilogue = mission?.epilogue;
    if (!epilogue || !epilogue.camera || epilogueCameraApplied || !runner) return;
    if (runner.clock < epilogue.at) return;
    epilogueCameraApplied = true;
    rig.setShot(epilogue.camera, epilogue.shot);
  }

  function renderFrame(dt: number): void {
    if (scene) {
      scene.update(
        {
          clock: runner?.clock ?? mission?.startTime ?? 0,
          telemetry: lastTelemetry,
          paused,
          pilot: runner?.pilotSnapshot() ?? null
        },
        dt
      );
      rig.update(scene.focus, dt);
    } else if (backdrop) {
      backdrop.update(dt);
      rig.update(backdrop.focus, dt);
    }

    audio.setEngine(view === 'running' && !paused ? thrustLevel() : 0);
    renderer.render();
  }

  function thrustLevel(): number {
    if (!runner || !mission) return 0;
    const clock = runner.clock;
    if (mission.thrust) {
      const window = mission.thrust.find((item) => clock >= item.from && clock < item.to);
      return window?.level ?? 0;
    }
    switch (mission.id) {
      case 'starship':
        if (clock >= 0 && clock < 161) return 1;
        if (clock >= 168 && clock < 262) return 0.55;
        if (clock >= 390 && clock < 418) return 0.75;
        return 0;
      case 'apollo':
        return clock >= 0 && clock < 756 ? 0.62 : 0;
      case 'buran':
        return clock >= 0 && clock < 540 ? 0.8 : 0;
      default:
        return 0;
    }
  }

  function updateHud(): void {
    if (!runner) return;
    const active = runner.activeStage;
    const next = active ? null : runner.nextPendingStage();
    hud.update({
      clock: runner.clock,
      altitude: lastTelemetry.altitude,
      velocity: lastTelemetry.velocity,
      fuel: lastTelemetry.fuel,
      paused,
      score: runner.summary().score,
      activeStageTitle: active?.title ?? null,
      nextStage: next
        ? { title: next.title, remaining: Math.max(0, next.enterAt - runner.clock) }
        : null,
      practice: runner.practice
    });
  }

  // ---------- 事件分发 ----------

  function handleEvents(events: RunnerEvent[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'stage-active': {
          const stage = event.stage;
          resetPilotLocalInputs();
          fastForward = false;
          cruiseActive = false;
          ffAvailable = Boolean(stage.fastForward);
          ffHoldUntil = ffAvailable ? nextStageTime(stage) : 0;
          applyPlaybackRate();
          hud.log(stage.prompt, 'callout');
          hud.syncStages(runner?.stageStates ?? new Map());
          rig.setShot(stage.camera, stage.shot);
          audio.cue('beep');
          screens.showStage(
            stage,
            {
              onOption: (optionId) => {
                if (!runner) return;
                handleEvents(runner.choose(optionId));
              },
              onSubmit: (values) => {
                if (!runner) return;
                handleEvents(runner.submit(values));
              },
              onPilotAxis: (axisId, value) => {
                if (view !== 'running' || !runner) return;
                if (runner.activeStage?.id !== stage.id) return;
                if (value === 0) {
                  const nextTouch = { ...touchInputs };
                  delete nextTouch[axisId];
                  touchInputs = nextTouch;
                } else {
                  touchInputs = { ...touchInputs, [axisId]: value };
                }
                applyPilotInputs();
              },
              onPause: togglePause,
              // 暂停/失败/结束时 UI 只忽略这次点击，不锁卡片（Runner 会拒绝输入）
              isInputOpen: () => view === 'running' && runner?.status === 'running',
              onBlocked: () =>
                hud.toast('任务已暂停：按空格 / Esc 恢复后才能继续操作', 2200)
            },
            runner?.remainingWindow() ?? null
          );
          const pilotSnapshot = runner?.pilotSnapshot();
          if (pilotSnapshot) screens.updatePilot(pilotSnapshot);
          break;
        }
        case 'stage-resolved': {
          screens.close();
          resetPilotLocalInputs();
          hud.syncStages(runner?.stageStates ?? new Map());
          hud.log(`✔ ${event.stage.title}：${event.outcome.detail}`, 'good');
          hud.showStageResult(
            event.outcome.score,
            runner?.summary().score ?? 0,
            runner?.nextPendingStage()?.title
          );
          // 电影机位是一次性运镜：阶段解决后回到跟随机位
          rig.setShot('follow');
          // 暴风雪号两圈放行后保持快进，直到再入节点（不是立刻撤销）
          const holdFastForward =
            fastForward && ffHoldUntil > 0 && (runner?.clock ?? 0) < ffHoldUntil;
          if (holdFastForward) {
            ffAvailable = true;
            cruiseActive = false;
            applyPlaybackRate();
          } else {
            ffAvailable = false;
            ffHoldUntil = 0;
            fastForward = false;
            cruiseActive = cruiseWanted && canCruise();
            applyPlaybackRate();
          }
          for (const action of event.actions) {
            scene?.action(action);
            playActionSound(action);
          }
          updateHud();
          break;
        }
        case 'stage-failed': {
          const actual = screens.currentValues();
          screens.close();
          resetPilotLocalInputs();
          if (!runner || !mission) break;
          view = 'failed';
          ffAvailable = false;
          ffHoldUntil = 0;
          fastForward = false;
          resetCruise();
          loop.setTimeScale(1);
          hud.syncStages(runner.stageStates);
          hud.setFastForward('hidden');
          audio.setEngine(0);
          audio.cue('fail');
          hud.log(`✘ ${event.stage.title}：${event.reason}`, 'bad');
          screens.showFailure(
            {
              mission,
              stageTitle: event.stage.title,
              reason: event.reason,
              detail: event.outcome.detail,
              note: event.stage.note,
              actual,
              fields:
                event.stage.kind === 'param'
                  ? event.stage.fields.map((field) => ({
                      id: field.id,
                      label: field.label,
                      unit: field.unit,
                      target: field.target,
                      tolerance: field.tolerance
                    }))
                  : undefined
            },
            {
              onRetry: () => void beginRun(),
              onPractice: () => void beginRun({ stageId: event.stage.id, practice: true }),
              onMenu: showMenu
            }
          );
          break;
        }
        case 'callout': {
          hud.log(event.text, event.kind);
          break;
        }
        case 'mission-complete': {
          completeMission();
          break;
        }
        default:
          break;
      }
    }
  }

  function playActionSound(action: StageAction): void {
    switch (action) {
      case 'ignition':
      case 'liftoff':
        audio.cue('beep');
        break;
      case 'hotstage':
      case 'booster-sep':
      case 'core-sep':
      case 'capture':
        audio.cue(action === 'capture' ? 'capture' : 'separation');
        break;
      case 'engine-stop':
      case 'touchdown':
        audio.cue('contact');
        break;
      case 'alarm1202':
        audio.cue('alarm');
        break;
      default:
        break;
    }
  }

  function completeMission(): void {
    if (!mission || !runner) return;
    const finished = mission;
    const finalSummary = runner.finalizeSummary(lastTelemetry.fuel);
    summary = finalSummary;
    const challengeResults = evaluateChallenges(finished, finalSummary);
    const practice = finalSummary.practice;

    if (!practice) {
      const earned = challengeResults
        .filter((result) => result.earned)
        .map((result) => result.id);
      progress = recordMissionResult(progress, {
        missionId: finished.id,
        order: finished.order,
        score: finalSummary.score,
        stars: finalSummary.stars,
        at: Date.now(),
        medals: earned
      });
      saveProgress(progress);
    }

    view = 'complete';
    resetPilotLocalInputs();
    loop.setPaused(true);
    resetCruise();
    fastForward = false;
    ffAvailable = false;
    ffHoldUntil = 0;
    applyPlaybackRate();
    audio.setEngine(0);
    audio.cue('success');
    hud.log(
      practice ? `练习完成：${finalSummary.score} 分（不记录进度）` : `任务完成：${finalSummary.score} 分`,
      'good'
    );

    const nextMission = MISSIONS.find((candidate) => candidate.order === finished.order + 1);
    const hasNext =
      !practice && Boolean(nextMission) && (nextMission?.order ?? 99) <= progress.unlocked;

    screens.showDebrief(
      {
        mission: finished,
        summary: finalSummary,
        best: practice ? undefined : progress.best[finished.id],
        hasNext,
        nextName: nextMission?.name,
        challengeResults
      },
      {
        onRetry: () => void beginRun(),
        onNext: () => {
          if (nextMission) void openMission(nextMission.id);
        },
        onMenu: showMenu
      }
    );
  }

  // ---------- 暂停 / 设置 ----------

  function togglePause(): void {
    if (view !== 'running' || !runner) return;
    const next = !paused;
    setPaused(next);
    hud.log(next ? '任务暂停：时钟与参数窗口已冻结' : '任务继续', 'callout');
  }

  function setPaused(next: boolean): void {
    paused = next;
    loop.setPaused(next);
    if (runner) {
      if (next) runner.pause();
      else runner.resume();
    }
    if (next) {
      resetPilotLocalInputs();
      runner?.setPilotInput({});
    }
    hud.setPaused(next);
    overlayEl.dataset.paused = next ? 'true' : 'false';
    if (next) audio.setEngine(0);
    else applyPlaybackRate();
  }

  function setFastForward(active: boolean): void {
    fastForward = active;
    if (!active) ffHoldUntil = 0;
    if (active) cruiseActive = false;
    applyPlaybackRate();
  }

  /** 快进阶段的下一节点时刻（放行后保持快进到该时刻，例如两圈 → 再入） */
  function nextStageTime(stage: Mission['stages'][number]): number {
    if (!mission) return 0;
    const index = mission.stages.findIndex((candidate) => candidate.id === stage.id);
    const next = index >= 0 ? mission.stages[index + 1] : undefined;
    return next ? next.enterAt : mission.endTime;
  }

  function toggleFastForward(): void {
    if (view !== 'running' || !runner) return;
    debugScale = null;
    const stage = runner?.activeStage;
    const canToggle = Boolean(stage?.fastForward) || (fastForward && ffHoldUntil > 0);
    if (canToggle) {
      setFastForward(!fastForward);
      hud.log(fastForward ? '时间加速 ×20：继续快进到再入窗口' : '恢复正常时间流速', 'callout');
      return;
    }
    if (!canCruise()) return;
    cruiseWanted = !cruiseWanted;
    cruiseActive = cruiseWanted;
    applyPlaybackRate();
    hud.log(
      cruiseWanted ? '巡航加速 ×5：阶段卡出现时自动恢复 1×' : '恢复正常时间流速',
      'callout'
    );
  }

  function toggleMute(): void {
    settings.muted = !settings.muted;
    audio.setMuted(settings.muted);
    hud.setMuted(settings.muted);
    saveSettings(settings);
    audio.unlock();
  }

  function toggleQuality(): void {
    applyQualityPref(quality.current === 'high' ? 'low' : 'high');
  }

  function applyQualityPref(pref: QualityPref): void {
    settings.quality = pref;
    saveSettings(settings);
    applyQualityLevel(quality.setPreference(pref));
  }

  function applyQualityLevel(level: QualityLevel): void {
    renderer.setQuality(level);
    for (const cached of sceneCache.values()) cached.setQuality(level);
    hud.setQuality(level);
  }

  // ---------- 输入 ----------

  window.addEventListener(
    'pointerdown',
    () => {
      audio.unlock();
    },
    { passive: true }
  );

  window.addEventListener('keydown', (event) => {
    audio.unlock();
    if (event.key === ' ' || event.key === 'Escape' || event.code === 'Space') {
      if (view === 'running') {
        event.preventDefault();
        togglePause();
      }
      return;
    }
    if (
      PILOT_KEY_CODES.has(event.code) &&
      view === 'running' &&
      runner?.activeStage?.kind === 'pilot'
    ) {
      event.preventDefault();
      if (paused) return;
      if (!heldKeys.has(event.code)) {
        heldKeys.add(event.code);
        applyPilotInputs();
      }
    }
  });

  window.addEventListener('keyup', (event) => {
    if (heldKeys.delete(event.code)) applyPilotInputs();
  });

  window.addEventListener('blur', () => {
    if (heldKeys.size > 0 || Object.keys(touchInputs).length > 0) {
      resetPilotLocalInputs();
      runner?.setPilotInput({});
    }
  });

  window.addEventListener('visibilitychange', () => {
    if (document.hidden && view === 'running' && !paused) setPaused(true);
  });

  window.addEventListener('beforeunload', () => {
    disposeAllScenes();
    disposeBackdrop();
  });

  // ---------- 调试接口（自动化走查用，见 README） ----------

  const debugApi: DebugApi = {
    snapshot(): DebugSnapshot {
      const active = runner?.activeStage ?? null;
      const nextStage = runner?.nextPendingStage() ?? null;
      return {
        view,
        missionId: mission?.id ?? null,
        clock: runner?.clock ?? null,
        status: runner?.status ?? 'idle',
        stageId: active?.id ?? null,
        stageTitle: active?.title ?? null,
        stageKind: active?.kind ?? null,
        remaining: runner?.remainingWindow() ?? null,
        options:
          active?.kind === 'command'
            ? active.options.map((option) => ({ id: option.id, label: option.label }))
            : [],
        fields:
          active?.kind === 'param'
            ? active.fields.map((field) => ({
                id: field.id,
                target: field.target,
                min: field.min,
                max: field.max,
                step: field.step,
                unit: field.unit
              }))
            : [],
        pilot: runner?.pilotSnapshot() ?? null,
        paused,
        timeScale: loop.getTimeScale(),
        fastForward,
        cruiseActive,
        quality: quality.current,
        qualityPref: quality.preference,
        stageStates: Object.fromEntries(runner?.stageStates ?? []) as Record<string, string>,
        score: runner ? runner.summary().score : (summary?.score ?? null),
        stars: summary?.stars ?? null,
        nextStageId: nextStage?.id ?? null,
        nextStageRemaining: nextStage
          ? Math.max(0, nextStage.enterAt - (runner?.clock ?? nextStage.enterAt))
          : null,
        practice: runner?.practice ?? false,
        medals: progress.medals,
        progress,
        overlayOpen: screens.isOpen,
        hudClock: document.querySelector('[data-role="clock-value"]')?.textContent ?? null,
        hudFuel: document.querySelector('[data-role="fuel-value"]')?.textContent ?? null,
        hudAltitude: document.querySelector('[data-role="alt-value"]')?.textContent ?? null,
        logicSteps: loop.logicSteps,
        timeScaleActual: loop.getTimeScale(),
        audioReady: audio.isReady,
        muted: audio.isMuted,
        gpu: {
          geometries: renderer.renderer.info.memory.geometries,
          textures: renderer.renderer.info.memory.textures
        }
      };
    },
    async start(id: MissionId): Promise<void> {
      await openMission(id);
    },
    async retry(): Promise<void> {
      await beginRun();
    },
    async next(): Promise<void> {
      if (!mission) return;
      const nextMission = MISSIONS.find((candidate) => candidate.order === mission!.order + 1);
      if (nextMission) await openMission(nextMission.id);
    },
    menu(): void {
      showMenu();
    },
    choose(optionId: string): void {
      if (!runner) return;
      handleEvents(runner.choose(optionId));
    },
    submit(values: Record<string, number>): void {
      if (!runner) return;
      handleEvents(runner.submit(values));
    },
    pilot(input: Record<string, number>): void {
      if (!runner) return;
      debugPilotInputs = { ...input };
      applyPilotInputs();
    },
    setTimeScale(scale: number): void {
      debugScale = scale;
      applyPlaybackRate();
    },
    pause(): void {
      if (view === 'running') setPaused(true);
    },
    resume(): void {
      if (view === 'running') setPaused(false);
    },
    setQuality(pref: QualityPref): void {
      applyQualityPref(pref);
    },
    mute(muted: boolean): void {
      settings.muted = muted;
      audio.setMuted(muted);
      hud.setMuted(muted);
      saveSettings(settings);
    }
  };

  window.__spaceOdyssey = debugApi;

  // ---------- 启动 ----------

  showMenu();
  applyQualityLevel(quality.current);
  loop.start();

  window.addEventListener('error', (event) => {
    hud.toast(`脚本异常：${event.message}`, 5000);
  });
}

const bundle = createRendererBundle(stageHostEl);
if (bundle) {
  boot(bundle);
} else {
  // WebGL 不可用：保留全部关卡简报与返回门户，不白屏、不抛未捕获异常
  screens.showFallback(
    MISSIONS,
    () => {
      window.location.href = '../';
    },
    '浏览器未能创建 WebGL 上下文（可能已禁用硬件加速或显卡驱动不可用）。'
  );
  hudRoot.hidden = true;
}
