/**
 * 过场播放器：覆盖层、Canvas、HUD、字幕、进度、控制与生命周期。
 * 场景模块只需实现 draw(t) / hud(t) / tags(t) / reset() / resize()。
 */

import { clamp, prefersReducedMotion } from './shared.js';

export function playCutscene(createScene, options = {}) {
  const reduceMotion = options.reducedMotion ?? prefersReducedMotion();
  const previousFocus = typeof document !== 'undefined' ? document.activeElement : null;

  const overlay = document.createElement('div');
  overlay.className = 'cutscene';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `${options.label || '过场动画'}`);
  overlay.innerHTML = `
    <canvas class="cutscene-canvas" aria-hidden="true"></canvas>
    <div class="cutscene-vignette" aria-hidden="true"></div>
    <div class="cutscene-hud">
      <header class="cutscene-top">
        <div class="cutscene-title">
          <p data-kicker></p>
          <h2 data-title>过场</h2>
        </div>
        <div class="cutscene-count" data-count></div>
      </header>
      <div class="cutscene-tags" aria-hidden="true"></div>
      <footer class="cutscene-bottom">
        <p class="cutscene-caption" data-caption aria-live="polite"></p>
        <div class="cutscene-bar" aria-hidden="true"><i data-progress></i></div>
        <div class="cutscene-controls">
          <button type="button" data-cutscene="toggle">暂停</button>
          <button type="button" data-cutscene="restart">重播</button>
          <button type="button" data-cutscene="skip">跳过</button>
          <button type="button" data-cutscene="close">关闭</button>
        </div>
      </footer>
    </div>
  `;
  document.body.appendChild(overlay);
  document.body.classList.add('cutscene-open');

  const canvas = overlay.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const titleEl = overlay.querySelector('[data-title]');
  const kickerEl = overlay.querySelector('[data-kicker]');
  const countEl = overlay.querySelector('[data-count]');
  const captionEl = overlay.querySelector('[data-caption]');
  const progressEl = overlay.querySelector('[data-progress]');
  const toggleEl = overlay.querySelector('[data-cutscene="toggle"]');
  const tagLayer = overlay.querySelector('.cutscene-tags');

  if (!ctx) {
    overlay.remove();
    document.body.classList.remove('cutscene-open');
    if (options.onClose) options.onClose();
    return { close() {} };
  }

  const size = { w: 0, h: 0, dpr: 1 };
  const scene = createScene({ ctx, size });
  const duration = Math.max(4, Number(scene.duration) || 20);
  const captions = Array.isArray(scene.captions) ? scene.captions : [];

  titleEl.textContent = scene.title || '';
  kickerEl.textContent = scene.kicker || '';
  overlay.setAttribute('aria-label', `${scene.title || '过场动画'}过场动画`);

  const tagEls = [];
  function ensureTags(count) {
    while (tagEls.length < count) {
      const el = document.createElement('span');
      el.className = 'cutscene-tag';
      tagLayer.appendChild(el);
      tagEls.push(el);
    }
  }

  let closed = false;
  let clock = 0;
  let playing = false;
  let raf = 0;
  let lastTs = 0;
  let lastHud = '';
  let captionIndex = -1;
  let captionTimer = 0;
  let resumeOnVisible = false;

  // ---------- 尺寸 ----------

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    size.w = Math.max(320, Math.round(rect.width));
    size.h = Math.max(240, Math.round(rect.height));
    size.dpr = dpr;
    canvas.width = Math.round(size.w * dpr);
    canvas.height = Math.round(size.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (scene.resize) scene.resize();
    if (!playing) drawFrame(clock);
  }

  // ---------- 字幕与 HUD ----------

  function setCaption(index) {
    if (index === captionIndex) return;
    captionIndex = index;
    clearTimeout(captionTimer);
    captionEl.classList.remove('show');
    if (index < 0) {
      captionEl.textContent = '';
      return;
    }
    captionTimer = setTimeout(() => {
      if (closed) return;
      captionEl.textContent = captions[index].text;
      captionEl.classList.add('show');
    }, 200);
  }

  function updateCaption(t) {
    let index = -1;
    for (let i = captions.length - 1; i >= 0; i -= 1) {
      if (t >= captions[i].at) {
        index = i;
        break;
      }
    }
    setCaption(index);
  }

  function updateHud(t) {
    const text = scene.hud ? scene.hud(t) : '';
    if (text === lastHud) return;
    lastHud = text;
    countEl.textContent = text;
    countEl.style.visibility = text ? 'visible' : 'hidden';
  }

  function updateTags(t) {
    const tags = scene.tags ? scene.tags(t) : [];
    ensureTags(tags.length);
    for (let i = 0; i < tagEls.length; i += 1) {
      const el = tagEls[i];
      const tag = tags[i];
      const onScreen =
        tag &&
        tag.visible !== false &&
        tag.x > 8 &&
        tag.x < size.w - 8 &&
        tag.y > 24 &&
        tag.y < size.h - 24;
      if (!onScreen) {
        el.classList.remove('show');
        continue;
      }
      if (el.textContent !== tag.text) el.textContent = tag.text;
      // 按标签实际宽度收缩位置，长标签在窄屏上也不会被切掉
      const halfWidth = Math.min(el.offsetWidth / 2, size.w / 2 - 10);
      const x = clamp(tag.x, halfWidth + 8, size.w - halfWidth - 8);
      const y = clamp(tag.y, 36, size.h - 36);
      el.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0) translate(-50%, -50%)`;
      el.classList.add('show');
    }
  }

  function drawFrame(t) {
    scene.draw(t);
    updateCaption(t);
    updateHud(t);
    updateTags(t);
    progressEl.style.transform = `scaleX(${clamp(t / duration, 0, 1)})`;
  }

  // ---------- 播放控制 ----------

  function updateToggle() {
    if (clock >= duration) toggleEl.textContent = '重播';
    else toggleEl.textContent = playing ? '暂停' : '播放';
  }

  function loop(ts) {
    raf = 0;
    if (closed || !playing) return;
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    clock = Math.min(duration, clock + dt);
    drawFrame(clock);
    if (clock >= duration) {
      playing = false;
      updateToggle();
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function resetScene() {
    if (scene.reset) scene.reset();
    lastHud = '';
    countEl.textContent = '';
    captionIndex = -1;
    clearTimeout(captionTimer);
    captionEl.textContent = '';
    captionEl.classList.remove('show');
  }

  function play() {
    if (closed) return;
    if (clock >= duration) {
      clock = 0;
      resetScene();
    }
    playing = true;
    lastTs = 0;
    updateToggle();
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function pause() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    updateToggle();
    drawFrame(clock);
  }

  function restart() {
    clock = 0;
    resetScene();
    play();
  }

  function skip() {
    clock = clamp(scene.skipTo ?? duration - 4.4, 0, duration);
    if (playing) lastTs = 0;
    else drawFrame(clock);
    updateToggle();
  }

  function toggle() {
    if (playing) pause();
    else play();
  }

  // ---------- 事件 ----------

  function onKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if ((event.key === ' ' || event.code === 'Space') && event.target === document.body) {
      event.preventDefault();
      toggle();
    }
  }

  function onVisibility() {
    if (document.visibilityState === 'hidden') {
      if (playing) {
        resumeOnVisible = true;
        pause();
      }
    } else if (resumeOnVisible) {
      resumeOnVisible = false;
      play();
    }
  }

  function close() {
    if (closed) return;
    closed = true;
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(captionTimer);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', resize);
    overlay.remove();
    document.body.classList.remove('cutscene-open');
    if (previousFocus && typeof previousFocus.focus === 'function') {
      try {
        previousFocus.focus({ preventScroll: true });
      } catch (error) {
        try {
          previousFocus.focus();
        } catch (ignored) {
          // 焦点元素已从文档移除时静默忽略
        }
      }
    }
    if (options.onClose) options.onClose();
  }

  overlay.addEventListener('click', (event) => {
    const button = event.target.closest('[data-cutscene]');
    if (!button) return;
    const action = button.dataset.cutscene;
    if (action === 'toggle') toggle();
    else if (action === 'restart') restart();
    else if (action === 'skip') skip();
    else if (action === 'close') close();
  });

  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', resize);

  // ---------- 启动 ----------

  resize();
  updateToggle();
  if (reduceMotion) {
    clock = clamp(scene.posterTime ?? duration * 0.34, 0, duration);
    drawFrame(clock);
    updateToggle();
  } else {
    play();
  }
  toggleEl.focus({ preventScroll: true });

  return { close };
}
