/**
 * 主题与棋子渲染校验：三主题注册、词表校验、鸟类 8 品种、内联 SVG 约束、洗牌池数量。
 * 零依赖，直接导入生产模块断言；任一项失败 exit 1。
 *
 * 用法：node tools/verify-themes.mjs
 */
import { speciesSvg, PART_VOCAB } from '../src/assets/svg.js';
import {
  THEMES,
  MIN_SPECIES,
  activeSpecies,
  activeSpeciesIds,
  getTheme,
  normalizeThemes,
  themeIds,
  validateTheme,
} from '../src/assets/themes/index.js';

let total = 0;
let failures = 0;
const check = (cond, msg, extra = '') => {
  total += 1;
  if (!cond) failures += 1;
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${msg}${extra ? ` — ${extra}` : ''}`);
};
const clone = (value) => JSON.parse(JSON.stringify(value));
const sameList = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);

/* 1. 三个主题已注册且顺序/默认正确 */
check(sameList(themeIds(), ['cat', 'dog', 'bird']), 'THEMES 已注册 cat / dog / bird 三套主题', themeIds().join(','));
check(getTheme('bird').id === 'bird' && getTheme('dog').id === 'dog', 'getTheme 能按 id 取到 bird / dog');
check(getTheme('no-such-theme') === THEMES[0] && getTheme(undefined).id === 'cat', 'getTheme 未知 id 回退第一个合法主题（cat）');
check(THEMES[0].id === 'cat', '默认主题仍为 cat');
check(THEMES.every((theme) => theme.id !== 'bird' || (theme.name === '鸟' && theme.icon === '🐦')), 'bird 主题元数据为 name=鸟 / icon=🐦');
check(MIN_SPECIES === 8 && THEMES.every((theme) => theme.species.length >= MIN_SPECIES), `每套主题品种数 ≥ ${MIN_SPECIES}`, THEMES.map((t) => `${t.id}:${t.species.length}`).join(' '));

/* 2. 每套主题通过校验且主题内品种 id 唯一 */
for (const theme of THEMES) {
  check(validateTheme(theme) === null, `${theme.id} 主题通过 validateTheme`);
  const ids = theme.species.map((s) => s.id);
  check(new Set(ids).size === ids.length, `${theme.id} 主题内品种 id 唯一`, `${ids.length} 个`);
}

/* 3. 鸟主题 8 个品种齐全、部件词表覆盖 */
const bird = getTheme('bird');
const birdIds = bird.species.map((s) => s.id);
const expectedBirdIds = ['penguin', 'owl', 'macaw', 'toucan', 'peacock', 'crane', 'flamingo', 'canary'];
check(expectedBirdIds.every((id) => birdIds.includes(id)), '8 个鸟 id 齐全', expectedBirdIds.filter((id) => !birdIds.includes(id)).join(',') || 'penguin owl macaw toucan peacock crane flamingo canary');
check(bird.species.every((s) => s.ear === 'none' && s.muzzle === 'beak' && s.beak), '鸟品种全部 ear=none / muzzle=beak / 带 beak');
const usedBeakShapes = new Set(bird.species.map((s) => s.beak.shape));
const usedCrests = new Set(bird.species.filter((s) => s.crest).map((s) => s.crest));
check(PART_VOCAB.beakShape.length >= 5 && PART_VOCAB.beakShape.every((shape) => usedBeakShapes.has(shape)), `鸟主题用齐 ${PART_VOCAB.beakShape.length} 种喙型`, PART_VOCAB.beakShape.join('/'));
check(PART_VOCAB.crest.length >= 3 && PART_VOCAB.crest.every((crest) => usedCrests.has(crest)), `鸟主题用齐 ${PART_VOCAB.crest.length} 种冠羽`, PART_VOCAB.crest.join('/'));
check(new Set(bird.species.map((s) => s.color)).size === bird.species.length, '8 个鸟品种底色互不相同');
check(
  PART_VOCAB.muzzle.join('/') === 'cat/dog/beak' &&
    PART_VOCAB.ear.includes('none') &&
    PART_VOCAB.eyeShape.length >= 4 &&
    PART_VOCAB.face.length >= 4,
  'PART_VOCAB 含完整部件词表（face/ear/pattern/eyeShape/muzzle/beakShape/crest）',
  `face=${PART_VOCAB.face.length} ear=${PART_VOCAB.ear.length} pattern=${PART_VOCAB.pattern.length} eye=${PART_VOCAB.eyeShape.length} muzzle=${PART_VOCAB.muzzle.length} beak=${PART_VOCAB.beakShape.length} crest=${PART_VOCAB.crest.length}`
);

/* 4. 所有品种 SVG 内联且无外部资源；clip id 由调用方前缀唯一派生 */
for (const theme of THEMES) {
  let bad = [];
  let clipOk = true;
  for (const species of theme.species) {
    const out = speciesSvg(species, theme.id, 'uniq7');
    const hasSvg = out.includes('<svg') && out.includes('viewBox="0 0 64 64"');
    const inlineOnly =
      !/<image\b/i.test(out) &&
      !/href\s*=\s*["'](?:https?:)?\/\//i.test(out) &&
      !/xlink:href/i.test(out) &&
      !/url\(\s*["']?(?:https?:)?\/\//i.test(out) &&
      !/<(?:script|iframe|foreignObject|img)\b/i.test(out);
    if (!hasSvg || !inlineOnly) bad.push(species.id);
    if (
      !out.includes(`id="uniq7"`) ||
      !out.includes('clip-path="url(#uniq7)"') ||
      !out.includes('id="uniq7-fur"') ||
      !out.includes('url(#uniq7-light)') ||
      !out.includes('url(#uniq7-glow)')
    ) {
      clipOk = false;
    }
  }
  check(bad.length === 0, `${theme.id} 全部品种 SVG 含 <svg 与 viewBox="0 0 64 64" 且无 <image/外链`, bad.join(',') || `${theme.species.length} 个`);
  check(clipOk, `${theme.id} 全部品种的 clip id 由 clipId 派生且互相隔离`);
}
check(speciesSvg(bird.species[0], 'bird', 'a1') !== speciesSvg(bird.species[0], 'bird', 'b2'), '不同 clipId 生成不同 SVG 字符串');

/* 5. 非法样本全部被 validateTheme 拒绝 */
const validBase = clone(THEMES[0]);
check(validateTheme(validBase) === null, '基准合法主题（改动前）通过校验');
const illegalCases = [
  ['非法 face', (t) => { t.species[0].face = 'hexagon'; }],
  ['非法 ear', (t) => { t.species[0].ear = 'wings'; }],
  ['非法 pattern', (t) => { t.species[0].pattern = 'mystery'; }],
  ['非法 eye.shape', (t) => { t.species[0].eye.shape = 'star'; }],
  ['非法 muzzle', (t) => { t.species[0].muzzle = 'snout'; }],
  ['beak 缺 shape', (t) => { t.species[0].muzzle = 'beak'; t.species[0].beak = { color: '#f4a000' }; }],
  ['beak 缺 color', (t) => { t.species[0].muzzle = 'beak'; t.species[0].beak = { shape: 'cone' }; }],
  ['beak 非法 color', (t) => { t.species[0].muzzle = 'beak'; t.species[0].beak = { shape: 'cone', color: 'orange' }; }],
  ['muzzle=beak 但缺 beak', (t) => { t.species[0].muzzle = 'beak'; delete t.species[0].beak; }],
  ['非法 beak.shape', (t) => { t.species[0].muzzle = 'beak'; t.species[0].beak = { shape: 'dagger', color: '#f4a000' }; }],
  ['非法 crest', (t) => { t.species[0].crest = 'horns'; }],
  ['重复 species id', (t) => { t.species[1].id = t.species[0].id; }],
  ['品种数 < 8', (t) => { t.species = t.species.slice(0, 7); }],
];
for (const [label, mutate] of illegalCases) {
  const sample = clone(validBase);
  mutate(sample);
  const error = validateTheme(sample);
  check(typeof error === 'string' && error.length > 0, `非法样本被拒：${label}`, error || '');
}

/* 6. normalizeThemes 拒绝重复主题 id（保留先出现者并告警）；同时过滤非法主题 */
const originalWarn = console.warn;
let warnings = [];
console.warn = (...args) => { warnings.push(args.join(' ')); };
let deduped;
let filtered;
try {
  deduped = normalizeThemes([clone(THEMES[0]), clone(THEMES[1]), clone(THEMES[0]), clone(THEMES[2])]);
  filtered = normalizeThemes([clone(THEMES[0]), { id: 'bad', name: '坏', species: [] }, clone(THEMES[1])]);
} finally {
  console.warn = originalWarn;
}
check(deduped.length === 3 && sameList(deduped.map((t) => t.id), ['cat', 'dog', 'bird']), 'normalizeThemes 拒绝重复主题 id 并忽略后者', deduped.map((t) => t.id).join(','));
check(warnings.some((line) => line.includes('重复主题 id')), 'normalizeThemes 对重复主题 id 给出告警');
check(filtered.length === 2 && sameList(filtered.map((t) => t.id), ['cat', 'dog']), 'normalizeThemes 过滤非法主题不阻塞其他主题');

/* 7. activeSpecies / activeSpeciesIds 在 kinds=5/6 下对三套主题都正确 */
for (const theme of THEMES) {
  const pool = new Set(theme.species.map((s) => s.id));
  let ok = true;
  let detail = '';
  for (const kinds of [5, 6]) {
    for (let lv = 1; lv <= 50; lv += 1) {
      const ids = activeSpeciesIds(theme, lv, kinds);
      const species = activeSpecies(theme, lv, kinds);
      if (ids.length !== kinds || new Set(ids).size !== kinds) { ok = false; detail = `kinds=${kinds} lv=${lv} ids=${ids.join(',')}`; break; }
      if (!ids.every((id) => pool.has(id))) { ok = false; detail = `kinds=${kinds} lv=${lv} 越界 ${ids.join(',')}`; break; }
      if (species.length !== kinds || species.some((s, i) => !s || s.id !== ids[i] || !pool.has(s.id))) {
        ok = false;
        detail = `kinds=${kinds} lv=${lv} activeSpecies 不一致`;
        break;
      }
    }
    if (!ok) break;
  }
  check(ok, `${theme.id} 在 kinds=5/6（1..50 关）下返回正确数量且 id 属于本主题池`, detail || '');
}

/* 汇总 */
const summary = failures === 0 ? `RESULT: PASS（${total} 项全部通过）` : `RESULT: FAIL（${failures}/${total} 项失败）`;
console.log(summary);
process.exit(failures === 0 ? 0 : 1);
