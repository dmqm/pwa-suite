import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useModalBehavior } from '../../../lib/useModalBehavior';

interface SheetProps {
  title?: string;
  onClose: () => void;
  children: ReactNode;
}

/** 底部弹层骨架：点遮罩、右上角关闭或 Escape。 */
export function Sheet({ title, onClose, children }: SheetProps) {
  const dialogRef = useModalBehavior<HTMLDivElement>(onClose);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="sheet-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? '弹层'}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet" onClick={(event) => event.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-head">
          {title ? <h2 className="sheet-title">{title}</h2> : <span />}
          <button
            type="button"
            className="btn-icon btn-icon-sm sheet-close"
            aria-label="关闭"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
