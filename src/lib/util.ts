export const WPM = 160;

export function hexToHsl(hex: string): [number, number, number] {
  const m = hex.replace('#', '');
  const n = parseInt(m.length === 3 ? m.split('').map((c) => c + c).join('') : m, 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return [h, s * 100, l * 100];
}

export function hsl(h: number, s: number, l: number) {
  return `hsl(${((h % 360) + 360) % 360} ${Math.max(0, Math.min(100, s))}% ${Math.max(0, Math.min(100, l))}%)`;
}

/** A sibling colour: rotate hue a little per index so playlists in a topic differ. */
export function shade(hex: string, index: number, spread = 14) {
  const [h, s, l] = hexToHsl(hex);
  const dir = index % 2 ? 1 : -1;
  return hsl(h + dir * Math.ceil(index / 2) * spread, Math.min(s, 75), Math.max(28, Math.min(l, 52)));
}

export function darken(color: string, amount = 0.45) {
  if (color.startsWith('#')) {
    const [h, s, l] = hexToHsl(color);
    return hsl(h, s, l * (1 - amount));
  }
  const m = color.match(/hsl\(([\d.]+) ([\d.]+)% ([\d.]+)%\)/);
  if (m) return hsl(+m[1], +m[2], +m[3] * (1 - amount));
  return color;
}

export function fmtTime(sec: number) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  if (m >= 60) return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtLong(sec: number) {
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} hr ${min % 60} min`;
}

export function wordsToSeconds(words: number) {
  return Math.max(20, Math.round((words / WPM) * 60));
}

export function plural(n: number, word: string, pl = word + 's') {
  return `${n} ${n === 1 ? word : pl}`;
}

export function uid(prefix = 'id') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Deterministic shuffle so "Daily Mix" stays the same for a day. */
export function seededShuffle<T>(arr: T[], seed: number) {
  const a = arr.slice();
  let s = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function shuffle<T>(arr: T[]) {
  return seededShuffle(arr, Math.floor(Math.random() * 1e9));
}

export function dayNumber() {
  return Math.floor(Date.now() / 86400000);
}

export function timeAgo(t: number) {
  const d = (Date.now() - t) / 1000;
  if (d < 60) return 'just now';
  if (d < 3600) return `${Math.floor(d / 60)} min ago`;
  if (d < 86400) return `${Math.floor(d / 3600)} hr ago`;
  if (d < 86400 * 7) return `${Math.floor(d / 86400)} days ago`;
  return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Still up?';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ');
}

/** Spotify-style lyrics background: the playlist hue at a fixed mid-dark lightness so white text always reads. */
export function lyricBg(color: string) {
  const m = color.match(/hsl\(([\d.]+) ([\d.]+)% ([\d.]+)%\)/);
  const [h, s] = m ? [+m[1], +m[2]] : hexToHsl(color);
  const yellowish = h > 40 && h < 85;
  return hsl(h, Math.min(s, 62), yellowish ? 26 : 34);
}
