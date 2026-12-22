import { useRef, useState, type ChangeEvent } from 'react';
import {
  Clapperboard,
  Download,
  HardDrive,
  HeartPulse,
  ListChecks,
  NotebookPen,
  Package,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { useLifeSnapshot } from '../lib/snapshot';
import { downloadText, localDateStamp } from '../lib/download';
import {
  backupToMarkdown,
  buildBackup as buildDiaryBackup,
  mergeBackup as mergeDiaryBackup,
  validateBackup as validateDiaryBackup,
} from '../modules/diary/lib/backup';
import {
  buildThingsBackup,
  restoreThingsBackup,
  validateThingsBackup,
} from '../modules/things/lib/backup';
import {
  buildVideoBackup,
  restoreVideoBackup,
  validateVideoBackup,
} from '../modules/video/lib/backup';
import {
  backupToJsonText,
  buildBackupFile,
  restoreBackup as restoreHealthBackup,
  validateBackup as validateHealthBackup,
} from '../modules/health/lib/backup';
import { db as healthDb } from '../modules/health/db/db';
import { habitStore, readHabitStorage } from '../modules/habit/lib/store';
import {
  buildHabitBackupFile,
  decryptHabitEnvelope,
  isHabitBackup,
  isHabitEncryptedEnvelope,
  validateHabitBackup,
} from '../modules/habit/lib/backup';

type Notice = { kind: 'info' | 'error'; text: string } | null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : '未知错误';
}

export function MePage() {
  const snapshot = useLifeSnapshot();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [backupTab, setBackupTab] = useState<'export' | 'import'>('export');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const run = async (prefix: string, task: () => Promise<void>) => {
    setBusy(true);
    setNotice(null);
    try {
      await task();
    } catch (error) {
      setNotice({ kind: 'error', text: `${prefix}：${messageOf(error)}` });
    } finally {
      setBusy(false);
    }
  };

  const stamp = () => localDateStamp();

  const exportDiaryJson = () =>
    run('导出日记失败', async () => {
      const backup = await buildDiaryBackup();
      downloadText(
        `生活簿_日记备份_${stamp()}.json`,
        'application/json',
        JSON.stringify(backup, null, 2),
      );
      setNotice({
        kind: 'info',
        text: `已导出 ${backup.entries.length} 条日记、${backup.photos.length} 张图片`,
      });
    });

  const exportDiaryMarkdown = () =>
    run('导出日记 Markdown 失败', async () => {
      const backup = await buildDiaryBackup();
      downloadText(
        `生活簿_日记导出_${stamp()}.md`,
        'text/markdown',
        backupToMarkdown(backup),
      );
      setNotice({ kind: 'info', text: `已导出 ${backup.entries.length} 条日记为 Markdown` });
    });

  const exportThings = () =>
    run('导出收纳备份失败', async () => {
      const backup = await buildThingsBackup();
      downloadText(
        `生活簿_收纳备份_${stamp()}.json`,
        'application/json',
        JSON.stringify(backup, null, 2),
      );
      setNotice({
        kind: 'info',
        text: `已导出 ${backup.items.length} 件物品、${backup.categories.length} 个分类、${backup.locations.length} 个空间`,
      });
    });

  const exportVideo = () =>
    run('导出影音备份失败', async () => {
      const backup = await buildVideoBackup();
      downloadText(
        `生活簿_影音备份_${stamp()}.json`,
        'application/json',
        JSON.stringify(backup, null, 2),
      );
      setNotice({
        kind: 'info',
        text: `已导出 ${backup.videos.length} 条影视记录、${backup.posters.length} 张海报`,
      });
    });

  const exportHealth = () =>
    run('导出健康备份失败', async () => {
      const [metricDefs, measurements, journals, digests, settings] = await Promise.all([
        healthDb.metricDefs.toArray(),
        healthDb.measurements.toArray(),
        healthDb.journals.toArray(),
        healthDb.digests.toArray(),
        healthDb.settings.toArray(),
      ]);
      const file = buildBackupFile({
        metricDefs,
        measurements,
        journals,
        digests,
        settings,
      });
      downloadText(
        `生活簿_健康备份_${stamp()}.json`,
        'application/json',
        backupToJsonText(file),
      );
      setNotice({
        kind: 'info',
        text: `已导出 ${metricDefs.length} 个指标、${measurements.length} 条测量、${journals.length} 条日志、${digests.length} 篇文档（不含 AI Key）`,
      });
    });

  const exportHabit = () =>
    run('导出打卡备份失败', async () => {
      const { state } = readHabitStorage();
      const password = window.prompt(
        '可选：输入密码后导出为本地加密备份（密码只在当前设备用于加解密，不会上传）。\n\n留空或取消则导出普通 JSON。',
      );
      const file = await buildHabitBackupFile(state, password?.trim() ? password.trim() : undefined);
      downloadText(
        `生活簿_打卡备份_${stamp()}${file.encrypted ? '_encrypted' : ''}.json`,
        'application/json',
        file.text,
      );
      setNotice({
        kind: 'info',
        text: file.encrypted
          ? `已导出加密打卡备份：${state.habits.length} 个习惯`
          : `已导出 ${state.habits.length} 个习惯的打卡备份`,
      });
    });

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const input = event.target;
    if (!file) return;

    await run('导入失败，现有数据未改动', async () => {
      const text = await file.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error('文件不是有效的 JSON');
      }
      if (!isRecord(raw)) throw new Error('备份内容不是 JSON 对象');

      if (raw.format === 'diary-pwa-backup') {
        const parsed = validateDiaryBackup(raw);
        const confirmed = window.confirm(
          `识别为日记备份：${parsed.entries.length} 条日记、${parsed.photos.length} 张图片。\n导入按 ID 合并，同 ID 条目会被覆盖，是否继续？`,
        );
        if (!confirmed) {
          setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
          return;
        }
        const result = await mergeDiaryBackup(parsed);
        setNotice({
          kind: 'info',
          text: `日记导入完成：${result.entries} 条、${result.photos} 张图片`,
        });
        return;
      }

      if (raw.format === 'health-log-pwa-backup') {
        const parsed = validateHealthBackup(raw);
        const confirmed = window.confirm(
          `识别为健康簿备份：${parsed.measurements.length} 条测量、${parsed.journals.length} 条日志、${parsed.digests.length} 篇文档。\n导入会先清空当前健康数据再写回，是否继续？`,
        );
        if (!confirmed) {
          setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
          return;
        }
        const result = await restoreHealthBackup(healthDb, parsed);
        setNotice({
          kind: 'info',
          text: `健康数据导入完成：${result.measurements} 条测量、${result.journals} 条日志、${result.digests} 篇文档`,
        });
        return;
      }

      if (raw.format === 'video-log-pwa-backup') {
        const parsed = validateVideoBackup(raw);
        const confirmed = window.confirm(
          `识别为影音备份：${parsed.videos.length} 条影视记录、${parsed.posters.length} 张海报。\n导入会先清空当前影音记录再写回，是否继续？`,
        );
        if (!confirmed) {
          setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
          return;
        }
        await restoreVideoBackup(parsed);
        setNotice({
          kind: 'info',
          text: `影音导入完成：${parsed.videos.length} 条记录、${parsed.posters.length} 张海报`,
        });
        return;
      }

      if (isHabitEncryptedEnvelope(raw)) {
        const password = window.prompt(
          '识别为加密的打卡备份，请输入解密密码（全程在本机浏览器内解密）：',
        );
        if (password === null) {
          setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
          return;
        }
        if (!password.trim()) throw new Error('密码不能为空');
        const parsed = await decryptHabitEnvelope(raw, password.trim());
        const parts = [`${parsed.habits.length} 个习惯`];
        if (parsed.theme) parts.push(`主题 ${parsed.theme}`);
        if (parsed.notifications !== undefined) parts.push('通知开关');
        const confirmed = window.confirm(
          `识别为打卡备份（已本地解密）：${parts.join('、')}。\n导入会整体替换当前打卡习惯，是否继续？`,
        );
        if (!confirmed) {
          setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
          return;
        }
        habitStore.replaceFromBackup(parsed);
        setNotice({ kind: 'info', text: `打卡导入完成：${parsed.habits.length} 个习惯` });
        return;
      }

      if (isHabitBackup(raw)) {
        const parsed = validateHabitBackup(raw);
        const parts = [`${parsed.habits.length} 个习惯`];
        if (parsed.theme) parts.push(`主题 ${parsed.theme}`);
        if (parsed.notifications !== undefined) parts.push('通知开关');
        const confirmed = window.confirm(
          `识别为小日常打卡备份：${parts.join('、')}。\n导入会整体替换当前打卡习惯，是否继续？`,
        );
        if (!confirmed) {
          setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
          return;
        }
        habitStore.replaceFromBackup(parsed);
        setNotice({ kind: 'info', text: `打卡导入完成：${parsed.habits.length} 个习惯` });
        return;
      }

      if ('items' in raw || 'categories' in raw || 'locations' in raw) {
        const parsed = validateThingsBackup(raw);
        const confirmed = window.confirm(
          `识别为收纳备份：${parsed.items.length} 件物品、${parsed.categories.length} 个分类、${parsed.locations.length} 个空间。\n导入会先清空当前收纳数据再写回，是否继续？`,
        );
        if (!confirmed) {
          setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
          return;
        }
        await restoreThingsBackup(parsed);
        setNotice({
          kind: 'info',
          text: `收纳导入完成：${parsed.items.length} 件物品、${parsed.categories.length} 个分类、${parsed.locations.length} 个空间`,
        });
        return;
      }

      throw new Error('无法识别的备份格式（支持日记、收纳、健康旧备份与影音备份）');
    });

    input.value = '';
  };

  return (
    <div className="ll-page ll-me">
      <header className="ll-page-head">
        <p className="ll-eyebrow">我的</p>
        <h1 className="ll-display-title">这本生活簿，只属于你</h1>
        <p className="ll-page-desc">
          所有数据都保存在当前浏览器里。换设备或清理站点数据前，请先按模块导出备份。
        </p>
      </header>

      {snapshot.degraded && (
        <p className="ll-notice ll-notice--error ll-me-notice" role="status">
          部分本地数据读取失败，已按空数据处理；其他模块仍可正常使用，现有可读数据不会被改动。
        </p>
      )}

      {notice && (
        <p
          className={`ll-notice ll-notice--${notice.kind} ll-me-notice`}
          role={notice.kind === 'error' ? 'alert' : 'status'}
          aria-live="polite"
        >
          {notice.text}
        </p>
      )}

      <section className="ll-stat-grid" aria-label="本地数据总览">
        <div className="ll-stat-card">
          <span className="ll-stat-label">
            <NotebookPen size={15} aria-hidden="true" />
            日记
          </span>
          <strong>{snapshot.diary.total}</strong>
          <span>{snapshot.diary.photos} 张图片</span>
        </div>
        <div className="ll-stat-card">
          <span className="ll-stat-label">
            <Package size={15} aria-hidden="true" />
            物品
          </span>
          <strong>{snapshot.things.unique}</strong>
          <span>{snapshot.things.total} 件 · 临期/过期 {snapshot.things.expiring + snapshot.things.expired}</span>
        </div>
        <div className="ll-stat-card">
          <span className="ll-stat-label">
            <Clapperboard size={15} aria-hidden="true" />
            影音
          </span>
          <strong>{snapshot.video.total}</strong>
          <span>{snapshot.video.posters} 张海报</span>
        </div>
        <div className="ll-stat-card">
          <span className="ll-stat-label">
            <HeartPulse size={15} aria-hidden="true" />
            健康
          </span>
          <strong>{snapshot.health.measurements}</strong>
          <span>{snapshot.health.journals} 篇日志 · {snapshot.health.digests} 篇汇总</span>
        </div>
        <div className="ll-stat-card">
          <span className="ll-stat-label">
            <ListChecks size={15} aria-hidden="true" />
            打卡
          </span>
          <strong>{snapshot.habit.total}</strong>
          <span>
            今日打卡 {snapshot.habit.todayChecked}/{snapshot.habit.todayTotal} · 累计 {snapshot.habit.totalChecks} 天
          </span>
        </div>
      </section>

      <div className="ll-section-head">
        <h2 className="ll-section-title">备份中心</h2>
        <span className="ll-section-hint">导出或导入本地备份</span>
      </div>
      <div className="ll-switch" role="tablist" aria-label="备份操作">
        <button
          type="button"
          role="tab"
          aria-selected={backupTab === 'export'}
          className={backupTab === 'export' ? 'is-active' : ''}
          onClick={() => setBackupTab('export')}
        >
          <Download size={15} aria-hidden="true" />
          导出备份
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={backupTab === 'import'}
          className={backupTab === 'import' ? 'is-active' : ''}
          onClick={() => setBackupTab('import')}
        >
          <Upload size={15} aria-hidden="true" />
          导入备份
        </button>
      </div>

      {backupTab === 'export' ? (
        <section className="ll-backup-grid" aria-label="导出备份" role="tabpanel">
          <article className="ll-backup-card">
            <div className="ll-backup-head">
              <span className="ll-backup-icon ll-backup-icon--diary" aria-hidden="true">
                <NotebookPen size={16} />
              </span>
              <div>
                <h3>日记</h3>
                <p>{snapshot.diary.total} 条日记 · {snapshot.diary.photos} 张图片</p>
              </div>
            </div>
            <div className="ll-backup-actions">
              <button type="button" className="ll-btn ll-btn--primary" onClick={() => void exportDiaryJson()} disabled={busy}>
                <Download size={15} aria-hidden="true" />
                导出 JSON
              </button>
              <button type="button" className="ll-btn" onClick={() => void exportDiaryMarkdown()} disabled={busy}>
                导出 Markdown
              </button>
            </div>
          </article>

          <article className="ll-backup-card">
            <div className="ll-backup-head">
              <span className="ll-backup-icon ll-backup-icon--things" aria-hidden="true">
                <Package size={16} />
              </span>
              <div>
                <h3>物品</h3>
                <p>{snapshot.things.unique} 种物品 · {snapshot.things.total} 件</p>
              </div>
            </div>
            <div className="ll-backup-actions">
              <button type="button" className="ll-btn ll-btn--primary" onClick={() => void exportThings()} disabled={busy}>
                <Download size={15} aria-hidden="true" />
                导出 JSON
              </button>
            </div>
          </article>

          <article className="ll-backup-card">
            <div className="ll-backup-head">
              <span className="ll-backup-icon ll-backup-icon--video" aria-hidden="true">
                <Clapperboard size={16} />
              </span>
              <div>
                <h3>影音</h3>
                <p>{snapshot.video.total} 条记录 · {snapshot.video.posters} 张海报</p>
              </div>
            </div>
            <div className="ll-backup-actions">
              <button type="button" className="ll-btn ll-btn--primary" onClick={() => void exportVideo()} disabled={busy}>
                <Download size={15} aria-hidden="true" />
                导出 JSON
              </button>
            </div>
          </article>

          <article className="ll-backup-card">
            <div className="ll-backup-head">
              <span className="ll-backup-icon ll-backup-icon--health" aria-hidden="true">
                <HeartPulse size={16} />
              </span>
              <div>
                <h3>健康</h3>
                <p>{snapshot.health.measurements} 条测量 · {snapshot.health.journals} 篇日志</p>
              </div>
            </div>
            <div className="ll-backup-actions">
              <button type="button" className="ll-btn ll-btn--primary" onClick={() => void exportHealth()} disabled={busy}>
                <Download size={15} aria-hidden="true" />
                导出 JSON
              </button>
            </div>
          </article>

          <article className="ll-backup-card">
            <div className="ll-backup-head">
              <span className="ll-backup-icon ll-backup-icon--habit" aria-hidden="true">
                <ListChecks size={16} />
              </span>
              <div>
                <h3>打卡</h3>
                <p>{snapshot.habit.total} 个习惯 · 今日 {snapshot.habit.todayChecked}/{snapshot.habit.todayTotal}</p>
              </div>
            </div>
            <div className="ll-backup-actions">
              <button type="button" className="ll-btn ll-btn--primary" onClick={() => void exportHabit()} disabled={busy}>
                <Download size={15} aria-hidden="true" />
                导出 JSON
              </button>
            </div>
          </article>
        </section>
      ) : (
        <section className="ll-import-card" aria-label="导入备份" role="tabpanel">
          <p>
            选择 JSON 文件后会自动识别来源：旧版一页日记（按 ID 合并）、收纳簿（整体替换）、健康簿（整体替换）、光影簿备份（整体替换）以及小日常打卡备份（普通或本地加密，整体替换；加密备份会提示输入密码并在本机解密）。导入前会先完整校验并让你确认；文件不合法、密码错误或取消时不会改动现有数据。
          </p>
          <input
            ref={fileInputRef}
            className="ll-visually-hidden"
            type="file"
            accept="application/json,.json"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => void handleImport(event)}
          />
          <button
            type="button"
            className="ll-btn ll-btn--primary"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
          >
            <Upload size={15} aria-hidden="true" />
            选择备份文件导入
          </button>
        </section>
      )}

      <div className="ll-section-head">
        <h2 className="ll-section-title">数据与隐私</h2>
      </div>
      <section className="ll-info-card">
        <p className="ll-info-row">
          <HardDrive size={16} aria-hidden="true" />
          <span>
            生活簿继续使用旧应用的四个本地数据库（<code>DiaryDatabase</code>、<code>MyThingsDatabase</code>、
            <code>VideoLogDatabase</code>、<code>HealthLogDatabase</code>）与打卡本地存档键 <code>habit_tracker_data</code>，同源下与旧应用共享同一份数据，不需要手工搬迁。
          </span>
        </p>
        <p className="ll-info-row">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>
            旧应用（含小日常）目前继续保留在门户，可随时打开核对；验证稳定后再从门户移除。移除旧入口不会删除浏览器里的本地数据，健康备份也不会包含 AI API Key，打卡加密备份全程在本机浏览器内加解密。
          </span>
        </p>
      </section>
    </div>
  );
}
