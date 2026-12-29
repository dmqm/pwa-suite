/**
 * 内联 SVG 棋子美术：把动物拆成「冠羽 + 耳朵 + 脸型 + 毛色渐变 + 花纹 + 眼睛 + 口鼻/喙」若干部件，
 * 品种数据只决定每个部件用哪一种，新增主题不需要改渲染流程。
 * 所有部件词表都由本文件的渲染表 key 派生，主题校验器共用同一来源；所有 id 由调用方 clipId 派生，
 * 同一页面渲染多枚棋子也不会互相污染。全部为内联矢量，不加载任何外部图片。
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

/** 耳形部件；`mirror: false` 时只画左侧不镜像，`none` 在词表里表示无耳（跳过整层） */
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
  /* ---- 鸟类花纹 ---- */
  penguinBelly: () => ({
    face: `<path d="M11 34.5c0-6.2 3-10.8 8-13.4 3.8 4 8.6 5.8 13 5.8s9.2-1.8 13-5.8c5 2.6 8 7.2 8 13.4 0 8-4 13.6-10.2 16 4 1.8 6.2 4.6 6.2 8.2-4.6 2.8-10.6 4-17 4s-12.4-1.2-17-4c0-3.6 2.2-6.4 6.2-8.2C15 48.1 11 42.5 11 34.5Z" fill="#f8f5ee"/>`,
  }),
  owlDisc: () => ({
    face: `<ellipse cx="32" cy="34" rx="21" ry="19" fill="#e9cfa2"/>
      <ellipse cx="32" cy="34" rx="21" ry="19" fill="none" stroke="#b48855" stroke-width="1.6" opacity="0.75"/>
      <path d="M32 16c-8.8 0-16 5.9-18 14.8 2.6 7.8 9.6 12.5 18 12.5s15.4-4.7 18-12.5C48 21.9 40.8 16 32 16Z" fill="#f4e6c8" opacity="0.72"/>
      <circle cx="22.6" cy="31.7" r="9.6" fill="none" stroke="#b48855" stroke-width="1.7" opacity="0.85"/>
      <circle cx="41.4" cy="31.7" r="9.6" fill="none" stroke="#b48855" stroke-width="1.7" opacity="0.85"/>
      <path d="M32 16.5v7" stroke="#b48855" stroke-width="1.4" stroke-linecap="round" opacity="0.7"/>`,
    crestFill: '#6e4526',
  }),
  macawPatch: () => ({
    face: `<path d="M13 31.2c0-9.2 7.6-15.8 19-15.8s19 6.6 19 15.8c0 6.8-4.6 11.4-11.6 12.8-2.2 4.4-5 6.4-7.4 6.4s-5.2-2-7.4-6.4C17.6 42.6 13 38 13 31.2Z" fill="#f9f3e8"/>
      <g stroke="#a3221b" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="0.68">
        <path d="M15.8 21.6c4.6 1.8 7.8 4.4 9.4 8.2"/>
        <path d="M48.2 21.6c-4.6 1.8-7.8 4.4-9.4 8.2"/>
      </g>
      <path d="M15.4 40.4c2.6 5.2 8.6 9 16.6 9s14-3.8 16.6-9c-1.8 8.4-8.4 14.2-16.6 14.2s-14.8-5.8-16.6-14.2Z" fill="#2f66c4" opacity="0.55"/>`,
    crestFill: '#f6c93b',
  }),
  toucanThroat: () => ({
    face: `<circle cx="22.6" cy="31.2" r="8.6" fill="#3f8fd8" opacity="0.62"/>
      <circle cx="41.4" cy="31.2" r="8.6" fill="#3f8fd8" opacity="0.62"/>
      <path d="M10.5 36.4c5 4.4 13 6.6 21.5 6.6s16.5-2.2 21.5-6.6c0 12.6-9.2 21.6-21.5 21.6S10.5 49 10.5 36.4Z" fill="#f8f5ee"/>
      <path d="M10.5 36.4c5 3.6 13 5.4 21.5 5.4s16.5-1.8 21.5-5.4" stroke="#f6c431" stroke-width="2.4" fill="none"/>`,
  }),
  peacockSheen: () => ({
    face: `<path d="M12 30c1.8-8.8 9.4-14 20-14s18.2 5.2 20 14c-3.4 5-9.6 7.8-20 7.8s-16.6-2.8-20-7.8Z" fill="#1c3f9e" opacity="0.72"/>
      <g stroke="#f3c84b" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.9">
        <path d="M15 39.4c3.8 2.2 8.4 3.4 12.4 3.4"/>
        <path d="M49 39.4c-3.8 2.2-8.4 3.4-12.4 3.4"/>
      </g>
      <path d="M13.5 43.5c4.4 5.8 10.6 9 18.5 9s14.1-3.2 18.5-9c-1.4 8-8 13.5-18.5 13.5S14.9 51.5 13.5 43.5Z" fill="#0f6f6d" opacity="0.85"/>`,
    crestFill: '#1ba6a2',
  }),
  craneNeck: () => ({
    face: `<path d="M11 38c5.2 4.4 12.6 6.8 21 6.8s15.8-2.4 21-6.8c0 12.4-9.2 21.2-21 21.2S11 50.4 11 38Z" fill="#2b2e33"/>
      <ellipse cx="32" cy="14.6" rx="6.4" ry="3" fill="#e04132"/>
      <path d="M11.5 33.2c4.2-1.8 8.6-2.6 12.8-2.4l-.5 3.2c-4-.2-8 .6-11.6 2.1Z" fill="#2b2e33"/>
      <path d="M52.5 33.2c-4.2-1.8-8.6-2.6-12.8-2.4l.5 3.2c4-.2 8 .6 11.6 2.1Z" fill="#2b2e33"/>`,
  }),
  flamingoBlush: () => ({
    face: `<ellipse cx="20" cy="42.5" rx="8.6" ry="6" fill="#ffd7d9" opacity="0.62"/>
      <ellipse cx="44" cy="42.5" rx="8.6" ry="6" fill="#ffd7d9" opacity="0.62"/>
      <ellipse cx="32" cy="16.5" rx="11" ry="4.6" fill="#e76071" opacity="0.5"/>
      <g stroke="#d65064" stroke-width="1.6" fill="none" opacity="0.55" stroke-linecap="round">
        <path d="M15.5 25c2.2 2.4 3.4 5.2 3.8 8.2"/>
        <path d="M48.5 25c-2.2 2.4-3.4 5.2-3.8 8.2"/>
      </g>`,
  }),
  canaryCheek: () => ({
    face: `<circle cx="19.2" cy="41.8" r="6.4" fill="#f28a2c" opacity="0.92"/>
      <circle cx="44.8" cy="41.8" r="6.4" fill="#f28a2c" opacity="0.92"/>
      <circle cx="19.2" cy="41.8" r="6.4" fill="none" stroke="#d96f1c" stroke-width="1" opacity="0.5"/>
      <circle cx="44.8" cy="41.8" r="6.4" fill="none" stroke="#d96f1c" stroke-width="1" opacity="0.5"/>
      <path d="M13 50.5c4.8 4 11 6 19 6s14.2-2 19-6c-1.8 6.2-8.6 10-19 10s-17.2-3.8-19-10Z" fill="#f7b23a" opacity="0.65"/>`,
    crestFill: '#f6a62d',
  }),
};

/** 喙型部件（鸟主题）：每种返回以 color 为主色的内联 SVG，位置对齐脸部中下方 */
const BEAKS = {
  cone: (color) => {
    const dark = shade(color, -0.42);
    const light = shade(color, 0.38);
    return `<path d="M32 49.2 24.4 39.2c4.9-1.7 10.3-1.7 15.2 0Z" fill="${color}" stroke="${dark}" stroke-width="0.9" stroke-linejoin="round"/>
      <path d="M27.2 40.3c3-.9 6.6-.9 9.6 0" stroke="${light}" stroke-width="1.1" stroke-linecap="round" fill="none" opacity="0.8"/>`;
  },
  hook: (color) => {
    const upper = shade(color, -0.62);
    const lower = color;
    return `<path d="M23.5 37.3c4.9-2 12.1-2 17 0 1.3 5.9-.9 10.8-5.7 13.9-1.4.8-3 .4-3.7-.8 2.2-.9 3.7-2.7 4.3-5.4-3.7 1.7-8.8 1.4-11.2-1.2Z" fill="${upper}" stroke="${shade(color, -0.78)}" stroke-width="0.7" stroke-linejoin="round"/>
      <path d="M24.8 43.3c2.7 1.5 6.4 1.7 9.3.3-.4 3-2.5 5.5-5.3 6.9-1.8.9-3.7.2-4.3-1.6-.5-1.7-.4-3.6.3-5.6Z" fill="${lower}" stroke="${shade(color, -0.5)}" stroke-width="0.7" stroke-linejoin="round"/>
      <path d="M28.2 38.7c3.2-.8 6.8-.7 9.6.2" stroke="${shade(color, 0.35)}" stroke-width="1" stroke-linecap="round" fill="none" opacity="0.65"/>`;
  },
  long: (color) => {
    const dark = shade(color, -0.42);
    const light = shade(color, 0.35);
    return `<path d="M28.8 37.2h6.4L33.4 53.6c-.3 2.1-2.5 2.1-2.8 0Z" fill="${color}" stroke="${dark}" stroke-width="0.8" stroke-linejoin="round"/>
      <path d="M32 40.4v13" stroke="${light}" stroke-width="0.9" stroke-linecap="round" opacity="0.6"/>`;
  },
  toucan: (color) => {
    const dark = shade(color, -0.34);
    const light = shade(color, 0.36);
    return `<path d="M18.4 43.4c2.2-4.2 7-6.4 13.6-6.4s11.4 2.2 13.6 6.4c1.6 3-.4 6.8-4.6 8.9-2.8 1.4-5.9 2.1-9 2.1s-6.2-.7-9-2.1c-4.2-2.1-6.2-5.9-4.6-8.9Z" fill="${color}" stroke="${dark}" stroke-width="0.9" stroke-linejoin="round"/>
      <path d="M22.6 48.4c2.9 1.8 6.2 2.7 9.4 2.7s6.5-.9 9.4-2.7" stroke="#d9482b" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.85"/>
      <path d="M32 37.6v9.2" stroke="${dark}" stroke-width="1" opacity="0.65"/>
      <path d="M21.2 41.8c2.8-2.1 6.6-3.3 10.8-3.3" stroke="${light}" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="0.85"/>`;
  },
  curved: (color) => {
    const dark = shade(color, -0.32);
    const light = shade(color, 0.42);
    return `<path d="M25 37.8c4.4-1.6 9.6-1.6 14 0 .2 5.4-2.4 10.2-7 12.8-2.2 1.2-4.4 1.4-6.2.4l4.2-3.4c1.4-1.2 2.1-3 2-5.2-2.2 1.2-5 1.2-7-.2Z" fill="${color}" stroke="${dark}" stroke-width="0.8" stroke-linejoin="round"/>
      <path d="M28.2 48.8c2.2-.6 3.8-2.2 4.6-4.8.4 3.4-.8 6.6-3.4 8.8-1.2 1-2.8 1.2-4 .6l2.8-2.6Z" fill="#26262c"/>
      <path d="M27.4 39.6c2.9-.8 6.2-.8 9-.1" stroke="${light}" stroke-width="1" stroke-linecap="round" fill="none" opacity="0.8"/>`;
  },
};

/** 冠羽部件（在头部轮廓与耳朵之前绘制，位于最底层，基座会被头部盖住） */
const CRESTS = {
  tuft: (color) => {
    const dark = shade(color, -0.22);
    return `<g fill="${color}" stroke="${shade(color, -0.45)}" stroke-width="0.7" stroke-linejoin="round">
      <path d="M24.2 15.5c-3.4-3.8-3.8-8.6-1-12.2 2.9 2.4 4.4 6.2 4.8 10.8Z"/>
      <path d="M27.4 15.2c-2-5.4-.8-10.4 3.8-13.6 2.4 4.4 2 9.2-.8 13.8Z"/>
      <path d="M32.4 14.8c.4-6 2.6-10.4 6.6-12.6 1.2 4.6-.2 8.8-3.6 12.8Z"/>
    </g>
    <path d="M30.6 14.4c-1-4.4-.2-8 1.8-10.8" stroke="${dark}" stroke-width="0.9" stroke-linecap="round" fill="none" opacity="0.7"/>`;
  },
  crown: (color) => {
    const dark = shade(color, -0.34);
    const light = shade(color, 0.28);
    return `<path d="M22.5 15.5 19.5 3.4l7.4 5.4 5.1-7.6 4.4 7.6 7.8-5.2-2.6 11.9Z" fill="${color}" stroke="${dark}" stroke-width="0.8" stroke-linejoin="round"/>
      <path d="M32 13.6V4.2M25.4 14.4l-1.4-7M38.8 14.4l1.6-6.8" stroke="${light}" stroke-width="1.1" stroke-linecap="round" opacity="0.75"/>`;
  },
  fan: (color) => {
    const edge = shade(color, -0.38);
    const light = shade(color, 0.16);
    const feather = (d) =>
      `<path d="${d}" fill="${light}" stroke="${edge}" stroke-width="0.7" stroke-linejoin="round"/>`;
    const eye = (cx, cy, r) =>
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f6c945"/><circle cx="${cx}" cy="${cy}" r="${(
        r * 0.58
      ).toFixed(2)}" fill="#2d55b0"/><circle cx="${cx}" cy="${cy}" r="${(r * 0.24).toFixed(2)}" fill="#15245c"/>`;
    return `${feather('M31 19C27 12 25 6 25.5 1c5 2.6 7.2 8.2 7 15.5Z')}
      ${feather('M33 18.6c4-6.4 6.6-12 6.4-17.2-5 2.8-7.6 8.2-7.8 15.6Z')}
      ${feather('M30.4 19.6c-6.6-2.2-12.4-6.6-15.4-12.4 5.8.2 12 3.8 16 9.6Z')}
      ${feather('M33.6 19.6c6.6-2.2 12.4-6.6 15.4-12.4-5.8.2-12 3.8-16 9.6Z')}
      ${eye(32, 5.4, 3.1)}
      ${eye(19.4, 10.4, 2.9)}
      ${eye(44.6, 10.4, 2.9)}`;
  },
};

/** 口鼻部件（按 species.muzzle 查表）：cat / dog 沿用原坐标，beak 交由 BEAKS 绘制 */
const MUZZLES = {
  cat: (species, { ink }) => `<path d="M32 40.1l-3-2.1h6z" fill="#e8898c"/>
    <path d="M32 40.1v2.2M32 42.3c0 3.2-3.4 4.5-6 3M32 42.3c0 3.2 3.4 4.5 6 3" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" fill="none"/>
    <g stroke="${ink}" stroke-width="1.55" stroke-linecap="round" opacity="0.58" fill="none">
      <path d="M13.5 37.2l7 1"/><path d="M13.5 41.6l7-1"/>
      <path d="M50.5 37.2l-7 1"/><path d="M50.5 41.6l-7-1"/>
    </g>`,
  dog: (species, { ink }) => `<ellipse cx="32" cy="43.5" rx="12.7" ry="8.4" fill="#ffffff" opacity="0.4"/>
      <ellipse cx="32" cy="40.2" rx="4.7" ry="3.5" fill="#25252a"/>
      <ellipse cx="30.9" cy="39.1" rx="1.2" ry="0.8" fill="#6d6d72" opacity="0.7"/>
      <path d="M32 43.6v2.3M32 45.9c-1.8 2.1-5.1 2.1-6.8.3M32 45.9c1.8 2.1 5.1 2.1 6.8.3" stroke="${ink}" stroke-width="1.9" stroke-linecap="round" fill="none"/>`,
  beak: (species) => {
    const beak = species?.beak && typeof species.beak === 'object' ? species.beak : {};
    const draw = BEAKS[beak.shape] || BEAKS.cone;
    return draw(beak.color || '#f2a63b');
  },
};

/** 部件词表：全部由上方渲染表的实际 key 派生，渲染与校验共用这一份来源 */
export const PART_VOCAB = Object.freeze({
  face: Object.freeze(Object.keys(FACE_SHAPES)),
  ear: Object.freeze(['none', ...Object.keys(EAR_SHAPES)]),
  pattern: Object.freeze(Object.keys(PATTERNS)),
  eyeShape: Object.freeze(Object.keys(EYE_SIZE)),
  muzzle: Object.freeze(Object.keys(MUZZLES)),
  beakShape: Object.freeze(Object.keys(BEAKS)),
  crest: Object.freeze(Object.keys(CRESTS)),
});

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
  if (ear === 'none') return '';
  const shape = EAR_SHAPES[ear] || EAR_SHAPES.round;
  const left = `<g fill="${fill}">${shape.shape}</g><g fill="${inner}">${shape.inner}</g>
    <path d="M15 12c2 5 6 8 10 9" stroke="${shade(fill, -0.28)}" stroke-width="1.2" opacity="0.4" fill="none"/>`;
  if (shape.mirror === false) return left;
  return `${left}<g transform="translate(64 0) scale(-1 1)">${left}</g>`;
}

function crestSvg(crest, fill) {
  if (!crest) return '';
  const draw = CRESTS[crest];
  return draw ? `<g>${draw(fill)}</g>\n    ` : '';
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

function resolveMuzzle(species, themeId) {
  const muzzle = species?.muzzle;
  if (typeof muzzle === 'string' && MUZZLES[muzzle]) return muzzle;
  // 旧数据缺失 muzzle 时的回退：狗主题走 dog，其余（猫等）走 cat
  return themeId === 'dog' ? 'dog' : 'cat';
}

function contrastInk(hex) {
  const { r, g, b } = parseHex(hex);
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance < 0.4 ? '#f8f2e8' : shade(hex, -0.66);
}

/**
 * 生成一枚品种棋子。
 * 分层：冠羽 → 耳朵（none 跳过）→ 头部轮廓 → 裁切内花纹与柔光 → 眼睛 → 口鼻/喙。
 * @param {object} species 主题里的品种数据
 * @param {string} themeId 主题 id（仅在旧数据缺 muzzle 时用于回退）
 * @param {string} clipId 本页唯一的 id 前缀
 */
export function speciesSvg(species, themeId = 'cat', clipId = 'am-clip') {
  const color = species?.color || '#f0f0f0';
  const pattern = (PATTERNS[species?.pattern] || PATTERNS.plain)(color);
  const face = FACE_SHAPES[species?.face] || FACE_SHAPES.round;
  const earFill = pattern.earFill || shade(color, -0.12);
  const earInner = pattern.earInner || shade(color, 0.34);
  const crestFill = pattern.crestFill || shade(color, -0.15);
  const eyeColor = species?.eye?.color || '#3a3a44';
  const eyeShape = species?.eye?.shape || 'round';
  const ink = pattern.ink || contrastInk(color);
  const muzzle = MUZZLES[resolveMuzzle(species, themeId)] || MUZZLES.cat;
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
    ${crestSvg(species?.crest, crestFill)}<g>${earsSvg(species?.ear, earFill, earInner)}</g>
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
    <g>${muzzle(species, { ink })}</g>
  </svg>`;
}
