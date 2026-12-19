import type { CSSProperties } from 'react';
import {
  Clapperboard,
  HeartPulse,
  ListChecks,
  NotebookPen,
  PackagePlus,
  PenLine,
  ArrowUpRight,
} from 'lucide-react';
import { formatActivityTime, moduleMeta, useLifeSnapshot } from '../lib/snapshot';
import { localDateCN, localWeekdayCN } from '../lib/download';

const QUICK_ACTIONS = [
  { href: '#/daily/diary?new=1', label: '写日记', icon: PenLine },
  { href: '#/collection/things?new=1', label: '添物品', icon: PackagePlus },
  { href: '#/collection/video?new=1', label: '加影音', icon: Clapperboard },
  { href: '#/daily/health', label: '记健康', icon: HeartPulse },
  { href: '#/daily/habit', label: '去打卡', icon: ListChecks },
];

export function TodayPage() {
  const snapshot = useLifeSnapshot();
  const now = new Date();
  const day = String(now.getDate()).padStart(2, '0');
  const month = `${now.getMonth() + 1}月`;

  const cards = [
    {
      href: '#/daily/diary',
      label: '日记',
      value: snapshot.diary.total,
      unit: '篇',
      meta: `今日 ${snapshot.diary.today} 篇 · 图片 ${snapshot.diary.photos} 张`,
      accent: '#C45E3F',
      icon: NotebookPen,
    },
    {
      href: '#/collection/things',
      label: '物品',
      value: snapshot.things.total,
      unit: '件',
      meta: `共 ${snapshot.things.unique} 种 · 临期/过期 ${snapshot.things.expiring + snapshot.things.expired}`,
      accent: '#2F6FA8',
      icon: PackagePlus,
    },
    {
      href: '#/collection/video',
      label: '影音',
      value: snapshot.video.total,
      unit: '部',
      meta: `在看 ${snapshot.video.watching} · 想看 ${snapshot.video.want}`,
      accent: '#6D4BBA',
      icon: Clapperboard,
    },
    {
      href: '#/daily/health',
      label: '健康',
      value: snapshot.health.measurementsToday,
      unit: '条今日测量',
      meta: `测量 ${snapshot.health.measurements} · 日志 ${snapshot.health.journals}`,
      accent: '#2E8B68',
      icon: HeartPulse,
    },
    {
      href: '#/daily/habit',
      label: '打卡',
      value: snapshot.habit.todayChecked,
      unit: `/${snapshot.habit.todayTotal} 今日`,
      meta: `共 ${snapshot.habit.total} 个习惯 · 完成率 ${snapshot.habit.rate}%`,
      accent: '#1F9D74',
      icon: ListChecks,
    },
  ];

  return (
    <div className="ll-page ll-today">
      {snapshot.degraded && (
        <p className="ll-notice ll-notice--error" role="status">
          部分本地数据读取失败，已按空数据处理；其他模块仍可正常使用，现有可读数据不会被改动。
        </p>
      )}
      <section className="ll-today-hero">
        <div className="ll-hero-date">
          <span className="ll-big-day">{day}</span>
          <div className="ll-hero-meta">
            <div className="ll-hero-month">{month}</div>
            <div className="ll-hero-weekday">
              {localWeekdayCN(now)} · {localDateCN(now).split('年')[0]}年
            </div>
          </div>
        </div>

        <div className="ll-hero-copy">
          <h1>今天，留下一点记录</h1>
          <p>日记、健康、打卡、物品与影音都在这本生活簿里，数据只保存在这台设备。</p>
          <div className="ll-quick-actions">
            {QUICK_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <a key={action.href} className="ll-quick-link" href={action.href}>
                  <Icon aria-hidden="true" />
                  <span>{action.label}</span>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      <div className="ll-section-head">
        <h2 className="ll-section-title">五个抽屉</h2>
        <span className="ll-section-hint">全部保存在本机</span>
      </div>

      <section className="ll-summary-grid" aria-label="模块摘要">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <a
              key={card.href}
              className="ll-summary-card"
              href={card.href}
              style={{ '--card-accent': card.accent } as CSSProperties}
            >
              <span className="ll-summary-label">
                <Icon size={14} aria-hidden="true" />
                {card.label}
              </span>
              <span className="ll-summary-value">
                {card.value}
                <span className="ll-summary-unit">{card.unit}</span>
              </span>
              <span className="ll-summary-meta">{card.meta}</span>
            </a>
          );
        })}
      </section>

      <div className="ll-section-head">
        <h2 className="ll-section-title">最近记录</h2>
        <span className="ll-section-hint">来自五个模块</span>
      </div>

      {snapshot.activities.length === 0 ? (
        <div className="ll-empty">
          还没有任何记录。从上面挑一个抽屉开始，写一条日记、记一件物品或一部想看的电影都可以。
        </div>
      ) : (
        <div className="ll-activity-list">
          {snapshot.activities.map((activity) => {
            const meta = moduleMeta(activity.module);
            return (
              <a
                key={activity.id}
                className="ll-activity"
                href={meta.href}
                style={{ '--dot': meta.dot } as CSSProperties}
              >
                <span className="ll-activity-dot" aria-hidden="true" />
                <span className="ll-activity-main">
                  <span className="ll-activity-title">
                    <span className="ll-activity-kind">{activity.kind}</span>
                    <span>{activity.detail}</span>
                  </span>
                </span>
                <span className="ll-activity-time">{formatActivityTime(activity.stamp)}</span>
                <ArrowUpRight size={15} aria-hidden="true" className="ll-activity-arrow" />
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
