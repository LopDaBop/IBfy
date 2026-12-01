import { useRef, useState } from 'react';

interface Props {
  value: number;
  max: number;
  onChange: (v: number) => void;
  onCommit?: (v: number) => void;
  className?: string;
  label: string;
}

/** Spotify-style slider: white bar that turns accent on hover, knob appears on hover, drag to scrub. */
export function Slider({ value, max, onChange, onCommit, className, label }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const v = drag ?? value;
  const pct = max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0;

  const valueAt = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * max;
  };
  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const nv = valueAt(e.clientX);
    setDrag(nv);
    if (!onCommit) onChange(nv);
  };
  const move = (e: React.PointerEvent) => {
    if (drag == null) return;
    const nv = valueAt(e.clientX);
    setDrag(nv);
    if (!onCommit) onChange(nv);
  };
  const up = (e: React.PointerEvent) => {
    if (drag == null) return;
    const nv = valueAt(e.clientX);
    setDrag(null);
    (onCommit ?? onChange)(nv);
  };
  return (
    <div
      ref={ref}
      className={`slider ${drag != null ? 'drag' : ''} ${className ?? ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(v)}
      tabIndex={0}
      onKeyDown={(e) => {
        const step = max / 20;
        if (e.key === 'ArrowRight') (onCommit ?? onChange)(Math.min(max, value + step));
        if (e.key === 'ArrowLeft') (onCommit ?? onChange)(Math.max(0, value - step));
      }}
    >
      <div className="rail">
        <div className="fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="knob" style={{ left: `${pct}%` }} />
    </div>
  );
}
