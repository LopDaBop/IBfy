import { createJSONStorage } from 'zustand/middleware';

/** localStorage, but writes are coalesced (the player updates state ~10x a second). */
const pending = new Map<string, string>();
let timer: number | undefined;
function flush() {
  timer = undefined;
  for (const [k, v] of pending) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* quota or private mode */
    }
  }
  pending.clear();
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
}

export const throttledStorage = createJSONStorage(() => ({
  getItem: (k: string) => pending.get(k) ?? localStorage.getItem(k),
  setItem: (k: string, v: string) => {
    pending.set(k, v);
    if (!timer) timer = window.setTimeout(flush, 1000);
  },
  removeItem: (k: string) => {
    pending.delete(k);
    localStorage.removeItem(k);
  },
}));
