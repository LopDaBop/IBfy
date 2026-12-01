import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useUI, type MenuItem } from '../store/ui';

function MenuList({ items, x, y, onClose }: { items: MenuItem[]; x: number; y: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ x, y });
  const [sub, setSub] = useState<{ i: number; x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ x: Math.max(8, Math.min(x, window.innerWidth - r.width - 8)), y: Math.max(8, Math.min(y, window.innerHeight - r.height - 8)) });
  }, [x, y]);
  return (
    <>
      <div className="menu" ref={ref} style={{ left: pos.x, top: pos.y }} onContextMenu={(e) => e.preventDefault()}>
        {items.map((it, i) =>
          it.divider ? (
            <hr key={i} />
          ) : it.heading ? (
            <div key={i} className="menu-label">
              {it.heading}
            </div>
          ) : (
            <button
              key={i}
              onMouseEnter={(e) => {
                if (it.submenu) {
                  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setSub({ i, x: r.right - 4, y: r.top - 4 });
                } else setSub(null);
              }}
              onClick={(e) => {
                if (it.submenu) {
                  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setSub({ i, x: r.right - 4, y: r.top - 4 });
                  return;
                }
                it.onClick?.();
                onClose();
              }}
            >
              {it.icon}
              <span className="grow">{it.label}</span>
              {it.submenu && <ChevronRight size={16} />}
            </button>
          ),
        )}
      </div>
      {sub && items[sub.i]?.submenu && <MenuList items={items[sub.i].submenu!} x={sub.x} y={sub.y} onClose={onClose} />}
    </>
  );
}

export function Overlays() {
  const { menu, toast, modal, closeMenu, closeModal } = useUI();
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('.menu')) return;
      closeMenu();
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && closeMenu();
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', esc);
    window.addEventListener('resize', closeMenu);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', esc);
      window.removeEventListener('resize', closeMenu);
    };
  }, [menu, closeMenu]);
  useEffect(() => {
    if (!modal) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && closeModal();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [modal, closeModal]);
  return (
    <>
      {menu && <MenuList items={menu.items} x={menu.x} y={menu.y} onClose={closeMenu} />}
      {toast && (
        <div className="toast" key={toast.id}>
          {toast.text}
        </div>
      )}
      {modal && (
        <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
          <div className="modal">{modal}</div>
        </div>
      )}
    </>
  );
}

/** Small "edit details" style dialog. */
export function PromptModal({
  title,
  fields,
  submitLabel = 'Save',
  onSubmit,
}: {
  title: string;
  fields: { name: string; label: string; value?: string; multiline?: boolean; placeholder?: string }[];
  submitLabel?: string;
  onSubmit: (values: Record<string, string>) => void;
}) {
  const close = useUI((s) => s.closeModal);
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(fields.map((f) => [f.name, f.value ?? ''])));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(vals);
        close();
      }}
    >
      <h2>{title}</h2>
      {fields.map((f, i) => (
        <div className="field" key={f.name}>
          <label>{f.label}</label>
          {f.multiline ? (
            <textarea className="input" rows={4} value={vals[f.name]} placeholder={f.placeholder} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} />
          ) : (
            <input className="input" autoFocus={i === 0} value={vals[f.name]} placeholder={f.placeholder} onChange={(e) => setVals({ ...vals, [f.name]: e.target.value })} />
          )}
        </div>
      ))}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="pill-btn ghost" onClick={close}>
          Cancel
        </button>
        <button type="submit" className="pill-btn white" style={{ height: 48, padding: '0 32px' }}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
