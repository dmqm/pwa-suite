/* 应用入口：加载目录 → 读取本地存档 → 渲染并订阅变更 */

import './js/portal-return.js';
import './styles.css';

import { dataVersion, provinces, regions, source, spots } from './data/spots.js';
import { spotExtras } from './data/spot-extras.js';
import { createStore, loadState } from './js/store.js';
import { buildStats } from './js/stats.js';
import { evaluateAchievements } from './js/achievements.js';
import { createUI } from './js/ui.js';

/** 目录与坐标/简介按 id 合并；缺条目即视为坐标与简介缺失（降级展示，不编造） */
const enrichedSpots = spots.map((spot) => {
  const extra = spotExtras[spot.id] || {};
  return {
    ...spot,
    lat: Number.isFinite(extra.lat) ? extra.lat : null,
    lng: Number.isFinite(extra.lng) ? extra.lng : null,
    intro: typeof extra.intro === 'string' ? extra.intro : '',
  };
});

const data = { dataVersion, source, provinces, regions, spots: enrichedSpots };

function boot() {
  const { state, issue } = loadState(dataVersion);
  const store = createStore(dataVersion, state);
  const ui = createUI({ store, data });

  ui.bind();
  ui.renderProvinceFilter();

  if (issue === 'corrupted' || issue === 'shape') {
    ui.toast('本地存档无法解析，已按空记录启动');
  } else if (issue === 'storage-unavailable') {
    ui.toast('浏览器禁用了本地存储，本次打卡不会被保存');
  }

  const sync = (next) => {
    const stats = buildStats(spots, provinces, next.records);
    // 解锁取并集：已解锁不会因为取消打卡而回收
    const fresh = store.unlock([...evaluateAchievements(stats)]);
    if (fresh.length) ui.announceAchievements(fresh);
    ui.render(next, stats);
  };

  store.subscribe(sync);
  sync(store.getState());

  window.addEventListener('pagehide', () => store.flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') store.flush();
  });

  console.log(`[travel-spots] 目录 ${spots.length} 个景点 · 数据版本 ${dataVersion}`);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
