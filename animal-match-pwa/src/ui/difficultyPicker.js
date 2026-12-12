/**
 * 难度选择 UI：设置面板里的三张卡片。只负责渲染与回调，不碰游戏状态。
 */

import { DIFFICULTIES } from '../game/difficulty.js';

/** 生成难度卡片，返回 DocumentFragment */
export function buildDifficultyCards({ currentId = null, onSelect } = {}) {
  const fragment = document.createDocumentFragment();

  for (const preset of DIFFICULTIES) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'difficulty-card';
    card.dataset.difficulty = preset.id;
    card.setAttribute('aria-pressed', String(preset.id === currentId));
    if (preset.id === currentId) card.classList.add('active');

    const name = document.createElement('span');
    name.className = 'difficulty-name';
    name.textContent = preset.name;

    const detail = document.createElement('span');
    detail.className = 'difficulty-detail';
    detail.textContent = `${preset.kinds} 种品种 · 步数上限 ${20 + preset.movesDelta}`;

    card.append(name, detail);
    card.addEventListener('click', () => {
      if (typeof onSelect === 'function') onSelect(preset.id);
    });
    fragment.appendChild(card);
  }

  return fragment;
}
