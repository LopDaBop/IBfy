import { paperKey } from '../data/catalog';

/** What we could work out about a past-paper PDF from its file name and folder path. */
export interface ParsedPaper {
  subjectId: string | null;
  key: string | null;
  year?: number;
  session?: 'May' | 'November' | 'Specimen';
  timezone?: string;
  paper?: string;
  kind: 'paper' | 'ms' | 'other';
  skip?: string; // reason to leave the file out
}

const B = '(?:^|[^a-z0-9])'; // word boundary that treats _ and - as separators
const E = '(?:[^a-z0-9]|$)';
const rx = (s: string) => new RegExp(s, 'i');

const LANGUAGE_VERSION = rx(`${B}(spanish|french|german|chinese|japanese|espa[nñ]ol|fran[cç]ais|deutsch)${E}`);

// Ordered: the first rule that matches wins. Maths and sciences first so "Physics ... Spanish" is physics.
const SUBJECT_RULES: [string | ((level: 'HL' | 'SL' | null) => string | null), RegExp][] = [
  [(l) => (l === 'SL' ? 'math-aa-sl' : 'math-aa-hl'), rx(`analysis[\\s_-]*(and|&)?[\\s_-]*approaches|${B}math(s|ematics)?[\\s_-]*aa${E}`)],
  [(l) => (l === 'SL' ? 'math-ai-sl' : 'math-ai-hl'), rx(`applications[\\s_-]*(and|&)?[\\s_-]*interpretation|${B}math(s|ematics)?[\\s_-]*ai${E}`)],
  [() => null, rx(`mathematical[\\s_-]*studies|further[\\s_-]*math`)],
  [(l) => (l === 'SL' ? 'math-aa-sl' : 'math-aa-hl'), rx(`${B}math(s|ematics)?${E}`)], // pre-2021 Mathematics HL/SL
  ['physics-hl', rx('physics')],
  ['chemistry-hl', rx(`chemistry|${B}chem${E}`)],
  ['biology', rx('biology')],
  ['computer-science', rx(`computer[\\s_-]*science`)],
  ['ess', rx(`environmental[\\s_-]*systems|${B}ess${E}`)],
  ['sehs', rx(`sports[\\s_-]*exercise|${B}sehs${E}`)],
  ['design-tech', rx(`design[\\s_-]*tech`)],
  ['economics', rx('economics')],
  ['business', rx(`business`)],
  ['psychology', rx('psychology')],
  ['geography', rx('geography')],
  ['global-politics', rx(`global[\\s_-]*politics`)],
  ['history', rx('history')],
  ['philosophy', rx('philosophy')],
  ['digital-society', rx(`digital[\\s_-]*society`)],
  ['visual-arts', rx(`visual[\\s_-]*arts`)],
  ['music', rx(`${B}music${E}`)],
  ['film', rx(`${B}film${E}`)],
  ['theatre', rx('theatre')],
  ['english-a-lang-lit', rx(`english[\\s_-]*a?[\\s_-]*lang(uage)?[\\s_-]*(and|&)?[\\s_-]*lit`)],
  ['english-a-lit', rx(`english[\\s_-]*a?[\\s_-]*lit`)],
  ['spanish-ab', rx(`spanish[\\s_-]*ab[\\s_-]*initio`)],
  ['spanish-b', rx(`spanish[\\s_-]*b${E}`)],
  ['french-b', rx(`french[\\s_-]*b${E}`)],
  ['german-b', rx(`german[\\s_-]*b${E}`)],
  ['mandarin-b', rx(`mandarin`)],
];
const LANGUAGE_SUBJECTS = new Set(['spanish-ab', 'spanish-b', 'french-b', 'german-b', 'mandarin-b']);

function levelOf(s: string): 'HL' | 'SL' | null {
  const hl = rx(`${B}hl${E}|higher[\\s_-]*level`).test(s);
  const sl = rx(`${B}sl${E}|standard[\\s_-]*level`).test(s);
  return hl && !sl ? 'HL' : sl && !hl ? 'SL' : null;
}

function detectSubject(text: string, level: 'HL' | 'SL' | null): { id: string | null; matched: boolean } {
  for (const [target, re] of SUBJECT_RULES) {
    if (!re.test(text)) continue;
    return { id: typeof target === 'string' ? target : target(level), matched: true };
  }
  return { id: null, matched: false };
}

/**
 * Work out subject / year / session / paper / time zone / markscheme from a path like
 * "2023 May Examination Session/Physics_paper_1__TZ1_HL_markscheme.pdf" or "M19 Chem P2 TZ2 MS.pdf".
 * `fallbackSubject` is used when the name doesn't mention any subject.
 */
export function parsePaperPath(path: string, fallbackSubject: string, knownSubjects: Set<string>): ParsedPaper {
  const parts = path.split(/[\\/]/);
  const file = parts[parts.length - 1].replace(/\.pdf$/i, '');
  const full = parts.join(' / ');

  const level = levelOf(file) ?? levelOf(full);
  let subj = detectSubject(file, level);
  if (!subj.matched) subj = detectSubject(full, level);
  let subjectId = subj.matched ? subj.id : fallbackSubject;

  const out: ParsedPaper = { subjectId, key: null, kind: 'other' };
  if (subj.matched && !subjectId) return { ...out, skip: 'Subject IBfy doesn’t have' };
  if (subjectId && !knownSubjects.has(subjectId)) {
    // e.g. an SL physics paper: there is no Physics SL folder
    if (level === 'SL' && subjectId.endsWith('-hl')) return { ...out, skip: 'SL paper (this folder is HL)' };
    subjectId = fallbackSubject;
    out.subjectId = subjectId;
  }
  if (level === 'SL' && subjectId?.endsWith('-hl') && !subjectId.startsWith('math')) return { ...out, skip: 'SL paper (this folder is HL)' };
  if (subjectId && !LANGUAGE_SUBJECTS.has(subjectId) && LANGUAGE_VERSION.test(file)) return { ...out, skip: 'Translated version' };

  // session + year
  const short = full.match(rx(`${B}([mn])(\\d{2})${E}`));
  const year = Number(full.match(/(?:^|[^0-9])(20[0-4]\d)(?:[^0-9]|$)/)?.[1] ?? (short ? `20${short[2]}` : NaN));
  let session: ParsedPaper['session'] = /specimen/i.test(full)
    ? 'Specimen'
    : /nov/i.test(full)
      ? 'November'
      : /may|june?(?![a-z])/i.test(full)
        ? 'May'
        : short
          ? short[1].toLowerCase() === 'm'
            ? 'May'
            : 'November'
          : undefined;
  if (session === 'Specimen' && /nov|may/i.test(file) && !/specimen/i.test(file)) session = /nov/i.test(file) ? 'November' : 'May';

  const pnum = file.match(/paper[\s_-]*([1-3])/i)?.[1] ?? file.match(rx(`${B}p([1-3])${E}`))?.[1];
  const tzNum = file.match(/tz[\s_-]*([0-3])/i)?.[1] ?? full.match(/tz[\s_-]*([0-3])/i)?.[1];
  const timezone = tzNum && tzNum !== '0' ? `TZ${tzNum}` : undefined;
  const msRe = rx(`mark[\\s_-]*schemes?|${B}ms${E}|${B}m\\.s\\.?${E}`);
  // the file name, or any folder on the way (e.g. "Markschemes/2021 Nov/…"), unless it's a mixed "Papers & MS" folder
  const isMs = msRe.test(file) || parts.slice(0, -1).some((seg) => msRe.test(seg) && !/paper/i.test(seg));

  Object.assign(out, { year: Number.isFinite(year) ? year : undefined, session, timezone });
  if (pnum && session) {
    const y = Number.isFinite(year) ? year : session === 'Specimen' ? 2025 : NaN;
    if (Number.isFinite(y)) {
      const paper = `Paper ${pnum}`;
      return {
        ...out,
        year: y,
        paper,
        timezone: session === 'May' ? timezone : undefined,
        key: paperKey(y, session, session === 'May' ? timezone : undefined, paper),
        kind: isMs ? 'ms' : 'paper',
      };
    }
  }
  return out;
}
