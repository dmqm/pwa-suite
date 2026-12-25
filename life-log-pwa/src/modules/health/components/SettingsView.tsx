import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getAiSettings, saveAiSettings } from '../db/db';
import { isAiReady, maskApiKey, type AiSettings } from '../lib/ai';
import {
  backupToJsonText,
  buildBackupFile,
  downloadFile,
  parseBackupText,
  restoreBackup,
  validateBackup,
} from '../lib/backup';
import { todayISO } from '../lib/date';
import { Sheet } from './Sheet';

type Notice = { kind: 'info' | 'error'; text: string } | null;

/** 设置页：AI 配置、隐私说明、JSON 备份。 */
export function SettingsView({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState<AiSettings | null>(null);
  const [keyInput, setKeyInput] = useState('');
  const [keyEditing, setKeyEditing] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const counts = useLiveQuery(
    async () => {
      const [metricDefs, measurements, journals, digests] = await Promise.all([
        db.metricDefs.count(),
        db.measurements.count(),
        db.journals.count(),
        db.digests.count(),
      ]);
      return { metricDefs, measurements, journals, digests };
    },
    [],
    { metricDefs: 0, measurements: 0, journals: 0, digests: 0 },
  );

  useEffect(() => {
    let alive = true;
    void getAiSettings().then((settings) => {
      if (alive) setDraft(settings);
    });
    return () => {
      alive = false;
    };
  }, []);

  const handleSaveAi = async () => {
    if (!draft) return;
    // 输入框里有内容就用它；留空则保留已保存的 Key（「更换」后不填等于不改）
    const apiKey = keyInput.trim() || draft.apiKey;
    const next: AiSettings = {
      enabled: draft.enabled,
      baseUrl: draft.baseUrl.trim(),
      model: draft.model.trim(),
      apiKey,
      includeJournalText: draft.includeJournalText,
    };
    setBusy(true);
    setNotice(null);
    try {
      await saveAiSettings(next);
      setDraft(next);
      setKeyInput('');
      setKeyEditing(false);
      setNotice({
        kind: 'info',
        text: isAiReady(next) ? 'AI 配置已保存到本机，汇总页已可出现「生成 AI 摘要」' : '已保存。AI 尚未就绪（需要开关、Base URL、模型与 API Key）',
      });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? `保存失败：${error.message}` : '保存失败' });
    } finally {
      setBusy(false);
    }
  };

  const handleClearKey = async () => {
    if (!draft) return;
    if (!window.confirm('清空保存在本机的 API Key？')) return;
    const next: AiSettings = { ...draft, apiKey: '' };
    await saveAiSettings(next);
    setDraft(next);
    setKeyInput('');
    setKeyEditing(false);
    setNotice({ kind: 'info', text: '已清空 API Key' });
  };

  const handleExport = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const [metricDefs, measurements, journals, digests, settings] = await Promise.all([
        db.metricDefs.toArray(),
        db.measurements.toArray(),
        db.journals.toArray(),
        db.digests.toArray(),
        db.settings.toArray(),
      ]);
      const file = buildBackupFile({ metricDefs, measurements, journals, digests, settings });
      downloadFile(`岁时记_健康备份_${todayISO()}.json`, 'application/json', backupToJsonText(file));
      setNotice({
        kind: 'info',
        text: `已导出 ${metricDefs.length} 个指标、${measurements.length} 条测量、${journals.length} 条日志、${digests.length} 篇文档（不含 API Key）`,
      });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? `导出失败：${error.message}` : '导出失败' });
    } finally {
      setBusy(false);
    }
  };

  const handleImport = async (file: File) => {
    setBusy(true);
    setNotice(null);
    try {
      const text = await file.text();
      const parsed = validateBackup(parseBackupText(text));
      const confirmed = window.confirm(
        `备份包含 ${parsed.metricDefs.length} 个指标、${parsed.measurements.length} 条测量、${parsed.journals.length} 条日志、${parsed.digests.length} 篇文档。\n导入会先清空当前全部健康数据再写回，是否继续？`,
      );
      if (!confirmed) {
        setNotice({ kind: 'info', text: '已取消导入，现有数据未改动' });
        return;
      }
      const result = await restoreBackup(db, parsed);
      setNotice({
        kind: 'info',
        text: `导入完成：${result.metricDefs} 个指标、${result.measurements} 条测量、${result.journals} 条日志、${result.digests} 篇文档`,
      });
    } catch (error) {
      setNotice({
        kind: 'error',
        text: `导入失败：${error instanceof Error ? error.message : '未知错误'}（现有数据未改动）`,
      });
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = '';
    }
  };

  return (
    <Sheet title="设置" onClose={onClose}>
      <section className="settings-card">
        <h2 className="settings-title">AI 摘要（可选）</h2>
        {!draft ? (
          <p className="card-hint">正在读取本机配置…</p>
        ) : (
          <>
            <div className="settings-row">
              <div>
                <p className="settings-label">启用 AI 摘要</p>
                <p className="settings-desc">关闭时汇总页不出现 AI 入口，也不会发出任何请求</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={draft.enabled}
                aria-label="启用 AI 摘要"
                className={`switch ${draft.enabled ? 'switch-on' : ''}`}
                onClick={() => setDraft({ ...draft, enabled: !draft.enabled })}
              >
                <span className="switch-knob" />
              </button>
            </div>

            <label className="form-group">
              <span className="form-label">Base URL（OpenAI 兼容，填到 /v1）</span>
              <input
                className="form-control"
                value={draft.baseUrl}
                placeholder="https://api.openai.com/v1"
                onChange={(event) => setDraft({ ...draft, baseUrl: event.target.value })}
              />
            </label>

            <label className="form-group">
              <span className="form-label">模型</span>
              <input
                className="form-control"
                value={draft.model}
                placeholder="如 gpt-4o-mini"
                onChange={(event) => setDraft({ ...draft, model: event.target.value })}
              />
            </label>

            <div className="form-group">
              <span className="form-label">API Key</span>
              {draft.apiKey && !keyEditing ? (
                <div className="key-row">
                  <span className="key-mask">{maskApiKey(draft.apiKey)}</span>
                  <button type="button" className="text-button" onClick={() => setKeyEditing(true)}>
                    更换
                  </button>
                  <button type="button" className="text-button text-danger" onClick={() => void handleClearKey()}>
                    清空
                  </button>
                </div>
              ) : (
                <input
                  className="form-control"
                  type="password"
                  autoComplete="off"
                  value={keyInput}
                  placeholder={draft.apiKey ? '输入新的 Key（留空则保留原值）' : '只保存在本机浏览器'}
                  onChange={(event) => setKeyInput(event.target.value)}
                />
              )}
              <p className="form-hint">Key 不会出现在备份与错误提示中，界面只显示掩码。</p>
            </div>

            <div className="settings-row">
              <div>
                <p className="settings-label">只发送汇总统计</p>
                <p className="settings-desc">开启时不把日志原文发给 AI；关闭才会附带最近几条日志摘录</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!draft.includeJournalText}
                aria-label="只发送汇总统计"
                className={`switch ${!draft.includeJournalText ? 'switch-on' : ''}`}
                onClick={() => setDraft({ ...draft, includeJournalText: !draft.includeJournalText })}
              >
                <span className="switch-knob" />
              </button>
            </div>

            <div className="card-actions">
              <button type="button" className="btn btn-primary" onClick={() => void handleSaveAi()} disabled={busy}>
                保存 AI 配置
              </button>
            </div>
            <p className="settings-warning">
              风险提示：Key 存在本机浏览器里，任何能打开这台设备的人或扩展都可能读到。建议使用可随时吊销的专用 Key、设置额度上限；不需要时直接清空。
            </p>
          </>
        )}
      </section>

      <section className="settings-card">
        <h2 className="settings-title">隐私与备份</h2>
        <p className="settings-desc">
          所有指标、日志与汇总文档只保存在本机浏览器的 IndexedDB（库名
          <code>HealthLogDatabase</code>），没有账号、不上传服务器。除你显式点击「生成 AI 摘要」外，应用不会发起任何携带健康数据的请求。
        </p>
        <p className="settings-desc">
          换浏览器、换设备或清除站点数据都会丢失记录，请定期导出 JSON 备份。当前共 {counts.metricDefs} 个指标、
          {counts.measurements} 条测量、{counts.journals} 条日志、{counts.digests} 篇文档。
        </p>
      </section>

      <section className="settings-card">
        <h2 className="settings-title">数据备份</h2>
        <div className="card-actions">
          <button type="button" className="btn btn-secondary" onClick={() => void handleExport()} disabled={busy}>
            <Download size={15} aria-hidden="true" />
            导出 JSON 备份
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => importRef.current?.click()}
            disabled={busy}
          >
            <Upload size={15} aria-hidden="true" />
            导入 JSON 备份
          </button>
          <input
            ref={importRef}
            className="visually-hidden"
            type="file"
            accept="application/json,.json"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void handleImport(file);
            }}
          />
        </div>
        <p className="settings-desc">
          备份含指标、测量、日志、文档与轻量设置，<strong>不含 AI API Key</strong>。导入会先校验整份文件，再在单个事务里整体替换；文件不合法时现有数据保持不变。导入后如需 AI 摘要，要重新填写 API Key。
        </p>
      </section>

      {notice && (
        <p
          className={`notice notice-${notice.kind}`}
          role={notice.kind === 'error' ? 'alert' : 'status'}
        >
          {notice.text}
        </p>
      )}

      <section className="settings-card">
        <h2 className="settings-title">说明</h2>
        <p className="settings-desc">
          本应用只做记录与整理，不提供医疗诊断、风险分级或用药建议。趋势与汇总只是把已有数据按时间排好，身体不适请遵医嘱。
        </p>
        <p className="settings-desc">日志输入框是普通文本框，语音转文字完全由手机输入法提供，应用不申请麦克风权限。</p>
      </section>
    </Sheet>
  );
}
