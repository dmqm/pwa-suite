import type { ReactNode } from 'react';

interface SheetProps {
  title?: string;
  onClose: () => void;
  children: ReactNode;
}

/** 底部弹层骨架：点遮罩或右上角关闭。 */
export function Sheet({ title, onClose, children }: SheetProps) {
  return (
    <div
      className="sheet-overlay"
      role="dialog"
      aria-modal="true"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet">
        <div className="sheet-handle" />
        <div className="sheet-head">
          {title ? <h2 className="sheet-title">{title}</h2> : <span />}
          <button type="button" className="btn-icon btn-icon-sm" aria-label="关闭" onClick={onClose}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
