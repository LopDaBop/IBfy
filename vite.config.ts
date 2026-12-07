import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';

const contentDir = path.resolve(import.meta.dirname, 'src/content');

// YAML files become plain JSON modules at build time.
function yamlPlugin(): Plugin {
  return {
    name: 'ibfy-yaml',
    transform(code, id) {
      if (!/\.ya?ml$/.test(id.split('?')[0])) return null;
      return { code: `export default ${JSON.stringify(yaml.load(code) ?? {})};`, map: null };
    },
  };
}

// virtual:transcript-stats -> { [trackId]: { words, subject } } so durations are known without loading transcripts.
function transcriptStats(): Plugin {
  const id = 'virtual:transcript-stats';
  const resolved = '\0' + id;
  return {
    name: 'ibfy-transcript-stats',
    resolveId: (s) => (s === id ? resolved : null),
    load(s) {
      if (s !== resolved) return null;
      const out: Record<string, { words: number; lines: number }> = {};
      for (const sub of fs.readdirSync(contentDir, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        const tdir = path.join(contentDir, sub.name, 'transcripts');
        if (!fs.existsSync(tdir)) continue;
        for (const f of fs.readdirSync(tdir)) {
          const full = path.join(tdir, f);
          this.addWatchFile(full);
          const text = fs.readFileSync(full, 'utf8');
          out[f.replace(/\.[^.]+$/, '')] = {
            words: text.split(/\s+/).filter(Boolean).length,
            lines: text.split(/\n/).filter((l) => l.trim()).length,
          };
        }
      }
      return `export default ${JSON.stringify(out)};`;
    },
    configureServer(server) {
      server.watcher.on('all', (_e, file) => {
        if (file.includes('transcripts')) {
          const mod = server.moduleGraph.getModuleById(resolved);
          if (mod) server.moduleGraph.invalidateModule(mod);
        }
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), yamlPlugin(), transcriptStats()],
  resolve: {
    alias: [
      // Ensure rehype-katex shares root katex so katex/contrib/mhchem (\ce, \pu) registers on it.
      { find: /^katex$/, replacement: path.resolve(import.meta.dirname, 'node_modules/katex/dist/katex.mjs') },
    ],
  },
  server: { port: 5173 },
  build: { chunkSizeWarningLimit: 4000 },
});
