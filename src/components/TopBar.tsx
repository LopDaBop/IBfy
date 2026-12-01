import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Home, Search, LayoutGrid, X, BarChart3, Settings, Upload, Keyboard, Download } from 'lucide-react';
import { Logo } from './Logo';
import { useUI } from '../store/ui';
import { ShortcutsModal } from './Shortcuts';

export function TopBar() {
  const nav = useNavigate();
  const loc = useLocation();
  const [params] = useSearchParams();
  const onSearch = loc.pathname === '/search';
  const [q, setQ] = useState(onSearch ? params.get('q') ?? '' : '');
  const input = useRef<HTMLInputElement>(null);
  const openMenu = useUI((s) => s.openMenu);
  const openModal = useUI((s) => s.openModal);

  useEffect(() => {
    if (!onSearch) setQ('');
  }, [onSearch]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const update = (v: string) => {
    setQ(v);
    nav(`/search${v ? `?q=${encodeURIComponent(v)}` : ''}`, { replace: onSearch });
  };

  return (
    <header className="topbar">
      <Link to="/" className="logo" aria-label="IBfy home">
        <Logo />
        IBfy
      </Link>
      <button className="icon-btn bg" style={{ background: '#0a0a0a' }} onClick={() => nav(-1)} aria-label="Go back">
        <ChevronLeft size={22} />
      </button>
      <button className="icon-btn bg" style={{ background: '#0a0a0a' }} onClick={() => nav(1)} aria-label="Go forward">
        <ChevronRight size={22} />
      </button>
      <div className="top-center">
        <Link to="/" className={`round-btn ${loc.pathname === '/' ? 'active' : ''}`} aria-label="Home" title="Home">
          <Home size={24} fill={loc.pathname === '/' ? 'currentColor' : 'none'} />
        </Link>
        <div className="searchbar" onClick={() => input.current?.focus()}>
          <Search size={22} />
          <input ref={input} value={q} onChange={(e) => update(e.target.value)} onFocus={() => !onSearch && nav('/search')} placeholder="What do you want to learn?" aria-label="Search" />
          {q ? (
            <button className="icon-btn" onClick={() => update('')} aria-label="Clear search">
              <X size={20} />
            </button>
          ) : null}
          <span className="divider" />
          <button className="icon-btn" title="Browse" aria-label="Browse" onClick={(e) => (e.stopPropagation(), nav('/search'))}>
            <LayoutGrid size={22} />
          </button>
        </div>
      </div>
      <div className="top-right">
        <button className="pill-btn white hide-sm" onClick={() => nav('/wrapped')}>
          <BarChart3 size={16} /> Study Wrapped
        </button>
        <button className="pill-btn ghost" onClick={() => nav('/import')}>
          <Download size={16} /> Import
        </button>
        <button
          className="avatar"
          aria-label="Menu"
          onClick={(e) =>
            openMenu(e, [
              { label: 'Study stats', icon: <BarChart3 size={16} />, onClick: () => nav('/wrapped') },
              { label: 'Import content', icon: <Upload size={16} />, onClick: () => nav('/import') },
              { label: 'Keyboard shortcuts', icon: <Keyboard size={16} />, onClick: () => openModal(<ShortcutsModal />) },
              { divider: true },
              { label: 'Settings', icon: <Settings size={16} />, onClick: () => nav('/settings') },
            ])
          }
        >
          IB
        </button>
      </div>
    </header>
  );
}
