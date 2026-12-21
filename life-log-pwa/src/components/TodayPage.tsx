import { useEffect, useState, type CSSProperties } from 'react';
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

function useLocalToday(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let midnightTimer = 0;
    const scheduleMidnight = () => {
      const current = new Date();
      const next = new Date(
        current.getFullYear(),
        current.getMonth(),
        current.getDate() + 1,
        0,
        0,
        1,
      );
      midnightTimer = window.setTimeout(() => {
        setNow(new Date());
        scheduleMidnight();
      }, Math.max(1000, next.getTime() - current.getTime()));
    };
    const refreshIfDayChanged = () => {
      const current = new Date();
      setNow((previous) =>
        previous.toDateString() === current.toDateString() ? previous : current,
      );
    };
    scheduleMidnight();
    const interval = window.setInterval(refreshIfDayChanged, 60_000);
    document.addEventListener('visibilitychange', refreshIfDayChanged);
    window.addEventListener('focus', refreshIfDayChanged);
    return () => {
      window.clearTimeout(midnightTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshIfDayChanged);
      window.removeEventListener('focus', refreshIfDayChanged);
    };
  }, []);

  return now;
}

export function TodayPage() {
  const now = useLocalToday();
  const dayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  const snapshot = useLifeSnapshot(dayKey);
  const day = String(now.getDate()).padStart(2, '0');
  const month = `${now.getMonth() + 1}月`;

  const cards = [
    {
      href: '#/daily/diary',
      label: '日记',
      value: snapshot.diary.total,
      unit: '篇',
      meta: `今日 ${snapshot.diary.today} 篇 · 图片 ${snapshot.diary.photos} 张`,
      accent: 'var(--ll-accent-diary)',
      icon: NotebookPen,
    },
    {
      href: '#/collection/things',
      label: '物品',
      value: snapshot.things.total,
      unit: '件',
      meta: `共 ${snapshot.things.unique} 种 · 临期/过期 ${snapshot.things.expiring + snapshot.things.expired}`,
      accent: 'var(--ll-accent-things)',
      icon: PackagePlus,
    },
    {
      href: '#/collection/video',
      label: '影音',
      value: snapshot.video.total,
      unit: '部',
      meta: `在看 ${snapshot.video.watching} · 想看 ${snapshot.video.want}`,
      accent: 'var(--ll-accent-video)',
      icon: Clapperboard,
    },
    {
      href: '#/daily/health',
      label: '健康',
      value: snapshot.health.measurementsToday,
      unit: '条 · 今日',
      meta: `累计测量 ${snapshot.health.measurements} · 日志 ${snapshot.health.journals}`,
      accent: 'var(--ll-accent-health)',
      icon: HeartPulse,
    },
    {
      href: '#/daily/habit',
      label: '打卡',
      value: `${snapshot.habit.todayChecked}/${snapshot.habit.todayTotal}`,
      unit: '今日打卡',
      meta: `共 ${snapshot.habit.total} 个习惯 · 完成率 ${snapshot.habit.rate}%`,
      accent: 'var(--ll-accent-habit)',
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
          <p className="ll-empty-copy">
            还没有任何记录。从下面挑一个抽屉开始，写一条日记、记一件物品或加一部影音都可以。
          </p>
          <div className="ll-empty-actions">
            <a className="ll-btn ll-btn--primary" href="#/daily/diary?new=1">
              <PenLine size={15} aria-hidden="true" />
              写日记
            </a>
            <a className="ll-btn" href="#/collection/things?new=1">
              <PackagePlus size={15} aria-hidden="true" />
              添物品
            </a>
            <a className="ll-btn" href="#/collection/video?new=1">
              <Clapperboard size={15} aria-hidden="true" />
              加影音
            </a>
          </div>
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
