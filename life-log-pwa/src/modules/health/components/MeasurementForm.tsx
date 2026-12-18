import { useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { createMeasurement, db, updateMeasurement, type Measurement, type MetricDef } from '../db/db';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '../lib/date';
import { TagPicker } from './TagPicker';

interface MeasurementFormProps {
  def: MetricDef;
  editing: Measurement | null;
  /** 保存成功（或取消编辑）后通知父组件 */
  onDone: () => void;
}

/** 指标记录表单：单值 / 血压双值、时间默认当前可改、备注与标签。 */
export function MeasurementForm({ def, editing, onDone }: MeasurementFormProps) {
  const isPair = def.type === 'pair';
  const labels = def.valueLabels ?? ['收缩压', '舒张压'];

  const [valueText, setValueText] = useState(editing ? String(editing.value) : '');
  const [value2Text, setValue2Text] = useState(
    editing && editing.value2 !== undefined ? String(editing.value2) : '',
  );
  const [measuredAtText, setMeasuredAtText] = useState(
    toDateTimeLocalValue(editing?.measuredAt ?? new Date().toISOString()),
  );
  const [note, setNote] = useState(editing?.note ?? '');
  const [tags, setTags] = useState<string[]>(editing?.tags ?? []);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const tagOptions = useLiveQuery(
    async () => {
      const rows = await db.measurements.toArray();
      const set = new Set<string>(['晨起', '空腹', '餐后', '睡前']);
      for (const row of rows) for (const tag of row.tags) set.add(tag);
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));
    },
    [],
    [] as string[],
  );

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const primary = Number(valueText);
    if (!valueText.trim() || !Number.isFinite(primary)) {
      setError(`请填写有效的${isPair ? labels[0] : '数值'}`);
      return;
    }

    let secondary: number | undefined;
    if (isPair) {
      const second = Number(value2Text);
      if (!value2Text.trim() || !Number.isFinite(second)) {
        setError(`请填写有效的${labels[1]}`);
        return;
      }
      if (primary < second) {
        setError(`${labels[0]}不能低于${labels[1]}`);
        return;
      }
      secondary = second;
    }

    const measuredAt = measuredAtText ? fromDateTimeLocalValue(measuredAtText) : new Date().toISOString();
    if (!measuredAt) {
      setError('测量时间格式不正确');
      return;
    }

    setBusy(true);
    try {
      const input = { metricId: def.id, value: primary, value2: secondary, measuredAt, note, tags };
      if (editing) {
        await updateMeasurement(editing.id, input);
        setNotice('已保存修改');
        onDone();
      } else {
        await createMeasurement(input);
        setNotice(`已记录一条${def.name}`);
        setValueText('');
        setValue2Text('');
        setMeasuredAtText(toDateTimeLocalValue(new Date().toISOString()));
        setNote('');
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <div className="form-row">
        <label className="form-group grow">
          <span className="form-label">{isPair ? labels[0] : `数值（${def.unit}）`}</span>
          <input
            className="form-control"
            type="number"
            step="any"
            inputMode="decimal"
            value={valueText}
            onChange={(event) => setValueText(event.target.value)}
            placeholder={isPair ? '如 128' : '如 68.5'}
          />
        </label>
        {isPair ? (
          <label className="form-group grow">
            <span className="form-label">{labels[1]}（{def.unit}）</span>
            <input
              className="form-control"
              type="number"
              step="any"
              inputMode="decimal"
              value={value2Text}
              onChange={(event) => setValue2Text(event.target.value)}
              placeholder="如 82"
            />
          </label>
        ) : null}
      </div>

      <label className="form-group">
        <span className="form-label">测量时间</span>
        <input
          className="form-control"
          type="datetime-local"
          value={measuredAtText}
          onChange={(event) => setMeasuredAtText(event.target.value)}
        />
        <p className="form-hint">默认为当前时间，可改成过去任意时间。</p>
      </label>

      <label className="form-group">
        <span className="form-label">备注（可选）</span>
        <textarea
          className="form-control"
          rows={2}
          value={note}
          placeholder="如：早起空腹、运动后"
          onChange={(event) => setNote(event.target.value)}
        />
      </label>

      <div className="form-group">
        <span className="form-label">标签（可选）</span>
        <TagPicker available={tagOptions} selected={tags} onChange={setTags} />
      </div>

      {error && <p className="form-error">{error}</p>}
      {notice && <p className="notice notice-info">{notice}</p>}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {editing ? '保存修改' : '保存记录'}
        </button>
        {editing && (
          <button type="button" className="btn btn-secondary" onClick={onDone} disabled={busy}>
            取消编辑
          </button>
        )}
      </div>
    </form>
  );
}
