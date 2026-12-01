#!/usr/bin/env node
// Validates everything in src/content. Usage: node scripts/validate-content.mjs [subject-id]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yaml from 'js-yaml';
import katex from 'katex';
import 'katex/contrib/mhchem';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content');
const only = process.argv[2];
const errors = [];
const warnings = [];
const err = (f, m) => errors.push(`${path.relative(root, f)}: ${m}`);
const warn = (f, m) => warnings.push(`${path.relative(root, f)}: ${m}`);

const DIFF = new Set(['easy', 'medium', 'hard']);
const seen = new Map(); // id -> file
function uniq(id, f, kind) {
  if (!id || typeof id !== 'string') return err(f, `${kind} is missing an id`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) err(f, `${kind} id "${id}" must be lowercase letters, digits and dashes`);
  if (seen.has(id)) err(f, `duplicate id "${id}" (also in ${path.relative(root, seen.get(id))})`);
  else seen.set(id, f);
}

function load(f) {
  try {
    return yaml.load(fs.readFileSync(f, 'utf8'));
  } catch (e) {
    err(f, `YAML parse error: ${e.message.split('\n')[0]}`);
    return null;
  }
}

// Split markdown into math segments and check each with KaTeX.
function checkMath(f, where, text) {
  if (typeof text !== 'string') return;
  if (/[\f\b\v\r]/.test(text)) err(f, `${where}: contains a control character (LaTeX inside a double-quoted string?)`);
  if (/\t/.test(text)) warn(f, `${where}: contains a tab character`);
  const src = text.replace(/\\\$/g, '');
  const re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let m;
  let stripped = src;
  while ((m = re.exec(src))) {
    const tex = m[1] ?? m[2];
    try {
      katex.renderToString(tex, { displayMode: !!m[1], throwOnError: true, strict: 'ignore' });
    } catch (e) {
      err(f, `${where}: LaTeX error in "${tex.slice(0, 60)}": ${String(e.message).replace(/^KaTeX parse error: /, '').slice(0, 120)}`);
    }
    stripped = stripped.replace(m[0], '');
  }
  if (stripped.includes('$')) warn(f, `${where}: unmatched $ (write \\$ for a dollar sign)`);
}

function checkQuestion(f, q, i, topics) {
  const where = `question ${q?.id ?? '#' + i}`;
  if (!q || typeof q !== 'object') return err(f, `${where} is not an object`);
  uniq(q.id, f, 'question');
  if (!DIFF.has(q.difficulty)) err(f, `${where}: difficulty must be easy | medium | hard`);
  for (const k of ['question', 'answer', 'explanation']) {
    if (typeof q[k] !== 'string' || !q[k].trim()) err(f, `${where}: missing ${k}`);
    else checkMath(f, `${where}.${k}`, q[k]);
  }
  if (q.hint) checkMath(f, `${where}.hint`, q.hint);
  if (q.paper != null && ![1, 2, 3].includes(Number(q.paper))) err(f, `${where}: paper must be 1, 2 or 3`);
  if (q.marks != null && !(Number(q.marks) > 0)) err(f, `${where}: marks must be a positive number`);
  if (topics && q.topic && !topics.has(q.topic)) err(f, `${where}: unknown topic "${q.topic}"`);
}

const stats = {};
const subjects = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
for (const sid of subjects) {
  if (only && sid !== only) continue;
  const dir = path.join(root, sid);
  const sf = path.join(dir, 'subject.yaml');
  if (!fs.existsSync(sf)) continue;
  const subject = load(sf);
  if (!subject) continue;
  const topics = new Set((subject.topics ?? []).map((t) => t.id));
  const st = (stats[sid] = { playlists: 0, tracks: 0, transcripts: 0, questions: 0, more: 0 });

  const trackIds = new Set();
  const pdir = path.join(dir, 'playlists');
  for (const name of fs.existsSync(pdir) ? fs.readdirSync(pdir).filter((n) => /\.ya?ml$/.test(n)).sort() : []) {
    const f = path.join(pdir, name);
    const p = load(f);
    if (!p) continue;
    st.playlists++;
    uniq(p.id, f, 'playlist');
    if (p.id && name.replace(/\.ya?ml$/, '') !== p.id) warn(f, `file name should be ${p.id}.yaml`);
    if (!p.title) err(f, 'missing title');
    if (!topics.has(p.topic)) err(f, `unknown topic "${p.topic}" (expected one of ${[...topics].join(', ')})`);
    if (typeof p.order !== 'number') warn(f, 'missing numeric order');
    if (!Array.isArray(p.tracks) || !p.tracks.length) err(f, 'needs at least one track');
    for (const t of p.tracks ?? []) {
      uniq(t?.id, f, 'track');
      if (!t?.title) err(f, `track ${t?.id}: missing title`);
      trackIds.add(t?.id);
      st.tracks++;
      if (fs.existsSync(path.join(dir, 'transcripts', `${t?.id}.txt`))) st.transcripts++;
    }
    if (!Array.isArray(p.questions)) warn(f, 'no questions list');
    (p.questions ?? []).forEach((q, i) => {
      checkQuestion(f, q, i, null);
      st.questions++;
    });
  }

  const tdir = path.join(dir, 'transcripts');
  for (const name of fs.existsSync(tdir) ? fs.readdirSync(tdir) : []) {
    const f = path.join(tdir, name);
    const id = name.replace(/\.[^.]+$/, '');
    if (!name.endsWith('.txt')) warn(f, 'transcripts should be .txt files');
    if (!trackIds.has(id)) warn(f, `no track with id "${id}" in any playlist`);
    const text = fs.readFileSync(f, 'utf8');
    if (text.trim().split(/\s+/).length < 80) warn(f, 'transcript is very short');
  }

  const mdir = path.join(dir, 'more');
  for (const name of fs.existsSync(mdir) ? fs.readdirSync(mdir).filter((n) => /\.ya?ml$/.test(n)) : []) {
    const f = path.join(mdir, name);
    const m = load(f);
    if (!m) continue;
    if (!Array.isArray(m.questions)) {
      err(f, 'expected a top-level "questions:" list');
      continue;
    }
    m.questions.forEach((q, i) => {
      checkQuestion(f, q, i, topics);
      if (!q?.topic) warn(f, `question ${q?.id}: no topic (needed for filtering)`);
      st.more++;
    });
  }
}

for (const w of warnings) console.log('warn  ' + w);
for (const e of errors) console.log('ERROR ' + e);
console.table(stats);
console.log(`${errors.length} error(s), ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
