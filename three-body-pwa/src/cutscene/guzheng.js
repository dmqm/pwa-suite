/**
 * 古筝行动：运河上拉起的纳米丝幕，把巨轮切成一片片薄片。
 */

import { TAU, clamp, lerp, createRandom } from './shared.js';

const DURATION = 20;
const CAPTIONS = [
  { at: 0.6, text: '巴拿马运河，审判日号逆流而上。' },
  { at: 3.4, text: '两岸之间，拉着肉眼几乎看不见的细丝。' },
  { at: 6.2, text: '它们像一排等待被拨动的琴弦。' },
  { at: 8.8, text: '巨轮在无声中被切开，像一摞被推倒的纸。' },
  { at: 14.2, text: '没有人听见断裂的声音，只有江水漫过甲板。' },
  { at: 17.2, text: '行动的目标，是那几块硬盘。' },
];
const SLICES = 30;
const CUT_START = 6;
const STOP_T = 9.6;

export function createGuzhengScene({ ctx, size }) {
  const random = createRandom(200412);
  const view = {
    w: 0,
    h: 0,
    dpr: 1,
    sky: null,
    water: null,
    waterline: 0,
    wireX: 0,
    shipLength: 0,
    shipHeight: 0,
    sliceHeight: 0,
    speed: 0,
  };

  const splashes = [];
  for (let i = 0; i < 260; i += 1) splashes.push(null);
  let splashCursor = 0;
  const cutState = new Array(SLICES).fill(null);

  const buildings = [];
  for (let i = 0; i < 26; i += 1) {
    const windows = [];
    for (let k = 0; k < 3; k += 1) windows.push(random() > 0.45);
    buildings.push({ height: 0.02 + random() * 0.07, windows });
  }

  function resize() {
    if (!size.w) return;
    const { w, h } = size;
    view.w = w;
    view.h = h;
    view.dpr = size.dpr;
    view.waterline = h * 0.62;
    view.wireX = w * 0.46;
    view.shipLength = clamp(Math.max(w * 0.36, Math.min(w * 0.62, h * 0.42)), 200, 520);
    view.shipHeight = view.shipLength * 0.16;
    view.sliceHeight = (view.shipHeight * 2.12) / SLICES;
    view.speed = (view.wireX + w * 0.16) / (CUT_START - 0.3);

    const sky = ctx.createLinearGradient(0, 0, 0, view.waterline);
    sky.addColorStop(0, '#141a30');
    sky.addColorStop(0.55, '#2d2c3f');
    sky.addColorStop(1, '#6b4a45');
    view.sky = sky;

    const water = ctx.createLinearGradient(0, view.waterline, 0, h);
    water.addColorStop(0, '#2a2129');
    water.addColorStop(0.4, '#191a24');
    water.addColorStop(1, '#0a0e16');
    view.water = water;
  }

  function reset() {
    cutState.fill(null);
    splashes.fill(null);
    splashCursor = 0;
  }

  function bowX(t) {
    const start = -view.w * 0.16;
    if (t <= STOP_T) return start + view.speed * (t - 0.3);
    const atStop = start + view.speed * (STOP_T - 0.3);
    return atStop + (view.speed / 2.6) * (1 - Math.exp(-2.6 * (t - STOP_T)));
  }

  function sternX(t) {
    return bowX(t) - view.shipLength;
  }

  function cutTimeOf(index) {
    return CUT_START + index * 0.09;
  }

  function drawSky(t) {
    const { w } = view;
    ctx.fillStyle = view.sky || '#10131f';
    ctx.fillRect(0, 0, w, view.waterline);

    // 地平线外的暖光
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(w * 0.82, view.waterline, 0, w * 0.82, view.waterline, w * 0.5);
    glow.addColorStop(0, 'rgba(255, 150, 90, 0.24)');
    glow.addColorStop(1, 'rgba(255, 120, 70, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, view.waterline);
    ctx.restore();

    // 对岸建筑
    const baseY = view.waterline - view.h * 0.02;
    const bw = w / buildings.length;
    for (let i = 0; i < buildings.length; i += 1) {
      const building = buildings[i];
      const bh = view.h * building.height;
      const x = i * bw;
      ctx.fillStyle = 'rgba(10, 14, 22, 0.92)';
      ctx.fillRect(x, baseY - bh, bw + 0.6, bh);
      ctx.fillStyle = 'rgba(255, 196, 120, 0.5)';
      for (let k = 0; k < building.windows.length; k += 1) {
        if (!building.windows[k]) continue;
        ctx.fillRect(x + bw * (0.2 + k * 0.24), baseY - bh + bh * 0.4, 1.2, 1.2);
      }
    }
    ctx.fillStyle = '#0a0e16';
    ctx.fillRect(0, baseY, w, view.waterline - baseY);

    // 贴岸的雾
    for (let i = 0; i < 2; i += 1) {
      const drift = Math.sin(t * 0.22 + i * 2.1) * w * 0.05;
      const mist = ctx.createLinearGradient(0, baseY - view.h * 0.08, 0, baseY + view.h * 0.03);
      mist.addColorStop(0, 'rgba(120, 140, 160, 0)');
      mist.addColorStop(0.6, `rgba(130, 150, 170, ${0.05 + i * 0.02})`);
      mist.addColorStop(1, 'rgba(120, 140, 160, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(-drift, baseY - view.h * 0.08, w + drift * 2, view.h * 0.11);
    }
  }

  function drawWater(t) {
    const { w, h } = view;
    ctx.fillStyle = view.water || '#121722';
    ctx.fillRect(0, view.waterline, w, h - view.waterline);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i += 1) {
      const u = i / 25;
      const y = view.waterline + Math.pow(u, 1.5) * (h - view.waterline);
      const sway = Math.sin(t * 1.3 + i * 0.9) * 12;
      ctx.strokeStyle = `rgba(150, 130, 120, ${(0.06 + 0.1 * (1 - u)).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-20 + sway, y);
      ctx.lineTo(w + 20 + sway, y + Math.sin(t * 0.8 + i) * 1.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWires(t) {
    const x = view.wireX;
    const top = view.waterline - view.shipHeight * 2.4;
    const bottom = view.waterline - 2;
    const count = 26;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i += 1) {
      const u = i / (count - 1);
      const y = lerp(top, bottom, u);
      const sway = Math.sin(t * 2.1 + i * 0.7) * 1.4;
      const cutFlash = clamp(1 - Math.abs(t - (CUT_START + u * 1.4)) * 2.4, 0, 1);
      const alpha = 0.16 + 0.1 * Math.sin(t * 3.2 + i * 1.1) + cutFlash * 0.7;
      ctx.strokeStyle = `rgba(190, 240, 255, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.7 + cutFlash * 0.9;
      ctx.beginPath();
      ctx.moveTo(x - 22, y + sway);
      ctx.lineTo(x + 22, y + sway);
      ctx.stroke();
    }
    // 幕面的微光
    const curtain = ctx.createLinearGradient(x - 22, 0, x + 22, 0);
    curtain.addColorStop(0, 'rgba(140, 210, 255, 0)');
    curtain.addColorStop(0.5, 'rgba(150, 220, 255, 0.04)');
    curtain.addColorStop(1, 'rgba(140, 210, 255, 0)');
    ctx.fillStyle = curtain;
    ctx.fillRect(x - 22, top, 44, bottom - top);
    ctx.restore();
  }

  function drawShipBody() {
    const L = view.shipLength;
    const H = view.shipHeight;

    // 船体
    const hull = ctx.createLinearGradient(0, 0, 0, H);
    hull.addColorStop(0, '#4c525a');
    hull.addColorStop(0.45, '#343a42');
    hull.addColorStop(0.78, '#5a3a35');
    hull.addColorStop(1, '#2b2022');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(L * 0.9, -H * 0.05);
    ctx.quadraticCurveTo(L * 0.99, 0, L, H * 0.42);
    ctx.quadraticCurveTo(L * 0.94, H * 0.9, L * 0.84, H);
    ctx.lineTo(L * 0.06, H);
    ctx.lineTo(0, H * 0.94);
    ctx.closePath();
    ctx.fill();

    // 甲板边线
    ctx.strokeStyle = 'rgba(200, 210, 220, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(L * 0.9, -H * 0.05);
    ctx.quadraticCurveTo(L * 0.99, 0, L, H * 0.42);
    ctx.stroke();

    // 吃水线
    ctx.strokeStyle = 'rgba(210, 140, 110, 0.28)';
    ctx.beginPath();
    ctx.moveTo(L * 0.04, H * 0.74);
    ctx.lineTo(L * 0.93, H * 0.7);
    ctx.stroke();

    // 上层建筑（舰桥）
    ctx.fillStyle = '#3d444d';
    ctx.fillRect(L * 0.06, -H * 0.78, L * 0.24, H * 0.8);
    ctx.fillStyle = '#2c3239';
    ctx.fillRect(L * 0.09, -H * 0.94, L * 0.13, H * 0.18);
    ctx.fillStyle = '#20262c';
    ctx.fillRect(L * 0.1, -H * 1.12, L * 0.05, H * 0.2);
    // 舰桥灯火
    ctx.fillStyle = 'rgba(255, 214, 150, 0.75)';
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(L * (0.085 + i * 0.045), -H * 0.7, 2, 1.6);
    }

    // 甲板集装箱
    const colors = ['#7a4b3a', '#3f5c5a', '#6d6250', '#4a4457'];
    for (let i = 0; i < 12; i += 1) {
      const col = i % 6;
      const row = Math.floor(i / 6);
      const bx = L * (0.36 + col * 0.077);
      const by = -H * (0.3 - row * 0.14);
      ctx.fillStyle = colors[(i + row) % colors.length];
      ctx.fillRect(bx, by, L * 0.068, H * 0.13);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineWidth = 0.6;
      ctx.strokeRect(bx, by, L * 0.068, H * 0.13);
    }

    // 船名
    ctx.fillStyle = 'rgba(220, 225, 230, 0.6)';
    ctx.font = `700 ${Math.max(8, H * 0.13)}px "Microsoft YaHei", sans-serif`;
    ctx.fillText('审判日号', L * 0.6, H * 0.52);
  }

  function sliceOffset(index, t) {
    const tc = cutTimeOf(index);
    if (t < tc) return { fall: 0, rot: 0, splashed: false };
    const age = t - tc;
    const localBottom = -view.shipHeight * 1.12 + (index + 1) * view.sliceHeight;
    const fallToWater = Math.max(0, view.waterline - (view.waterline - view.shipHeight * 0.72) - localBottom);
    const fallRaw = 0.5 * 110 * Math.max(0, age - 0.45) * Math.max(0, age - 0.45);
    const fall = Math.min(fallRaw, fallToWater + 6);
    const rot = Math.min(0.1, Math.max(0, age - 0.45) * 0.18) * (index % 2 === 0 ? 1 : -1);
    return { fall, rot, splashed: fallRaw >= fallToWater + 6 };
  }

  function spawnSplash(x) {
    for (let i = 0; i < 9; i += 1) {
      splashes[splashCursor] = {
        x,
        y: view.waterline - 1,
        vx: (random() - 0.5) * 120,
        vy: -40 - random() * 110,
        born: 0,
        life: 0.5 + random() * 0.7,
        size: 1 + random() * 2.2,
        assigned: false,
      };
      splashCursor = (splashCursor + 1) % splashes.length;
    }
  }

  function drawSplashes(t) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const drop of splashes) {
      if (!drop) continue;
      if (!drop.assigned) {
        drop.born = t;
        drop.assigned = true;
      }
      const age = t - drop.born;
      if (age < 0 || age > drop.life) continue;
      const u = age / drop.life;
      const x = drop.x + drop.vx * age;
      const y = drop.y + drop.vy * age + 0.5 * 260 * age * age;
      if (y > view.waterline + 2) continue;
      ctx.fillStyle = `rgba(200, 225, 235, ${(1 - u).toFixed(3)})`;
      ctx.fillRect(x, y, drop.size, drop.size * 1.6);
    }
    ctx.restore();
  }

  function drawShip(t) {
    const L = view.shipLength;
    const H = view.shipHeight;
    const deckY = view.waterline - H * 0.72;
    const stern = sternX(t);

    // 水面倒影
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const shadow = ctx.createLinearGradient(0, view.waterline, 0, view.waterline + H * 1.6);
    shadow.addColorStop(0, 'rgba(20, 16, 20, 0.65)');
    shadow.addColorStop(1, 'rgba(20, 16, 20, 0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(stern, view.waterline, L, H * 1.6);
    ctx.restore();

    const wholeShip = t < CUT_START;
    if (wholeShip) {
      ctx.save();
      ctx.translate(stern, deckY);
      drawShipBody();
      ctx.restore();
      return;
    }

    // 逐片绘制：每片在自己的切口位置脱离，随后下落、轻翻
    for (let i = 0; i < SLICES; i += 1) {
      const offset = sliceOffset(i, t);
      const tc = cutTimeOf(i);
      const anchor = t < tc ? stern : sternX(tc) + (t - tc) * 8;
      const y0 = -H * 1.12 + i * view.sliceHeight;
      const band = view.sliceHeight + 0.6;
      const cx = L / 2;
      const cy = y0 + view.sliceHeight / 2;

      ctx.save();
      ctx.translate(anchor, deckY + offset.fall);
      ctx.translate(cx, cy);
      ctx.rotate(offset.rot);
      ctx.translate(-cx, -cy);
      ctx.beginPath();
      ctx.rect(-4, y0, L + 8, band);
      ctx.clip();
      drawShipBody();
      ctx.restore();

      if (offset.splashed && !cutState[i]) {
        cutState[i] = true;
        spawnSplash(anchor + L * 0.55);
      }
    }
  }

  function drawCutFlash(t) {
    if (t < CUT_START - 0.15 || t > STOP_T + 0.5) return;
    const x = view.wireX;
    const top = view.waterline - view.shipHeight * 2.2;
    const strength = clamp(1 - Math.abs(t - (CUT_START + STOP_T) / 2) / 2.6, 0.15, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createLinearGradient(0, top, 0, view.waterline);
    glow.addColorStop(0, 'rgba(190, 240, 255, 0)');
    glow.addColorStop(0.5, `rgba(200, 245, 255, ${(0.28 * strength).toFixed(3)})`);
    glow.addColorStop(1, 'rgba(190, 240, 255, 0.1)');
    ctx.strokeStyle = glow;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, view.waterline);
    ctx.stroke();
    ctx.restore();
  }

  function draw(t) {
    if (!view.w) return;
    drawSky(t);
    drawWater(t);
    drawWires(t);
    drawShip(t);
    drawCutFlash(t);
    drawSplashes(t);
  }

  function hud(t) {
    let cuts = 0;
    for (let i = 0; i < SLICES; i += 1) if (t >= cutTimeOf(i)) cuts += 1;
    return `已切 ${cuts} / ${SLICES}`;
  }

  function tags(t) {
    const stern = sternX(t);
    return [
      {
        text: '飞刃 · 纳米丝',
        x: view.wireX - 30,
        y: view.waterline - view.h * 0.5,
        visible: t > 1.6,
      },
      {
        text: '审判日号',
        x: stern + view.shipLength * 0.72,
        y: view.waterline - view.shipHeight * 1.6,
        visible: t < 9,
      },
    ];
  }

  return {
    title: '古筝行动',
    kicker: '危机纪元 3 年 · 巴拿马运河',
    duration: DURATION,
    captions: CAPTIONS,
    posterTime: 10.4,
    skipTo: 16.6,
    resize,
    reset,
    draw,
    hud,
    tags,
  };
}
