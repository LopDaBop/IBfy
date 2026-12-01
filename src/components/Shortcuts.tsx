import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { cycleRepeat, next, prev, seek, setVolume, toggleShuffle, togglePlay, usePlayer, toggleMute } from '../store/player';
import { useLibrary } from '../store/library';
import { useUI } from '../store/ui';

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play / pause'],
  ['Ctrl + →', 'Next episode'],
  ['Ctrl + ←', 'Previous episode'],
  ['Shift + →', 'Seek forward 10 s'],
  ['Shift + ←', 'Seek back 10 s'],
  ['Ctrl + ↑ / ↓', 'Volume up / down'],
  ['M', 'Mute'],
  ['S', 'Shuffle'],
  ['R', 'Repeat'],
  ['L', 'Lyrics'],
  ['Q', 'Queue'],
  ['Ctrl + K', 'Search'],
  ['?', 'Show shortcuts'],
];

export function ShortcutsModal() {
  const close = useUI((s) => s.closeModal);
  return (
    <div>
      <h2>Keyboard shortcuts</h2>
      {SHORTCUTS.map(([k, d]) => (
        <div key={k} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #3a3a3a' }}>
          <span>{d}</span>
          <kbd>{k}</kbd>
        </div>
      ))}
      <div className="row mt" style={{ justifyContent: 'flex-end' }}>
        <button className="pill-btn white" onClick={close}>
          Close
        </button>
      </div>
    </div>
  );
}

export function useShortcuts() {
  const nav = useNavigate();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable="true"]')) return;
      const k = e.key;
      const ctrl = e.ctrlKey || e.metaKey;
      const s = usePlayer.getState();
      if (k === ' ' && !el.closest('button')) {
        e.preventDefault();
        togglePlay();
      } else if (ctrl && k === 'ArrowRight') next();
      else if (ctrl && k === 'ArrowLeft') prev();
      else if (e.shiftKey && k === 'ArrowRight') seek(s.position + 10);
      else if (e.shiftKey && k === 'ArrowLeft') seek(s.position - 10);
      else if (ctrl && k === 'ArrowUp') (e.preventDefault(), setVolume(s.volume + 0.1));
      else if (ctrl && k === 'ArrowDown') (e.preventDefault(), setVolume(s.volume - 0.1));
      else if (ctrl || e.altKey) return;
      else if (k === 'm') toggleMute();
      else if (k === 's') toggleShuffle();
      else if (k === 'r') cycleRepeat();
      else if (k === 'l') nav(location.hash.startsWith('#/lyrics') ? -1 : ('/lyrics' as any));
      else if (k === 'q') {
        const lib = useLibrary.getState();
        lib.set({ rightPanel: lib.rightPanel === 'queue' ? 'none' : 'queue' });
      } else if (k === '?') useUI.getState().openModal(<ShortcutsModal />);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nav]);
}
