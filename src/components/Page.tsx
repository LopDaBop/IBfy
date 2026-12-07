import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { darken } from '../lib/util';
import { PlayFab } from './Cards';

/** Scrollable main-view page with Spotify's colour wash and sticky title bar. */
export function Page({
  color = '#3a3a3a',
  title,
  play,
  children,
  wash = true,
}: {
  color?: string;
  title?: string;
  play?: { kind: string; id: string; onPlay: () => void };
  children: ReactNode;
  wash?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [solid, setSolid] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [loc.pathname]);
  return (
    <div className="scroll" ref={ref} style={{ height: '100%' }} onScroll={(e) => setSolid((e.currentTarget as HTMLDivElement).scrollTop > 240)}>
      <div className="page">
        {wash && <div className="page-bg" style={{ background: `linear-gradient(${color} 0%, ${darken(color, 0.55)} 55%, var(--panel) 100%)` }} />}
        {wash && <div className="page-bg" style={{ top: 332, height: 240, background: `linear-gradient(${darken(color, 0.75)}99, var(--panel))` }} />}
        <div className={`sticky-head ${solid ? 'solid' : ''}`} style={{ background: solid ? darken(color, 0.55) : 'transparent', marginBottom: -64 }}>
          {solid && play && <PlayFab {...play} size={48} />}
          <span className="title">{title}</span>
        </div>
        <div style={{ paddingTop: 32 }}>{children}</div>
      </div>
    </div>
  );
}
