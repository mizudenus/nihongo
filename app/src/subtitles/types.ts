export type SubtitleFormat = 'srt' | 'vtt';

/** A cue exactly as read from one file, before Japanese/English interpretation. */
export interface RawSubtitleCue {
  startMs: number;
  endMs: number;
  lines: string[];
}

export interface ParsedSubtitleFile {
  format: SubtitleFormat;
  cues: RawSubtitleCue[];
  /** Blocks with an unreadable timing line or end before start. */
  malformed: number;
  /** Empty cues and exact duplicates that were ignored. */
  ignored: number;
}

/** A stored, display-ready cue. `index` is its position after sorting by start time. */
export interface SubtitleCue {
  index: number;
  startMs: number;
  endMs: number;
  jp: string;
  en?: string;
}

export interface SubtitleAlignmentNote {
  /** 0-based JP cue position in the Japanese file. */
  jpIndex: number;
  /** 0-based EN cue position in the English file, when one was paired. */
  enIndex?: number;
  jpStartMs: number;
  enStartMs?: number;
  deltaMs?: number;
  /** `offset` = paired but timestamps differ slightly; `index` = paired by position; `unmatched` = no English line. */
  reason: 'offset' | 'index' | 'unmatched';
}

export interface SubtitleAlignment {
  pairs: { jp: RawSubtitleCue; en?: RawSubtitleCue; note?: SubtitleAlignmentNote }[];
  notes: SubtitleAlignmentNote[];
  matched: number;
  unmatchedJapanese: number;
  unmatchedEnglish: number;
}

export type DeckBilingualMode = 'inline' | 'alternating' | 'separate';

export interface DeckSourceInfo {
  format: SubtitleFormat;
  jpFileName?: string;
  enFileName?: string;
  bilingual?: DeckBilingualMode;
  originalCueCount: number;
  ignored: number;
  malformed: number;
  englishFormat?: SubtitleFormat;
  unmatchedEnglish?: number;
}

export interface SubtitleDeck {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  cues: SubtitleCue[];
  hasEnglish: boolean;
  source: DeckSourceInfo;
}

export interface DeckDrillRecord {
  drillId: string;
  correct: boolean;
  response: string;
}

export interface DeckResume {
  seed: number;
  drillIndex: number;
  records: DeckDrillRecord[];
  startedAt: number;
  updatedAt: number;
}

export interface DeckProgress {
  deckId: string;
  /** Finished practice sessions. */
  sessions: number;
  /** Best session score in percent. */
  bestScore: number;
  /** Most recent session score in percent. */
  lastScore: number;
  lastStudiedAt: number;
  /** In-progress session snapshot, or null when none is open. */
  resume: DeckResume | null;
}
