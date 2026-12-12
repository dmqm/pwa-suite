/** 收集统计：按省份与全国聚合当前目录 + 打卡记录（纯函数） */

export function buildStats(spots, provinces, records) {
  const buckets = new Map();
  for (const province of provinces) {
    buckets.set(province.code, {
      code: province.code,
      name: province.name,
      region: province.region,
      total: 0,
      visited: 0,
      want: 0,
    });
  }

  for (const spot of spots) {
    const bucket = buckets.get(spot.province);
    if (!bucket) continue;
    bucket.total += 1;
    const record = records[spot.id];
    if (!record) continue;
    if (record.status === 'visited') bucket.visited += 1;
    else if (record.status === 'want') bucket.want += 1;
  }

  const list = [...buckets.values()].map((bucket) => ({
    ...bucket,
    rate: bucket.total ? bucket.visited / bucket.total : 0,
    done: bucket.total > 0 && bucket.visited === bucket.total,
  }));

  const total = list.reduce((sum, item) => sum + item.total, 0);
  const visited = list.reduce((sum, item) => sum + item.visited, 0);
  const want = list.reduce((sum, item) => sum + item.want, 0);

  return {
    provinces: list,
    total,
    visited,
    want,
    rate: total ? visited / total : 0,
    doneProvinces: list.filter((item) => item.done).length,
    coveredProvinces: list.filter((item) => item.total > 0).length,
  };
}

export function percent(rate) {
  if (!rate) return '0%';
  const value = rate * 100;
  return `${value >= 10 ? Math.round(value) : value.toFixed(1)}%`;
}
