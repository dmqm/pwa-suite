/**
 * 内联 SVG 棋子美术：猫头/狗头共用「脸 + 耳 + 花纹 + 眼 + 嘴」结构。
 * 主题数据决定颜色、花纹、眼色与耳形；新增主题只需提供数据，无需改这里。
 * viewBox 收紧到画面实际包围盒，让棋子在格子里尽量放大；加大眼睛与胡须保证 44px 单格仍可分辨。
 */

const FACE = 'M32 9.5c11.6 0 20.5 7.2 20.5 18.5v13c0 8.6-9.2 15-20.5 15S11.5 49.6 11.5 41V28C11.5 16.7 20.4 9.5 32 9.5Z';

/** 画面（含耳朵/胡须/描边）的实际包围盒：实测 x 4.38..59.61、y 1.50..56.00，留约 0.6 单位余量 */
const VIEW_BOX = '3.7 0.5 56.6 56.6';

const EAR_SHAPES = {
  round: {
    shape: '<circle cx="15.5" cy="13" r="9.2"/>',
    inner: '<circle cx="15.8" cy="13.6" r="4.6"/>',
  },
  pointed: {
    shape: '<path d="M12 30 L14.5 3.5 L30 12 Z"/>',
    inner: '<path d="M16 24 L17.2 11 L25 16 Z"/>',
  },
  triangular: {
    shape: '<path d="M11 30 L14.5 5 L31 13 Z"/>',
    inner: '<path d="M15.5 24.5 L17.5 12.5 L27 17 Z"/>',
  },
  big: {
    shape: '<path d="M8 31 L12.5 1.5 L32 11 Z"/>',
    inner: '<path d="M13 25 L16 9 L28 14.5 Z"/>',
  },
  halfDrop: {
    shape: '<path d="M13.5 10c6 1.5 9.5 7 8.5 13-1 5.5-5 7.5-8 5-4-3.5-4.5-13-.5-18Z"/>',
    inner: '<path d="M16 13c4 1.5 6.5 5.5 5.8 9.8-.6 3.6-3 4.8-4.8 3.2-2.3-2-3-9-1-13Z"/>',
  },
  drop: {
    shape: '<path d="M10 16c-5.5 8.5-5 18 1 20.5 5 2 9-3 9-10.5 0-6-4.5-10-10-10Z"/>',
    inner: '<path d="M11.5 21c-3.4 6-3.2 12.6.4 14.4 3 1.2 5.4-2 5.4-7 0-4-2.6-7.4-5.8-7.4Z"/>',
  },
  shortRound: {
    shape: '<path d="M10 22c-3.5-7.5-.5-13 5.5-13 5.5 0 8.5 4.5 8.5 10v10Z"/>',
    inner: '<path d="M12.5 20c-2.2-4.6-.2-8 3.4-8 3.4 0 5.2 2.8 5.2 6.2v6Z"/>',
  },
  /** 泰迪的卷毛垂耳：外侧带波浪起伏，和圆耳/垂耳都能区分 */
  fluffyDrop: {
    shape: '<path d="M11 17c-3.6-3.4-6.6.2-5.6 5.2.6 3-.8 5.6-1 8.6-.3 4.4 3.4 6.6 7 5.4 4.6-1.6 5.6-7 4.6-12.2-.6-3.2-2.6-5.4-5-7Z"/>',
    inner: '<path d="M11 21.5c-2-1.8-3.8.4-3.2 3.4.4 2.2-.4 4.4-.2 6.2.2 2.6 2.4 3.6 4.4 2.6 2.6-1.2 3.2-4.8 2.4-8-.4-2-1.8-3.4-3.4-4.2Z"/>',
  },
};

/** 眼睛半径：比旧版放大 20%，保证小尺寸下眼色/眼形可辨 */
const EYE_SIZE = {
  round: [6, 6.2],
  almond: [6.5, 4.3],
  soft: [5.9, 5.3],
  wide: [6.8, 6.8],
};

/** 花纹：face 会被裁剪在脸内，earFill/earInner 可覆盖耳朵颜色 */
const PATTERNS = {
  plain: () => ({}),
  innerEar: () => ({ earInner: '#ffb8c6' }),
  stripes: (color) => ({
    face: `<g stroke="${shade(color, -0.28)}" stroke-width="3.4" stroke-linecap="round" fill="none">
      <path d="M22.5 14c2.4 5.4 2.4 10.6 .4 16"/>
      <path d="M31 11.5c2.2 6.4 2.2 12.4 .4 18.5"/>
      <path d="M40 13.5c2 5 2 10 0 15"/>
    </g>`,
  }),
  cowPatch: () => ({
    face: `<path d="M11.5 30c0-11 7.5-18 17.5-18 5.5 0 9 3 9 8 0 4.5-3.5 7.5-9.5 9.5-6 2-12.5 1.8-17 .5Z" fill="#2b2b33"/>`,
    earFill: '#2b2b33',
  }),
  calicoPatch: () => ({
    face: `<path d="M38 11c8.5 2 14 8.5 14.5 17-5.5 4-12.5 3-16-1.5-3-4-1.5-12 1.5-15.5Z" fill="#e89b45"/>
      <path d="M11.5 28c1.5-7 6.5-11 12-10 4 .7 5.5 5 3.4 9.2-2 4-9 6.4-15.4 4.4Z" fill="#4a4148"/>`,
  }),
  pointMask: () => ({
    face: `<ellipse cx="32" cy="39" rx="16" ry="13" fill="#5b4636"/>`,
    earFill: '#5b4636',
    earInner: '#3d2f26',
    ink: '#efe3cf',
  }),
  /** 布偶猫：浅色身体 + 深色重点色（耳、口鼻、额头色块），眼为蓝色 */
  ragdollMask: () => ({
    face: `<ellipse cx="32" cy="42" rx="15.5" ry="11.5" fill="#6d5443" opacity="0.94"/>
      <path d="M32 10.8c4 0 7.2 2.4 7.2 5.8 0 3.4-3.2 5.8-7.2 5.8s-7.2-2.4-7.2-5.8c0-3.4 3.2-5.8 7.2-5.8Z" fill="#6d5443"/>`,
    earFill: '#6d5443',
    earInner: '#463527',
    ink: '#f2e6d5',
  }),
  /** 美短：银灰底 + 宽虎斑条 + 腮部斑点，眼为绿色 */
  tabbyBands: (color) => ({
    face: `<g stroke="${shade(color, -0.34)}" stroke-width="4.8" stroke-linecap="round" fill="none">
      <path d="M21 13.5c1.8 4 2 7.6 1 11"/>
      <path d="M32 11c2 4.6 2 9 .4 13.6"/>
      <path d="M43 13.5c-1.8 4-2 7.6-1 11"/>
    </g>
    <g fill="${shade(color, -0.26)}" opacity="0.9">
      <ellipse cx="20.5" cy="30" rx="3.6" ry="2.6"/>
      <ellipse cx="43.5" cy="30" rx="3.6" ry="2.6"/>
      <ellipse cx="32" cy="27" rx="2.8" ry="2.2"/>
    </g>`,
  }),
  browMark: () => ({
    face: `<ellipse cx="22.5" cy="23.5" rx="4.8" ry="2.6" fill="#fff8ec"/>
      <ellipse cx="41.5" cy="23.5" rx="4.8" ry="2.6" fill="#fff8ec"/>
      <ellipse cx="32" cy="46" rx="13" ry="8.5" fill="#fff8ec"/>`,
    earFill: '#e0a052',
  }),
  bib: () => ({
    face: `<path d="M11.5 34c0 13.5 9 22 20.5 22s20.5-8.5 20.5-22c-10.5 6.5-30.5 6.5-41 0Z" fill="#fff8ee"/>`,
  }),
  mask: () => ({
    face: `<path d="M11.5 30c0-12 9-18.5 20.5-18.5S52.5 18 52.5 30c0 4-2 6-5 6h-31c-3 0-5-2-5-6Z" fill="#4c505b"/>
      <path d="M32 13v17" stroke="#f4f5f7" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="32" cy="46" rx="12.5" ry="8" fill="#f4f5f7"/>`,
    earFill: '#4c505b',
    earInner: '#33363e',
  }),
  collar: () => ({
    face: `<path d="M11.5 36c7.5 4.5 33.5 4.5 41 0 0 12-9.2 20-20.5 20S11.5 48 11.5 36Z" fill="#f5f3ef"/>`,
  }),
  blaze: () => ({
    face: `<path d="M28 10.5h8v22c0 4.5-8 4.5-8 0Z" fill="#f2f0ec"/>
      <ellipse cx="32" cy="47" rx="12.5" ry="7.5" fill="#f2f0ec"/>`,
  }),
  /** 萨摩耶：纯白毛 + 浅奶油腮影，靠立耳与黑鼻与其它白/浅色品种区分 */
  samoyedSmile: () => ({
    face: `<path d="M11.5 35c5.5 3.6 13.5 5.4 20.5 5.4s15-1.8 20.5-5.4c0 11.5-9.2 20.6-20.5 20.6S11.5 46.5 11.5 35Z" fill="#ece2cf"/>
      <ellipse cx="22.5" cy="23.6" rx="4.8" ry="2.6" fill="#ffffff"/>
      <ellipse cx="41.5" cy="23.6" rx="4.8" ry="2.6" fill="#ffffff"/>`,
  }),
  /** 泰迪：棕色卷毛，用一组卷曲弧线铺满两颊 */
  curly: (color) => ({
    face: `<g stroke="${shade(color, -0.3)}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.9">
      <path d="M16.5 21c1.6-2.4 4.6-2.2 5.4 1"/>
      <path d="M14.5 30.5c2.2-1.8 4.6-.8 4.6 2"/>
      <path d="M17 40c2.4-1.4 4.8-.2 4.6 2.4"/>
      <path d="M47.5 21c-1.6-2.4-4.6-2.2-5.4 1"/>
      <path d="M49.5 30.5c-2.2-1.8-4.6-.8-4.6 2"/>
      <path d="M47 40c-2.4-1.4-4.8-.2-4.6 2.4"/>
      <path d="M25.5 16.5c1.8-2 4.4-1.4 4.8 1.2"/>
      <path d="M38 16.5c-1.8-2-4.4-1.4-4.8 1.2"/>
    </g>`,
  }),
};

function parseHex(hex) {
  const value = String(hex || '').replace('#', '');
  const full = value.length === 3 ? value.split('').map((ch) => ch + ch).join('') : value;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num) || full.length !== 6) return { r: 240, g: 240, b: 240 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function toHex({ r, g, b }) {
  return `#${[r, g, b]
    .map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'))
    .join('')}`;
}

/** amount > 0 变亮，< 0 变暗 */
export function shade(hex, amount) {
  const { r, g, b } = parseHex(hex);
  const target = amount < 0 ? 0 : 255;
  const ratio = Math.min(1, Math.abs(amount));
  return toHex({
    r: r + (target - r) * ratio,
    g: g + (target - g) * ratio,
    b: b + (target - b) * ratio,
  });
}

function earsSvg(ear, fill, inner) {
  const shape = EAR_SHAPES[ear] || EAR_SHAPES.round;
  const left = `<g fill="${fill}">${shape.shape}</g><g fill="${inner}">${shape.inner}</g>`;
  return `${left}<g transform="translate(64 0) scale(-1 1)">${left}</g>`;
}

function eyesSvg(color, shape) {
  const [rx, ry] = EYE_SIZE[shape] || EYE_SIZE.round;
  const pupilX = (rx * 0.64).toFixed(2);
  const pupilY = (ry * 0.68).toFixed(2);
  return [23.5, 40.5]
    .map(
      (cx) => `<g>
        <ellipse cx="${cx}" cy="31.8" rx="${rx}" ry="${ry}" fill="#ffffff" opacity="0.94"/>
        <ellipse cx="${cx}" cy="32.3" rx="${pupilX}" ry="${pupilY}" fill="${color}"/>
        <circle cx="${cx + 1.2}" cy="30.6" r="1.35" fill="#ffffff" opacity="0.92"/>
      </g>`
    )
    .join('');
}

function muzzleSvg(themeId, ink) {
  if (themeId === 'dog') {
    return `<ellipse cx="32" cy="44" rx="12" ry="8" fill="#ffffff" opacity="0.28"/>
      <ellipse cx="32" cy="40.6" rx="4.2" ry="3.2" fill="#2a2a30"/>
      <path d="M32 43.8v2.4M32 46.2c-1.8 2-5 2-6.6 .4M32 46.2c1.8 2 5 2 6.6 .4" stroke="#2a2a30" stroke-width="1.9" stroke-linecap="round" fill="none"/>`;
  }
  return `<path d="M32 40.4l-2.9-2.1h5.8z" fill="${ink}"/>
    <path d="M32 40.4c0 3.4-3.4 4.6-6 3M32 40.4c0 3.4 3.4 4.6 6 3" stroke="${ink}" stroke-width="2" stroke-linecap="round" fill="none"/>
    <g stroke="${ink}" stroke-width="1.7" stroke-linecap="round" opacity="0.55" fill="none">
      <path d="M13.6 37.2l6.6 1.1"/><path d="M13.6 41.8l6.6-1.1"/>
      <path d="M50.4 37.2l-6.6 1.1"/><path d="M50.4 41.8l-6.6-1.1"/>
    </g>`;
}

/** 深色脸用浅色描线，浅色脸用深色描线，避免黑猫的鼻子/胡须看不见 */
function contrastInk(hex) {
  const { r, g, b } = parseHex(hex);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance < 0.42 ? '#f7f1e7' : shade(hex, -0.62);
}

/**
 * 生成一个品种的棋子 SVG。
 * @param {object} species 主题里的品种数据
 * @param {string} themeId 主题 id（只影响嘴部装饰风格）
 * @param {string} clipId clipPath 的 id，调用方需保证同页唯一
 */
export function speciesSvg(species, themeId = 'cat', clipId = 'am-clip') {
  const color = species?.color || '#f0f0f0';
  const pattern = (PATTERNS[species?.pattern] || PATTERNS.plain)(color);
  const earFill = pattern.earFill || shade(color, -0.12);
  const earInner = pattern.earInner || shade(color, 0.32);
  const eyeColor = species?.eye?.color || '#3a3a44';
  const eyeShape = species?.eye?.shape || 'round';
  const ink = pattern.ink || contrastInk(color);

  return `<svg viewBox="${VIEW_BOX}" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">
    <defs><clipPath id="${clipId}"><path d="${FACE}"/></clipPath></defs>
    <g>${earsSvg(species?.ear, earFill, earInner)}</g>
    <path d="${FACE}" fill="${color}"/>
    <g clip-path="url(#${clipId})">${pattern.face || ''}</g>
    <path d="${FACE}" fill="none" stroke="${shade(color, -0.45)}" stroke-width="1.1" opacity="0.35"/>
    <g>${eyesSvg(eyeColor, eyeShape)}</g>
    <g>${muzzleSvg(themeId, ink)}</g>
  </svg>`;
}
