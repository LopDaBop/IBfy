import type { LyricLine } from '../types';
import { WPM } from '../lib/util';

export interface ParsedTranscript {
  lines: LyricLine[];
  /** true when the source carried its own timestamps (LRC / SRT / VTT / JSON) */
  timed: boolean;
  format: 'srt' | 'vtt' | 'lrc' | 'json' | 'dialogue' | 'text';
  speakers: string[];
}

const SPEAKER_RE = /^\s*(?:\*\*|\[)?([A-Za-z][A-Za-z0-9.'’ -]{0,28}?)(?:\*\*|\])?\s*[:：]\s*(?:\*\*)?\s*(.+)$/;

function cleanText(s: string) {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tsToSec(ts: string) {
  const m = ts.trim().replace(',', '.').split(':').map(Number);
  return m.reduce((acc, v) => acc * 60 + v, 0);
}

/** Break a paragraph into lyric-sized lines. */
export function chunk(text: string, max = 150): string[] {
  const sentences = text.split(/(?<=[.!?…])\s+(?=["“'(A-Z0-9])/);
  const out: string[] = [];
  let buf = '';
  const push = (s: string) => {
    if (s.length <= max) return out.push(s);
    // split long sentences at commas / semicolons / dashes
    const parts = s.split(/(?<=[,;:—–])\s+/);
    let b = '';
    for (const p of parts) {
      if ((b + ' ' + p).trim().length > max && b) {
        out.push(b.trim());
        b = p;
      } else b = (b + ' ' + p).trim();
    }
    if (b) {
      // still too long: hard wrap on words
      while (b.length > max * 1.4) {
        const cut = b.lastIndexOf(' ', max);
        out.push(b.slice(0, cut > 40 ? cut : max));
        b = b.slice(cut > 40 ? cut + 1 : max);
      }
      out.push(b);
    }
  };
  for (const s of sentences) {
    if (!buf) buf = s;
    else if (buf.length < 45 && (buf + ' ' + s).length <= max) buf += ' ' + s;
    else {
      push(buf);
      buf = s;
    }
  }
  if (buf) push(buf);
  return out.filter((l) => l.trim());
}

export function parseTranscript(raw: string): ParsedTranscript {
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();

  // JSON segments: [{start, end, text, speaker}]
  if (/^[[{]/.test(text)) {
    try {
      const data = JSON.parse(text);
      const arr: any[] = Array.isArray(data) ? data : data.segments ?? data.lines ?? [];
      if (arr.length && typeof arr[0] === 'object') {
        const lines = arr
          .map((s) => ({
            text: cleanText(String(s.text ?? s.line ?? '')),
            speaker: s.speaker ?? undefined,
            start: Number(s.start ?? s.startTime ?? 0),
            end: Number(s.end ?? s.endTime ?? NaN),
          }))
          .filter((l) => l.text);
        return finishTimed(lines, 'json');
      }
    } catch {
      /* fall through */
    }
  }

  // SRT / VTT
  if (/\d{1,2}:\d{2}(:\d{2})?[.,]\d{1,3}\s*-->\s*\d/.test(text)) {
    const blocks = text.replace(/^WEBVTT[^\n]*\n/, '').split(/\n\s*\n/);
    const lines: LyricLine[] = [];
    for (const b of blocks) {
      const rows = b.split('\n').filter((r) => r.trim());
      const ti = rows.findIndex((r) => r.includes('-->'));
      if (ti < 0) continue;
      const [a, z] = rows[ti].split('-->');
      let body = cleanText(rows.slice(ti + 1).join(' '));
      let speaker: string | undefined;
      const v = body.match(/^<v\s+([^>]+)>/) || rows.slice(ti + 1).join(' ').match(/^<v\s+([^>]+)>/);
      if (v) speaker = v[1];
      const sm = body.match(SPEAKER_RE);
      if (sm && sm[1].split(' ').length <= 3) {
        speaker = sm[1];
        body = sm[2];
      }
      if (body) lines.push({ text: body, speaker, start: tsToSec(a), end: tsToSec(z.trim().split(/\s/)[0]) });
    }
    return finishTimed(lines, text.startsWith('WEBVTT') ? 'vtt' : 'srt');
  }

  // LRC
  const lrcRe = /^\[(\d{1,2}:\d{2}(?:[.:]\d{1,3})?)\](.*)$/;
  const rawLines = text.split('\n');
  if (rawLines.filter((l) => lrcRe.test(l.trim())).length >= Math.max(2, rawLines.filter((l) => l.trim()).length * 0.5)) {
    const lines: LyricLine[] = [];
    for (const l of rawLines) {
      const m = l.trim().match(lrcRe);
      if (!m) continue;
      let body = cleanText(m[2]);
      let speaker: string | undefined;
      const sm = body.match(SPEAKER_RE);
      if (sm && sm[1].split(' ').length <= 3) {
        speaker = sm[1];
        body = sm[2];
      }
      if (body) lines.push({ text: body, speaker, start: tsToSec(m[1].replace(/:(\d{2})$/, '.$1')), end: NaN });
    }
    return finishTimed(lines, 'lrc');
  }

  // Plain text or speaker dialogue
  type Para = { speaker?: string; text: string };
  const paras: Para[] = [];
  let cur: Para | null = null;
  let speakerHits = 0;
  for (const line of rawLines) {
    const l = line.trim();
    if (!l) {
      cur = null;
      continue;
    }
    if (/^#{1,6}\s/.test(l) || /^(---|\*\*\*)$/.test(l)) {
      cur = null;
      continue;
    }
    const m = l.match(SPEAKER_RE);
    if (m && m[1].trim().split(/\s+/).length <= 3 && !/^(note|example|step|answer|question)$/i.test(m[1].trim())) {
      speakerHits++;
      cur = { speaker: normaliseSpeaker(m[1]), text: m[2] };
      paras.push(cur);
    } else if (cur) {
      cur.text += ' ' + l;
    } else {
      cur = { text: l };
      paras.push(cur);
    }
  }
  const dialogue = speakerHits >= 2;
  const lines: LyricLine[] = [];
  let lastSpeaker: string | undefined;
  for (const p of paras) {
    const speaker = dialogue ? p.speaker ?? lastSpeaker : undefined;
    chunk(cleanText(p.text)).forEach((t, i) =>
      lines.push({ text: t, speaker, start: 0, end: 0, turn: i === 0 && (speaker !== lastSpeaker || !dialogue) }),
    );
    lastSpeaker = speaker;
  }
  estimateTimes(lines);
  const speakers = [...new Set(lines.map((l) => l.speaker).filter(Boolean) as string[])];
  return { lines, timed: false, format: dialogue ? 'dialogue' : 'text', speakers };
}

function normaliseSpeaker(s: string) {
  const t = s.trim();
  return t.length <= 3 ? t.toUpperCase() : t.charAt(0).toUpperCase() + t.slice(1).toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase());
}

function finishTimed(lines: LyricLine[], format: ParsedTranscript['format']): ParsedTranscript {
  lines.sort((a, b) => a.start - b.start);
  lines.forEach((l, i) => {
    if (!isFinite(l.end) || l.end <= l.start) l.end = lines[i + 1]?.start ?? l.start + secondsFor(l.text);
    l.turn = i === 0 || l.speaker !== lines[i - 1].speaker;
  });
  const speakers = [...new Set(lines.map((l) => l.speaker).filter(Boolean) as string[])];
  return { lines, timed: true, format, speakers };
}

export function secondsFor(text: string) {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1.2, (words / WPM) * 60);
}

/** Give untimed lines start/end times at 1x speed. */
export function estimateTimes(lines: LyricLine[]) {
  let t = 0;
  for (const l of lines) {
    if (l.turn && t > 0) t += 0.35;
    l.start = t;
    t += secondsFor(l.text) + 0.15;
    l.end = t;
  }
}

/** Stretch untimed lines over a real audio duration, proportional to length. */
export function fitToDuration(lines: LyricLine[], duration: number) {
  const total = lines.reduce((a, l) => a + l.text.length + 12, 0);
  let t = 0;
  for (const l of lines) {
    const d = ((l.text.length + 12) / total) * duration;
    l.start = t;
    t += d;
    l.end = t;
  }
}

export function lineAt(lines: LyricLine[], time: number) {
  if (!lines.length) return -1;
  let lo = 0;
  let hi = lines.length - 1;
  if (time < lines[0].start) return -1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lines[mid].start <= time) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
