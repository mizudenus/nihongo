import { describe, expect, it } from 'vitest';
import {
  ALIGN_OFFSET_NOTE_MS,
  ALIGN_TOLERANCE_MS,
  SUBTITLE_MAX_CUES,
  SUBTITLE_MAX_FILE_BYTES,
  SubtitleImportError,
  alignSubtitles,
  buildDeckDraft,
  cueSpeechText,
  formatTimestamp,
  interpretSingleFile,
  isEnglishLine,
  isJapaneseLine,
  normalizeForCompare,
  parseSubtitleText,
  parseTimestamp,
  stripSubtitleMarkup,
  suggestDeckTitle,
} from '../../src/subtitles/parse';
import {
  BLANK_MARKER,
  SUBTITLE_MAX_DRILLS,
  clozeCandidates,
  drillKindLabel,
  generateDeckSession,
  gradeDrill,
  normalizeClozeInput,
  type ClozeDrill,
  type ListenDrill,
  type MeaningDrill,
  type ShadowDrill,
} from '../../src/subtitles/drills';
import {
  deckScorePercent,
  emptyDeckProgress,
  isIndexedDbAvailable,
  newDeckId,
  sanitizeDeckProgress,
  sanitizeDeckResume,
} from '../../src/subtitles/db';
import type { RawSubtitleCue, SubtitleDeck } from '../../src/subtitles/types';

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/* ------------------------------------------------------------------ */

const JP_LINES: [string, string][] = [
  ['おはようございます。今日はいい天気ですね。', 'Good morning. The weather is nice today.'],
  ['駅はどこですか。', 'Where is the station?'],
  ['図書館で本を借りました。', 'I borrowed a book at the library.'],
  ['明日の会議は三時から始まります。', 'Tomorrow’s meeting starts at three.'],
  ['この店のラーメンはとてもおいしいです。', 'The ramen at this shop is really delicious.'],
  ['電車が遅れていますから、少し待ちましょう。', 'The train is delayed, so let’s wait a little.'],
];

function srtFrom(cues: { start: string; end: string; lines: string[] }[]): string {
  return cues
    .map((cue, index) => `${index + 1}\n${cue.start} --> ${cue.end}\n${cue.lines.join('\n')}\n`)
    .join('\n');
}

const MONO_SRT = srtFrom([
  { start: '00:00:01,000', end: '00:00:03,500', lines: [JP_LINES[0][0]] },
  { start: '00:00:04,000', end: '00:00:06,250', lines: [JP_LINES[1][0]] },
  { start: '00:00:07,000', end: '00:00:09,000', lines: [JP_LINES[2][0]] },
]);

const BILINGUAL_INLINE_SRT = srtFrom([
  { start: '00:00:01,000', end: '00:00:03,500', lines: [JP_LINES[0][0], JP_LINES[0][1]] },
  { start: '00:00:04,000', end: '00:00:06,250', lines: [JP_LINES[1][0], JP_LINES[1][1]] },
  { start: '00:01:07,000', end: '00:01:09,000', lines: [JP_LINES[2][0], JP_LINES[2][1]] },
]);

function bilingualDeck(overrides: Partial<SubtitleDeck> = {}): SubtitleDeck {
  return {
    id: 'deck-test',
    title: 'Test deck',
    createdAt: 1000,
    updatedAt: 1000,
    hasEnglish: true,
    source: { format: 'srt', bilingual: 'inline', originalCueCount: JP_LINES.length, ignored: 0, malformed: 0 },
    cues: JP_LINES.map(([jp, en], index) => ({
      index,
      startMs: (index + 1) * 5000,
      endMs: (index + 1) * 5000 + 3500,
      jp,
      en,
    })),
    ...overrides,
  };
}

function japaneseOnlyDeck(): SubtitleDeck {
  return bilingualDeck({
    hasEnglish: false,
    cues: JP_LINES.map(([jp], index) => ({ index, startMs: (index + 1) * 5000, endMs: (index + 1) * 5000 + 3500, jp })),
  });
}

/* ------------------------------------------------------------------ */
/* Parser                                                              */
/* ------------------------------------------------------------------ */

describe('Subtitle parser: SRT and WebVTT', () => {
  it('parses a plain SRT file with comma milliseconds', () => {
    const parsed = parseSubtitleText(MONO_SRT);
    expect(parsed.format).toBe('srt');
    expect(parsed.malformed).toBe(0);
    expect(parsed.ignored).toBe(0);
    expect(parsed.cues).toEqual([
      { startMs: 1000, endMs: 3500, lines: [JP_LINES[0][0]] },
      { startMs: 4000, endMs: 6250, lines: [JP_LINES[1][0]] },
      { startMs: 7000, endMs: 9000, lines: [JP_LINES[2][0]] },
    ]);
  });

  it('parses WebVTT with NOTE/STYLE blocks, cue ids, settings, inline tags and entities', () => {
    const vtt = [
      '\uFEFFWEBVTT - sample',
      '',
      'NOTE This comment is not a cue',
      'still inside the note',
      '',
      'STYLE',
      '::cue { color: white }',
      '',
      'intro',
      '00:01.000 --> 00:03.500 align:start line:90%',
      '<v Sakura>おはよう&nbsp;ございます&amp;<i>元気</i>？',
      '<00:00:02.000>はい。',
      '',
      '00:00:05.250 --> 00:00:07.000',
      '{\\an8}二行目',
      'です',
      '',
    ].join('\r\n');
    const parsed = parseSubtitleText(vtt);
    expect(parsed.format).toBe('vtt');
    expect(parsed.malformed).toBe(0);
    expect(parsed.cues).toHaveLength(2);
    expect(parsed.cues[0]).toEqual({
      startMs: 1000,
      endMs: 3500,
      lines: ['おはよう ございます&元気？', 'はい。'],
    });
    expect(parsed.cues[1]).toEqual({ startMs: 5250, endMs: 7000, lines: ['二行目', 'です'] });
  });

  it('tolerates BOM, CR-only line endings and full-width timestamp hours', () => {
    const text = '\uFEFF1\r00:00:01,000 --> 00:00:02,000\rこんにちは\r\r';
    const parsed = parseSubtitleText(text);
    expect(parsed.format).toBe('srt');
    expect(parsed.cues).toEqual([{ startMs: 1000, endMs: 2000, lines: ['こんにちは'] }]);
  });

  it('parses timestamps strictly and formats them for previews', () => {
    expect(parseTimestamp('00:00:01,000')).toBe(1000);
    expect(parseTimestamp('00:00:01.5')).toBe(1500);
    expect(parseTimestamp('00:00:01.05')).toBe(1050);
    expect(parseTimestamp('01:02:03,004')).toBe(3723004);
    expect(parseTimestamp('02:03.250')).toBe(123250);
    expect(parseTimestamp('1:02:03.004')).toBe(3723004);
    expect(parseTimestamp('00:60:00,000')).toBeNull();
    expect(parseTimestamp('00:00:60,000')).toBeNull();
    expect(parseTimestamp('not a time')).toBeNull();
    expect(parseTimestamp('00:00')).toBeNull();
    expect(formatTimestamp(0)).toBe('0:00');
    expect(formatTimestamp(9000)).toBe('0:09');
    expect(formatTimestamp(65_000)).toBe('1:05');
    expect(formatTimestamp(3_723_004)).toBe('1:02:03');
  });

  it('strips HTML, ASS and VTT markup and decodes common entities', () => {
    expect(stripSubtitleMarkup('<i>Hello</i> <font color="#fff">world</font>')).toBe('Hello world');
    expect(stripSubtitleMarkup('{\\an8}{\\pos(10,10)}上の文字')).toBe('上の文字');
    expect(stripSubtitleMarkup('<v Speaker>テスト<00:00:01.000>')).toBe('テスト');
    expect(stripSubtitleMarkup('A &amp; B &lt;x&gt; &quot;q&quot; &#39;s&#39; &apos;t&apos;')).toBe(
      'A & B <x> "q" \'s\' \'t\'',
    );
    expect(stripSubtitleMarkup('unknown &bogus; entity')).toBe('unknown &bogus; entity');
    expect(stripSubtitleMarkup('zero\u200bwidth\u2060  spaces')).toBe('zerowidth spaces');
    expect(stripSubtitleMarkup('  \uFEFF padded   text  ')).toBe('padded text');
  });

  it('sorts out-of-order cues, keeps overlaps, and reports malformed, empty and duplicate blocks', () => {
    const srt = [
      '1',
      '00:00:10,000 --> 00:00:12,000',
      '三番目',
      '',
      '2',
      '00:00:01,000 --> 00:00:05,000',
      '最初の台詞',
      '',
      '3',
      '00:00:04,000 --> 00:00:06,000',
      '重なっている台詞',
      '',
      '4',
      '00:00:08,000 --> 00:00:07,000',
      '終わりが先',
      '',
      '5',
      '00:00:20,000 --> 00:00:21,000',
      '',
      '',
      '6',
      '00:00:01,000 --> 00:00:05,000',
      '最初の台詞',
      '',
      '7',
      'not a timing line --> at all',
      '壊れたブロック',
      '',
    ].join('\n');
    const parsed = parseSubtitleText(srt);
    expect(parsed.cues.map((cue) => cue.lines[0])).toEqual(['最初の台詞', '重なっている台詞', '三番目']);
    expect(parsed.cues[0].startMs).toBe(1000);
    expect(parsed.cues[1].startMs).toBe(4000);
    expect(parsed.cues[1].endMs).toBe(6000);
    expect(parsed.malformed).toBe(2);
    expect(parsed.ignored).toBe(2);
  });

  it('handles missing blank lines between cues', () => {
    const srt = [
      '1',
      '00:00:01,000 --> 00:00:02,000',
      '一つ目',
      '2',
      '00:00:03,000 --> 00:00:04,000',
      '二つ目',
      '00:00:05,000 --> 00:00:06,000',
      '三つ目',
      '',
    ].join('\n');
    const parsed = parseSubtitleText(srt);
    expect(parsed.cues.map((cue) => cue.lines[0])).toEqual(['一つ目', '二つ目', '三つ目']);
    expect(parsed.cues.map((cue) => cue.startMs)).toEqual([1000, 3000, 5000]);
  });

  it('treats a cue with markup-only text as empty and skips empty lines inside cues', () => {
    const srt = [
      '1',
      '00:00:01,000 --> 00:00:02,000',
      '<i></i>',
      '',
      '2',
      '00:00:03,000 --> 00:00:04,000',
      '<i>本当の</i>',
      '台詞',
      '',
    ].join('\n');
    const parsed = parseSubtitleText(srt);
    expect(parsed.cues).toEqual([{ startMs: 3000, endMs: 4000, lines: ['本当の', '台詞'] }]);
    expect(parsed.ignored).toBe(1);
  });

  it('rejects unsupported input with clear SubtitleImportError messages', () => {
    expect(() => parseSubtitleText(123 as unknown as string)).toThrow(SubtitleImportError);
    expect(() => parseSubtitleText('just some text without timings')).toThrow(/No subtitle timings/);
    expect(() => parseSubtitleText('1\n00:00:05,000 --> 00:00:04,000\nbackwards\n')).toThrow(
      /No readable cues/,
    );
    const huge = 'x'.repeat(SUBTITLE_MAX_FILE_BYTES + 1);
    expect(() => parseSubtitleText(huge)).toThrow(/2 MB/);
    const tooMany = Array.from(
      { length: SUBTITLE_MAX_CUES + 1 },
      (_, index) => `${index + 1}\n00:00:01,000 --> 00:00:02,000\n台詞${index}\n`,
    ).join('\n');
    expect(() => parseSubtitleText(tooMany)).toThrow(/Too many cues/);
  });

  it('accepts exactly the maximum number of cues', () => {
    const max = Array.from(
      { length: SUBTITLE_MAX_CUES },
      (_, index) => `${index + 1}\n00:00:01,000 --> 00:00:02,000\n台詞${index}\n`,
    ).join('\n');
    const parsed = parseSubtitleText(max);
    expect(parsed.cues).toHaveLength(SUBTITLE_MAX_CUES);
  });

  it('classifies Japanese and English lines', () => {
    expect(isJapaneseLine('おはようございます')).toBe(true);
    expect(isJapaneseLine('学校へ行きます')).toBe(true);
    expect(isJapaneseLine('Hello 世界')).toBe(true);
    expect(isJapaneseLine('<i>カタカナ</i>')).toBe(true);
    expect(isJapaneseLine('Good morning')).toBe(false);
    expect(isJapaneseLine('12345')).toBe(false);
    expect(isEnglishLine('Good morning')).toBe(true);
    expect(isEnglishLine('Hello 世界')).toBe(false);
    expect(isEnglishLine('こんにちは')).toBe(false);
    expect(isEnglishLine('Thanks! <i>really</i>')).toBe(true);
    expect(isEnglishLine('12345')).toBe(false);
  });

  it('builds loose comparison keys and speech text', () => {
    expect(normalizeForCompare('  Good  Morning! ')).toBe('goodmorning');
    expect(normalizeForCompare('「おはよう」')).toBe('おはよう');
    expect(normalizeForCompare('１２３')).toBe('123');
    expect(cueSpeechText(' おはよう\n ございます ')).toBe('おはよう ございます');
    expect(suggestDeckTitle('show.ep01.ja.srt')).toBe('show ep01');
    expect(suggestDeckTitle('My_Show.E01.en.vtt')).toBe('My Show E01');
    expect(suggestDeckTitle('.srt')).toBe('My subtitle deck');
    expect(suggestDeckTitle('Episode 1')).toBe('Episode 1');
  });
});

/* ------------------------------------------------------------------ */
/* Alignment + drafts                                                  */
/* ------------------------------------------------------------------ */

describe('Subtitle alignment and deck drafts', () => {
  it('pairs cues by overlap and closest start within the tolerance, flagging small offsets', () => {
    const jpCues: RawSubtitleCue[] = [
      { startMs: 1000, endMs: 3000, lines: ['一'] },
      { startMs: 5000, endMs: 7000, lines: ['二'] },
      { startMs: 10_000, endMs: 12_000, lines: ['三'] },
    ];
    const enCues: RawSubtitleCue[] = [
      { startMs: 1100, endMs: 3000, lines: ['one'] }, // 100ms offset — within note threshold
      { startMs: 5600, endMs: 7000, lines: ['two'] }, // 600ms offset — flagged
      { startMs: 10_000, endMs: 12_000, lines: ['three'] },
    ];
    const alignment = alignSubtitles(jpCues, enCues);
    expect(alignment.matched).toBe(3);
    expect(alignment.unmatchedJapanese).toBe(0);
    expect(alignment.unmatchedEnglish).toBe(0);
    expect(alignment.pairs.map((pair) => pair.en?.lines[0])).toEqual(['one', 'two', 'three']);
    expect(alignment.notes).toHaveLength(1);
    expect(alignment.notes[0]).toMatchObject({
      jpIndex: 1,
      enIndex: 1,
      jpStartMs: 5000,
      enStartMs: 5600,
      deltaMs: 600,
      reason: 'offset',
    });
    expect(alignment.notes[0].deltaMs! > ALIGN_OFFSET_NOTE_MS).toBe(true);
  });

  it('pairs non-overlapping cues within tolerance and leaves far-apart cues unmatched', () => {
    const jpCues: RawSubtitleCue[] = [
      { startMs: 1000, endMs: 1500, lines: ['近い'] },
      { startMs: 20_000, endMs: 21_000, lines: ['遠い'] },
    ];
    const enCues: RawSubtitleCue[] = [{ startMs: 1000 + ALIGN_TOLERANCE_MS, endMs: 3000, lines: ['near'] }];
    const alignment = alignSubtitles(jpCues, enCues);
    expect(alignment.matched).toBe(1);
    expect(alignment.pairs[0].en?.lines).toEqual(['near']);
    expect(alignment.pairs[1].en).toBeUndefined();
    expect(alignment.unmatchedJapanese).toBe(1);
    expect(alignment.unmatchedEnglish).toBe(0);
    expect(alignment.notes.map((note) => note.reason)).toEqual(['offset', 'unmatched']);
    expect(alignment.notes.map((note) => note.jpIndex)).toEqual([0, 1]);
    expect(alignment.pairs[1].note?.reason).toBe('unmatched');
  });

  it('falls back to position pairing only when both files have the same number of cues', () => {
    const jpCues: RawSubtitleCue[] = [
      { startMs: 1000, endMs: 2000, lines: ['一'] },
      { startMs: 50_000, endMs: 51_000, lines: ['二'] },
    ];
    const enCues: RawSubtitleCue[] = [
      { startMs: 1200, endMs: 2000, lines: ['one'] },
      { startMs: 100_000, endMs: 101_000, lines: ['two'] },
    ];
    const alignment = alignSubtitles(jpCues, enCues);
    expect(alignment.matched).toBe(2);
    expect(alignment.pairs[0].en?.lines).toEqual(['one']);
    expect(alignment.pairs[1].en?.lines).toEqual(['two']);
    expect(alignment.pairs[1].note).toMatchObject({ jpIndex: 1, enIndex: 1, reason: 'index', deltaMs: 50_000 });
    expect(alignment.unmatchedEnglish).toBe(0);

    // Different counts: no index fallback, the unmatched JP cue stays unmatched.
    const uneven = alignSubtitles(jpCues, [
      enCues[0],
      { startMs: 200_000, endMs: 201_000, lines: ['extra one'] },
      { startMs: 300_000, endMs: 301_000, lines: ['extra two'] },
    ]);
    expect(uneven.matched).toBe(1);
    expect(uneven.unmatchedJapanese).toBe(1);
    expect(uneven.unmatchedEnglish).toBe(2);
    expect(uneven.pairs[1].en).toBeUndefined();
    expect(uneven.pairs[1].note?.reason).toBe('unmatched');
  });

  it('interprets a monolingual Japanese file', () => {
    const parsed = parseSubtitleText(MONO_SRT);
    const draft = interpretSingleFile(parsed);
    expect(draft.hasEnglish).toBe(false);
    expect(draft.cues).toHaveLength(3);
    expect(draft.cues[0]).toEqual({ index: 0, startMs: 1000, endMs: 3500, jp: JP_LINES[0][0] });
    expect(draft.cues.every((cue) => cue.en === undefined)).toBe(true);
    expect(draft.source).toMatchObject({ format: 'srt', originalCueCount: 3, ignored: 0, malformed: 0 });
    expect(draft.source.bilingual).toBeUndefined();
    expect(draft.source.unmatchedEnglish).toBeUndefined();
  });

  it('joins inline bilingual cues (JP + EN lines in one cue)', () => {
    const parsed = parseSubtitleText(BILINGUAL_INLINE_SRT);
    const draft = interpretSingleFile(parsed);
    expect(draft.hasEnglish).toBe(true);
    expect(draft.source.bilingual).toBe('inline');
    expect(draft.cues).toHaveLength(3);
    expect(draft.cues[0]).toEqual({
      index: 0,
      startMs: 1000,
      endMs: 3500,
      jp: JP_LINES[0][0],
      en: JP_LINES[0][1],
    });
    // A Japanese line wrapped over two lines is joined without spaces.
    expect(draft.cues.map((cue) => cue.jp)).toEqual(JP_LINES.slice(0, 3).map(([jp]) => jp));
  });

  it('merges alternating JP/EN cues that sit next to each other', () => {
    const srt = srtFrom([
      { start: '00:00:01,000', end: '00:00:03,000', lines: [JP_LINES[0][0]] },
      { start: '00:00:01,100', end: '00:00:03,000', lines: [JP_LINES[0][1]] },
      { start: '00:00:05,000', end: '00:00:07,000', lines: [JP_LINES[1][0]] },
      { start: '00:00:05,200', end: '00:00:07,000', lines: [JP_LINES[1][1]] },
      { start: '00:00:09,000', end: '00:00:11,000', lines: [JP_LINES[2][0]] },
    ]);
    const draft = interpretSingleFile(parseSubtitleText(srt));
    expect(draft.source.bilingual).toBe('alternating');
    expect(draft.hasEnglish).toBe(true);
    expect(draft.cues).toHaveLength(3);
    expect(draft.cues[0]).toEqual({
      index: 0,
      startMs: 1000,
      endMs: 3000,
      jp: JP_LINES[0][0],
      en: JP_LINES[0][1],
    });
    expect(draft.cues[1].en).toBe(JP_LINES[1][1]);
    expect(draft.cues[2].en).toBeUndefined();
  });

  it('drops English-only files and empty input with helpful errors', () => {
    const enOnly = srtFrom([{ start: '00:00:01,000', end: '00:00:03,000', lines: ['Just English here.'] }]);
    expect(() => interpretSingleFile(parseSubtitleText(enOnly))).toThrow(/No Japanese lines/);
    expect(() => buildDeckDraft({ name: 'empty.srt', text: '   ' })).toThrow(/Choose a subtitle file first/);
    expect(() => buildDeckDraft(null as never)).toThrow(/Choose a subtitle file first/);
    // An English cue after the last Japanese cue is counted as ignored.
    const trailing = parseSubtitleText(
      srtFrom([
        { start: '00:00:01,000', end: '00:00:03,000', lines: [JP_LINES[0][0]] },
        { start: '00:00:05,000', end: '00:00:07,000', lines: ['Only in English.'] },
      ]),
    );
    const draft = interpretSingleFile(trailing);
    expect(draft.cues).toHaveLength(1);
    expect(draft.hasEnglish).toBe(false);
    expect(draft.source.ignored).toBe(1);
    expect(draft.source.unmatchedEnglish).toBe(1);
  });

  it('builds a deck draft from separate Japanese and English files', () => {
    const jpText = srtFrom([
      { start: '00:00:01,000', end: '00:00:03,500', lines: [JP_LINES[0][0]] },
      { start: '00:00:04,000', end: '00:00:06,250', lines: [JP_LINES[1][0]] },
      { start: '00:00:07,000', end: '00:00:09,000', lines: [JP_LINES[2][0]] },
      { start: '00:00:12,000', end: '00:00:14,000', lines: [JP_LINES[3][0]] },
    ]);
    const enText = [
      'WEBVTT',
      '',
      '00:00:01,000 --> 00:00:03,500',
      JP_LINES[0][1],
      '',
      '00:00:04,250 --> 00:00:06,250',
      JP_LINES[1][1],
      '',
      '00:00:07,000 --> 00:00:09,000',
      JP_LINES[2][1],
      '',
      '00:00:30,000 --> 00:00:32,000',
      'An extra English cue with no Japanese match.',
      '',
      '00:00:40,000 --> 00:00:42,000',
      'Another extra English cue with no Japanese match.',
      '',
    ].join('\n');
    const draft = buildDeckDraft({ name: 'lesson.ja.srt', text: jpText }, { name: 'lesson.en.vtt', text: enText });
    expect(draft.hasEnglish).toBe(true);
    expect(draft.cues).toHaveLength(4);
    expect(draft.cues[0]).toEqual({ index: 0, startMs: 1000, endMs: 3500, jp: JP_LINES[0][0], en: JP_LINES[0][1] });
    expect(draft.cues[1].en).toBe(JP_LINES[1][1]);
    expect(draft.cues[2].en).toBe(JP_LINES[2][1]);
    expect(draft.cues[3].en).toBeUndefined();
    expect(draft.source).toMatchObject({
      format: 'srt',
      englishFormat: 'vtt',
      jpFileName: 'lesson.ja.srt',
      enFileName: 'lesson.en.vtt',
      bilingual: 'separate',
      originalCueCount: 4,
      unmatchedEnglish: 2,
    });
  });

  it('rejects swapped or single-language files in the separate-file slots', () => {
    const jpText = MONO_SRT;
    const enText = srtFrom([
      { start: '00:00:01,000', end: '00:00:03,000', lines: ['Good morning.'] },
      { start: '00:00:04,000', end: '00:00:06,000', lines: ['Where is the station?'] },
      { start: '00:00:07,000', end: '00:00:09,000', lines: ['I borrowed a book.'] },
    ]);
    expect(() => buildDeckDraft({ name: 'en.srt', text: enText }, { name: 'jp.srt', text: jpText })).toThrow(
      /Japanese subtitle file has no Japanese lines/,
    );
    expect(() => buildDeckDraft({ name: 'jp.srt', text: jpText }, { name: 'jp2.srt', text: jpText })).toThrow(
      /English subtitle file has no English lines/,
    );
    // Leaving the English slot empty treats the first file as a single-file deck.
    expect(buildDeckDraft({ name: 'jp.srt', text: jpText }, null).source.bilingual).toBeUndefined();
  });

  it('keeps only Japanese lines from the JP file and English lines from the EN file', () => {
    const jpText = srtFrom([
      { start: '00:00:01,000', end: '00:00:03,000', lines: [JP_LINES[0][0], 'stray English line in JP file'] },
      { start: '00:00:04,000', end: '00:00:06,000', lines: [JP_LINES[1][0]] },
      { start: '00:00:07,000', end: '00:00:09,000', lines: [JP_LINES[2][0]] },
    ]);
    const enText = srtFrom([
      { start: '00:00:01,000', end: '00:00:03,000', lines: [JP_LINES[0][1], JP_LINES[0][0]] },
      { start: '00:00:04,000', end: '00:00:06,000', lines: [JP_LINES[1][1]] },
      { start: '00:00:07,000', end: '00:00:09,000', lines: [JP_LINES[2][1]] },
    ]);
    const draft = buildDeckDraft({ name: 'jp.srt', text: jpText }, { name: 'en.srt', text: enText });
    expect(draft.cues.map((cue) => cue.jp)).toEqual(JP_LINES.slice(0, 3).map(([jp]) => jp));
    expect(draft.cues.map((cue) => cue.en)).toEqual(JP_LINES.slice(0, 3).map(([, en]) => en));
  });
});

/* ------------------------------------------------------------------ */
/* Drill generation                                                    */
/* ------------------------------------------------------------------ */

describe('Subtitle drill generation and grading', () => {
  it('generates a deterministic, mixed session with unambiguous options', () => {
    const deck = bilingualDeck();
    const session = generateDeckSession(deck, 1234);
    expect(session.seed).toBe(1234);
    expect(session.drills.length).toBeGreaterThanOrEqual(4);
    expect(session.drills.length).toBeLessThanOrEqual(SUBTITLE_MAX_DRILLS);
    const ids = session.drills.map((drill) => drill.id);
    expect(new Set(ids).size).toBe(ids.length);

    const kinds = new Set(session.drills.map((drill) => drill.kind));
    expect(kinds.has('listen')).toBe(true);
    expect(kinds.has('cloze')).toBe(true);
    expect(kinds.has('shadow')).toBe(true);

    const cueIndexes = new Set<number>();
    for (const drill of session.drills) {
      expect(drill.cueIndex).toBeGreaterThanOrEqual(0);
      expect(drill.cueIndex).toBeLessThan(deck.cues.length);
      expect(cueIndexes.has(drill.cueIndex), `duplicate cueIndex ${drill.cueIndex}`).toBe(false);
      cueIndexes.add(drill.cueIndex);
      expect(deck.cues[drill.cueIndex]).toBeDefined();
      expect(drill.instruction.length).toBeGreaterThan(0);
      expect(drill.explanation.length).toBeGreaterThan(0);
      expect(drill.eyebrow.length).toBeGreaterThan(0);
      const cue = deck.cues[drill.cueIndex];

      if (drill.kind === 'listen' || drill.kind === 'meaning') {
        expect(drill.options).toHaveLength(4);
        const normalized = drill.options.map(normalizeForCompare);
        expect(new Set(normalized).size).toBe(4);
        expect(drill.options[drill.answerIndex]).toBe(drill.answer);
        expect(drill.answer.toString().length).toBeGreaterThan(0);
        if (drill.kind === 'listen') {
          expect(drill.promptJp).toBeUndefined();
          expect(drill.optionLang).toBe('en');
          expect(drill.answer).toBe(cue.en);
          expect(drill.audioText).toBe(cue.jp);
          expect(drill.transcriptJp).toBe(cue.jp);
          expect(drill.transcriptEn).toBe(cue.en);
          // Every distractor comes from another cue's translation.
          for (const option of drill.options) {
            if (option === drill.answer) continue;
            expect(deck.cues.some((other) => other.index !== cue.index && other.en === option)).toBe(true);
          }
        } else {
          expect(drill.promptJp).toBe(cue.jp);
          expect(drill.optionLang).toBe('en');
          expect(drill.answer).toBe(cue.en);
          expect(drill.transcriptJp).toBe(cue.jp);
        }
      } else if (drill.kind === 'cloze') {
        expect(drill.sentence).toContain(BLANK_MARKER);
        expect(drill.fullJp).toBe(cue.jp);
        expect(drill.sentence.replace(BLANK_MARKER, drill.answer)).toBe(drill.fullJp);
        expect(drill.answer.length).toBeGreaterThanOrEqual(2);
        expect(drill.answer.length).toBeLessThanOrEqual(10);
        // The blanked phrase occurs exactly once, so the answer is unambiguous.
        expect(drill.fullJp.split(drill.answer).length - 1).toBe(1);
        expect(drill.hint).toBe(cue.en);
        expect(drill.transcriptEn).toBe(cue.en);
      } else {
        expect(drill.kind).toBe('shadow');
        expect(drill.jp).toBe(cue.jp);
        expect(drill.en).toBe(cue.en);
        expect(drill.audioText).toBe(cue.jp);
        expect(drill.tip.length).toBeGreaterThan(10);
      }
    }
  });

  it('regenerates the identical session for the same seed and varies with the seed', () => {
    const deck = bilingualDeck();
    expect(generateDeckSession(deck, 77)).toEqual(generateDeckSession(deck, 77));
    const signatures = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const session = generateDeckSession(deck, seed);
      signatures.add(session.drills.map((drill) => `${drill.kind}:${drill.cueIndex}`).join('|'));
      for (const drill of session.drills) {
        if (drill.kind === 'listen' || drill.kind === 'meaning') {
          expect(drill.options[drill.answerIndex]).toBe(drill.answer);
        }
      }
    }
    expect(signatures.size).toBeGreaterThan(1);
  });

  it('includes meaning drills for bilingual decks and caps sessions at ten drills', () => {
    const deck = bilingualDeck();
    const kindsAcrossSeeds = new Set<string>();
    for (let seed = 1; seed <= 6; seed += 1) {
      const session = generateDeckSession(deck, seed);
      for (const drill of session.drills) {
        kindsAcrossSeeds.add(drill.kind);
        expect(session.drills.length).toBeLessThanOrEqual(SUBTITLE_MAX_DRILLS);
        if (drill.kind === 'meaning') {
          const cue = deck.cues[drill.cueIndex];
          expect(drill.promptJp).toBe(cue.jp);
          expect(drill.answer).toBe(cue.en);
          expect(drill.transcriptEn).toBe(cue.en);
        }
      }
    }
    expect([...kindsAcrossSeeds].sort()).toEqual(['cloze', 'listen', 'meaning', 'shadow']);

    const big: SubtitleDeck = {
      ...deck,
      cues: Array.from({ length: 18 }, (_, index) => ({
        index,
        startMs: (index + 1) * 4000,
        endMs: (index + 1) * 4000 + 3000,
        jp: `${JP_LINES[index % JP_LINES.length][0]}`,
        en: `${JP_LINES[index % JP_LINES.length][1]} (${index})`,
      })),
    };
    const bigSession = generateDeckSession(big, 99);
    expect(bigSession.drills).toHaveLength(SUBTITLE_MAX_DRILLS);
    expect(new Set(bigSession.drills.map((drill) => drill.id)).size).toBe(SUBTITLE_MAX_DRILLS);
  });

  it('handles Japanese-only decks without meaning drills or English hints', () => {
    const deck = japaneseOnlyDeck();
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 6; seed += 1) {
      const session = generateDeckSession(deck, seed);
      expect(session.drills.length).toBeGreaterThan(0);
      for (const drill of session.drills) {
        kinds.add(drill.kind);
        if (drill.kind === 'listen') {
          const typed = drill as ListenDrill;
          expect(typed.optionLang).toBe('jp');
          expect(typed.answer).toBe(deck.cues[typed.cueIndex].jp);
          expect(typed.options).toContain(typed.answer);
          expect(typed.transcriptEn).toBeUndefined();
          for (const option of typed.options) expect(option).toBeTruthy();
        }
        if (drill.kind === 'cloze') {
          const typed = drill as ClozeDrill;
          expect(typed.hint).toBeUndefined();
          expect(typed.transcriptEn).toBeUndefined();
          expect(typed.sentence).toContain(BLANK_MARKER);
        }
        if (drill.kind === 'shadow') {
          expect((drill as ShadowDrill).en).toBeUndefined();
        }
      }
    }
    expect(kinds.has('meaning')).toBe(false);
    expect(kinds.has('listen')).toBe(true);
    expect(kinds.has('cloze')).toBe(true);
    expect(kinds.has('shadow')).toBe(true);
  });

  it('skips meaning drills when fewer than two cues have English, and degrades gracefully on tiny decks', () => {
    const oneEnglish = bilingualDeck({
      cues: JP_LINES.map(([jp, en], index) => ({
        index,
        startMs: index * 1000,
        endMs: index * 1000 + 800,
        jp,
        ...(index === 0 ? { en } : {}),
      })),
    });
    const session = generateDeckSession(oneEnglish, 5);
    expect(session.drills.some((drill) => drill.kind === 'meaning')).toBe(false);
    expect(session.drills.some((drill) => drill.kind === 'listen')).toBe(true);
    for (const drill of session.drills) {
      if (drill.kind === 'listen') expect(drill.answer.toString().length).toBeGreaterThan(0);
    }

    const single = bilingualDeck({ cues: [{ index: 0, startMs: 0, endMs: 1000, jp: JP_LINES[0][0], en: JP_LINES[0][1] }] });
    const singleSession = generateDeckSession(single, 11);
    expect(singleSession.drills.length).toBeGreaterThan(0);
    expect(singleSession.drills.every((drill) => drill.kind === 'cloze' || drill.kind === 'shadow')).toBe(true);
    expect(generateDeckSession(bilingualDeck({ cues: [] }), 1)).toEqual({ seed: 1, drills: [] });
    // One cue whose line has nothing blankable and an English-only prompt still yields a shadow drill.
    const short: SubtitleDeck = {
      ...single,
      cues: [{ index: 0, startMs: 0, endMs: 1000, jp: 'はい。', en: 'Yes.' }],
    };
    const shortSession = generateDeckSession(short, 3);
    expect(shortSession.drills.some((drill) => drill.kind === 'shadow')).toBe(true);
    expect(shortSession.drills.some((drill) => drill.kind === 'cloze')).toBe(false);
  });

  it('grades every drill kind strictly but fairly', () => {
    const listen: ListenDrill = {
      id: 'listen:0',
      kind: 'listen',
      cueIndex: 0,
      eyebrow: 'LISTENING',
      instruction: 'Listen.',
      explanation: 'e',
      audioText: 'おはよう',
      optionLang: 'en',
      options: ['Good morning.', 'Good night.', 'Hello.', 'Goodbye.'],
      answer: 'Good morning.',
      answerIndex: 0,
      transcriptJp: 'おはよう',
    };
    expect(gradeDrill(listen, 'Good morning.')).toBe(true);
    expect(gradeDrill(listen, '  good   MORNING! ')).toBe(true);
    expect(gradeDrill(listen, 'Good night.')).toBe(false);
    expect(gradeDrill(listen, '')).toBe(false);

    const meaning: MeaningDrill = { ...listen, id: 'meaning:0', kind: 'meaning', promptJp: 'おはよう御座います' };
    expect(gradeDrill(meaning, 'Good morning.')).toBe(true);
    expect(gradeDrill(meaning, 'Good night.')).toBe(false);

    const cloze: ClozeDrill = {
      id: 'cloze:0',
      kind: 'cloze',
      cueIndex: 0,
      eyebrow: 'CLOZE',
      instruction: 'Type.',
      explanation: 'e',
      sentence: `今日はいい${BLANK_MARKER}ですね。`,
      answer: '天気',
      fullJp: '今日はいい天気ですね。',
      hint: 'The weather is nice today.',
    };
    expect(cloze.answer).toBe('天気');
    expect(gradeDrill(cloze, '天気')).toBe(true);
    expect(gradeDrill(cloze, ' 天気 ')).toBe(true);
    expect(gradeDrill(cloze, '天気。')).toBe(true);
    expect(gradeDrill(cloze, '機嫌')).toBe(false);
    expect(gradeDrill(cloze, '')).toBe(false);
    expect(gradeDrill(cloze, '   ')).toBe(false);
    expect(normalizeClozeInput('ＡＢＣ　１２３')).toBe('abc123');

    const shadow: ShadowDrill = {
      id: 'shadow:0',
      kind: 'shadow',
      cueIndex: 0,
      eyebrow: 'SHADOWING',
      instruction: 'Repeat.',
      explanation: 'e',
      jp: 'おはよう',
      audioText: 'おはよう',
      tip: 'Repeat right after the speaker.',
    };
    expect(gradeDrill(shadow, 'shadowed')).toBe(true);
    expect(gradeDrill(shadow, 'anything else')).toBe(false);
    expect(gradeDrill(shadow, '')).toBe(false);
  });

  it('extracts unambiguous cloze candidates only', () => {
    expect(clozeCandidates('今日はいい天気ですね。')).toContain('天気');
    expect(clozeCandidates('今日はいい天気ですね。')).toContain('いい天気');
    expect(clozeCandidates('はい、はい。')).toEqual([]);
    const long = clozeCandidates('これはとてもながいたいさくのぶんしょうです。');
    expect(long.every((candidate) => candidate.length >= 2 && candidate.length <= 10)).toBe(true);
    for (const candidate of clozeCandidates('図書館で本を借りました。')) {
      expect('図書館で本を借りました。'.split(candidate).length - 1).toBe(1);
    }
    // Candidates never exceed the length limit or include punctuation.
    for (const candidate of [...clozeCandidates(JP_LINES[4][0]), ...clozeCandidates(JP_LINES[5][0])]) {
      expect(candidate).not.toMatch(/[、。！？]/);
      expect(candidate.length).toBeLessThanOrEqual(10);
    }
  });

  it('labels drill kinds for badges and summaries', () => {
    expect(drillKindLabel('listen')).toBe('Listening');
    expect(drillKindLabel('meaning')).toBe('Meaning');
    expect(drillKindLabel('cloze')).toBe('Cloze');
    expect(drillKindLabel('shadow')).toBe('Shadowing');
  });
});

/* ------------------------------------------------------------------ */
/* Local progress sanitizers                                           */
/* ------------------------------------------------------------------ */

describe('Subtitle deck progress helpers (local IndexedDB data)', () => {
  it('sanitises stored progress and resume snapshots', () => {
    expect(emptyDeckProgress('deck-1')).toEqual({
      deckId: 'deck-1',
      sessions: 0,
      bestScore: 0,
      lastScore: 0,
      lastStudiedAt: 0,
      resume: null,
    });
    expect(sanitizeDeckProgress(null, 'deck-1')).toEqual(emptyDeckProgress('deck-1'));
    expect(sanitizeDeckProgress('junk', 'deck-1')).toEqual(emptyDeckProgress('deck-1'));
    const dirty = sanitizeDeckProgress(
      {
        deckId: 'other',
        sessions: 2.9,
        bestScore: 180,
        lastScore: -40,
        lastStudiedAt: 555,
        resume: { seed: 7, drillIndex: 2, startedAt: 10, updatedAt: 20, records: [] },
      },
      'deck-1',
    );
    expect(dirty).toEqual({
      deckId: 'deck-1',
      sessions: 2,
      bestScore: 100,
      lastScore: 0,
      lastStudiedAt: 555,
      resume: { seed: 7, drillIndex: 2, records: [], startedAt: 10, updatedAt: 20 },
    });
  });

  it('sanitises resume records, dropping duplicates and clamping oversized fields', () => {
    expect(sanitizeDeckResume(null)).toBeNull();
    expect(sanitizeDeckResume({ drillIndex: 1 })).toBeNull();
    expect(sanitizeDeckResume('nope')).toBeNull();
    const resume = sanitizeDeckResume({
      seed: -5,
      drillIndex: -3,
      startedAt: 'x',
      updatedAt: 42,
      records: [
        { drillId: 'listen:0', correct: true, response: 'a'.repeat(900) },
        { drillId: 'listen:0', correct: false, response: 'dup' },
        { drillId: '', correct: true, response: 'empty id' },
        { drillId: 'cloze:1', correct: 'yes', response: 7 },
        { drillId: 'cloze:1', correct: true, response: 'dup' },
        'junk',
      ],
    })!;
    expect(resume.seed).toBe((-5) >>> 0);
    expect(resume.drillIndex).toBe(0);
    expect(resume.startedAt).toBe(0);
    expect(resume.updatedAt).toBe(42);
    expect(resume.records).toEqual([
      { drillId: 'listen:0', correct: true, response: 'a'.repeat(400) },
      { drillId: 'cloze:1', correct: false, response: '' },
    ]);
  });

  it('computes deck scores and generated ids without touching the network', () => {
    expect(deckScorePercent([])).toBe(0);
    expect(deckScorePercent([
      { drillId: 'a', correct: true, response: '' },
      { drillId: 'b', correct: false, response: '' },
      { drillId: 'c', correct: true, response: '' },
    ])).toBe(67);
    const id = newDeckId();
    expect(id).toMatch(/^deck-[a-z0-9-]+$/);
    expect(newDeckId()).not.toBe(id);
    // Node has no IndexedDB, so the availability guard reports false instead of throwing.
    expect(isIndexedDbAvailable()).toBe(false);
  });
});
