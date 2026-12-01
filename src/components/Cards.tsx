import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Pause, Play } from 'lucide-react';
import { usePlayer, togglePlay } from '../store/player';
import type { MenuItem } from '../store/ui';
import { useUI } from '../store/ui';

export function useContextPlaying(kind: string, id: string) {
  return usePlayer((s) => s.playing && s.context?.kind === kind && s.context?.id === id);
}

export function PlayFab({
  kind,
  id,
  onPlay,
  size = 56,
  className,
}: {
  kind: string;
  id: string;
  onPlay: () => void;
  size?: number;
  className?: string;
}) {
  const active = usePlayer((s) => s.context?.kind === kind && s.context?.id === id);
  const playing = usePlayer((s) => s.playing);
  const isOn = active && playing;
  return (
    <button
      className={`play-fab ${isOn ? 'show' : ''} ${className ?? ''}`}
      style={{ width: size, height: size }}
      aria-label={isOn ? 'Pause' : 'Play'}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        if (active) togglePlay();
        else onPlay();
      }}
    >
      {isOn ? <Pause size={size * 0.42} fill="currentColor" strokeWidth={0} /> : <Play size={size * 0.42} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />}
    </button>
  );
}

export function Card({
  to,
  art,
  title,
  subtitle,
  kind,
  id,
  onPlay,
  menu,
}: {
  to: string;
  art: ReactNode;
  title: string;
  subtitle?: ReactNode;
  kind?: string;
  id?: string;
  onPlay?: () => void;
  menu?: () => MenuItem[];
}) {
  const nav = useNavigate();
  const openMenu = useUI((s) => s.openMenu);
  return (
    <div className="card" onClick={() => nav(to)} onContextMenu={menu ? (e) => openMenu(e, menu()) : undefined}>
      <div className="art">
        {art}
        {onPlay && kind && id && <PlayFab kind={kind} id={id} onPlay={onPlay} size={48} />}
      </div>
      <div className="c1" title={title}>
        {title}
      </div>
      {subtitle && <div className="c2">{subtitle}</div>}
    </div>
  );
}

export function Shelf({ title, to, sub, children, grid }: { title: ReactNode; to?: string; sub?: string; children: ReactNode; grid?: boolean }) {
  return (
    <section className="section">
      <div className="section-head">
        <h2>{to ? <Link to={to}>{title}</Link> : title}</h2>
        {to && (
          <Link className="more" to={to}>
            Show all
          </Link>
        )}
      </div>
      {sub && <div className="section-sub">{sub}</div>}
      <div className={grid ? 'grid-cards' : 'shelf'}>{children}</div>
    </section>
  );
}

export function QuickItem({ to, art, title, kind, id, onPlay }: { to: string; art: ReactNode; title: string; kind: string; id: string; onPlay: () => void }) {
  const nav = useNavigate();
  return (
    <div className="quick-item" onClick={() => nav(to)}>
      {art}
      <div className="qt">{title}</div>
      <PlayFab kind={kind} id={id} onPlay={onPlay} size={32} />
    </div>
  );
}
