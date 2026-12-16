/**
 * 界面层：hash 路由 + 模板渲染 + 事件委托。
 * 所有视图由当前路由与存档派生，状态变化后整体重渲染。
 */

import { CHAPTERS, CHAPTERS_BY_ID, SCENES_BY_ID, CODEX_SOURCE } from './data/chapters.js';
import {
  CODEX,
  CODEX_BY_ID,
  CODEX_CATEGORIES,
  CATEGORY_NAME,
  CODEX_COUNTS,
} from './data/codex.js';
import {
  achievementSnapshot,
  checkAnswer,
  chapterStats,
  completedSceneCount,
  isChapterComplete,
  isChapterUnlocked,
  resumeTarget,
  totalPoints,
  unlockedCodexIds,
} from './logic.js';
import { ACHIEVEMENT_CATEGORIES } from './data/achievements.js';
import { ENDINGS, resolveEnding } from './data/endings.js';
import { parseRoute, go } from './router.js';
import { getCutsceneInfo, openCutscene } from './cutscene/catalog.js';
import { createMinigameView } from './minigame/mount.js';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => {
    if (ch === '&') return '&amp;';
    if (ch === '<') return '&lt;';
    if (ch === '>') return '&gt;';
    if (ch === '"') return '&quot;';
    return '&#39;';
  });
}

function chapterLabel(index) {
  return index === 0 ? '序' : String(index).padStart(2, '0');
}

function chapterHeading(index) {
  return index === 0 ? '序章' : `第 ${index} 章`;
}

function percent(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

export function createUI({ store }) {
  let app = null;
  let flash = null;
  let codexFilter = 'all';
  let codexEra = 'all';
  let codexDetail = null;
  let confirmClear = false;
  let toastTimer = null;
  let cutscene = null;
  let minigameView = null;
  let minigameSceneId = null;
  const collapsedObservations = new Set();

  function toast(message) {
    const node = document.getElementById('toast');
    if (!node) return;
    node.textContent = message;
    node.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => node.classList.remove('show'), 2800);
  }

  function mount() {
    app = document.getElementById('app');
    if (!app) throw new Error('缺少 #app 根节点');

    app.addEventListener('click', onClick);
    app.addEventListener('submit', onSubmit);
    window.addEventListener('hashchange', () => {
      flash = null;
      codexDetail = null;
      confirmClear = false;
      if (cutscene) {
        cutscene.close();
        cutscene = null;
      }
      render();
      window.scrollTo({ top: 0 });
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (codexDetail || confirmClear) {
        codexDetail = null;
        confirmClear = false;
        render();
      }
    });

    render();
  }

  function render() {
    if (!app) return;
    const route = parseRoute();
    if (minigameView) minigameView.detach();
    let html = '';
    if (route.name === 'chapter') html = renderChapter(route.id);
    else if (route.name === 'scene') html = renderScene(route.id);
    else if (route.name === 'codex') html = renderCodex();
    else if (route.name === 'achievements') html = renderAchievements();
    else if (route.name === 'ending') html = renderEnding();
    else if (route.name === 'about') html = renderAbout();
    else html = renderTimeline();

    if (codexDetail) html += renderCodexOverlay();
    if (confirmClear) html += renderClearOverlay();
    app.innerHTML = html;
    syncMinigame(route);
  }

  function syncMinigame(route) {
    const scene = route.name === 'scene' ? SCENES_BY_ID.get(route.id) : null;
    const completed = scene ? Boolean(store.get().scenes[scene.id]) : false;
    if (!scene || completed) {
      if (minigameView) {
        minigameView.destroy();
        minigameView = null;
        minigameSceneId = null;
      }
      return;
    }
    const blockedByOverlay = Boolean(codexDetail || confirmClear);
    if (minigameView && minigameSceneId === scene.id) {
      if (blockedByOverlay) return;
      const container = app.querySelector(`[data-minigame="${scene.id}"]`);
      if (container) minigameView.attach(container);
      return;
    }
    if (blockedByOverlay) return;
    if (minigameView) {
      minigameView.destroy();
      minigameView = null;
      minigameSceneId = null;
    }
    if (scene.interaction.type !== 'minigame') return;
    const container = app.querySelector(`[data-minigame="${scene.id}"]`);
    if (!container) return;
    minigameSceneId = scene.id;
    minigameView = createMinigameView(
      scene.interaction,
      {
        onWin: () => completeScene(scene),
        onFail: () => recordFailure(scene)
      }
    );
    minigameView.attach(container);
  }

  function resumeMinigameAfterOverlay() {
    if (!minigameView || !app) return;
    if (codexDetail || confirmClear) return;
    const container = app.querySelector(`[data-minigame="${minigameSceneId}"]`);
    if (container) minigameView.attach(container);
  }

  // ---------- 时间线 ----------

  function renderTimeline() {
    const state = store.get();
    const scenes = state.scenes;
    const unlocked = unlockedCodexIds(scenes, state.observed);
    const achievements = achievementSnapshot(state);
    const totalScenes = CHAPTERS.reduce((sum, chapter) => sum + chapter.scenes.length, 0);
    const doneScenes = completedSceneCount(scenes);
    const points = totalPoints(scenes);
    const target = resumeTarget(CHAPTERS, scenes);
    const allDone = CHAPTERS.every((chapter) => isChapterComplete(chapter, scenes));

    return `
      <section class="view view-timeline">
        <header class="hero">
          <p class="eyebrow">叙事探索 · 三体三部曲</p>
          <h1 class="hero-title">三体<span>纪元回响</span></h1>
          <p class="hero-sub">沿时间线重访红岸与七个纪元，在 8 章 50 个场景里阅读故事、完成六类谜题与场景观察，把人物、事件、设定与地点收进图鉴。</p>
          <div class="stat-row">
            <div class="stat"><span class="stat-label">观测值</span><strong class="stat-value">${points}</strong></div>
            <div class="stat"><span class="stat-label">档案</span><strong class="stat-value">${unlocked.size}<em>/${CODEX.length}</em></strong></div>
            <div class="stat"><span class="stat-label">场景</span><strong class="stat-value">${doneScenes}<em>/${totalScenes}</em></strong></div>
            <div class="stat"><span class="stat-label">成就</span><strong class="stat-value">${achievements.count}<em>/${achievements.total}</em></strong></div>
          </div>
          <div class="hero-actions">
            ${
              target
                ? `<button type="button" class="btn btn-primary" data-action="resume">继续探索</button>`
                : `<span class="pill">全部章节已完成</span>`
            }
            <a class="btn btn-ghost" href="#/codex">打开图鉴</a>
            <a class="btn btn-ghost" href="#/achievements">成就</a>
            ${allDone ? `<a class="btn btn-primary" href="#/ending">查看结局</a>` : ''}
            <a class="btn btn-ghost" href="#/about">关于</a>
          </div>
        </header>

        <ol class="timeline">
          ${CHAPTERS.map((chapter, index) => renderChapterCard(chapter, index, scenes)).join('')}
        </ol>

        <footer class="page-foot">
          <p>非官方同人作品，基于刘慈欣《三体》三部曲 · 进度只保存在本机</p>
        </footer>
      </section>
    `;
  }

  function renderChapterCard(chapter, index, scenes) {
    const unlockedFlag = isChapterUnlocked(index, CHAPTERS, scenes);
    const stats = chapterStats(chapter, scenes);
    const complete = isChapterComplete(chapter, scenes);
    const pct = percent(stats.completed, stats.total);
    const status = !unlockedFlag ? 'locked' : complete ? 'done' : 'current';
    const action = unlockedFlag
      ? `data-action="open-chapter" data-chapter="${chapter.id}"`
      : `data-action="locked-chapter"`;

    return `
      <li class="chapter-card ${status}">
        <button type="button" class="chapter-hit" ${action}>
          <span class="chapter-node"><i>${chapterLabel(index)}</i></span>
          <span class="chapter-body">
            <span class="chapter-top">
              <strong class="chapter-name">${escapeHtml(chapter.name)}</strong>
              <span class="chapter-period">${escapeHtml(chapter.period)}</span>
            </span>
            <span class="chapter-tagline">${escapeHtml(chapter.tagline)}</span>
            <span class="bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
            <span class="chapter-meta">
              <span>${stats.completed}/${stats.total} 场景</span>
              <span>${stats.codex} 档案</span>
              ${
                !unlockedFlag
                  ? `<span class="lock-note">完成上一章后解锁</span>`
                  : complete
                    ? `<span class="done-note">已完成</span>`
                    : `<span>${pct}%</span>`
              }
            </span>
          </span>
        </button>
      </li>
    `;
  }

  // ---------- 章节 ----------

  function renderChapter(chapterId) {
    const chapter = CHAPTERS_BY_ID.get(chapterId);
    if (!chapter) return renderNotFound();
    const index = CHAPTERS.indexOf(chapter);
    const state = store.get();
    const scenes = state.scenes;

    if (!isChapterUnlocked(index, CHAPTERS, scenes)) return renderLockedChapter(chapter);

    const stats = chapterStats(chapter, scenes);
    const complete = isChapterComplete(chapter, scenes);
    const nextChapter = CHAPTERS[index + 1] || null;
    const allDone = complete && !nextChapter;
    const pct = percent(stats.completed, stats.total);

    return `
      <section class="view view-chapter">
        <nav class="crumbs">
          <a class="back" href="#/">← 时间线</a>
          <span class="crumbs-tag">${escapeHtml(chapter.period)}</span>
        </nav>

        <header class="chapter-hero">
          <p class="eyebrow">${chapterHeading(index)}</p>
          <h1>${escapeHtml(chapter.name)}</h1>
          <p class="chapter-intro">${escapeHtml(chapter.intro)}</p>
          <div class="bar bar-wide" aria-hidden="true"><i style="width:${pct}%"></i></div>
          <p class="chapter-progress">${stats.completed}/${stats.total} 场景 · ${stats.codex} 档案 · 本章 ${stats.points} 观测值</p>
        </header>

        <ol class="scene-list">
          ${chapter.scenes.map((scene, sceneIndex) => renderSceneRow(chapter, scene, sceneIndex, scenes)).join('')}
        </ol>

        ${renderChapterReview(chapter, scenes)}
        ${complete ? renderChapterSummary(chapter, index, stats, nextChapter, allDone, state) : ''}
      </section>
    `;
  }

  function renderChapterReview(chapter, scenes) {
    const cutscenes = chapter.scenes.filter((scene) => scene.cutscene && scenes[scene.id]);
    const observedIds = store.get().observed;
    const stats = chapterStats(chapter, scenes);
    const observedTotal = chapter.scenes.reduce(
      (sum, scene) => sum + ((observedIds[scene.id] || []).length),
      0
    );
    const observationTotal = chapter.scenes.reduce(
      (sum, scene) => sum + ((scene.observations || []).length),
      0
    );
    if (!cutscenes.length && !observationTotal) return '';
    return `
      <section class="chapter-review">
        <div class="review-head">
          <p class="eyebrow">本章回顾</p>
          <h2>${escapeHtml(chapter.shortName)}的观测记录</h2>
          <p class="chapter-intro">已完成 ${stats.completed}/${stats.total} 个场景 · 已收集 ${stats.codex} 条档案 · 已观察 ${observedTotal}/${observationTotal} 个场景细节${cutscenes.length ? ' · 可回放已看过的过场' : ''}</p>
        </div>
        ${
          cutscenes.length
            ? `<div class="review-cutscenes">
                ${cutscenes
                  .map((scene) => {
                    const info = getCutsceneInfo(scene.cutscene);
                    if (!info) return '';
                    return `<button type="button" class="btn btn-ghost review-cutscene" data-action="cutscene" data-cutscene="${escapeHtml(scene.cutscene)}">回放 · ${escapeHtml(info.title)}</button>`;
                  })
                  .join('')}
              </div>`
            : ''
        }
      </section>
    `;
  }

  function renderDecision(chapter, state) {
    if (!chapter.decision) return '';
    const d = chapter.decision;
    const current = state.flags[d.key] || '';
    return `
      <section class="decision-block">
        <p class="eyebrow">纪元抉择</p>
        <h3>${escapeHtml(d.prompt)}</h3>
        <div class="decision-options" role="group" aria-label="${escapeHtml(d.prompt)}">
          ${d.options
            .map(
              (option) => `
                <button type="button" class="decision-option ${current === option.id ? 'selected' : ''}" data-action="decide" data-key="${escapeHtml(d.key)}" data-value="${escapeHtml(option.id)}" aria-pressed="${current === option.id}">
                  <strong>${escapeHtml(option.label)}</strong>
                  ${option.description ? `<span>${escapeHtml(option.description)}</span>` : ''}
                </button>
              `
            )
            .join('')}
        </div>
        <p class="decision-note">抉择不影响观测值与档案，只决定结局时你站在哪一边；重玩本章可以更改。</p>
      </section>
    `;
  }

  function renderSceneRow(chapter, scene, sceneIndex, scenes) {
    const done = Boolean(scenes[scene.id]);
    const reached =
      done || chapter.scenes.slice(0, sceneIndex).every((item) => Boolean(scenes[item.id]));
    const status = done ? 'done' : reached ? 'current' : 'locked';
    const action = reached
      ? `data-action="open-scene" data-scene="${scene.id}"`
      : `data-action="locked-scene"`;
    const note = done ? '已完成' : reached ? (sceneIndex === 0 ? '开始' : '继续') : '未解锁';

    return `
      <li class="scene-row ${status}">
        <button type="button" class="scene-hit" ${action}>
          <span class="scene-index">${String(sceneIndex + 1).padStart(2, '0')}</span>
          <span class="scene-row-body">
            <strong>${escapeHtml(scene.title)}</strong>
            <span class="scene-place">${escapeHtml(scene.place)}</span>
          </span>
          <span class="scene-note">${note}</span>
        </button>
      </li>
    `;
  }

  function renderChapterSummary(chapter, index, stats, nextChapter, allDone, state) {
    return `
      <section class="summary">
        <p class="eyebrow">${allDone ? '终章' : '章节完成'}</p>
        <h2>${allDone ? '全部纪元已归档' : '本章已归档'}</h2>
        <div class="summary-grid">
          <div><span>场景</span><strong>${stats.completed}/${stats.total}</strong></div>
          <div><span>档案</span><strong>${stats.codex}</strong></div>
          <div><span>本章观测值</span><strong>${stats.points}</strong></div>
          <div><span>首次答对</span><strong>${stats.firstTry}/${stats.total}</strong></div>
        </div>
        ${renderDecision(chapter, state)}
        <div class="hero-actions">
          ${nextChapter ? `<a class="btn btn-primary" href="#/chapter/${nextChapter.id}">进入${escapeHtml(nextChapter.name)}</a>` : ''}
          ${allDone ? `<a class="btn btn-primary" href="#/ending">查看结局</a>` : ''}
          <a class="btn btn-ghost" href="#/">回到时间线</a>
          <a class="btn btn-ghost" href="#/codex">查看图鉴</a>
        </div>
      </section>
    `;
  }

  // ---------- 场景 ----------

  function renderScene(sceneId) {
    const scene = SCENES_BY_ID.get(sceneId);
    if (!scene) return renderNotFound();
    const chapter = CHAPTERS_BY_ID.get(scene.chapterId);
    const chapterIndex = CHAPTERS.indexOf(chapter);
    const state = store.get();

    if (!isChapterUnlocked(chapterIndex, CHAPTERS, state.scenes)) return renderLockedChapter(chapter);

    const reached =
      Boolean(state.scenes[scene.id]) ||
      chapter.scenes.slice(0, scene.index).every((item) => Boolean(state.scenes[item.id]));
    if (!reached) return renderLockedScene(scene);

    const record = state.scenes[scene.id] || null;
    const dots = chapter.scenes
      .map((item, itemIndex) => {
        const done = Boolean(state.scenes[item.id]);
        const active = item.id === scene.id;
        const open = done || chapter.scenes.slice(0, itemIndex).every((prev) => Boolean(state.scenes[prev.id]));
        return `<span class="dot ${done ? 'done' : active ? 'active' : open ? 'open' : ''}" aria-hidden="true"></span>`;
      })
      .join('');

    return `
      <section class="view view-scene">
        <nav class="crumbs">
          <a class="back" href="#/chapter/${chapter.id}">← ${escapeHtml(chapter.shortName)}</a>
          <span class="crumbs-tag">${scene.index + 1} / ${scene.total}</span>
        </nav>

        <div class="dots" aria-label="场景进度">${dots}</div>

        <header class="scene-head">
          <p class="eyebrow">${escapeHtml(scene.place)}</p>
          <h1>${escapeHtml(scene.title)}</h1>
          <p class="scene-time">${escapeHtml(scene.time)}</p>
        </header>

        <article class="story">
          ${scene.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}
        </article>

        ${renderObservations(scene, state.observed[scene.id] || [])}
        ${scene.cutscene ? renderCutsceneInvite(scene) : ''}

        ${record ? renderDoneInteraction(scene, record) : renderInteraction(scene)}
      </section>
    `;
  }

  function renderObservations(scene, observedIds) {
    if (!Array.isArray(scene.observations) || scene.observations.length === 0) return '';
    const seen = new Set(observedIds || []);
    return `
      <section class="observations">
        <p class="observations-title">场景观察 <span>${seen.size}/${scene.observations.length}</span></p>
        <div class="observation-list">
          ${scene.observations
            .map((observation) => {
              const recorded = seen.has(observation.id);
              const open =
                recorded && !collapsedObservations.has(`${scene.id}:${observation.id}`);
              return `
                <div class="observation ${open ? 'open' : ''}">
                  <button type="button" class="observation-toggle" data-action="observe" data-scene="${scene.id}" data-observation="${escapeHtml(observation.id)}" aria-expanded="${open}">
                    <span class="observation-mark">${recorded ? '已观察' : '观察'}</span>
                    <span class="observation-label">${escapeHtml(observation.label)}</span>
                  </button>
                  ${
                    open
                      ? `<div class="observation-body"><p>${escapeHtml(observation.text)}</p>${
                          observation.codex && CODEX_BY_ID.has(observation.codex)
                            ? `<div class="chips"><span class="chips-label">新档案</span>${renderCodexChip(observation.codex)}</div>`
                            : ''
                        }</div>`
                      : ''
                  }
                </div>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  }

  function renderCodexChip(id) {
    const entry = CODEX_BY_ID.get(id);
    if (!entry) return '';
    return `<button type="button" class="chip codex-chip" data-action="codex-open" data-codex="${escapeHtml(id)}">${escapeHtml(entry.title)}</button>`;
  }

  function renderCutsceneInvite(scene) {
    const info = getCutsceneInfo(scene.cutscene);
    if (!info) return '';
    return `
      <section class="cutscene-invite">
        <div class="cutscene-invite-copy">
          <p class="eyebrow">过场动画 · ${escapeHtml(info.title)}</p>
          <p>${escapeHtml(info.blurb)}</p>
        </div>
        <button type="button" class="btn btn-primary" data-action="cutscene" data-cutscene="${escapeHtml(scene.cutscene)}">播放过场</button>
      </section>
    `;
  }

  function renderInteraction(scene) {
    const interaction = scene.interaction;
    const flashHere = flash && flash.sceneId === scene.id ? flash : null;

    if (interaction.type === 'minigame') {
      return `
        <section class="interaction minigame" data-game="${escapeHtml(interaction.game)}">
          <p class="prompt">${escapeHtml(interaction.prompt)}</p>
          <div class="mg-mount" data-minigame="${escapeHtml(scene.id)}"></div>
        </section>
      `;
    }

    let body = '';

    if (interaction.type === 'choice') {
      body = `
        <div class="choice-list" role="group" aria-label="选项">
          ${interaction.options
            .map(
              (option, index) => `
                <button type="button" class="choice ${flashHere && flashHere.option === option.id ? 'wrong' : ''}" data-action="choose" data-option="${option.id}">
                  <span class="choice-key" aria-hidden="true">${String.fromCharCode(65 + index)}</span>
                  <span class="choice-label">${escapeHtml(option.label)}</span>
                </button>
              `
            )
            .join('')}
        </div>
      `;
    } else if (interaction.type === 'ordering') {
      const saved = flashHere && Array.isArray(flashHere.value) ? flashHere.value : null;
      const items = Array.isArray(interaction.items) ? interaction.items.slice() : [];
      if (saved) {
        items.sort((a, b) => {
          const ia = saved.indexOf(a.id);
          const ib = saved.indexOf(b.id);
          return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
        });
      }
      body = `
        <form class="answer-form order-form" data-scene="${scene.id}" autocomplete="off">
          <ol class="order-list">
            ${items
              .map(
                (item) => `
                  <li class="order-item" data-order-id="${escapeHtml(item.id)}">
                    <span class="order-label">${escapeHtml(item.label)}</span>
                    <span class="order-moves">
                      <button type="button" class="btn-mini" data-action="order-up" aria-label="上移：${escapeHtml(item.label)}">↑</button>
                      <button type="button" class="btn-mini" data-action="order-down" aria-label="下移：${escapeHtml(item.label)}">↓</button>
                    </span>
                  </li>
                `
              )
              .join('')}
          </ol>
          <button type="submit" class="btn btn-primary">提交顺序</button>
        </form>
      `;
    } else if (interaction.type === 'multi') {
      const checked = new Set(
        flashHere && Array.isArray(flashHere.value) ? flashHere.value : []
      );
      body = `
        <form class="answer-form multi-form" data-scene="${scene.id}" autocomplete="off">
          <div class="multi-list" role="group" aria-label="选项">
            ${(interaction.options || [])
              .map(
                (option, index) => `
                  <label class="multi-option">
                    <input type="checkbox" name="multi" value="${escapeHtml(option.id)}" ${checked.has(option.id) ? 'checked' : ''}>
                    <span><i aria-hidden="true">${String.fromCharCode(65 + index)}</i>${escapeHtml(option.label)}</span>
                  </label>
                `
              )
              .join('')}
          </div>
          <button type="submit" class="btn btn-primary">提交选择</button>
        </form>
      `;
    } else if (interaction.type === 'match') {
      const chosen = flashHere && flashHere.value && typeof flashHere.value === 'object' ? flashHere.value : {};
      body = `
        <form class="answer-form match-form" data-scene="${scene.id}" autocomplete="off">
          ${(interaction.left || [])
            .map(
              (leftItem) => `
                <label class="match-row">
                  <span class="match-left">${escapeHtml(leftItem.label)}</span>
                  <select data-match-left="${escapeHtml(leftItem.id)}">
                    <option value="">选择配对</option>
                    ${(interaction.right || [])
                      .map(
                        (rightItem) =>
                          `<option value="${escapeHtml(rightItem.id)}" ${chosen[leftItem.id] === rightItem.id ? 'selected' : ''}>${escapeHtml(rightItem.label)}</option>`
                      )
                      .join('')}
                  </select>
                </label>
              `
            )
            .join('')}
          <button type="submit" class="btn btn-primary">提交配对</button>
        </form>
      `;
    } else {
      const value = flashHere && flashHere.value ? flashHere.value : '';
      body = `
        <form class="answer-form" data-scene="${scene.id}" autocomplete="off">
          <label class="sr-only" for="answer-${scene.id}">${escapeHtml(interaction.prompt)}</label>
          <input
            id="answer-${scene.id}"
            name="answer"
            type="text"
            ${interaction.type === 'number' ? 'inputmode="decimal"' : ''}
            value="${escapeHtml(value)}"
            placeholder="${interaction.type === 'number' ? '输入数字' : '写下你的答案'}"
          />
          <button type="submit" class="btn btn-primary">提交</button>
        </form>
      `;
    }

    return `
      <section class="interaction">
        <p class="prompt">${escapeHtml(interaction.prompt)}</p>
        ${body}
        ${
          flashHere
            ? `<div class="feedback error" role="status">${escapeHtml(flashHere.text)}</div>
               <p class="hint"><span aria-hidden="true">提示</span>${escapeHtml(interaction.hint)}</p>`
            : ''
        }
      </section>
    `;
  }

  function renderDoneInteraction(scene, record) {
    const interaction = scene.interaction;

    if (interaction.type === 'minigame') {
      const chapter = CHAPTERS_BY_ID.get(scene.chapterId);
      const nextScene = chapter.scenes[scene.index + 1] || null;
      const nextHref = nextScene ? `#/scene/${nextScene.id}` : `#/chapter/${chapter.id}`;
      const nextLabel = nextScene ? '继续下一场景' : '查看章节结算';
      const chips = scene.codex
        .map((id) => {
          const entry = CODEX_BY_ID.get(id);
          return entry
            ? `<button type="button" class="chip codex-chip" data-action="codex-open" data-codex="${id}">${escapeHtml(entry.title)}</button>`
            : '';
        })
        .join('');

      return `
        <section class="interaction done minigame-done">
          <p class="done-label">已归档 · ${record.firstTry ? '首次即完成' : `${record.attempts} 次尝试`}</p>
          <p class="prompt">${escapeHtml(interaction.prompt)}</p>
          <p class="success">${escapeHtml(interaction.success)}</p>
          ${chips ? `<div class="chips"><span class="chips-label">解锁档案</span>${chips}</div>` : ''}
          <div class="hero-actions">
            <a class="btn btn-primary" href="${nextHref}">${nextLabel}</a>
            <a class="btn btn-ghost" href="#/chapter/${chapter.id}">返回章节</a>
          </div>
        </section>
      `;
    }

    let answerText = '';

    if (interaction.type === 'choice') {
      const option = interaction.options.find((item) => item.id === interaction.answer);
      answerText = option ? option.label : interaction.answer;
    } else if (interaction.type === 'text') {
      answerText = (interaction.answers && interaction.answers[0]) || interaction.answer || '';
    } else if (interaction.type === 'ordering') {
      const items = interaction.items || [];
      answerText = (interaction.answer || [])
        .map((id) => (items.find((item) => item.id === id) || {}).label || id)
        .join(' → ');
    } else if (interaction.type === 'multi') {
      const options = interaction.options || [];
      answerText = (interaction.answers || [])
        .map((id) => (options.find((item) => item.id === id) || {}).label || id)
        .join('、');
    } else if (interaction.type === 'match') {
      const left = interaction.left || [];
      const right = interaction.right || [];
      answerText = Object.entries(interaction.answer || {})
        .map(([leftId, rightId]) => {
          const l = (left.find((item) => item.id === leftId) || {}).label || leftId;
          const r = (right.find((item) => item.id === rightId) || {}).label || rightId;
          return `${l} → ${r}`;
        })
        .join('；');
    } else {
      answerText = String(interaction.answer);
    }

    const chapter = CHAPTERS_BY_ID.get(scene.chapterId);
    const nextScene = chapter.scenes[scene.index + 1] || null;
    const nextHref = nextScene ? `#/scene/${nextScene.id}` : `#/chapter/${chapter.id}`;
    const nextLabel = nextScene ? '继续下一场景' : '查看章节结算';
    const chips = scene.codex
      .map((id) => {
        const entry = CODEX_BY_ID.get(id);
        return entry
          ? `<button type="button" class="chip codex-chip" data-action="codex-open" data-codex="${id}">${escapeHtml(entry.title)}</button>`
          : '';
      })
      .join('');

    return `
      <section class="interaction done">
        <p class="done-label">已归档 · ${record.firstTry ? '首次即答对' : `${record.attempts} 次作答`}</p>
        <p class="prompt">${escapeHtml(interaction.prompt)}</p>
        <p class="answer-reveal"><span>答案</span>${escapeHtml(answerText)}</p>
        <p class="success">${escapeHtml(interaction.success)}</p>
        ${chips ? `<div class="chips"><span class="chips-label">解锁档案</span>${chips}</div>` : ''}
        <div class="hero-actions">
          <a class="btn btn-primary" href="${nextHref}">${nextLabel}</a>
          <a class="btn btn-ghost" href="#/chapter/${chapter.id}">返回章节</a>
        </div>
      </section>
    `;
  }

  // ---------- 图鉴 ----------

  function renderCodex() {
    const state = store.get();
    const scenes = state.scenes;
    const unlocked = unlockedCodexIds(scenes, state.observed);
    const pct = percent(unlocked.size, CODEX.length);
    const entries = CODEX.filter(
      (entry) =>
        (codexFilter === 'all' || entry.category === codexFilter) &&
        (codexEra === 'all' || entry.era === codexEra)
    );
    const eras = CHAPTERS.map((chapter) => ({
      id: chapter.name,
      name: chapter.shortName,
      total: CODEX.filter((entry) => entry.era === chapter.name).length,
      found: CODEX.filter((entry) => entry.era === chapter.name && unlocked.has(entry.id)).length,
    }));

    const tabs = [{ id: 'all', name: '全部' }, ...CODEX_CATEGORIES]
      .map((category) => {
        const isAll = category.id === 'all';
        const total = isAll ? CODEX.length : CODEX_COUNTS[category.id];
        const found = isAll
          ? unlocked.size
          : CODEX.filter((entry) => entry.category === category.id && unlocked.has(entry.id)).length;
        return `
          <button type="button" class="tab ${codexFilter === category.id ? 'active' : ''}" data-action="codex-filter" data-category="${category.id}">
            ${escapeHtml(category.name)} <em>${found}/${total}</em>
          </button>
        `;
      })
      .join('');

    return `
      <section class="view view-codex">
        <nav class="crumbs">
          <a class="back" href="#/">← 时间线</a>
          <span class="crumbs-tag">档案馆</span>
        </nav>

        <header class="codex-hero">
          <p class="eyebrow">图鉴收集</p>
          <h1>纪元档案馆</h1>
          <p class="chapter-intro">完成场景会解锁对应的档案。未解锁的条目只显示编号与分类，正文需要在故事里找到。</p>
          <div class="bar bar-wide" aria-hidden="true"><i style="width:${pct}%"></i></div>
          <p class="chapter-progress">已收集 ${unlocked.size}/${CODEX.length} 条 · ${pct}%</p>
        </header>

        <div class="codex-tabs" role="tablist">${tabs}</div>
        <div class="codex-era-tabs" role="tablist" aria-label="纪元筛选">
          <button type="button" class="tab era-tab ${codexEra === 'all' ? 'active' : ''}" data-action="codex-era" data-era="all">全部纪元 <em>${unlocked.size}/${CODEX.length}</em></button>
          ${eras
            .map(
              (era) => `
                <button type="button" class="tab era-tab ${codexEra === era.id ? 'active' : ''}" data-action="codex-era" data-era="${escapeHtml(era.id)}">
                  ${escapeHtml(era.name)} <em>${era.found}/${era.total}</em>
                </button>
              `
            )
            .join('')}
        </div>

        <div class="codex-grid">
          ${entries
            .map((entry) => {
              const found = unlocked.has(entry.id);
              return `
                <button type="button" class="codex-card ${found ? 'unlocked' : 'locked'}" data-action="${found ? 'codex-open' : 'codex-locked'}" data-codex="${entry.id}">
                  <span class="codex-cat">${escapeHtml(CATEGORY_NAME.get(entry.category) || '')}${entry.era ? ` · ${escapeHtml(entry.era)}` : ''}</span>
                  <strong class="codex-title">${found ? escapeHtml(entry.title) : '？？？'}</strong>
                  <span class="codex-summary">${found ? escapeHtml(entry.summary) : '完成场景或观察场景细节后解锁'}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </section>
    `;
  }

  function renderCodexOverlay() {
    const entry = CODEX_BY_ID.get(codexDetail);
    if (!entry) return '';
    const source = CODEX_SOURCE.get(entry.id);
    const state = store.get();
    const unlocked = unlockedCodexIds(state.scenes, state.observed);
    const related = (entry.related || [])
      .map((id) => CODEX_BY_ID.get(id))
      .filter(Boolean);
    const relatedHtml = related.length
      ? `<div class="chips related-chips"><span class="chips-label">关联档案</span>${related
          .map((item) =>
            unlocked.has(item.id)
              ? `<button type="button" class="chip codex-chip" data-action="codex-open" data-codex="${escapeHtml(item.id)}">${escapeHtml(item.title)}</button>`
              : `<button type="button" class="chip codex-chip locked" data-action="codex-locked" data-codex="${escapeHtml(item.id)}">？？？</button>`
          )
          .join('')}</div>`
      : '';

    return `
      <div class="overlay" data-action="codex-close">
        <article class="dialog" data-action="dialog-stop" role="dialog" aria-modal="true" aria-labelledby="codex-title">
          <p class="dialog-meta">${escapeHtml(CATEGORY_NAME.get(entry.category) || '')}${entry.era ? ` · ${escapeHtml(entry.era)}` : ''}${source ? ` · ${escapeHtml(source.chapterName)}` : ''}</p>
          <h2 id="codex-title">${escapeHtml(entry.title)}</h2>
          <p class="dialog-summary">${escapeHtml(entry.summary)}</p>
          <p class="dialog-body">${escapeHtml(entry.detail)}</p>
          ${relatedHtml}
          <div class="hero-actions">
            ${source ? `<a class="btn btn-ghost" href="#/scene/${source.sceneId}" data-action="codex-close">前往来源场景</a>` : ''}
            <button type="button" class="btn btn-primary" data-action="codex-close">关闭</button>
          </div>
        </article>
      </div>
    `;
  }

  // ---------- 成就 ----------

  function renderAchievements() {
    const snap = achievementSnapshot(store.get());
    const pct = percent(snap.count, snap.total);
    return `
      <section class="view view-achievements">
        <nav class="crumbs">
          <a class="back" href="#/">← 时间线</a>
          <span class="crumbs-tag">成就</span>
        </nav>

        <header class="codex-hero">
          <p class="eyebrow">长期目标</p>
          <h1>纪元成就</h1>
          <p class="chapter-intro">成就由章节进度、图鉴收集、解谜、场景观察、过场与结局自动点亮，不需要额外领取。</p>
          <div class="bar bar-wide" aria-hidden="true"><i style="width:${pct}%"></i></div>
          <p class="chapter-progress">已解锁 ${snap.count}/${snap.total} 个成就 · ${pct}%</p>
        </header>

        ${ACHIEVEMENT_CATEGORIES.map((category) => {
          const list = snap.list.filter((item) => item.category === category.id);
          const done = list.filter((item) => item.unlocked).length;
          return `
            <section class="achievement-group">
              <h2>${escapeHtml(category.name)} <em>${done}/${list.length}</em></h2>
              <div class="achievement-grid">
                ${list
                  .map(
                    (item) => `
                      <article class="achievement ${item.unlocked ? 'unlocked' : 'locked'}">
                        <span class="achievement-tag">${item.unlocked ? '已解锁' : '未解锁'}</span>
                        <strong>${escapeHtml(item.title)}</strong>
                        <p>${escapeHtml(item.description)}</p>
                      </article>
                    `
                  )
                  .join('')}
              </div>
            </section>
          `;
        }).join('')}
      </section>
    `;
  }

  // ---------- 结局 ----------

  function renderEnding() {
    const state = store.get();
    const allDone = CHAPTERS.every((chapter) => isChapterComplete(chapter, state.scenes));
    if (!allDone) {
      return `
        <section class="view view-empty">
          <p class="eyebrow">尚未抵达</p>
          <h1>结局还没有成形</h1>
          <p class="chapter-intro">完成全部 8 章后，你一路做出的纪元抉择会在这里汇成结局。</p>
          <a class="btn btn-primary" href="#/">回到时间线</a>
        </section>
      `;
    }

    const ending = resolveEnding(state.flags);
    const seen = state.endingsSeen.includes(ending.id)
      ? state.endingsSeen
      : [...state.endingsSeen, ending.id].slice(0, 8);
    if (seen.length !== state.endingsSeen.length) {
      store.update((prev) => ({ ...prev, endingsSeen: seen }));
    }

    return `
      <section class="view view-ending ending-${escapeHtml(ending.id)}">
        <nav class="crumbs">
          <a class="back" href="#/">← 时间线</a>
          <span class="crumbs-tag">纪元结局</span>
        </nav>
        <header class="ending-hero">
          <p class="eyebrow">${escapeHtml(ending.eyebrow || '结局')}</p>
          <h1>${escapeHtml(ending.title)}</h1>
          <p class="ending-sub">${escapeHtml(ending.subtitle)}</p>
        </header>
        <article class="ending-body">
          ${ending.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}
        </article>
        <section class="ending-meta">
          <p>你已见证 ${seen.length}/${ENDINGS.length} 个结局。重玩威慑、广播与银河三章并更改纪元抉择，可以看到其他结局。</p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#/">回到时间线</a>
            <a class="btn btn-ghost" href="#/achievements">查看成就</a>
          </div>
        </section>
      </section>
    `;
  }

  // ---------- 关于 ----------

  function renderAbout() {
    return `
      <section class="view view-about">
        <nav class="crumbs">
          <a class="back" href="#/">← 时间线</a>
          <span class="crumbs-tag">关于</span>
        </nav>

        <header class="chapter-hero">
          <p class="eyebrow">关于本作</p>
          <h1>三体 · 纪元回响</h1>
          <p class="chapter-intro">一款以《三体》三部曲纪元为背景的叙事探索小游戏。8 章 50 个场景、六类交互、120 条档案与 8 段过场，你在时间线里重访关键节点，收集档案并见证不同结局。</p>
        </header>

        <section class="about-block">
          <h2>怎么玩</h2>
          <ul>
            <li>从序章开始，按顺序解锁八个章节；每章由 5–9 个场景组成，共 50 个场景。</li>
            <li>每个场景有一次交互：单选、文本填空、数值输入、排序、多选或配对。答错会给出提示，可以继续重试。</li>
            <li>每场景有 2–3 个可点击的「场景观察」，补充叙事并可能解锁隐藏档案。</li>
            <li>首次完成场景得 100 观测值，首次即答对额外 +50；重玩可以回顾剧情，但不会重复计分。</li>
            <li>完成场景或观察场景细节会解锁档案（共 120 条），可在图鉴里按分类与纪元筛选查看，并查看关联档案。</li>
            <li>章节末尾的纪元抉择决定三种结局之一；成就页会记录章节、收集、解谜、观察、过场与结局进度。</li>
          </ul>
        </section>

        <section class="about-block">
          <h2>内容与来源</h2>
          <p>本作是非官方同人作品，基于刘慈欣《三体》三部曲，仅供个人学习与娱乐，不作商业用途。场景叙事为原创概述与改写，不使用原著长段落，也不包含影视或插画素材。</p>
        </section>

        <section class="about-block">
          <h2>数据与隐私</h2>
          <p>全部进度只保存在本机浏览器的 localStorage（键名 <code>three-body-explorer.v1</code>）。应用不包含账号、云同步、统计或任何第三方网络请求；清除浏览器数据会同时清除进度。</p>
        </section>

        <section class="about-block">
          <h2>版本</h2>
          <p>2.0.0 · 原生 JS + Vite 单文件构建 · 离线可玩</p>
        </section>

        <section class="about-block danger-zone">
          <h2>清除进度</h2>
          <p>清除后，观测值、章节进度与已解锁档案都会回到初始状态，且无法恢复。</p>
          <button type="button" class="btn btn-danger" data-action="clear-open">清除全部进度</button>
        </section>
      </section>
    `;
  }

  function renderClearOverlay() {
    return `
      <div class="overlay" data-action="clear-cancel">
        <article class="dialog" data-action="dialog-stop" role="dialog" aria-modal="true" aria-labelledby="clear-title">
          <p class="dialog-meta">不可撤销</p>
          <h2 id="clear-title">清除全部进度？</h2>
          <p class="dialog-body">观测值、章节进度与档案收集都会被清空。此操作不能恢复。</p>
          <div class="hero-actions">
            <button type="button" class="btn btn-danger" data-action="clear-confirm">确认清除</button>
            <button type="button" class="btn btn-ghost" data-action="clear-cancel">取消</button>
          </div>
        </article>
      </div>
    `;
  }

  // ---------- 兜底视图 ----------

  function renderNotFound() {
    return `
      <section class="view view-empty">
        <p class="eyebrow">信号丢失</p>
        <h1>没有找到这个页面</h1>
        <p class="chapter-intro">时间线里可能没有这个条目。</p>
        <a class="btn btn-primary" href="#/">回到时间线</a>
      </section>
    `;
  }

  function renderLockedChapter(chapter) {
    return `
      <section class="view view-empty">
        <p class="eyebrow">未解锁</p>
        <h1>${escapeHtml(chapter ? chapter.name : '该章节')}</h1>
        <p class="chapter-intro">先完成上一章的全部场景，时间线才会打开这一页。</p>
        <a class="btn btn-primary" href="#/">回到时间线</a>
      </section>
    `;
  }

  function renderLockedScene(scene) {
    return `
      <section class="view view-empty">
        <p class="eyebrow">未解锁</p>
        <h1>${escapeHtml(scene.title)}</h1>
        <p class="chapter-intro">先完成本章前一个场景，再回到这里。</p>
        <a class="btn btn-primary" href="#/chapter/${scene.chapterId}">返回章节</a>
      </section>
    `;
  }

  // ---------- 交互 ----------

  function openChapter(chapterId) {
    const chapter = CHAPTERS_BY_ID.get(chapterId);
    if (!chapter) return;
    const index = CHAPTERS.indexOf(chapter);
    if (!isChapterUnlocked(index, CHAPTERS, store.get().scenes)) {
      toast('该章节尚未解锁');
      return;
    }
    go(`#/chapter/${chapter.id}`);
  }

  function openScene(sceneId) {
    const scene = SCENES_BY_ID.get(sceneId);
    if (!scene) return;
    const chapter = CHAPTERS_BY_ID.get(scene.chapterId);
    const index = CHAPTERS.indexOf(chapter);
    const scenes = store.get().scenes;
    if (!isChapterUnlocked(index, CHAPTERS, scenes)) {
      toast('该章节尚未解锁');
      return;
    }
    const reached =
      Boolean(scenes[scene.id]) ||
      chapter.scenes.slice(0, scene.index).every((item) => Boolean(scenes[item.id]));
    if (!reached) {
      toast('先完成前一个场景');
      return;
    }
    go(`#/scene/${scene.id}`);
  }

  function completeScene(scene) {
    const state = store.get();
    const previousAttempts = state.drafts[scene.id] || 0;
    const attempts = previousAttempts + 1;
    const firstTry = previousAttempts === 0;

    store.update((prev) => {
      const scenes = {
        ...prev.scenes,
        [scene.id]: {
          attempts,
          firstTry,
          completedAt: new Date().toISOString(),
        },
      };
      const drafts = { ...prev.drafts };
      delete drafts[scene.id];
      return { ...prev, scenes, drafts, lastSceneId: scene.id };
    });

    flash = null;
    render();
  }

  function recordFailure(scene) {
    store.update((prev) => ({
      ...prev,
      drafts: {
        ...prev.drafts,
        [scene.id]: (prev.drafts[scene.id] || 0) + 1,
      },
      lastSceneId: scene.id,
    }));
  }

  function failAttempt(scene, message, extra = {}) {
    const previousAttempts = store.get().drafts[scene.id] || 0;
    const attempts = previousAttempts + 1;

    store.update((prev) => ({
      ...prev,
      drafts: { ...prev.drafts, [scene.id]: attempts },
      lastSceneId: scene.id,
    }));

    flash = {
      sceneId: scene.id,
      type: 'error',
      text: message,
      option: extra.option || null,
      value: extra.value || '',
    };
    render();

    window.requestAnimationFrame(() => {
      const input = document.querySelector('.answer-form input');
      if (input) input.focus();
    });
  }

  function currentScene() {
    const route = parseRoute();
    if (route.name !== 'scene') return null;
    return SCENES_BY_ID.get(route.id) || null;
  }

  function onClick(event) {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;

    switch (action) {
      case 'dialog-stop':
        return;
      case 'open-chapter':
        openChapter(target.dataset.chapter);
        break;
      case 'open-scene':
        openScene(target.dataset.scene);
        break;
      case 'locked-chapter':
        toast('完成上一章后解锁');
        break;
      case 'locked-scene':
        toast('先完成前一个场景');
        break;
      case 'observe': {
        const scene = SCENES_BY_ID.get(target.dataset.scene);
        const observationId = target.dataset.observation;
        if (!scene || !Array.isArray(scene.observations)) break;
        if (!scene.observations.some((item) => item.id === observationId)) break;
        const key = `${scene.id}:${observationId}`;
        const recorded = (store.get().observed[scene.id] || []).includes(observationId);
        if (recorded) {
          if (collapsedObservations.has(key)) collapsedObservations.delete(key);
          else collapsedObservations.add(key);
          render();
          break;
        }
        collapsedObservations.delete(key);
        store.update((prev) => {
          const list = prev.observed[scene.id] || [];
          if (list.includes(observationId)) return prev;
          return {
            ...prev,
            observed: { ...prev.observed, [scene.id]: [...list, observationId] },
          };
        });
        render();
        break;
      }
      case 'order-up':
      case 'order-down': {
        const item = target.closest('.order-item');
        if (!item) break;
        const list = item.parentElement;
        if (action === 'order-up' && item.previousElementSibling) {
          list.insertBefore(item, item.previousElementSibling);
        } else if (action === 'order-down' && item.nextElementSibling) {
          list.insertBefore(item.nextElementSibling, item);
        }
        break;
      }
      case 'decide': {
        const key = target.dataset.key;
        const value = target.dataset.value;
        if (!key || !value) break;
        store.update((prev) => ({ ...prev, flags: { ...prev.flags, [key]: value } }));
        render();
        break;
      }
      case 'codex-era':
        codexEra = target.dataset.era || 'all';
        render();
        break;
      case 'resume': {
        const next = resumeTarget(CHAPTERS, store.get().scenes);
        if (next) openScene(next.scene.id);
        else toast('全部章节已完成');
        break;
      }
      case 'choose': {
        const scene = currentScene();
        if (!scene || store.get().scenes[scene.id]) break;
        const optionId = target.dataset.option;
        if (checkAnswer(scene.interaction, optionId)) {
          completeScene(scene);
        } else {
          const option = (scene.interaction.options || []).find((item) => item.id === optionId);
          failAttempt(scene, (option && option.feedback) || '这个判断不对，再试一次。', {
            option: optionId,
          });
        }
        break;
      }
      case 'cutscene': {
        if (cutscene) break;
        const cutsceneId = target.dataset.cutscene;
        if (!getCutsceneInfo(cutsceneId)) break;
        if (minigameView) minigameView.detach();
        cutscene = openCutscene(cutsceneId, {
          onClose: () => {
            cutscene = null;
            resumeMinigameAfterOverlay();
          },
        });
        break;
      }
      case 'codex-filter':
        codexFilter = target.dataset.category || 'all';
        render();
        break;
      case 'codex-open':
        codexDetail = target.dataset.codex || null;
        render();
        break;
      case 'codex-locked':
        toast('尚未解锁：先完成对应场景');
        break;
      case 'codex-close':
        codexDetail = null;
        render();
        break;
      case 'clear-open':
        confirmClear = true;
        render();
        break;
      case 'clear-cancel':
        confirmClear = false;
        render();
        break;
      case 'clear-confirm':
        store.reset();
        codexFilter = 'all';
        codexEra = 'all';
        codexDetail = null;
        confirmClear = false;
        flash = null;
        collapsedObservations.clear();
        go('#/');
        toast('进度已清除');
        render();
        break;
      default:
        break;
    }
  }

  function onSubmit(event) {
    const form = event.target.closest('form[data-scene]');
    if (!form) return;
    event.preventDefault();

    const scene = SCENES_BY_ID.get(form.dataset.scene);
    if (!scene || store.get().scenes[scene.id]) return;
    const interaction = scene.interaction;
    let value;

    if (interaction.type === 'ordering') {
      value = [...form.querySelectorAll('[data-order-id]')].map((item) => item.dataset.orderId);
    } else if (interaction.type === 'multi') {
      value = [...form.querySelectorAll('input[name="multi"]:checked')].map((input) => input.value);
      if (value.length === 0) {
        failAttempt(scene, '至少选择一项。', { value: [] });
        return;
      }
    } else if (interaction.type === 'match') {
      value = {};
      for (const select of form.querySelectorAll('select[data-match-left]')) {
        value[select.dataset.matchLeft] = select.value;
      }
      if (Object.values(value).some((entry) => !entry)) {
        failAttempt(scene, '请为每一项选择配对。', { value });
        return;
      }
    } else {
      const input = form.querySelector('input');
      value = input ? input.value : '';
      if (!String(value).trim()) {
        failAttempt(scene, '先写下你的答案。', { value });
        return;
      }
    }

    if (checkAnswer(interaction, value)) {
      completeScene(scene);
      return;
    }

    const wrongMessages = {
      ordering: '顺序还不正确，再调整一下。',
      multi: '选择的组合还不正确，再试一次。',
      match: '配对还不正确，再试一次。',
    };
    failAttempt(scene, wrongMessages[interaction.type] || '答案还不正确，再试一次。', { value });
  }

  return { mount, render, toast };
}
