/**
 * 内联 SVG 棋子美术：猫头/狗头共用「脸 + 耳 + 花纹 + 眼 + 嘴」结构。
 * 主题数据决定颜色、花纹、眼色与耳形；新增主题只需提供数据，无需改这里。
 */

const FACE = 'M32 9.5c11.6 0 20.5 7.2 20.5 18.5v13c0 8.6-9.2 15-20.5 15S11.5 49.6 11.5 41V28C11.5 16.7 20.4 9.5 32 9.5Z';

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
};

const EYE_SIZE = {
  round: [5, 5.2],
  almond: [5.4, 3.6],
  soft: [4.9, 4.4],
  wide: [5.7, 5.7],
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
        <circle cx="${cx + 1}" cy="30.7" r="1.15" fill="#ffffff" opacity="0.92"/>
      </g>`
    )
    .join('');
}

function muzzleSvg(themeId, ink) {
  if (themeId === 'dog') {
    return `<ellipse cx="32" cy="44" rx="12" ry="8" fill="#ffffff" opacity="0.28"/>
      <ellipse cx="32" cy="40.6" rx="4" ry="3" fill="#2a2a30"/>
      <path d="M32 43.6v2.6M32 46.2c-1.8 2-5 2-6.6 .4M32 46.2c1.8 2 5 2 6.6 .4" stroke="#2a2a30" stroke-width="1.6" stroke-linecap="round" fill="none"/>`;
  }
  return `<path d="M32 40.4l-2.7-2h5.4z" fill="${ink}"/>
    <path d="M32 40.4c0 3.4-3.4 4.6-6 3M32 40.4c0 3.4 3.4 4.6 6 3" stroke="${ink}" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <g stroke="${ink}" stroke-width="1.2" stroke-linecap="round" opacity="0.5" fill="none">
      <path d="M14 37.5l6.5 1"/><path d="M14 41.5l6.5-1"/>
      <path d="M50 37.5l-6.5 1"/><path d="M50 41.5l-6.5-1"/>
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

  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">
    <defs><clipPath id="${clipId}"><path d="${FACE}"/></clipPath></defs>
    <g>${earsSvg(species?.ear, earFill, earInner)}</g>
    <path d="${FACE}" fill="${color}"/>
    <g clip-path="url(#${clipId})">${pattern.face || ''}</g>
    <path d="${FACE}" fill="none" stroke="${shade(color, -0.45)}" stroke-width="1.1" opacity="0.35"/>
    <g>${eyesSvg(eyeColor, eyeShape)}</g>
    <g>${muzzleSvg(themeId, ink)}</g>
  </svg>`;
}
