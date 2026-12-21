import type {
  DeckBilingualMode,
  DeckSourceInfo,
  ParsedSubtitleFile,
  RawSubtitleCue,
  SubtitleAlignment,
  SubtitleAlignmentNote,
  SubtitleCue,
  SubtitleFormat,
} from './types';

/** Per-file limits for local imports. */
export const SUBTITLE_MAX_FILE_BYTES = 2 * 1024 * 1024;
export const SUBTITLE_MAX_CUES = 1500;
export const SUBTITLE_MAX_LINE_LENGTH = 2000;

/** How far apart two cues (JP cue vs EN cue) may start and still count as a timestamp match. */
export const ALIGN_TOLERANCE_MS = 1500;
/** Offset above which a matched pair is flagged in the mismatch preview. */
export const ALIGN_OFFSET_NOTE_MS = 300;

export class SubtitleImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SubtitleImportError';
  }
}

const KANA_RE = /[\u3040-\u30ff\u31f0-\u31ff]/;
const HAN_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const LATIN_RE = /[A-Za-z]/;

const TIMESTAMP_RE = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/;

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#?\w+);/g, (match, name: string) => {
    const key = name.toLowerCase();
    return key in ENTITIES ? ENTITIES[key] : match;
  });
}

/** Removes HTML/VTT/ASS-style tags and decodes common entities. Keeps the words themselves. */
export function stripSubtitleMarkup(line: string): string {
  let text = line.replace(/\uFEFF/g, '');
  // ASS/SSA override blocks such as {\an8} or {\pos(10,10)}.
  text = text.replace(/\{\\[^}]*\}/g, '');
  // HTML-ish tags (<i>, <font color="...">, <c.class>, <v Speaker>) and VTT inline timestamps (<00:00:05.000>).
  text = text.replace(/<[^>]*>/g, '');
  text = decodeEntities(text);
  return text.replace(/[\u200b-\u200d\u2060]/g, '').replace(/\s+/g, ' ').trim();
}

/** Parses an SRT/VTT timestamp (comma or dot milliseconds, optional hours). */
export function parseTimestamp(raw: string): number | null {
  const match = TIMESTAMP_RE.exec(raw.trim());
  if (!match) return null;
  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  const millis = Number(match[4].padEnd(3, '0').slice(0, 3));
  if (minutes > 59 || seconds > 59) return null;
  return ((hours * 60 + minutes) * 60 + seconds) * 1000 + millis;
}

function parseTimingLine(line: string): { startMs: number; endMs: number } | null {
  const arrow = line.indexOf('-->');
  if (arrow < 0) return null;
  const left = line.slice(0, arrow).trim();
  // VTT allows cue settings after the end timestamp ("00:00:05.000 align:start line:90%").
  const rightToken = line.slice(arrow + 3).trim().split(/\s+/)[0] ?? '';
  const startMs = parseTimestamp(left);
  const endMs = parseTimestamp(rightToken);
  if (startMs === null || endMs === null) return null;
  return { startMs, endMs };
}

/** Formats milliseconds as `HH:MM:SS` or `M:SS` for previews. */
export function formatTimestamp(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

function detectFormat(text: string): SubtitleFormat {
  const firstLine = text.split('\n').find((line) => line.trim().length > 0) ?? '';
  return /^WEBVTT(\s|$)/.test(firstLine.trim()) ? 'vtt' : 'srt';
}

/**
 * Parses SRT or WebVTT text into raw cues.
 * Tolerates BOM, CRLF/CR, SRT commas, VTT dots/headers/cue ids/settings, multi-line cues,
 * HTML/ASS tags, missing blank lines, out-of-order and overlapping cues, empty and duplicate cues.
 * Throws SubtitleImportError for unsupported input (too large, no timestamps, too many cues).
 */
export function parseSubtitleText(text: string): ParsedSubtitleFile {
  if (typeof text !== 'string') throw new SubtitleImportError('That file could not be read as text.');
  if (new TextEncoder().encode(text).length > SUBTITLE_MAX_FILE_BYTES) {
    throw new SubtitleImportError('This file is larger than the 2 MB subtitle limit.');
  }
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!normalized.includes('-->')) {
    throw new SubtitleImportError('No subtitle timings were found. Choose an .srt or .vtt file with “-->” timing lines.');
  }
  const format = detectFormat(normalized);
  const lines = normalized.split('\n');

  const cues: RawSubtitleCue[] = [];
  const seen = new Set<string>();
  let malformed = 0;
  let ignored = 0;
  let skippingBlock = false;

  interface Current {
    startMs: number;
    endMs: number;
    textLines: string[];
  }
  let current: Current | null = null;

  const acceptCue = (cue: Current) => {
    if (cue.endMs < cue.startMs) {
      malformed += 1;
      return;
    }
    if (cue.textLines.length === 0) {
      ignored += 1;
      return;
    }
    const key = `${cue.startMs}|${cue.endMs}|${cue.textLines.join('\n')}`;
    if (seen.has(key)) {
      ignored += 1;
      return;
    }
    seen.add(key);
    cues.push({ startMs: cue.startMs, endMs: cue.endMs, lines: cue.textLines });
  };

  const startCue = (line: string) => {
    const timing = parseTimingLine(line);
    if (timing) {
      current = { ...timing, textLines: [] };
    } else {
      malformed += 1;
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].replace(/\s+$/, '');
    const trimmed = line.trim();
    if (skippingBlock) {
      if (trimmed === '') skippingBlock = false;
      continue;
    }
    if (!current) {
      // VTT NOTE / STYLE / REGION blocks run until the next blank line.
      if (/^(NOTE|STYLE|REGION)(\s|$)/.test(trimmed)) {
        skippingBlock = true;
        continue;
      }
      if (line.includes('-->')) startCue(line);
      // Anything else (WEBVTT header, SRT index, VTT cue id, stray text) is not a cue on its own.
      continue;
    }
    if (line.includes('-->')) {
      // Missing blank line between cues: finish the current cue and begin the next.
      acceptCue(current);
      current = null;
      startCue(line);
      continue;
    }
    // SRT index directly followed by a timing line and missing a blank line: end the cue here.
    if (/^\d+$/.test(trimmed) && i + 1 < lines.length && lines[i + 1].includes('-->')) {
      acceptCue(current);
      current = null;
      continue;
    }
    if (trimmed === '') {
      acceptCue(current);
      current = null;
      continue;
    }
    const cleaned = stripSubtitleMarkup(line);
    const openCue: Current = current;
    if (cleaned) openCue.textLines.push(cleaned.slice(0, SUBTITLE_MAX_LINE_LENGTH));
  }
  if (current) acceptCue(current);

  if (cues.length > SUBTITLE_MAX_CUES) {
    throw new SubtitleImportError(
      `Too many cues (${cues.length}). The limit is ${SUBTITLE_MAX_CUES.toLocaleString('en-US')} cues per file.`,
    );
  }
  if (cues.length === 0) {
    throw new SubtitleImportError('No readable cues were found in this file. Check that it is a valid .srt or .vtt file.');
  }
  // Out-of-order cues are sorted by start time (stable for ties); overlaps are kept as authored.
  cues.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
  return { format, cues, malformed, ignored };
}

/* ------------------------------------------------------------------ */
/* Language classification                                             */
/* ------------------------------------------------------------------ */

export function hasJapaneseScript(text: string): boolean {
  return KANA_RE.test(text) || HAN_RE.test(text);
}

/** A line counts as Japanese if it contains kana or kanji (Latin words inside it are fine). */
export function isJapaneseLine(line: string): boolean {
  const cleaned = stripSubtitleMarkup(line);
  return hasJapaneseScript(cleaned);
}

/** A line counts as English if it has Latin letters and no kana/kanji. */
export function isEnglishLine(line: string): boolean {
  const cleaned = stripSubtitleMarkup(line);
  return LATIN_RE.test(cleaned) && !hasJapaneseScript(cleaned);
}

function joinJapanese(lines: string[]): string {
  return lines
    .map((line) => stripSubtitleMarkup(line))
    .filter(Boolean)
    .join('')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function joinEnglish(lines: string[]): string {
  return lines
    .map((line) => stripSubtitleMarkup(line))
    .filter(Boolean)
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/* ------------------------------------------------------------------ */
/* Pairing separate Japanese and English files                         */
/* ------------------------------------------------------------------ */

function cuesOverlap(a: RawSubtitleCue, b: RawSubtitleCue): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

/**
 * Pairs Japanese cues with English cues by timestamp: overlapping cues first, then the closest
 * start time within the tolerance, then by position when both files have the same cue count.
 * Every imperfect or missing pair is reported in `notes` for the import preview.
 */
export function alignSubtitles(
  jpCues: RawSubtitleCue[],
  enCues: RawSubtitleCue[],
  toleranceMs: number = ALIGN_TOLERANCE_MS,
): SubtitleAlignment {
  const usedEn = new Set<number>();
  const pairs: SubtitleAlignment['pairs'] = [];
  const notes: SubtitleAlignmentNote[] = [];
  const unmatchedJp: number[] = [];

  jpCues.forEach((jp, jpIndex) => {
    let bestIndex = -1;
    let bestScore = Infinity;
    let bestDelta = 0;
    for (let enIndex = 0; enIndex < enCues.length; enIndex += 1) {
      if (usedEn.has(enIndex)) continue;
      const en = enCues[enIndex];
      const delta = Math.abs(en.startMs - jp.startMs);
      const overlap = cuesOverlap(jp, en);
      if (!overlap && delta > toleranceMs) continue;
      const score = overlap ? delta * 0.25 : delta;
      if (score < bestScore) {
        bestScore = score;
        bestIndex = enIndex;
        bestDelta = delta;
      }
    }
    if (bestIndex >= 0) {
      const en = enCues[bestIndex];
      usedEn.add(bestIndex);
      let note: SubtitleAlignmentNote | undefined;
      if (bestDelta > ALIGN_OFFSET_NOTE_MS) {
        note = {
          jpIndex,
          enIndex: bestIndex,
          jpStartMs: jp.startMs,
          enStartMs: en.startMs,
          deltaMs: bestDelta,
          reason: 'offset',
        };
        notes.push(note);
      }
      pairs.push({ jp, en, note });
      return;
    }
    pairs.push({ jp });
    unmatchedJp.push(jpIndex);
  });

  // Position fallback: only when both files have the same number of cues and the slot is free.
  const sameCount = jpCues.length === enCues.length;
  const remainingJp: number[] = [];
  for (const jpIndex of unmatchedJp) {
    const pair = pairs[jpIndex];
    if (sameCount && jpIndex < enCues.length && !usedEn.has(jpIndex)) {
      usedEn.add(jpIndex);
      const en = enCues[jpIndex];
      pair.en = en;
      pair.note = {
        jpIndex,
        enIndex: jpIndex,
        jpStartMs: jpCues[jpIndex].startMs,
        enStartMs: en.startMs,
        deltaMs: Math.abs(en.startMs - jpCues[jpIndex].startMs),
        reason: 'index',
      };
      notes.push(pair.note);
    } else {
      remainingJp.push(jpIndex);
    }
  }
  for (const jpIndex of remainingJp) {
    const note: SubtitleAlignmentNote = {
      jpIndex,
      jpStartMs: jpCues[jpIndex].startMs,
      reason: 'unmatched',
    };
    notes.push(note);
    pairs[jpIndex].note = note;
  }

  const matched = pairs.filter((pair) => pair.en !== undefined).length;
  const unmatchedEnglish = enCues.length - usedEn.size;
  return {
    pairs,
    notes: notes.sort((a, b) => a.jpIndex - b.jpIndex),
    matched,
    unmatchedJapanese: remainingJp.length,
    unmatchedEnglish,
  };
}

/* ------------------------------------------------------------------ */
/* Building deck drafts (single bilingual file or JP + EN files)       */
/* ------------------------------------------------------------------ */

export interface ImportFileInput {
  name: string;
  text: string;
}

export interface DeckDraft {
  cues: SubtitleCue[];
  hasEnglish: boolean;
  source: DeckSourceInfo;
}

function alignThreshold(jp: RawSubtitleCue, en: RawSubtitleCue): boolean {
  return Math.abs(jp.startMs - en.startMs) <= ALIGN_TOLERANCE_MS || cuesOverlap(jp, en);
}

/** Interprets a single file that may be JP-only, inline bilingual (JP+EN in one cue) or alternating (JP cue, EN cue). */
export function interpretSingleFile(parsed: ParsedSubtitleFile): DeckDraft {
  interface Entry {
    cue: RawSubtitleCue;
    jp?: string;
    en?: string;
  }
  const entries: Entry[] = [];
  const skippedLanguageCues: RawSubtitleCue[] = [];

  for (const cue of parsed.cues) {
    const jpLines: string[] = [];
    const enLines: string[] = [];
    for (const line of cue.lines) {
      if (isJapaneseLine(line)) jpLines.push(line);
      else if (isEnglishLine(line)) enLines.push(line);
    }
    if (jpLines.length === 0 && enLines.length === 0) continue;
    const entry: Entry = { cue };
    if (jpLines.length > 0) entry.jp = joinJapanese(jpLines);
    if (enLines.length > 0) entry.en = joinEnglish(enLines);
    entries.push(entry);
  }

  const cues: SubtitleCue[] = [];
  let inlineBilingual = 0;
  let alternatingBilingual = 0;
  let enOnlyDropped = 0;

  const pushCue = (cue: RawSubtitleCue, jp: string, en: string | undefined) => {
    cues.push({ index: cues.length, startMs: cue.startMs, endMs: cue.endMs, jp, ...(en ? { en } : {}) });
  };

  for (let i = 0; i < entries.length; i += 1) {
    const entry = entries[i];
    if (entry.jp && entry.en) {
      inlineBilingual += 1;
      pushCue(entry.cue, entry.jp, entry.en);
      continue;
    }
    if (entry.jp) {
      const next = entries[i + 1];
      if (next && next.en && !next.jp && alignThreshold(entry.cue, next.cue)) {
        alternatingBilingual += 1;
        pushCue(entry.cue, entry.jp, next.en);
        i += 1;
      } else {
        pushCue(entry.cue, entry.jp, undefined);
      }
      continue;
    }
    // English-only cue that never paired with a Japanese neighbour.
    enOnlyDropped += 1;
    skippedLanguageCues.push(entry.cue);
  }

  if (cues.length === 0) {
    throw new SubtitleImportError(
      'No Japanese lines were found in this file. Check that it contains Japanese subtitles, or add the English file separately.',
    );
  }
  if (cues.length > SUBTITLE_MAX_CUES) {
    throw new SubtitleImportError(
      `Too many cues (${cues.length}). The limit is ${SUBTITLE_MAX_CUES.toLocaleString('en-US')} cues per file.`,
    );
  }

  const hasEnglish = cues.some((cue) => cue.en !== undefined);
  const bilingual: DeckBilingualMode | undefined =
    inlineBilingual > 0 && alternatingBilingual > 0
      ? 'inline'
      : inlineBilingual > 0
        ? 'inline'
        : alternatingBilingual > 0
          ? 'alternating'
          : undefined;

  return {
    cues,
    hasEnglish,
    source: {
      format: parsed.format,
      bilingual,
      originalCueCount: parsed.cues.length,
      ignored: parsed.ignored + enOnlyDropped,
      malformed: parsed.malformed,
      ...(skippedLanguageCues.length > 0 && !hasEnglish ? { unmatchedEnglish: enOnlyDropped } : {}),
    },
  };
}

/** Builds a deck draft from one (optionally bilingual) file or a Japanese file plus an English file. */
export function buildDeckDraft(jpFile: ImportFileInput, enFile?: ImportFileInput | null): DeckDraft {
  if (!jpFile || typeof jpFile.text !== 'string' || jpFile.text.trim() === '') {
    throw new SubtitleImportError('Choose a subtitle file first.');
  }
  if (!enFile) {
    const parsed = parseSubtitleText(jpFile.text);
    const draft = interpretSingleFile(parsed);
    draft.source = { ...draft.source, jpFileName: jpFile.name };
    return draft;
  }

  const jpParsed = parseSubtitleText(jpFile.text);
  const enParsed = parseSubtitleText(enFile.text);

  const jpHasJapanese = jpParsed.cues.some((cue) => cue.lines.some((line) => isJapaneseLine(line)));
  if (!jpHasJapanese) {
    throw new SubtitleImportError(
      'The Japanese subtitle file has no Japanese lines. Put the Japanese file in the first slot and the English file in the second.',
    );
  }
  const enHasLatin = enParsed.cues.some((cue) => cue.lines.some((line) => isEnglishLine(line)));
  if (!enHasLatin) {
    throw new SubtitleImportError('The English subtitle file has no English lines.');
  }

  // Keep only the Japanese lines from the JP file and the English lines from the EN file.
  const jpCues: RawSubtitleCue[] = jpParsed.cues
    .map((cue) => ({
      startMs: cue.startMs,
      endMs: cue.endMs,
      lines: cue.lines.filter((line) => isJapaneseLine(line)),
    }))
    .filter((cue) => cue.lines.length > 0);
  const enCues: RawSubtitleCue[] = enParsed.cues
    .map((cue) => ({
      startMs: cue.startMs,
      endMs: cue.endMs,
      lines: cue.lines.filter((line) => isEnglishLine(line)),
    }))
    .filter((cue) => cue.lines.length > 0);

  if (jpCues.length === 0) {
    throw new SubtitleImportError('No Japanese cues were found in the Japanese subtitle file.');
  }
  if (jpCues.length > SUBTITLE_MAX_CUES) {
    throw new SubtitleImportError(
      `Too many cues (${jpCues.length}). The limit is ${SUBTITLE_MAX_CUES.toLocaleString('en-US')} cues per file.`,
    );
  }
  if (enCues.length === 0) {
    throw new SubtitleImportError('No English cues were found in the English subtitle file.');
  }

  const alignment = alignSubtitles(jpCues, enCues);
  const cues: SubtitleCue[] = alignment.pairs.map((pair, index) => {
    const jp = joinJapanese(pair.jp.lines);
    const en = pair.en ? joinEnglish(pair.en.lines) : undefined;
    return { index, startMs: pair.jp.startMs, endMs: pair.jp.endMs, jp, ...(en ? { en } : {}) };
  });

  return {
    cues,
    hasEnglish: cues.some((cue) => cue.en !== undefined),
    source: {
      format: jpParsed.format,
      englishFormat: enParsed.format,
      jpFileName: jpFile.name,
      enFileName: enFile.name,
      bilingual: 'separate',
      originalCueCount: jpParsed.cues.length,
      ignored: jpParsed.ignored + enParsed.ignored + (jpParsed.cues.length - jpCues.length),
      malformed: jpParsed.malformed + enParsed.malformed,
      unmatchedEnglish: alignment.unmatchedEnglish,
    },
  };
}

/** Suggests a readable deck title from a file name ("show.ep01.ja.srt" → "show ep01"). */
export function suggestDeckTitle(fileName: string): string {
  const base = fileName.replace(/\.[a-z0-9]+$/i, '');
  const cleaned = base
    .replace(/[._]+/g, ' ')
    .replace(/\s*[\[(][^\])]*[\])]\s*$/g, '')
    .replace(/\b(jpn?|japanese|eng?|english|ja|en)\b\s*$/i, '')
    .replace(/[\s._-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return cleaned || base || 'My subtitle deck';
}

/** Text used for TTS and spoken prompts: newlines become spaces. */
export function cueSpeechText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** Loose comparison key: NFKC, lower-case, no whitespace/punctuation (used to reject duplicate options). */
export function normalizeForCompare(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s。、，,．.！!？?「」『』“”"'‘’…‥・：:；;（）()【】\[\]〜~\-—–]/g, '');
}
