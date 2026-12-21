import { useState } from 'react';
import { Plus } from 'lucide-react';

interface TagPickerProps {
  available: string[];
  selected: string[];
  onChange: (tags: string[]) => void;
  allowCustom?: boolean;
}

/** 标签多选：点胶囊切换，另可输入自定义标签。 */
export function TagPicker({ available, selected, onChange, allowCustom = true }: TagPickerProps) {
  const [draft, setDraft] = useState('');

  const toggle = (tag: string) => {
    if (selected.includes(tag)) onChange(selected.filter((item) => item !== tag));
    else onChange([...selected, tag]);
  };

  const addCustom = () => {
    const tag = draft.trim();
    if (!tag) return;
    if (!selected.includes(tag)) onChange([...selected, tag]);
    setDraft('');
  };

  return (
    <div>
      <div className="chip-row">
        {available.map((tag) => (
          <button
            key={tag}
            type="button"
            className={`chip ${selected.includes(tag) ? 'chip-active' : ''}`}
            aria-pressed={selected.includes(tag)}
            onClick={() => toggle(tag)}
          >
            #{tag}
          </button>
        ))}
      </div>
      {allowCustom && (
        <div className="inline-add">
          <input
            className="form-control"
            value={draft}
            placeholder="自定义标签，回车添加"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                addCustom();
              }
            }}
          />
          <button type="button" className="btn btn-secondary btn-sm" onClick={addCustom}>
            <Plus size={14} aria-hidden="true" />
            添加
          </button>
        </div>
      )}
    </div>
  );
}
