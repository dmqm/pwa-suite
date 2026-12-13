/**
 * 内联 SVG 棋子美术：猫/狗共用「耳朵 + 脸型 + 毛色渐变 + 花纹 + 眼睛 + 口鼻」组合。
 * 品种数据只决定每个部件用哪一种，新增主题不需要改这里；所有 id 由调用方的 clipId 派生，
 * 同一页面渲染多枚棋子也不会互相污染。
 */

const VIEW_BOX = '0 0 64 64';

const FACE_SHAPES = {
  round:
    'M32 11.5c13.6 0 22 8.1 22 20v11.7c0 10.4-9.4 17.3-22 17.3S10 53.6 10 43.2V31.5c0-11.9 8.4-20 22-20Z',
  wide:
    'M32 11c15.1 0 24 7.2 24 18.7v10.6c0 10.4-10.4 18.2-24 18.2S8 50.7 8 40.3V29.7C8 18.2 16.9 11 32 11Z',
  wedge:
    'M32 10.5c9.4 0 16.8 5.1 19.3 13.3l2.4 8c3.4 10.9-6.3 22.1-21.7 22.1S10.9 42.7 14.3 31.8l2.4-8C19.2 15.6 22.6 10.5 32 10.5Z',
  fluff:
    'M32 10c5.6 0 9.7 1.8 12.6 4.4 2.9-1.4 6.2-.8 8.3 1.4 2.2 2.2 2.7 5.5 1.4 8.3 2.7 2.9 4.7 7 4.7 12.2v8.2C59 54.4 48.1 61 32 61S5 54.4 5 44.5v-8.2c0-5.2 2-9.3 4.7-12.2-1.3-2.8-.8-6.1 1.4-8.3 2.1-2.2 5.4-2.8 8.3-1.4C22.3 11.8 26.4 10 32 10Z',
};

const EAR_SHAPES = {
  round: {
    shape: '<circle cx="16" cy="13" r="9.2"/>',
    inner: '<circle cx="16.2" cy="13.7" r="4.8"/>',
  },
  pointed: {
    shape: '<path d="M11.5 30.5 14 3.5 30.5 12.5Z"/>',
    inner: '<path d="M15.8 24.4 17.2 10.7 25.4 15.6Z"/>',
  },
  triangular: {
    shape: '<path d="M10.5 30 14.3 4.8 31.5 12.9Z"/>',
    inner: '<path d="M15 24.4 17.4 12.1 27.2 16.5Z"/>',
  },
  big: {
    shape: '<path d="M7.5 31 12 1.5 32.5 10.5Z"/>',
    inner: '<path d="M12.7 25.3 16 8.3 28.3 13.8Z"/>',
  },
  bat: {
    shape: '<path d="M8.5 31c-1.2-8.7 1-21.3 4.9-25.8 3.4-4 9 .7 13.8 7.4Z"/>',
    inner: '<path d="M13 26.4c-.4-6.7.9-15.8 3-19.1 1.4-2.2 4.4.6 7.3 5.1Z"/>',
  },
  tufted: {
    shape: '<path d="M10.8 30 14 4.2l4.3 6.1 4.7-4.6 7.2 8.2Z"/>',
    inner: '<path d="M15.4 24.5 17.3 10.9l2.8 4.1 3-3.3 3.9 5.2Z"/>',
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
  fluffyDrop: {
    shape:
      '<path d="M11 17c-3.6-3.4-6.6.2-5.6 5.2.6 3-.8 5.6-1 8.6-.3 4.4 3.4 6.6 7 5.4 4.6-1.6 5.6-7 4.6-12.2-.6-3.2-2.6-5.4-5-7Z"/>',
    inner:
      '<path d="M11 21.5c-2-1.8-3.8.4-3.2 3.4.4 2.2-.4 4.4-.2 6.2.2 2.6 2.4 3.6 4.4 2.6 2.6-1.2 3.2-4.8 2.4-8-.4-2-1.8-3.4-3.4-4.2Z"/>',
  },
};

const EYE_SIZE = {
  round: [6.2, 6.4],
  almond: [6.8, 4.5],
  soft: [6.1, 5.5],
  wide: [7, 7],
};

const PATTERNS = {
  plain: () => ({}),
  innerEar: () => ({ earInner: '#ffb8c6' }),
  stripes: (color) => ({
    face: `<g stroke="${shade(color, -0.34)}" stroke-width="3.4" stroke-linecap="round" fill="none" opacity="0.92">
      <path d="M21.5 14.5c2.4 5.2 2.3 10.4.3 16"/>
      <path d="M31 11.8c2.3 6 2.2 12 .3 18.2"/>
      <path d="M40.5 14.5c1.8 4.7 1.7 9.3-.2 14"/>
    </g>`,
  }),
  cowPatch: () => ({
    face: `<path d="M10 31.5c0-12 8-20 19-20 7.2 0 11.6 4.2 11.6 10.1 0 5.3-4.3 8.6-11.4 10.5-7.2 1.9-13.4 1.7-19.2-.6Z" fill="#2f3035"/>
      <path d="M46 13.2c5.2 2.9 8.7 8.1 10 14.4-4.1 2.1-8.8.8-11.2-3.1-2.4-3.9-1.6-8.2 1.2-11.3Z" fill="#3a3b40" opacity="0.85"/>`,
    earFill: '#303137',
  }),
  calicoPatch: () => ({
    face: `<path d="M37 10.5c9.4 2.1 15.2 9.2 15.5 18.8-5.7 4.3-13.3 3.2-17-1.6-3.2-4.2-1.8-12.7 1.5-17.2Z" fill="#e89b45"/>
      <path d="M10.5 28.5c1.4-7.3 6.4-11.8 12.2-10.8 4.2.7 6 5.1 3.9 9.4-2.1 4.3-9 6.9-16.1 4.7Z" fill="#494149"/>
      <path d="M31 10.2c4.8 0 8.4 2.5 10.1 6.2-3.8 4.6-9.7 5.4-13.7 1.9-2.5-2.2-2-5.8.6-7.3.9-.5 1.9-.8 3-.8Z" fill="#e89b45"/>`,
  }),
  pointMask: () => ({
    face: `<path d="M15 26c2.4-10.2 8.8-15.4 17-15.4S46.6 15.8 49 26c1.4 5.9-2.2 9-7.1 9H22.1c-4.9 0-8.5-3.1-7.1-9Z" fill="#5b4636"/>
      <ellipse cx="32" cy="44.5" rx="15.4" ry="12" fill="#6d5443" opacity="0.96"/>`,
    earFill: '#5b4636',
    earInner: '#3d2f26',
    ink: '#efe3cf',
  }),
  ragdollMask: () => ({
    face: `<path d="M14 26c2.4-9.8 9-15.4 18-15.4S47.6 16.2 50 26c1.4 5.8-2.2 9-7.1 9H21.1c-4.9 0-8.5-3.2-7.1-9Z" fill="#6b7488" opacity="0.94"/>
      <ellipse cx="32" cy="44.5" rx="14.5" ry="10.8" fill="#727c91" opacity="0.92"/>
      <path d="M30 11.5h4v18.8c0 2.9-4 2.9-4 0Z" fill="#fff8ec" opacity="0.9"/>
      <path d="M24.5 48.5c2.4 2.9 5 4.3 7.5 4.3s5.1-1.4 7.5-4.3" stroke="#fff8ec" stroke-width="2.8" stroke-linecap="round" fill="none"/>
      <g fill="#fff8ec" opacity="0.68">
        <path d="M10.5 35.5c2.2-1 4.2-.1 5 2.1-2.1 1.3-3.9.6-5-2.1Z"/>
        <path d="M53.5 35.5c-2.2-1-4.2-.1-5 2.1 2.1 1.3 3.9.6 5-2.1Z"/>
      </g>`,
    earFill: '#727c91',
    earInner: '#b8bdcb',
    ink: '#f8f1e5',
  }),
  tabbyBands: (color) => ({
    face: `<g stroke="${shade(color, -0.38)}" stroke-width="4.6" stroke-linecap="round" fill="none" opacity="0.9">
      <path d="M20.5 13.8c1.7 3.7 1.9 7.2 1 10.7"/>
      <path d="M32 11.2c2 4.5 2 8.8.4 13.4"/>
      <path d="M43.5 13.8c-1.7 3.7-1.9 7.2-1 10.7"/>
    </g>
    <path d="M26.2 21.8l5.8 3.2 5.8-3.2" stroke="${shade(color, -0.42)}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
    <g fill="${shade(color, -0.3)}" opacity="0.8">
      <ellipse cx="19.5" cy="31" rx="3.6" ry="2.5"/>
      <ellipse cx="44.5" cy="31" rx="3.6" ry="2.5"/>
      <ellipse cx="32" cy="27.5" rx="2.7" ry="2.1"/>
    </g>`,
  }),
  browMark: () => ({
    face: `<ellipse cx="22.5" cy="23.5" rx="4.8" ry="2.6" fill="#fff8ec"/>
      <ellipse cx="41.5" cy="23.5" rx="4.8" ry="2.6" fill="#fff8ec"/>
      <path d="M19 44c4.2 3.6 9 5.4 13 5.4s8.8-1.8 13-5.4c0 7.8-5.8 13.4-13 13.4S19 51.8 19 44Z" fill="#fff8ec"/>`,
    earFill: '#e0a052',
  }),
  bib: () => ({
    face: `<path d="M10 34c0 14.1 9.2 23.5 22 23.5S54 48.1 54 34c-11.4 6.8-32.6 6.8-44 0Z" fill="#fff8ee"/>`,
  }),
  mask: () => ({
    face: `<path d="M10 30c0-12.2 9.5-19 22-19s22 6.8 22 19c0 4.1-2.1 6.3-5.3 6.3H15.3C12.1 36.3 10 34.1 10 30Z" fill="#4c505b"/>
      <path d="M32 12.5v18" stroke="#f4f5f7" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="32" cy="46.5" rx="12.6" ry="8.2" fill="#f4f5f7"/>`,
    earFill: '#4c505b',
    earInner: '#33363e',
  }),
  collar: () => ({
    face: `<path d="M10.5 36c7.7 4.6 35.3 4.6 43 0 0 12.4-9.4 21.2-21.5 21.2S10.5 48.4 10.5 36Z" fill="#f5f3ef"/>`,
  }),
  blaze: () => ({
    face: `<path d="M27.5 10.5h9v23c0 4.8-9 4.8-9 0Z" fill="#f2f0ec"/>
      <ellipse cx="32" cy="47.5" rx="12.8" ry="7.6" fill="#f2f0ec"/>`,
  }),
  borderBlaze: () => ({
    face: `<path d="M28 10.2h8v23.3c0 4.5-8 4.5-8 0Z" fill="#f7f3ea"/>
      <path d="M10.5 37c7.8 4.3 35.2 4.3 43 0 0 11.8-9.4 20.2-21.5 20.2S10.5 48.8 10.5 37Z" fill="#f7f3ea"/>
      <path d="M23 53.2c2.4 3.2 5.5 4.8 9 4.8s6.6-1.6 9-4.8" stroke="#dc7048" stroke-width="3.4" stroke-linecap="round" fill="none"/>`,
    earFill: '#292a31',
    earInner: '#4c3c35',
  }),
  samoyedSmile: () => ({
    face: `<path d="M10 35c5.7 3.7 13.9 5.5 22 5.5s16.3-1.8 22-5.5c0 11.8-9.4 21.2-22 21.2S10 46.8 10 35Z" fill="#ece2cf"/>
      <ellipse cx="22.3" cy="23.4" rx="4.8" ry="2.6" fill="#ffffff"/>
      <ellipse cx="41.7" cy="23.4" rx="4.8" ry="2.6" fill="#ffffff"/>`,
  }),
  curly: (color) => ({
    face: `<g stroke="${shade(color, -0.34)}" stroke-width="2.3" stroke-linecap="round" fill="none" opacity="0.92">
      <path d="M16.5 20.8c1.6-2.4 4.6-2.2 5.4 1"/>
      <path d="M14.2 30.7c2.2-1.8 4.6-.8 4.6 2"/>
      <path d="M17 40.2c2.4-1.4 4.8-.2 4.6 2.4"/>
      <path d="M47.5 20.8c-1.6-2.4-4.6-2.2-5.4 1"/>
      <path d="M49.8 30.7c-2.2-1.8-4.6-.8-4.6 2"/>
      <path d="M47 40.2c-2.4-1.4-4.8-.2-4.6 2.4"/>
      <path d="M25.5 16.3c1.8-2 4.4-1.4 4.8 1.2"/>
      <path d="M38 16.3c-1.8-2-4.4-1.4-4.8 1.2"/>
      <path d="M22.5 49.5c2.2 1.8 4.5 2.4 6.4 1.5"/>
      <path d="M41.5 49.5c-2.2 1.8-4.5 2.4-6.4 1.5"/>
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
  const left = `<g fill="${fill}">${shape.shape}</g><g fill="${inner}">${shape.inner}</g>
    <path d="M15 12c2 5 6 8 10 9" stroke="${shade(fill, -0.28)}" stroke-width="1.2" opacity="0.4" fill="none"/>`;
  return `${left}<g transform="translate(64 0) scale(-1 1)">${left}</g>`;
}

function eyesSvg(color, shape) {
  const [rx, ry] = EYE_SIZE[shape] || EYE_SIZE.round;
  const pupilX = (rx * 0.6).toFixed(2);
  const pupilY = (ry * 0.7).toFixed(2);
  return [22.6, 41.4]
    .map(
      (cx) => `<g>
        <ellipse cx="${cx}" cy="31.7" rx="${rx + 0.7}" ry="${ry + 0.7}" fill="#fffdf7"/>
        <ellipse cx="${cx}" cy="31.9" rx="${rx}" ry="${ry}" fill="#f7f1e8"/>
        <ellipse cx="${cx}" cy="32.2" rx="${pupilX}" ry="${pupilY}" fill="${color}"/>
        <ellipse cx="${cx}" cy="32.35" rx="${(Number(pupilX) * 0.45).toFixed(2)}" ry="${(Number(pupilY) * 0.62).toFixed(2)}" fill="#232328"/>
        <circle cx="${cx + 1.5}" cy="30.1" r="1.55" fill="#ffffff"/>
        <circle cx="${cx - 1.2}" cy="33.3" r="0.8" fill="#ffffff" opacity="0.82"/>
        <path d="M${cx - rx - 1} ${31 - ry * 0.55}c${rx * 0.55} -2 ${rx * 1.4} -2 ${rx * 2 + 2} 0" stroke="#3b3029" stroke-width="0.9" stroke-linecap="round" fill="none" opacity="0.34"/>
      </g>`
    )
    .join('');
}

function muzzleSvg(themeId, ink) {
  if (themeId === 'dog') {
    return `<ellipse cx="32" cy="43.5" rx="12.7" ry="8.4" fill="#ffffff" opacity="0.4"/>
      <ellipse cx="32" cy="40.2" rx="4.7" ry="3.5" fill="#25252a"/>
      <ellipse cx="30.9" cy="39.1" rx="1.2" ry="0.8" fill="#6d6d72" opacity="0.7"/>
      <path d="M32 43.6v2.3M32 45.9c-1.8 2.1-5.1 2.1-6.8.3M32 45.9c1.8 2.1 5.1 2.1 6.8.3" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" fill="none"/>`;
  }
  return `<path d="M32 40.1l-3-2.1h6z" fill="#e8898c"/>
    <path d="M32 40.1v2.2M32 42.3c0 3.2-3.4 4.5-6 3M32 42.3c0 3.2 3.4 4.5 6 3" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" fill="none"/>
    <g stroke="${ink}" stroke-width="1.55" stroke-linecap="round" opacity="0.58" fill="none">
      <path d="M13.5 37.2l7 1"/><path d="M13.5 41.6l7-1"/>
      <path d="M50.5 37.2l-7 1"/><path d="M50.5 41.6l-7-1"/>
    </g>`;
}

function contrastInk(hex) {
  const { r, g, b } = parseHex(hex);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance < 0.4 ? '#f8f2e8' : shade(hex, -0.66);
}

/**
 * 生成一枚品种棋子。
 * @param {object} species 主题里的品种数据
 * @param {string} themeId 主题 id（影响猫/狗口鼻）
 * @param {string} clipId 本页唯一的 id 前缀
 */
export function speciesSvg(species, themeId = 'cat', clipId = 'am-clip') {
  const color = species?.color || '#f0f0f0';
  const pattern = (PATTERNS[species?.pattern] || PATTERNS.plain)(color);
  const face = FACE_SHAPES[species?.face] || FACE_SHAPES.round;
  const earFill = pattern.earFill || shade(color, -0.12);
  const earInner = pattern.earInner || shade(color, 0.34);
  const eyeColor = species?.eye?.color || '#3a3a44';
  const eyeShape = species?.eye?.shape || 'round';
  const ink = pattern.ink || contrastInk(color);
  const gradientId = `${clipId}-fur`;
  const lightId = `${clipId}-light`;
  const glowId = `${clipId}-glow`;

  return `<svg viewBox="${VIEW_BOX}" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">
    <defs>
      <clipPath id="${clipId}"><path d="${face}"/></clipPath>
      <radialGradient id="${gradientId}" cx="36%" cy="22%" r="82%">
        <stop offset="0" stop-color="${shade(color, 0.2)}"/>
        <stop offset="0.58" stop-color="${color}"/>
        <stop offset="1" stop-color="${shade(color, -0.18)}"/>
      </radialGradient>
      <linearGradient id="${lightId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/>
        <stop offset="0.52" stop-color="#ffffff" stop-opacity="0.02"/>
        <stop offset="1" stop-color="#ffffff" stop-opacity="0.12"/>
      </linearGradient>
      <radialGradient id="${glowId}" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#fff7dd" stop-opacity="0.48"/>
        <stop offset="1" stop-color="#fff7dd" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <g>${earsSvg(species?.ear, earFill, earInner)}</g>
    <path d="${face}" fill="url(#${gradientId})"/>
    <g clip-path="url(#${clipId})">
      <rect x="4" y="6" width="56" height="52" fill="url(#${lightId})"/>
      ${pattern.face || ''}
      <ellipse cx="32" cy="38" rx="23" ry="18" fill="url(#${glowId})"/>
      <g stroke="${shade(color, -0.42)}" stroke-width="1.15" stroke-linecap="round" fill="none" opacity="0.24">
        <path d="M13.5 26c3.2 1.2 4.7 3.2 5.1 5.7"/>
        <path d="M12.5 34c2.7.8 4.2 2.4 4.7 4.4"/>
        <path d="M50.5 26c-3.2 1.2-4.7 3.2-5.1 5.7"/>
        <path d="M51.5 34c-2.7.8-4.2 2.4-4.7 4.4"/>
      </g>
    </g>
    <path d="${face}" fill="none" stroke="${shade(color, -0.5)}" stroke-width="1.15" opacity="0.42"/>
    <g>${eyesSvg(eyeColor, eyeShape)}</g>
    <g>${muzzleSvg(themeId, ink)}</g>
  </svg>`;
}
