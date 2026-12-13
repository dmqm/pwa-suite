import { useState, type FormEvent } from 'react';
import { createMetric, db, deleteMetric, setMetricVisible, updateMetric, type MetricDef } from '../db/db';
import { Sheet } from './Sheet';

interface MetricManagerProps {
  defs: MetricDef[];
  onClose: () => void;
}

interface Draft {
  name: string;
  unit: string;
  min: string;
  max: string;
  min2: string;
  max2: string;
}

type Notice = { kind: 'info' | 'error'; text: string } | null;

function draftFrom(def: MetricDef): Draft {
  return {
    name: def.name,
    unit: def.unit,
    min: def.normalMin !== undefined ? String(def.normalMin) : '',
    max: def.normalMax !== undefined ? String(def.normalMax) : '',
    min2: def.normalMin2 !== undefined ? String(def.normalMin2) : '',
    max2: def.normalMax2 !== undefined ? String(def.normalMax2) : '',
  };
}

/** 空串 → null（清空），非法数字 → NaN 由调用方报错。 */
function parseOptionalNumber(text: string): number | null {
  if (!text.trim()) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : Number.NaN;
}

function rangeText(def: MetricDef): string {
  const parts: string[] = [];
  if (def.normalMin !== undefined || def.normalMax !== undefined) {
    parts.push(`参考 ${def.normalMin ?? '—'}–${def.normalMax ?? '—'}`);
  }
  if (def.type === 'pair' && (def.normalMin2 !== undefined || def.normalMax2 !== undefined)) {
    parts.push(`第二个数值参考 ${def.normalMin2 ?? '—'}–${def.normalMax2 ?? '—'}`);
  }
  return parts.length > 0 ? parts.join('，') : '未设参考范围';
}

/** 指标管理：内置指标只能隐藏与改参考范围，自定义指标可增删改。 */
export function MetricManager({ defs, onClose }: MetricManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [addName, setAddName] = useState('');
  const [addUnit, setAddUnit] = useState('');
  const [addMin, setAddMin] = useState('');
  const [addMax, setAddMax] = useState('');
  const [busy, setBusy] = useState(false);

  const startEdit = (def: MetricDef) => {
    setEditingId(def.id);
    setDraft(draftFrom(def));
    setNotice(null);
  };

  const handleSaveEdit = async (def: MetricDef, event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    if (!draft.name.trim()) {
      setNotice({ kind: 'error', text: '指标名称不能为空' });
      return;
    }
    const min = parseOptionalNumber(draft.min);
    const max = parseOptionalNumber(draft.max);
    const min2 = parseOptionalNumber(draft.min2);
    const max2 = parseOptionalNumber(draft.max2);
    if ([min, max, min2, max2].some((value) => Number.isNaN(value))) {
      setNotice({ kind: 'error', text: '参考范围必须是数字或留空' });
      return;
    }
    setBusy(true);
    try {
      const patch = {
        name: draft.name,
        unit: draft.unit,
        normalMin: min,
        normalMax: max,
      };
      await updateMetric(
        def.id,
        def.type === 'pair' ? { ...patch, normalMin2: min2, normalMax2: max2 } : patch,
      );
      setNotice({ kind: 'info', text: `已保存「${draft.name.trim()}」` });
      setEditingId(null);
      setDraft(null);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : '保存失败' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (def: MetricDef) => {
    await setMetricVisible(def.id, !def.visible);
    setNotice({ kind: 'info', text: def.visible ? `已隐藏「${def.name}」` : `已显示「${def.name}」` });
  };

  const handleDelete = async (def: MetricDef) => {
    try {
      const count = await db.measurements.where('metricId').equals(def.id).count();
      const confirmed = window.confirm(
        `删除「${def.name}」会同时删除它的 ${count} 条测量记录，且无法恢复。确定删除？`,
      );
      if (!confirmed) return;
      await deleteMetric(def.id);
      setNotice({ kind: 'info', text: `已删除「${def.name}」及其 ${count} 条记录` });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : '删除失败' });
    }
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!addName.trim()) {
      setNotice({ kind: 'error', text: '请填写新指标的名称' });
      return;
    }
    const min = parseOptionalNumber(addMin);
    const max = parseOptionalNumber(addMax);
    if (Number.isNaN(min) || Number.isNaN(max)) {
      setNotice({ kind: 'error', text: '参考范围必须是数字或留空' });
      return;
    }
    setBusy(true);
    try {
      await createMetric({
        name: addName,
        unit: addUnit,
        normalMin: min === null ? undefined : min,
        normalMax: max === null ? undefined : max,
      });
      setNotice({ kind: 'info', text: `已新增「${addName.trim()}」` });
      setAddName('');
      setAddUnit('');
      setAddMin('');
      setAddMax('');
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : '新增失败' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title="指标管理" onClose={onClose}>
      <p className="card-hint">内置指标可以隐藏或调整参考范围，但不能删除；自定义指标删除时会一并删除它的测量记录。</p>

      <ul className="manage-list">
        {defs.map((def) => (
          <li key={def.id} className="manage-item">
            <div className="manage-head">
              <div>
                <p className="manage-name">
                  {def.name}{' '}
                  <span className={`badge ${def.builtin ? 'badge-solid' : 'badge-soft'}`}>
                    {def.builtin ? '内置' : '自定义'}
                  </span>
                  {!def.visible && <span className="badge badge-warn">已隐藏</span>}
                </p>
                <p className="manage-meta">
                  {def.unit || '无单位'} · {def.type === 'pair' ? '双值' : '单值'} · {rangeText(def)}
                </p>
              </div>
              <div className="manage-actions">
                <button type="button" className="text-button" onClick={() => startEdit(def)}>
                  编辑
                </button>
                <button type="button" className="text-button" onClick={() => void handleToggle(def)}>
                  {def.visible ? '隐藏' : '显示'}
                </button>
                {!def.builtin && (
                  <button
                    type="button"
                    className="text-button text-danger"
                    onClick={() => void handleDelete(def)}
                  >
                    删除
                  </button>
                )}
              </div>
            </div>

            {editingId === def.id && draft && (
              <form className="inline-form" onSubmit={(event) => void handleSaveEdit(def, event)}>
                <div className="form-row">
                  <label className="form-group grow">
                    <span className="form-label">名称</span>
                    <input
                      className="form-control"
                      value={draft.name}
                      onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                    />
                  </label>
                  <label className="form-group grow">
                    <span className="form-label">单位</span>
                    <input
                      className="form-control"
                      value={draft.unit}
                      onChange={(event) => setDraft({ ...draft, unit: event.target.value })}
                    />
                  </label>
                </div>
                <div className="form-row">
                  <label className="form-group grow">
                    <span className="form-label">参考下限</span>
                    <input
                      className="form-control"
                      type="number"
                      step="any"
                      value={draft.min}
                      onChange={(event) => setDraft({ ...draft, min: event.target.value })}
                    />
                  </label>
                  <label className="form-group grow">
                    <span className="form-label">参考上限</span>
                    <input
                      className="form-control"
                      type="number"
                      step="any"
                      value={draft.max}
                      onChange={(event) => setDraft({ ...draft, max: event.target.value })}
                    />
                  </label>
                </div>
                {def.type === 'pair' && (
                  <div className="form-row">
                    <label className="form-group grow">
                      <span className="form-label">第二个数值下限</span>
                      <input
                        className="form-control"
                        type="number"
                        step="any"
                        value={draft.min2}
                        onChange={(event) => setDraft({ ...draft, min2: event.target.value })}
                      />
                    </label>
                    <label className="form-group grow">
                      <span className="form-label">第二个数值上限</span>
                      <input
                        className="form-control"
                        type="number"
                        step="any"
                        value={draft.max2}
                        onChange={(event) => setDraft({ ...draft, max2: event.target.value })}
                      />
                    </label>
                  </div>
                )}
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
                    保存
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setEditingId(null);
                      setDraft(null);
                    }}
                  >
                    取消
                  </button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>

      <form className="inline-form" onSubmit={(event) => void handleCreate(event)}>
        <h3 className="sub-title">新增自定义指标</h3>
        <div className="form-row">
          <label className="form-group grow">
            <span className="form-label">名称</span>
            <input
              className="form-control"
              value={addName}
              placeholder="如 尿酸"
              onChange={(event) => setAddName(event.target.value)}
            />
          </label>
          <label className="form-group grow">
            <span className="form-label">单位</span>
            <input
              className="form-control"
              value={addUnit}
              placeholder="如 μmol/L"
              onChange={(event) => setAddUnit(event.target.value)}
            />
          </label>
        </div>
        <div className="form-row">
          <label className="form-group grow">
            <span className="form-label">参考下限（可选）</span>
            <input
              className="form-control"
              type="number"
              step="any"
              value={addMin}
              onChange={(event) => setAddMin(event.target.value)}
            />
          </label>
          <label className="form-group grow">
            <span className="form-label">参考上限（可选）</span>
            <input
              className="form-control"
              type="number"
              step="any"
              value={addMax}
              onChange={(event) => setAddMax(event.target.value)}
            />
          </label>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          新增指标
        </button>
      </form>

      {notice && <p className={`notice notice-${notice.kind}`}>{notice.text}</p>}
    </Sheet>
  );
}
