/**
 * 主题选择 UI：首次进入的主题选择弹层 + 设置面板里的切换。
 * 只负责渲染卡片与回调，不碰游戏状态。
 */

import { speciesSvg } from '../assets/svg.js';

/** 同页可能出现多组卡片，clipPath id 用递增序号保唯一 */
let previewSeq = 0;

/** 生成主题卡片（每张预览前若干个品种），返回 DocumentFragment */
export function buildThemeCards(themeList, { currentId = null, previewCount = 3, onSelect } = {}) {
  const fragment = document.createDocumentFragment();

  for (const theme of themeList) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'theme-card';
    card.dataset.theme = theme.id;
    card.setAttribute('aria-pressed', String(theme.id === currentId));
    if (theme.id === currentId) card.classList.add('active');

    const name = document.createElement('span');
    name.className = 'theme-name';
    name.textContent = theme.name;

    const preview = document.createElement('span');
    preview.className = 'theme-preview';
    theme.species.slice(0, previewCount).forEach((species) => {
      const box = document.createElement('span');
      box.className = 'preview-art';
      previewSeq += 1;
      box.innerHTML = speciesSvg(species, theme.id, `pickclip${previewSeq}`);
      preview.appendChild(box);
    });

    const check = document.createElement('span');
    check.className = 'theme-check';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = '✓';

    card.append(name, preview, check);
    card.addEventListener('click', () => {
      if (typeof onSelect === 'function') onSelect(theme.id);
    });
    fragment.appendChild(card);
  }

  return fragment;
}
