/** 应用入口：读取存档 → 建立 store → 挂载界面 → 响应路由 */

import './js/portal-return.js';
import './styles.css';

import { loadState, createStore } from './state.js';
import { createUI } from './ui.js';

const { state, issue } = loadState();
const store = createStore(state);
const ui = createUI({ store });

ui.mount();

if (issue === 'corrupted') {
  ui.toast('本地存档无法解析，已按初始进度启动');
} else if (issue === 'shape') {
  ui.toast('本地存档结构异常，已忽略异常字段');
} else if (issue === 'storage-unavailable') {
  ui.toast('浏览器禁用了本地存储，本次进度不会被保存');
}

window.addEventListener('pagehide', () => store.flush());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') store.flush();
});
