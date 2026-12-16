/**
 * 小游戏 Canvas 2D 渲染层：只读取引擎 view() 数据并绘制，
 * 不改变任何判定状态。逻辑坐标固定为 640×360。
 */

import { MG_WIDTH as W, MG_HEIGHT as H } from './logic.js';

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
const MONO = "'Cascadia Code', Consolas, 'Courier New', monospace";

const COLORS = {
  bg: '#050a14',
  bg2: '#0a1528',
  panel: 'rgba(13, 24, 44, 0.86)',
  panelStrong: 'rgba(17, 31, 56, 0.96)',
  line: 'rgba(120, 180, 255, 0.18)',
  lineStrong: 'rgba(120, 180, 255, 0.36)',
  text: '#e8eef9',
  muted: '#97a9c2',
  dim: '#64748b',
  cyan: '#5fd4ff',
  cyan2: '#2ea8d8',
  amber: '#ffb347',
  amber2: '#ff7a18',
  red: '#ff6b5e',
  green: '#6ee7b7',
  purple: '#a78bfa'
};

const GAME_TITLES = {
  tune: '调频锁定',
  wires: '纳米丝切割',
  aim: '光粒瞄准',
  locate: '星图定位',
  steer: '机动穿越',
  ledger: '质量清点'
};

const STARS = Array.from({ length: 54 }, (_, index) => {
  const a = Math.sin(index * 12.9898 + 4.1414) * 43758.5453;
  const b = Math.sin(index * 78.233 + 1.337) * 24634.6345;
  return {
    x: Math.abs(a - Math.floor(a)) * W,
    y: Math.abs(b - Math.floor(b)) * H,
    r: 0.6 + (index % 4) * 0.35,
    p: index * 0.73
  };
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, w, h, r, fill, stroke, lineWidth = 1) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function text(ctx, value, x, y, options = {}) {
  const {
    size = 14,
    color = COLORS.text,
    align = 'left',
    baseline = 'alphabetic',
    weight = 500,
    mono = false,
    alpha = 1
  } = options;
  ctx.save();
  ctx['global' + 'Alpha'] *= alpha;
  ctx.font = `${weight} ${size}px ${mono ? MONO : FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillStyle = color;
  ctx.fillText(String(value), x, y);
  ctx.restore();
}

function wrapLines(ctx, value, maxWidth, size) {
  ctx.save();
  ctx.font = `600 ${size}px ${FONT}`;
  const chars = Array.from(String(value));
  const lines = [];
  let line = '';
  for (const ch of chars) {
    const candidate = line + ch;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = ch;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

function drawBackdrop(ctx, time, reducedMotion, accent = COLORS.cyan) {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#060c18');
  gradient.addColorStop(0.55, '#081426');
  gradient.addColorStop(1, '#040810');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.5, H * 0.2, 10, W * 0.5, H * 0.2, W * 0.65);
  glow.addColorStop(0, hexAlpha(accent, 0.1));
  glow.addColorStop(1, hexAlpha(accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  for (const star of STARS) {
    const twinkle = reducedMotion ? 0.55 : 0.35 + 0.35 * Math.sin(time * 1.3 + star.p);
    ctx['global' + 'Alpha'] = twinkle;
    ctx.fillStyle = star.p % 3 < 1 ? COLORS.cyan : '#dbeafe';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx['global' + 'Alpha'] = 1;
}

function hexAlpha(hex, alpha) {
  const clean = hex.replace('#', '');
  const value = clean.length === 3 ? clean.split('').map((ch) => ch + ch).join('') : clean;
  const num = parseInt(value, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawHeader(ctx, game, view, time) {
  fillRoundRect(ctx, 16, 12, 152, 28, 14, 'rgba(10, 22, 42, 0.82)', COLORS.line);
  text(ctx, GAME_TITLES[game.kind] || '现场操作', 30, 31, { size: 13, color: COLORS.cyan, weight: 600 });

  if (view.status === 'won') {
    const pulse = 0.8 + 0.2 * Math.sin(time * 4);
    fillRoundRect(ctx, W - 106, 12, 90, 28, 14, hexAlpha(COLORS.green, 0.16), hexAlpha(COLORS.green, 0.4 + pulse * 0.3));
    text(ctx, '成功', W - 61, 31, { size: 13, color: COLORS.green, align: 'center', weight: 700 });
  } else if (view.status === 'failed') {
    fillRoundRect(ctx, W - 106, 12, 90, 28, 14, hexAlpha(COLORS.red, 0.16), hexAlpha(COLORS.red, 0.6));
    text(ctx, '失败', W - 61, 31, { size: 13, color: COLORS.red, align: 'center', weight: 700 });
  }
}

function drawTimer(ctx, timeLeft, windowSec, color = COLORS.cyan) {
  const width = 142;
  const x = W - 16 - width;
  const y = 50;
  const ratio = windowSec > 0 ? clamp(timeLeft / windowSec, 0, 1) : 0;
  fillRoundRect(ctx, x, y, width, 8, 4, 'rgba(120, 180, 255, 0.14)');
  fillRoundRect(ctx, x, y, Math.max(2, width * ratio), 8, 4, ratio < 0.25 ? COLORS.red : color);
  text(ctx, `${Math.ceil(timeLeft)}s`, x + width, y + 26, {
    size: 11,
    color: ratio < 0.25 ? COLORS.red : COLORS.muted,
    align: 'right',
    mono: true
  });
  text(ctx, '剩余窗口', x, y + 26, { size: 11, color: COLORS.dim });
}

function drawHint(ctx, message, options = {}) {
  if (!message) return;
  const { color = COLORS.muted, y = H - 20 } = options;
  text(ctx, message, W / 2, y, { size: 11.5, color, align: 'center' });
}

function drawStatusRibbon(ctx, view, time, reducedMotion) {
  if (view.status === 'playing') return;
  const won = view.status === 'won';
  const color = won ? COLORS.green : COLORS.red;
  const pulse = reducedMotion ? 1 : 0.75 + 0.25 * Math.sin(time * 5);
  ctx.save();
  ctx['global' + 'Alpha'] = 0.16 * pulse;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ---------------- tune ----------------

function drawTune(ctx, game, view, time, reducedMotion) {
  drawBackdrop(ctx, time, reducedMotion, COLORS.cyan);
  drawStatusRibbon(ctx, view, time, reducedMotion);
  drawHeader(ctx, game, view, time);
  drawHint(ctx, '拖动旋钮，让信号与目标波形重合并保持锁定', { y: 52 });

  // 波形面板
  fillRoundRect(ctx, 48, 64, 544, 48, 12, 'rgba(7, 15, 30, 0.72)', COLORS.line);
  ctx.save();
  roundRectPath(ctx, 48, 64, 544, 48, 12);
  ctx.clip();
  const freqError = view.freq - view.targetFreq;
  const phaseError = (view.phase - view.targetPhase) / 100;
  const baseY = 89;
  const drawWave = (offset, amplitude, color, lineWidth) => {
    ctx.beginPath();
    for (let x = 48; x <= 592; x += 2) {
      const t = (x - 48) / 544;
      const y =
        baseY +
        Math.sin(t * Math.PI * 7 + offset) * amplitude * (0.75 + 0.25 * Math.cos(time * 2 + t * 4));
      if (x === 48) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  };
  drawWave(0, 13, 'rgba(95, 212, 255, 0.25)', 2);
  const waveOffset = phaseError * Math.PI * 3;
  const waveAmp = clamp(13 - Math.abs(freqError) * 0.16, 4, 13);
  drawWave(waveOffset, waveAmp, view.freqOk && view.phaseOk ? COLORS.green : COLORS.cyan, 2.2);
  ctx.restore();
  text(ctx, '接收波形', 58, 78, { size: 10, color: COLORS.dim });
  text(ctx, '目标波形', 584, 78, { size: 10, color: COLORS.dim, align: 'right' });

  const drawParam = (options) => {
    const { label, value, ok, y, handleX, windowRect } = options;
    const color = ok ? COLORS.green : COLORS.cyan;
    text(ctx, `${label}  ${value.toFixed(1)}`, view.trackLeft, y - 22, {
      size: 12.5,
      color: COLORS.text,
      weight: 600
    });
    text(ctx, ok ? '已对准' : '调整中', view.trackLeft + view.trackWidth, y - 22, {
      size: 11,
      color: ok ? COLORS.green : COLORS.muted,
      align: 'right'
    });
    fillRoundRect(ctx, view.trackLeft, y - 4, view.trackWidth, 8, 4, 'rgba(120, 180, 255, 0.14)');
    fillRoundRect(
      ctx,
      windowRect.x1,
      y - 11,
      Math.max(6, windowRect.x2 - windowRect.x1),
      22,
      6,
      hexAlpha(COLORS.green, 0.14),
      hexAlpha(COLORS.green, 0.45)
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(view.trackLeft, y - 6, view.trackWidth, 1);
    ctx.beginPath();
    ctx.arc(handleX, y, 14, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.panelStrong;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(handleX, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  drawParam({
    label: view.labels.freq,
    value: view.freq,
    ok: view.freqOk,
    y: view.freqY,
    handleX: view.freqX,
    windowRect: view.freqWindow
  });
  drawParam({
    label: view.labels.phase,
    value: view.phase,
    ok: view.phaseOk,
    y: view.phaseY,
    handleX: view.phaseX,
    windowRect: view.phaseWindow
  });

  // 保持进度
  const barX = 190;
  const barW = 260;
  const barY = 300;
  const ready = view.freqOk && view.phaseOk;
  fillRoundRect(ctx, barX, barY, barW, 10, 5, 'rgba(120, 180, 255, 0.14)');
  if (view.hold > 0) {
    fillRoundRect(ctx, barX, barY, Math.max(3, barW * view.hold), 10, 5, ready ? COLORS.green : COLORS.amber);
  }
  text(
    ctx,
    ready ? `信号锁定中 ${Math.round(view.hold * 100)}%` : '两个参数都进入绿色区间后开始锁定',
    W / 2,
    barY - 8,
    { size: 11.5, color: ready ? COLORS.green : COLORS.muted, align: 'center' }
  );
}

// ---------------- wires ----------------

function drawWires(ctx, game, view, time, reducedMotion) {
  drawBackdrop(ctx, time, reducedMotion, COLORS.cyan);
  drawStatusRibbon(ctx, view, time, reducedMotion);
  drawHeader(ctx, game, view, time);
  drawTimer(ctx, view.timeLeft, view.windowSec, COLORS.amber);

  // 运河水面
  const water = ctx.createLinearGradient(0, 250, 0, H);
  water.addColorStop(0, 'rgba(30, 74, 104, 0.22)');
  water.addColorStop(1, 'rgba(10, 28, 46, 0.65)');
  ctx.fillStyle = water;
  ctx.fillRect(0, 268, W, H - 268);
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i += 1) {
    const y = 282 + i * 18;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // 船体（切割后分成四段并错开）
  const shipLeft = 116;
  const shipRight = 524;
  const shipTop = 178;
  const shipBottom = 266;
  const cuts = view.wires.map((wire) => wire.targetX).sort((a, b) => a - b);
  const edges = [shipLeft, ...cuts, shipRight];
  const cutProgress =
    view.cutAt !== null ? clamp((view.elapsed - view.cutAt) / 0.7 + (view.status === 'won' ? 0.3 : 0), 0, 1) : 0;
  const sliceOffset = view.status === 'won' && !reducedMotion ? cutProgress * 20 : 0;

  ctx.save();
  roundRectPath(ctx, 0, 120, W, 236, 0);
  ctx.clip();
  for (let segment = 0; segment < edges.length - 1; segment += 1) {
    const left = edges[segment];
    const right = edges[segment + 1];
    const shift = view.status === 'won' ? (segment - 1.2) * sliceOffset : 0;
    const sink = view.status === 'won' ? cutProgress * 10 * (segment % 2 === 0 ? 1 : -0.4) : 0;
    ctx.save();
    ctx.translate(shift, sink);
    ctx.beginPath();
    const inset = segment === 0 ? 18 : 0;
    const tail = segment === edges.length - 2 ? 16 : 0;
    ctx.moveTo(left - inset, shipTop + (segment === 0 ? 18 : 0));
    ctx.lineTo(right + tail, shipTop + (segment === edges.length - 2 ? 10 : 0));
    ctx.lineTo(right + tail - 4, shipBottom);
    ctx.lineTo(left - inset + 4, shipBottom);
    ctx.closePath();
    const hull = ctx.createLinearGradient(left, shipTop, right, shipBottom);
    hull.addColorStop(0, 'rgba(52, 88, 128, 0.9)');
    hull.addColorStop(1, 'rgba(20, 38, 64, 0.95)');
    ctx.fillStyle = hull;
    ctx.fill();
    ctx.strokeStyle = view.status === 'won' ? hexAlpha(COLORS.green, 0.7) : COLORS.lineStrong;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(95, 212, 255, 0.15)';
    ctx.fillRect(left + 6, shipTop + 22, Math.max(8, right - left - 12), 8);
    ctx.restore();
  }
  ctx.restore();

  // 船体上的结构线目标
  view.wires.forEach((wire, index) => {
    const targetX = wire.targetX;
    ctx.strokeStyle = hexAlpha(COLORS.amber, 0.35);
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(targetX, 150);
    ctx.lineTo(targetX, 306);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(targetX, 222, 5, 0, Math.PI * 2);
    ctx.fillStyle = wire.aligned ? COLORS.green : COLORS.amber;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(targetX, 222, 10, 0, Math.PI * 2);
    ctx.strokeStyle = hexAlpha(wire.aligned ? COLORS.green : COLORS.amber, 0.4);
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // 纳米丝与手柄
  view.wires.forEach((wire) => {
    const selected = wire.index === view.selected;
    const color = wire.aligned ? COLORS.green : selected ? COLORS.cyan : COLORS.muted;
    ctx.save();
    ctx['global' + 'Alpha'] = wire.aligned ? 0.95 : 0.72;
    ctx.strokeStyle = color;
    ctx.lineWidth = selected ? 3 : 1.6;
    ctx.beginPath();
    ctx.moveTo(wire.x, 118);
    ctx.lineTo(wire.x, 322);
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(wire.x, 112, selected ? 15 : 13, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.panelStrong;
    ctx.fill();
    ctx.lineWidth = selected ? 3 : 2;
    ctx.strokeStyle = color;
    ctx.stroke();
    text(ctx, String(wire.index + 1), wire.x, 117, {
      size: 12,
      color,
      align: 'center',
      weight: 700,
      mono: true
    });
    if (wire.aligned) {
      text(ctx, '已对准', wire.x, 340, { size: 10, color: COLORS.green, align: 'center' });
    }
  });

  // 状态提示
  text(ctx, `已对准 ${view.alignedCount} / ${view.total}`, 18, 60, {
    size: 12.5,
    color: view.alignedCount === view.total ? COLORS.green : COLORS.muted,
    weight: 600
  });
  const tip =
    view.status === 'playing'
      ? view.alignedCount === view.total
        ? '全部对准，按空格或点击「切割」'
        : '拖动纳米丝手柄到船体结构线 · 1/2/3 切换 · 方向键微调'
      : '';
  drawHint(ctx, tip, { y: H - 8, color: view.alignedCount === view.total ? COLORS.green : COLORS.muted });

  // 切割闪光
  if (view.status === 'won') {
    const flash = clamp(1 - (view.elapsed - view.cutAt) / 0.6, 0, 1);
    if (flash > 0 && !reducedMotion) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = hexAlpha(COLORS.green, flash * 0.8);
      ctx.lineWidth = 2;
      view.wires.forEach((wire) => {
        ctx.beginPath();
        ctx.moveTo(wire.targetX, 118);
        ctx.lineTo(wire.targetX, 322);
        ctx.stroke();
      });
      ctx.restore();
    }
  }
}

// ---------------- aim ----------------

function drawAim(ctx, game, view, time, reducedMotion) {
  drawBackdrop(ctx, time, reducedMotion, COLORS.amber);
  drawStatusRibbon(ctx, view, time, reducedMotion);
  drawHeader(ctx, game, view, time);
  drawTimer(ctx, view.timeLeft, view.windowSec, COLORS.amber);

  // 目标轨道
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.16)';
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.ellipse(view.centerX, view.centerY, view.orbitRadius, view.orbitRadius, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 容差圈
  ctx.save();
  ctx.strokeStyle = hexAlpha(view.inTolerance ? COLORS.green : COLORS.cyan, view.inTolerance ? 0.55 : 0.25);
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(view.targetX, view.targetY, view.tolerance, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 目标恒星
  const glow = ctx.createRadialGradient(view.targetX, view.targetY, 2, view.targetX, view.targetY, view.targetRadius * 3.4);
  glow.addColorStop(0, 'rgba(255, 245, 210, 0.95)');
  glow.addColorStop(0.28, 'rgba(255, 179, 71, 0.6)');
  glow.addColorStop(1, 'rgba(255, 122, 24, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(view.targetX, view.targetY, view.targetRadius * 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(view.targetX, view.targetY, view.targetRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3d6';
  ctx.fill();
  text(ctx, '187J3X1', view.targetX, view.targetY - view.targetRadius - 12, {
    size: 10.5,
    color: COLORS.amber,
    align: 'center',
    mono: true
  });

  // 准星
  const cursorColor =
    view.status === 'won'
      ? COLORS.green
      : view.charging && view.charge >= view.minCharge && view.inTolerance
        ? COLORS.green
        : view.inTolerance
          ? COLORS.cyan
          : COLORS.muted;
  ctx.save();
  ctx.strokeStyle = cursorColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(view.cursorX, view.cursorY, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(view.cursorX - 24, view.cursorY);
  ctx.lineTo(view.cursorX - 8, view.cursorY);
  ctx.moveTo(view.cursorX + 8, view.cursorY);
  ctx.lineTo(view.cursorX + 24, view.cursorY);
  ctx.moveTo(view.cursorX, view.cursorY - 24);
  ctx.lineTo(view.cursorX, view.cursorY - 8);
  ctx.moveTo(view.cursorX, view.cursorY + 8);
  ctx.lineTo(view.cursorX, view.cursorY + 24);
  ctx.stroke();
  if (view.charging || view.charge > 0) {
    ctx.beginPath();
    ctx.arc(view.cursorX, view.cursorY, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * view.charge);
    ctx.strokeStyle = view.charge >= view.minCharge ? COLORS.green : COLORS.amber;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();

  // 蓄能条
  const barX = 190;
  const barW = 260;
  const barY = 308;
  fillRoundRect(ctx, barX, barY, barW, 10, 5, 'rgba(120, 180, 255, 0.14)');
  fillRoundRect(ctx, barX, barY, Math.max(2, barW * view.charge), 10, 5, view.charge >= view.minCharge ? COLORS.green : COLORS.amber);
  const minX = barX + barW * view.minCharge;
  ctx.fillStyle = COLORS.text;
  ctx.fillRect(minX - 1, barY - 4, 2, 18);
  text(
    ctx,
    view.charging ? `蓄能中 ${Math.round(view.charge * 100)}%` : '按住蓄能（空格 / 按钮），松开发射光粒',
    W / 2,
    barY - 10,
    { size: 11.5, color: view.charge >= view.minCharge ? COLORS.green : COLORS.muted, align: 'center' }
  );

  // 发射轨迹
  if (view.shot) {
    const shotAge = clamp((time - (view.elapsed || 0)) % 10, 0, 1);
    ctx.save();
    ctx['global' + 'Alpha'] = view.status === 'won' ? 0.75 : 0.4;
    ctx.strokeStyle = view.shot.hit ? COLORS.green : COLORS.red;
    ctx.lineWidth = view.shot.hit ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(W / 2, H + 10);
    ctx.lineTo(view.shot.x, view.shot.y);
    ctx.stroke();
    if (view.shot.hit) {
      const burst = ctx.createRadialGradient(view.shot.x, view.shot.y, 0, view.shot.x, view.shot.y, 64);
      burst.addColorStop(0, hexAlpha(COLORS.green, 0.55));
      burst.addColorStop(1, hexAlpha(COLORS.green, 0));
      ctx.fillStyle = burst;
      ctx.beginPath();
      ctx.arc(view.shot.x, view.shot.y, 64, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ---------------- locate ----------------

function drawLocate(ctx, game, view, time, reducedMotion) {
  drawBackdrop(ctx, time, reducedMotion, COLORS.cyan);
  drawStatusRibbon(ctx, view, time, reducedMotion);
  drawHeader(ctx, game, view, time);
  drawTimer(ctx, view.timeLeft, view.windowSec, COLORS.cyan);

  // 星图网格
  ctx.save();
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 80; x < W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 56);
    ctx.lineTo(x, H - 16);
    ctx.stroke();
  }
  for (let y = 80; y < H; y += 60) {
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(W - 20, y);
    ctx.stroke();
  }
  ctx.restore();

  // 目标坐标卡
  fillRoundRect(ctx, 16, 50, 196, 32, 10, 'rgba(10, 22, 42, 0.88)', COLORS.lineStrong);
  text(ctx, '目标坐标', 28, 71, { size: 10.5, color: COLORS.dim });
  text(ctx, view.targetCoord, 86, 72, { size: 13, color: COLORS.amber, weight: 700, mono: true });

  // 恒星
  for (const star of view.stars) {
    const selected = view.selectedId === star.id;
    const hovered = view.hoverId === star.id;
    const isWinner = selected && view.status === 'won';
    const isWrong = selected && view.status === 'failed';
    const color = isWinner ? COLORS.green : isWrong ? COLORS.red : hovered ? COLORS.amber : COLORS.cyan;
    const glow = ctx.createRadialGradient(star.x, star.y, 1, star.x, star.y, 32);
    glow.addColorStop(0, hexAlpha(color, 0.5));
    glow.addColorStop(1, hexAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(star.x, star.y, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(star.x, star.y, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fbff';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(star.x, star.y, 12, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = hovered || selected ? 2.4 : 1.2;
    ctx.stroke();
    text(ctx, star.label, star.x, star.y - 18, {
      size: 11.5,
      color,
      align: 'center',
      weight: 700,
      mono: true
    });
    text(ctx, star.coord, star.x, star.y + 28, {
      size: 10,
      color: selected ? color : COLORS.muted,
      align: 'center',
      mono: true
    });
  }

  // 准星
  ctx.save();
  ctx.strokeStyle = view.hoverId ? COLORS.amber : COLORS.cyan;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(view.cursorX, view.cursorY, view.tolerance, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(view.cursorX, view.cursorY, 4, 0, Math.PI * 2);
  ctx.fillStyle = view.hoverId ? COLORS.amber : COLORS.cyan;
  ctx.fill();
  ctx.restore();

  drawHint(ctx, view.message && view.status === 'playing' ? view.message : '拖动准星或方向键移动 · 点击 / 空格确认恒星', {
    y: H - 12,
    color: view.message && view.status === 'playing' ? COLORS.amber : COLORS.muted
  });
}

// ---------------- steer ----------------

function drawSteer(ctx, game, view, time, reducedMotion) {
  const escape = view.variant === 'escape';
  drawBackdrop(ctx, time, reducedMotion, escape ? COLORS.purple : COLORS.red);
  drawStatusRibbon(ctx, view, time, reducedMotion);
  drawHeader(ctx, game, view, time);

  const playTop = 66;
  const playBottom = 322;
  const playH = playBottom - playTop;
  const shipScreenX = W * 0.3;
  const pxPerUnit = (W * 0.66) / view.goal;
  const yOf = (percent) => playTop + (percent / 100) * playH;
  const xOf = (progress) => shipScreenX + (progress - view.progress) * pxPerUnit;
  const shipY = yOf(view.shipY);

  // 上下边界
  ctx.fillStyle = 'rgba(120, 180, 255, 0.08)';
  ctx.fillRect(0, playTop - 10, W, 8);
  ctx.fillRect(0, playBottom + 2, W, 8);

  // 逃亡：二维化平面与追击边界
  if (escape && view.lead !== null) {
    const frontX = shipScreenX - view.lead * pxPerUnit;
    if (frontX > -10) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, playTop - 10, Math.max(0, frontX), playBottom - playTop + 20);
      ctx.clip();
      const flat = ctx.createLinearGradient(0, 0, frontX, 0);
      flat.addColorStop(0, 'rgba(78, 52, 140, 0.5)');
      flat.addColorStop(1, 'rgba(167, 139, 250, 0.25)');
      ctx.fillStyle = flat;
      ctx.fillRect(0, playTop - 10, frontX, playBottom - playTop + 20);
      ctx.strokeStyle = 'rgba(190, 170, 255, 0.18)';
      ctx.lineWidth = 1;
      for (let x = 0; x < frontX; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, playTop - 10);
        ctx.lineTo(x, playBottom + 10);
        ctx.stroke();
      }
      for (let y = playTop; y < playBottom; y += 26) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(frontX, y);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = COLORS.purple;
      ctx.lineWidth = 3;
      ctx.shadowColor = COLORS.purple;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(frontX, playTop - 10);
      ctx.lineTo(frontX, playBottom + 10);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 死线 / 二维化碎片缺口
  for (const gate of view.gates) {
    const gx = xOf(gate.at);
    if (gx < -40 || gx > W + 40) continue;
    const gapCenter = yOf(gate.gapY);
    const gapPx = (gate.gapHalf / 100) * playH;
    const topEnd = gapCenter - gapPx;
    const bottomStart = gapCenter + gapPx;
    const color = escape ? COLORS.purple : COLORS.red;
    ctx.save();
    ctx.fillStyle = hexAlpha(color, gate.passed ? 0.1 : 0.26);
    ctx.strokeStyle = hexAlpha(color, gate.passed ? 0.25 : 0.8);
    ctx.lineWidth = 1.5;
    const barW = 16;
    ctx.fillRect(gx - barW / 2, playTop - 10, barW, Math.max(0, topEnd - (playTop - 10)));
    ctx.strokeRect(gx - barW / 2, playTop - 10, barW, Math.max(0, topEnd - (playTop - 10)));
    ctx.fillRect(gx - barW / 2, bottomStart, barW, Math.max(0, playBottom + 10 - bottomStart));
    ctx.strokeRect(gx - barW / 2, bottomStart, barW, Math.max(0, playBottom + 10 - bottomStart));
    // 缺口边缘提示
    ctx.strokeStyle = hexAlpha(color, gate.passed ? 0.2 : 0.95);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx - barW / 2 - 8, topEnd);
    ctx.lineTo(gx + barW / 2 + 8, topEnd);
    ctx.moveTo(gx - barW / 2 - 8, bottomStart);
    ctx.lineTo(gx + barW / 2 + 8, bottomStart);
    ctx.stroke();
    ctx.restore();
  }

  // 粒子拖尾
  if (!reducedMotion) {
    for (let i = 0; i < view.decoSeeds.length; i += 1) {
      const seed = view.decoSeeds[i];
      const x = (seed * W - ((view.progress * 14 + i * 37) % (W + 80)) + W + 80) % (W + 80) - 40;
      const y = playTop + ((seed * 97 + i * 13) % 100) / 100 * playH;
      ctx['global' + 'Alpha'] = 0.16 + (i % 4) * 0.04;
      ctx.fillStyle = escape ? '#c4b5fd' : '#ffb4a8';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx['global' + 'Alpha'] = 1;
  }

  // 飞船
  ctx.save();
  ctx.translate(shipScreenX, shipY);
  if (view.lastHitAt >= 0 && view.elapsed - view.lastHitAt < 0.4) {
    ctx['global' + 'Alpha'] = 0.6 + 0.4 * Math.sin(time * 30);
  }
  ctx.shadowColor = COLORS.cyan;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fillStyle = '#dff7ff';
  ctx.fill();
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(-28, -8);
  ctx.moveTo(-12, 8);
  ctx.lineTo(-28, 8);
  ctx.strokeStyle = hexAlpha(COLORS.cyan, 0.4);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // 缺口计数/领先距离
  if (escape) {
    const leadRatio = clamp(view.lead / view.maxLead, 0, 1);
    const barW = 180;
    const barX = W / 2 - barW / 2;
    fillRoundRect(ctx, barX, 52, barW, 8, 4, 'rgba(120, 180, 255, 0.14)');
    fillRoundRect(ctx, barX, 52, Math.max(2, barW * leadRatio), 8, 4, leadRatio < 0.3 ? COLORS.red : COLORS.purple);
    text(ctx, `领先二维化边界 ${view.lead.toFixed(1)}`, W / 2, 78, {
      size: 11,
      color: leadRatio < 0.3 ? COLORS.red : COLORS.muted,
      align: 'center'
    });
    text(ctx, '拖动飞船或按 ↑ ↓ 穿过缺口', W / 2, 98, { size: 11, color: COLORS.dim, align: 'center' });
  } else {
    text(ctx, `已穿过死线缺口 ${view.gatesPassed} / ${view.totalGates}`, 18, 60, {
      size: 12,
      color: COLORS.muted,
      weight: 600
    });
    text(ctx, '拖动飞船或按 ↑ ↓ 穿过红色死线的缺口', W / 2, 98, { size: 11, color: COLORS.dim, align: 'center' });
  }

  // 进度条
  const progressW = 220;
  fillRoundRect(ctx, 16, H - 22, progressW, 7, 3.5, 'rgba(120, 180, 255, 0.14)');
  fillRoundRect(ctx, 16, H - 22, Math.max(2, progressW * clamp(view.progress / view.goal, 0, 1)), 7, 3.5, COLORS.cyan);
  text(ctx, `航程 ${Math.round(clamp(view.progress / view.goal, 0, 1) * 100)}%`, 16 + progressW + 12, H - 15, {
    size: 11,
    color: COLORS.muted
  });
  if (view.status === 'won') {
    text(ctx, escape ? '已冲出画框' : '已穿出死线', W - 28, H - 13, {
      size: 13,
      color: COLORS.green,
      align: 'right',
      weight: 700
    });
  }
}

// ---------------- ledger ----------------

function drawLedger(ctx, game, view, time, reducedMotion) {
  drawBackdrop(ctx, time, reducedMotion, COLORS.amber);
  drawStatusRibbon(ctx, view, time, reducedMotion);
  drawHeader(ctx, game, view, time);

  text(ctx, `待清点 ${view.total - view.assigned} / ${view.total}`, 18, 62, {
    size: 12,
    color: view.assigned === view.total ? COLORS.green : COLORS.muted,
    weight: 600
  });

  const drawZone = (zone, label, color, active, extra) => {
    fillRoundRect(
      ctx,
      zone.x,
      zone.y,
      zone.w,
      zone.h,
      16,
      hexAlpha(color, active ? 0.15 : 0.07),
      hexAlpha(color, active ? 0.9 : 0.35),
      active ? 2.2 : 1.2
    );
    text(ctx, label, zone.x + 16, zone.y + 24, { size: 13, color, weight: 700 });
    if (extra) {
      text(ctx, extra, zone.x + zone.w - 16, zone.y + 24, {
        size: 10.5,
        color: COLORS.muted,
        align: 'right'
      });
    }
  };

  drawZone(view.returnZone, view.returnLabel, COLORS.amber, view.hoverZone === 'return', `已归还 ${view.returnedMass}`);
  drawZone(view.keepZone, view.keepLabel, COLORS.cyan, view.hoverZone === 'keep', '');

  // 顶部托盘区
  fillRoundRect(ctx, 24, 64, W - 48, 58, 14, 'rgba(8, 18, 34, 0.55)', COLORS.line);
  text(ctx, '待清点物品', 36, 78, { size: 10, color: COLORS.dim });

  // 卡片
  const cards = view.items.slice().sort((a, b) => (a.id === view.dragging ? 1 : 0) - (b.id === view.dragging ? 1 : 0));
  for (const card of cards) {
    const dragging = card.id === view.dragging;
    const border = card.wrong ? COLORS.red : card.zone === 'return' ? COLORS.amber : card.zone === 'keep' ? COLORS.cyan : COLORS.lineStrong;
    ctx.save();
    if (dragging) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 6;
    }
    fillRoundRect(
      ctx,
      card.x,
      card.y,
      card.w,
      card.h,
      10,
      dragging ? COLORS.panelStrong : card.zone ? 'rgba(18, 34, 58, 0.95)' : 'rgba(14, 26, 46, 0.95)',
      border,
      card.wrong ? 2 : dragging ? 1.8 : 1.1
    );
    ctx.restore();
    const lines = wrapLines(ctx, card.label, card.w - 16, 11.5).slice(0, 2);
    lines.forEach((line, index) => {
      text(ctx, line, card.x + card.w / 2, card.y + 17 + index * 14, {
        size: 11.5,
        color: card.wrong ? '#ffd0cb' : COLORS.text,
        align: 'center',
        weight: 600
      });
    });
    if (card.mass > 0) {
      text(ctx, `${card.mass}`, card.x + card.w - 7, card.y + 12, {
        size: 9,
        color: COLORS.amber,
        align: 'right',
        mono: true
      });
    }
  }

  const tip = view.status === 'playing'
    ? '拖动卡片到两侧区域，或点击卡片循环切换 · 可用下方按钮辅助分类'
    : '';
  drawHint(ctx, tip, { y: H - 6, color: COLORS.dim });
}

const DRAWERS = {
  tune: drawTune,
  wires: drawWires,
  aim: drawAim,
  locate: drawLocate,
  steer: drawSteer,
  ledger: drawLedger
};

export function drawMinigame(ctx, game, options = {}) {
  const view = game.view();
  const time = Number.isFinite(options.time) ? options.time : 0;
  const reducedMotion = Boolean(options.reducedMotion);
  ctx.save();
  ctx.clearRect(0, 0, W, H);
  const drawer = DRAWERS[view.kind];
  if (drawer) drawer(ctx, game, view, time, reducedMotion);
  ctx.restore();
}

export { GAME_TITLES, COLORS };
