/// <reference types="vite/client" />
declare module 'virtual:transcript-stats' {
  const stats: Record<string, { words: number; lines: number }>;
  export default stats;
}
