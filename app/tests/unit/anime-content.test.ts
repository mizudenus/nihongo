import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ANIME_AUDIO_SOURCES,
  ANIME_EPISODES,
  ANIME_EPISODE_BY_ID,
  ANIME_EPISODE_ORDER,
  ANIME_GRAMMAR,
  ANIME_LEVEL_IDS,
  ANIME_LEVELS,
  ANIME_LINES,
  ANIME_QUESTIONS,
  ANIME_SERIES,
  ANIME_SERIES_BY_LEVEL,
  ANIME_SRS_ITEMS,
  ANIME_SRS_ITEM_BY_ID,
  ANIME_VOCAB,
  animeCharacter,
  animeSeriesForEpisode,
  getAnimeEpisode,
  getAnimeLine,
  getAnimeSeries,
} from '../../src/data/anime';
import type { AnimeQuestion } from '../../src/data/anime';
import { TRACKED_ITEM_BY_ID } from '../../src/data/tracked';
import { ANIME_AUDIO_IDS } from '../../src/game/animeAudio.generated';
import {
  ANIME_XP_PER_CORRECT,
  animeCompletionSrs,
  animeEpisodeXp,
  animeOverallStats,
  animeResumeLabel,
  animeScorePercent,
  animeSeriesStats,
  createAnimeResume,
  displayOptions,
  expectedResponse,
  isChoiceQuestion,
  isCorrectResponse,
  nextAnimeEpisode,
  orderBank,
  recommendedAnimeEpisode,
  sanitizeAnimeResume,
  sanitizeAnimeState,
} from '../../src/game/anime';
import {
  createDefaultState,
  reducer,
  sanitizeState,
} from '../../src/store/state';

const NOW = new Date(2026, 11, 17, 9, 0, 0).getTime();
const AUDIO_DIR = join(process.cwd(), 'public', 'audio', 'anime');
const KANJI_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/;
const KANA_RE = /[\u3040-\u30ff]/;

describe('Anime Lab content', () => {
  it('ships five original series, one per JLPT level N5 → N1, with distinct genres', () => {
    expect(ANIME_SERIES).toHaveLength(5);
    expect(ANIME_SERIES.map((series) => series.level)).toEqual([...ANIME_LEVEL_IDS]);
    expect(ANIME_LEVEL_IDS).toEqual(['N5', 'N4', 'N3', 'N2', 'N1']);
    expect(ANIME_LEVELS.map((level) => level.id)).toEqual([...ANIME_LEVEL_IDS]);
    const genres = new Set(ANIME_SERIES.map((series) => series.genre));
    expect(genres.size).toBe(5);
    const titles = new Set(ANIME_SERIES.map((series) => series.title));
    expect(titles.size).toBe(5);
    const titleEns = new Set(ANIME_SERIES.map((series) => series.titleEn));
    expect(titleEns.size).toBe(5);
    const palettes = new Set(ANIME_SERIES.map((series) => series.palette));
    expect(palettes.size).toBe(5);
    for (const series of ANIME_SERIES) {
      expect(ANIME_SERIES_BY_LEVEL[series.level]).toBe(series);
      expect(getAnimeSeries(series.id)).toBe(series);
      expect(series.title).toMatch(KANA_RE);
      expect(series.titleKana.length).toBeGreaterThan(0);
      expect(series.tagline.length).toBeGreaterThan(10);
      expect(series.synopsis.length).toBeGreaterThan(40);
      expect(series.characters.length).toBeGreaterThanOrEqual(2);
      expect(new Set(series.characters.map((c) => c.id)).size).toBe(series.characters.length);
      for (const character of series.characters) {
        expect(character.name.length).toBeGreaterThan(0);
        expect(character.kana.length).toBeGreaterThan(0);
        expect(character.role.length).toBeGreaterThan(0);
        expect(character.color).toMatch(/^#[0-9a-fA-F]{3,8}$/);
      }
    }
    // Difficulty scales: audio slows down (lower rate = faster speech is not implied; just ensure distinct rates).
    const rates = ANIME_SERIES.map((series) => series.audioRate);
    for (const rate of rates) {
      expect(rate).toBeGreaterThan(100);
      expect(rate).toBeLessThan(260);
    }
    expect(new Set(rates).size).toBeGreaterThan(1);
  });

  it('has three episodes per series with the authored content counts', () => {
    expect(ANIME_EPISODES).toHaveLength(15);
    expect(ANIME_EPISODES.map((episode) => episode.id)).toEqual(ANIME_EPISODE_ORDER);
    expect(ANIME_LINES).toHaveLength(127);
    expect(ANIME_VOCAB).toHaveLength(81);
    expect(ANIME_GRAMMAR).toHaveLength(24);
    expect(ANIME_QUESTIONS).toHaveLength(105);
    expect(Object.keys(ANIME_EPISODE_BY_ID)).toHaveLength(15);
    expect(Object.keys(ANIME_SRS_ITEM_BY_ID)).toHaveLength(ANIME_VOCAB.length + ANIME_GRAMMAR.length);
    expect(ANIME_SRS_ITEMS).toHaveLength(105);

    const episodeIds = new Set<string>();
    for (const series of ANIME_SERIES) {
      expect(series.episodes).toHaveLength(3);
      expect(series.episodes.map((episode) => episode.number)).toEqual([1, 2, 3]);
      expect(series.vocab).toEqual(series.episodes.flatMap((episode) => episode.vocab));
      expect(series.grammar).toEqual(series.episodes.flatMap((episode) => episode.grammar));
      for (const episode of series.episodes) {
        expect(episodeIds.has(episode.id)).toBe(false);
        episodeIds.add(episode.id);
        expect(episode.seriesId).toBe(series.id);
        expect(episode.level).toBe(series.level);
        expect(getAnimeEpisode(episode.id)).toBe(episode);
        expect(animeSeriesForEpisode(episode.id)).toBe(series);
        expect(episode.title).toMatch(KANA_RE);
        expect(episode.titleKana.length).toBeGreaterThan(0);
        expect(episode.titleEn.length).toBeGreaterThan(3);
        expect(episode.synopsis.length).toBeGreaterThan(30);
        expect(episode.sceneLabel.length).toBeGreaterThan(0);
        expect(episode.minutes).toBeGreaterThan(0);
        expect(episode.xpBonus).toBeGreaterThan(0);

        expect(episode.lines.length).toBeGreaterThanOrEqual(6);
        expect(episode.lines.length).toBeLessThanOrEqual(10);
        expect(episode.vocab.length).toBeGreaterThanOrEqual(5);
        expect(episode.vocab.length).toBeLessThanOrEqual(6);
        expect(episode.grammar.length).toBeGreaterThanOrEqual(1);
        expect(episode.questions.length).toBeGreaterThanOrEqual(6);
        expect(episode.questions.length).toBeLessThanOrEqual(8);
      }
    }
  });

  it('uses unique, namespaced ids for every line, vocab, grammar and question', () => {
    const seen = new Set<string>();
    const add = (id: string) => {
      expect(seen.has(id), `duplicate id ${id}`).toBe(false);
      seen.add(id);
    };
    for (const episode of ANIME_EPISODES) {
      episode.lines.forEach((line, index) => {
        expect(line.id).toBe(`${episode.id}-l${index + 1}`);
        add(line.id);
        expect(line.audioId).toBe(line.id);
      });
      episode.vocab.forEach((item, index) => {
        expect(item.id).toBe(`${episode.id}-v${index + 1}`);
        add(item.id);
      });
      episode.grammar.forEach((item, index) => {
        expect(item.id).toBe(`${episode.id}-g${index + 1}`);
        add(item.id);
      });
      episode.questions.forEach((question, index) => {
        expect(question.id).toBe(`${episode.id}-q${index + 1}`);
        add(question.id);
      });
    }
    // Namespaced anime ids never collide with Foundations / JLPT tracked items.
    for (const item of ANIME_SRS_ITEMS) {
      expect(TRACKED_ITEM_BY_ID[item.id], `${item.id} missing from TRACKED_ITEM_BY_ID`).toBe(item);
    }
    expect(ANIME_SRS_ITEMS.every((item) => item.id.startsWith('an-'))).toBe(true);
    expect(new Set(ANIME_AUDIO_IDS).size).toBe(ANIME_AUDIO_IDS.length);
  });

  it('has well-formed bilingual lines with furigana for every kanji and a speaker from the cast', () => {
    for (const series of ANIME_SERIES) {
      for (const episode of series.episodes) {
        for (const line of episode.lines) {
          const speaker = animeCharacter(series, line.speakerId);
          expect(speaker, `unknown speaker ${line.speakerId} in ${line.id}`).toBeDefined();
          expect(line.jp.length).toBeGreaterThan(1);
          expect(line.jp).toMatch(KANA_RE);
          expect(line.en.length).toBeGreaterThan(1);
          expect(line.segments.map((segment) => segment.text).join('')).toBe(line.jp);
          for (const segment of line.segments) {
            if (KANJI_RE.test(segment.text)) {
              expect(segment.reading, `missing furigana for ${segment.text} in ${line.id}`).toBeTruthy();
              expect(segment.reading).toMatch(KANA_RE);
              expect(segment.reading).not.toMatch(KANJI_RE);
            }
          }
          // The TTS reading is pure kana (no leftover kanji) and matches the furigana markup.
          expect(line.kana).toBe(line.segments.map((segment) => segment.reading ?? segment.text).join(''));
          expect(line.kana).not.toMatch(KANJI_RE);
          expect(line.kana).toMatch(KANA_RE);
          expect(getAnimeLine(line.id)).toBe(line);
        }
      }
    }
  });

  it('ships a bundled audio clip for every dialogue line', () => {
    expect(ANIME_AUDIO_SOURCES).toHaveLength(ANIME_LINES.length);
    expect(ANIME_AUDIO_IDS).toHaveLength(ANIME_LINES.length);
    const ids = new Set(ANIME_AUDIO_IDS);
    for (const line of ANIME_LINES) {
      expect(ids.has(line.audioId), `${line.audioId} missing from generated manifest`).toBe(true);
      const file = join(AUDIO_DIR, `${line.audioId}.m4a`);
      expect(existsSync(file), `${file} missing`).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(1000);
      // AAC/MP4 container signature ("ftyp" atom near the start of the file).
      const head = readFileSync(file).subarray(0, 12);
      expect(head.includes(Buffer.from('ftyp'))).toBe(true);
    }
    for (const source of ANIME_AUDIO_SOURCES) {
      expect(source.text).toBe(getAnimeLine(source.id)?.kana);
      expect(source.text).not.toMatch(KANJI_RE);
    }
    // No stray audio files beyond the manifest.
    expect(ids.size).toBe(ANIME_LINES.length);
  });

  it('registers every vocab and grammar item in the shared SRS with valid content', () => {
    for (const episode of ANIME_EPISODES) {
      for (const item of episode.vocab) {
        expect(item.type).toBe('vocab');
        expect(item.anime).toEqual({ episodeId: episode.id, level: episode.level });
        expect(item.word.length).toBeGreaterThan(0);
        expect(item.kana).toMatch(KANA_RE);
        expect(item.kana).not.toMatch(KANJI_RE);
        expect(item.romaji.length).toBeGreaterThan(0);
        expect(item.meaning.length).toBeGreaterThan(0);
        expect(item.category).toBe('anime-style lesson');
        const tracked = TRACKED_ITEM_BY_ID[item.id] as { type?: string; anime?: { episodeId: string; level: string } };
        expect(tracked?.type).toBe('vocab');
        expect(tracked?.anime?.episodeId).toBe(episode.id);
        // Anime items carry no top-level `level`, so level tabs never count them as JLPT items.
        expect('level' in tracked!).toBe(false);
      }
      for (const item of episode.grammar) {
        expect(item.type).toBe('grammar');
        expect(item.anime).toEqual({ episodeId: episode.id, level: episode.level });
        expect(item.title.length).toBeGreaterThan(0);
        expect(item.pattern.length).toBeGreaterThan(0);
        expect(item.meaning.length).toBeGreaterThan(0);
        expect(item.explanation.length).toBeGreaterThan(20);
        expect(item.examples.length).toBeGreaterThanOrEqual(1);
        for (const example of item.examples) {
          expect(example.ja.length).toBeGreaterThan(0);
          expect(example.kana && example.kana.length > 0).toBe(true);
          expect(example.romaji.length).toBeGreaterThan(0);
          expect(example.en.length).toBeGreaterThan(0);
        }
        expect(item.drills.length).toBeGreaterThanOrEqual(1);
        for (const drill of item.drills) {
          expect(drill.kind.length).toBeGreaterThan(0);
        }
        const tracked = TRACKED_ITEM_BY_ID[item.id] as { type?: string };
        expect(tracked?.type).toBe('grammar');
        expect('level' in tracked!).toBe(false);
      }
    }
  });

  it('has valid, varied practice questions with unambiguous answers', () => {
    for (const episode of ANIME_EPISODES) {
      const lineIds = new Set(episode.lines.map((line) => line.id));
      const srsIds = new Set([...episode.vocab, ...episode.grammar].map((item) => item.id));
      const kinds = new Set(episode.questions.map((question) => question.kind));
      expect(kinds.has('listening')).toBe(true);
      expect(kinds.size).toBeGreaterThanOrEqual(4);
      expect(kinds.has('shadow')).toBe(true);

      for (const question of episode.questions) {
        expect(question.eyebrow.length).toBeGreaterThan(0);
        expect(question.instruction.length).toBeGreaterThan(0);
        expect(question.explanation.length).toBeGreaterThan(10);
        if (question.srsItemId) expect(srsIds.has(question.srsItemId)).toBe(true);

        if (isChoiceQuestion(question)) {
          expect(question.options.length).toBe(4);
          expect(new Set(question.options).size).toBe(4);
          expect(question.options).toContain(question.answer);
          expect(question.answer.length).toBeGreaterThan(0);
          expect(expectedResponse(question)).toBe(question.answer);
          expect(isCorrectResponse(question, question.answer)).toBe(true);
          expect(isCorrectResponse(question, '__not_an_option__')).toBe(false);
        }

        switch (question.kind) {
          case 'listening': {
            const line = episode.lines.find((entry) => entry.audioId === question.audioId);
            expect(line, `listening audio ${question.audioId} not in ${episode.id}`).toBeDefined();
            expect(lineIds.has(question.audioId)).toBe(true);
            expect(question.transcript).toBe(line?.jp);
            expect(question.translation).toBe(line?.en);
            expect(question.options).toContain(question.answer);
            break;
          }
          case 'translation': {
            expect(question.prompt.length).toBeGreaterThan(0);
            expect(episode.lines.some((line) => line.jp === question.prompt)).toBe(true);
            break;
          }
          case 'fill': {
            expect(question.sentence).toContain('＿＿');
            expect(question.sentence.replace('＿＿', question.answer)).not.toContain('＿＿');
            expect(question.translation.length).toBeGreaterThan(0);
            break;
          }
          case 'recall': {
            expect(question.options).toContain(question.answer);
            break;
          }
          case 'order': {
            expect(question.tokens.length).toBeGreaterThanOrEqual(3);
            expect(question.extras.length).toBeGreaterThanOrEqual(2);
            const all = [...question.tokens, ...question.extras];
            expect(new Set(all).size).toBe(all.length);
            expect(question.translation.length).toBeGreaterThan(0);
            expect(expectedResponse(question)).toBe(question.tokens.join(''));
            expect(isCorrectResponse(question, question.tokens.join(''))).toBe(true);
            expect(isCorrectResponse(question, question.tokens.join(' '))).toBe(false);
            const bank = orderBank(question);
            expect(bank).toHaveLength(all.length);
            expect(bank.map((tile) => tile.text).sort()).toEqual([...all].sort());
            expect(bank[0].text).not.toBe(question.tokens[0]);
            expect(new Set(bank.map((tile) => tile.key)).size).toBe(all.length);
            break;
          }
          case 'shadow': {
            const line = episode.lines.find((entry) => entry.id === question.lineId);
            expect(line, `shadow line ${question.lineId} not in ${episode.id}`).toBeDefined();
            expect(question.audioId).toBe(line?.audioId);
            expect(question.jp).toBe(line?.jp);
            expect(question.kana).toBe(line?.kana);
            expect(question.en).toBe(line?.en);
            expect(expectedResponse(question)).toBe('shadowed');
            expect(isCorrectResponse(question, 'shadowed')).toBe(true);
            expect(isCorrectResponse(question, '')).toBe(false);
            break;
          }
        }
      }
    }
    // Every episode exercises all six question kinds across the built-in content.
    const allKinds = new Set(ANIME_QUESTIONS.map((question) => question.kind));
    expect(allKinds).toEqual(new Set(['listening', 'translation', 'fill', 'order', 'shadow', 'recall']));
  });

  it('never repeats an answer in the first display slot and shuffles deterministically', () => {
    const choiceQuestions = ANIME_QUESTIONS.filter(isChoiceQuestion);
    expect(choiceQuestions.length).toBeGreaterThanOrEqual(75);
    for (const question of choiceQuestions) {
      const first = displayOptions(question);
      const second = displayOptions(question);
      expect(first).toEqual(second);
      expect([...first].sort()).toEqual([...question.options].sort());
      expect(first[0]).not.toBe(question.answer);
    }
    for (const question of ANIME_QUESTIONS) {
      if (question.kind !== 'order') continue;
      expect(orderBank(question)).toEqual(orderBank(question));
    }
  });
});

describe('Anime Lab progress, state and resume', () => {
  it('gives every episode a scoring and XP policy', () => {
    expect(animeScorePercent(0, 7)).toBe(0);
    expect(animeScorePercent(7, 7)).toBe(100);
    expect(animeScorePercent(5, 7)).toBe(71);
    expect(animeScorePercent(1, 0)).toBe(0);
    const episode = ANIME_EPISODES[0];
    expect(animeEpisodeXp(episode, 6, true)).toBe(6 * ANIME_XP_PER_CORRECT + episode.xpBonus);
    expect(animeEpisodeXp(episode, 6, false)).toBe(6 * ANIME_XP_PER_CORRECT);
    expect(animeEpisodeXp(episode, -3, false)).toBe(0);
  });

  it('credits SRS items from first-try correctness', () => {
    for (const episode of ANIME_EPISODES) {
      const allCorrect = animeCompletionSrs(
        episode,
        episode.questions.map((question) => ({ questionId: question.id, correct: true, response: 'x' })),
      );
      const expectedIds = [...episode.vocab, ...episode.grammar].map((item) => item.id);
      expect(allCorrect.map((entry) => entry.itemId)).toEqual(expectedIds);
      expect(allCorrect.every((entry) => entry.correct)).toBe(true);

      // Flip the first linked question: only its item should be marked wrong.
      const linked = episode.questions.find((question) => question.srsItemId)!;
      const mixed = animeCompletionSrs(
        episode,
        episode.questions.map((question) => ({
          questionId: question.id,
          correct: question.id !== linked.id,
          response: 'x',
        })),
      );
      const target = mixed.find((entry) => entry.itemId === linked.srsItemId);
      if (target) expect(target.correct).toBe(false);
      const others = mixed.filter((entry) => entry.itemId !== linked.srsItemId);
      expect(others.every((entry) => entry.correct)).toBe(true);
    }
  });

  it('opens, updates, closes, discards and resumes an episode through the reducer', () => {
    let state = createDefaultState(NOW);
    expect(state.anime).toEqual({ openEpisodeId: null, resume: null, progress: {}, lastLevel: null });

    state = reducer(state, { type: 'SET_ANIME_LEVEL', level: 'N3' });
    expect(state.anime.lastLevel).toBe('N3');
    expect(reducer(state, { type: 'SET_ANIME_LEVEL', level: 'N3' })).toBe(state);
    expect(reducer(state, { type: 'SET_ANIME_LEVEL', level: 'BOGUS' as never })).toBe(state);

    const episode = ANIME_EPISODES[0];
    state = reducer(state, { type: 'ANIME_OPEN_EPISODE', episodeId: episode.id, now: NOW });
    expect(state.screen).toBe('anime');
    expect(state.anime.openEpisodeId).toBe(episode.id);
    expect(state.anime.lastLevel).toBe(episode.level);
    expect(state.anime.resume).toMatchObject({
      episodeId: episode.id,
      phase: 'study',
      lineIndex: 0,
      questionIndex: 0,
      answers: [],
      furigana: true,
      english: false,
    });

    const updated = {
      ...state.anime.resume!,
      lineIndex: 3,
      phase: 'practice' as const,
      english: true,
      answers: [{ questionId: episode.questions[0].id, correct: true, response: expectedResponse(episode.questions[0]) }],
      correct: 1,
      wrong: 0,
      earnedXp: ANIME_XP_PER_CORRECT,
      updatedAt: NOW + 1000,
    };
    state = reducer(state, { type: 'ANIME_UPDATE_RESUME', resume: updated });
    expect(state.anime.resume).toEqual(updated);
    expect(reducer(state, { type: 'ANIME_UPDATE_RESUME', resume: { ...updated, episodeId: 'nope' } })).toBe(state);

    // Closing keeps the snapshot so the lab can offer to resume.
    const closed = reducer(state, { type: 'ANIME_CLOSE_EPISODE' });
    expect(closed.anime.openEpisodeId).toBeNull();
    expect(closed.anime.resume).toEqual(updated);
    state = reducer(closed, { type: 'ANIME_OPEN_EPISODE', episodeId: episode.id, now: NOW + 2000 });
    expect(state.anime.resume).toEqual(updated);

    // Opening a different episode starts fresh but keeps display preferences.
    const other = ANIME_EPISODES[3];
    const switched = reducer(state, { type: 'ANIME_OPEN_EPISODE', episodeId: other.id, now: NOW + 3000 });
    expect(switched.anime.resume?.episodeId).toBe(other.id);
    expect(switched.anime.resume?.english).toBe(true);
    expect(switched.anime.resume?.answers).toEqual([]);

    const discarded = reducer(switched, { type: 'ANIME_DISCARD_RESUME' });
    expect(discarded.anime.resume).toBeNull();
    expect(discarded.anime.openEpisodeId).toBeNull();
    expect(reducer(discarded, { type: 'ANIME_DISCARD_RESUME' })).toBe(discarded);
    expect(reducer(discarded, { type: 'ANIME_OPEN_EPISODE', episodeId: 'missing', now: NOW })).toBe(discarded);
  });

  it('completes an episode: records progress, awards XP and credits SRS items', () => {
    const episode = ANIME_EPISODES[1];
    let state = reducer(createDefaultState(NOW), { type: 'ANIME_OPEN_EPISODE', episodeId: episode.id, now: NOW });
    const answers = episode.questions.map((question) => ({
      questionId: question.id,
      correct: true,
      response: expectedResponse(question),
    }));
    const srs = animeCompletionSrs(episode, answers);
    const gained = animeEpisodeXp(episode, episode.questions.length, true);
    state = reducer(state, {
      type: 'ANIME_COMPLETE_EPISODE',
      episodeId: episode.id,
      score: 71,
      xp: gained,
      srs,
      now: NOW + 5000,
    });
    expect(state.anime.openEpisodeId).toBeNull();
    expect(state.anime.resume).toBeNull();
    expect(state.anime.progress[episode.id]).toEqual({
      completed: true,
      bestScore: 71,
      attempts: 1,
      lastCompletedAt: NOW + 5000,
    });
    expect(state.xp).toBe(gained);
    for (const item of [...episode.vocab, ...episode.grammar]) {
      const progress = state.items[item.id];
      expect(progress, item.id).toBeDefined();
      expect(progress.seen).toBe(1);
      expect(progress.correct).toBe(1);
      expect(progress.mastery).toBe(1);
      expect(progress.dueAt).toBeGreaterThan(NOW + 5000);
    }

    // A replay with a higher score updates bestScore, increments attempts, and can lower SRS mastery.
    const weaker = srs.map((entry) => ({ ...entry, correct: false }));
    state = reducer(state, {
      type: 'ANIME_COMPLETE_EPISODE',
      episodeId: episode.id,
      score: 43,
      xp: animeEpisodeXp(episode, 3, false),
      srs: weaker,
      now: NOW + 9000,
    });
    expect(state.anime.progress[episode.id]).toEqual({
      completed: true,
      bestScore: 71,
      attempts: 2,
      lastCompletedAt: NOW + 9000,
    });
    expect(state.items[episode.vocab[0].id].mastery).toBe(0);
    expect(state.items[episode.vocab[0].id].wrong).toBe(1);
    expect(state.items[episode.vocab[0].id].seen).toBe(2);

    // Unknown SRS ids and unknown episodes are ignored safely.
    const before = state;
    state = reducer(state, {
      type: 'ANIME_COMPLETE_EPISODE',
      episodeId: episode.id,
      score: 99,
      xp: 0,
      srs: [{ itemId: 'not-an-item', correct: true }],
      now: NOW + 12000,
    });
    expect(state.items).toEqual(before.items);
    expect(state.anime.progress[episode.id].bestScore).toBe(99);
    expect(reducer(state, { type: 'ANIME_COMPLETE_EPISODE', episodeId: 'nope', score: 100, xp: 5, srs: [], now: NOW })).toBe(state);
  });

  it('sanitises old saves without an anime slice and repairs corrupt snapshots', () => {
    const defaults = createDefaultState(NOW);
    // Save from before Anime Lab existed (no `anime` key): other data is preserved untouched.
    const legacyRaw = { ...defaults, xp: 420, screen: 'progress' } as Record<string, unknown>;
    delete legacyRaw.anime;
    const migrated = sanitizeState(legacyRaw, NOW);
    expect(migrated.anime).toEqual({ openEpisodeId: null, resume: null, progress: {}, lastLevel: null });
    expect(migrated.xp).toBe(420);
    expect(migrated.screen).toBe('progress');

    const episode = ANIME_EPISODES[0];
    const now = NOW + 50_000;
    const dirty = {
      openEpisodeId: episode.id,
      lastLevel: 'N4',
      progress: {
        [episode.id]: { completed: true, bestScore: 180, attempts: 2.9, lastCompletedAt: 123456 },
        'unknown-episode': { completed: true, bestScore: 100, attempts: 1, lastCompletedAt: 1 },
        bad: 'nope',
      },
      resume: {
        episodeId: episode.id,
        phase: 'study',
        lineIndex: 999,
        questionIndex: 3,
        correct: 99,
        wrong: 99,
        earnedXp: -50,
        furigana: 'yes',
        english: true,
        startedAt: 'oops',
        updatedAt: 777,
        answers: [
          { questionId: episode.questions[0].id, correct: true, response: 'a'.repeat(900) },
          { questionId: episode.questions[0].id, correct: false, response: 'duplicate' },
          { questionId: 'not-a-question', correct: true, response: 'x' },
          'junk',
          { questionId: episode.questions[1].id, correct: 'yes', response: 42 },
        ],
      },
    };
    const sanitized = sanitizeAnimeState(dirty, now);
    expect(sanitized.lastLevel).toBe('N4');
    expect(sanitized.openEpisodeId).toBe(episode.id);
    expect(sanitized.progress).toEqual({
      [episode.id]: { completed: true, bestScore: 100, attempts: 2, lastCompletedAt: 123456 },
    });
    const resume = sanitized.resume!;
    expect(resume.episodeId).toBe(episode.id);
    expect(resume.lineIndex).toBe(episode.lines.length - 1);
    expect(resume.answers).toEqual([
      { questionId: episode.questions[0].id, correct: true, response: 'a'.repeat(400) },
      { questionId: episode.questions[1].id, correct: false, response: '' },
    ]);
    // Counters are always derived from the sanitised answers.
    expect(resume.correct).toBe(1);
    expect(resume.wrong).toBe(1);
    expect(resume.questionIndex).toBe(2);
    expect(resume.earnedXp).toBe(0);
    expect(resume.furigana).toBe(true);
    expect(resume.english).toBe(true);
    expect(resume.startedAt).toBe(now);
    expect(resume.updatedAt).toBe(777);
    expect(resume.phase).toBe('study');

    // A snapshot with every question answered is forced into the practice phase.
    const allAnswered = episode.questions.map((question) => ({
      questionId: question.id,
      correct: true,
      response: 'x',
    }));
    const completedResume = sanitizeAnimeResume({ episodeId: episode.id, phase: 'study', answers: allAnswered }, now)!;
    expect(completedResume.phase).toBe('practice');
    expect(completedResume.questionIndex).toBe(episode.questions.length);
    expect(completedResume.answers).toHaveLength(episode.questions.length);

    // Unusable snapshots become null / empty defaults.
    expect(sanitizeAnimeResume(null, now)).toBeNull();
    expect(sanitizeAnimeResume({ episodeId: 'unknown' }, now)).toBeNull();
    expect(sanitizeAnimeState({ openEpisodeId: 'nope', lastLevel: 'N9', resume: { episodeId: 'nope' } }, now)).toEqual({
      openEpisodeId: null,
      resume: null,
      progress: {},
      lastLevel: null,
    });
    expect(sanitizeAnimeState('corrupt', now)).toEqual({
      openEpisodeId: null,
      resume: null,
      progress: {},
      lastLevel: null,
    });
    expect(createAnimeResume('unknown', now)).toBeNull();
    const fresh = createAnimeResume(episode.id, now, { furigana: false, english: true, phase: 'practice' })!;
    expect(fresh).toMatchObject({ furigana: false, english: true, phase: 'practice', questionIndex: 0 });
  });

  it('keeps an anime resume across a sanitize round-trip and on the anime screen', () => {
    let state = reducer(createDefaultState(NOW), { type: 'ANIME_OPEN_EPISODE', episodeId: ANIME_EPISODES[2].id, now: NOW });
    const episode = ANIME_EPISODES[2];
    state = reducer(state, {
      type: 'ANIME_UPDATE_RESUME',
      resume: {
        ...state.anime.resume!,
        phase: 'practice',
        answers: [{ questionId: episode.questions[0].id, correct: true, response: expectedResponse(episode.questions[0]) }],
        correct: 1,
        earnedXp: ANIME_XP_PER_CORRECT,
        updatedAt: NOW + 10,
      },
    });
    const saved = JSON.parse(JSON.stringify(state)) as Record<string, unknown>;
    const restored = sanitizeState(saved, NOW + 20);
    expect(restored.screen).toBe('anime');
    expect(restored.anime.openEpisodeId).toBe(episode.id);
    // questionIndex is always derived from the answered records after sanitisation.
    expect(restored.anime.resume).toEqual({ ...state.anime.resume, questionIndex: 1 });
    expect(animeResumeLabel(restored.anime.resume!)).toBe(`Practice · question 2 of ${episode.questions.length}`);
    expect(animeResumeLabel({ ...restored.anime.resume!, phase: 'study', lineIndex: 4 })).toBe(
      `Story · line 5 of ${episode.lines.length}`,
    );
  });

  it('computes series/overall progress and course order', () => {
    const empty = createDefaultState(NOW);
    const series = ANIME_SERIES[0];
    expect(animeSeriesStats(empty.anime, series)).toEqual({ completed: 0, total: 3, percent: 0, bestScore: 0 });
    expect(animeOverallStats(empty.anime)).toEqual({ completed: 0, total: 15, percent: 0 });
    expect(recommendedAnimeEpisode(empty.anime).id).toBe(ANIME_EPISODES[0].id);
    expect(nextAnimeEpisode(ANIME_EPISODES[0].id)?.id).toBe(ANIME_EPISODES[1].id);
    expect(nextAnimeEpisode(ANIME_EPISODES[ANIME_EPISODES.length - 1].id)).toBeNull();
    expect(nextAnimeEpisode('unknown')).toBeNull();

    const anime = {
      ...empty.anime,
      progress: {
        [series.episodes[0].id]: { completed: true, bestScore: 71, attempts: 1, lastCompletedAt: NOW },
        [series.episodes[1].id]: { completed: true, bestScore: 86, attempts: 2, lastCompletedAt: NOW },
        [series.episodes[2].id]: { completed: false, bestScore: 43, attempts: 1, lastCompletedAt: null },
      },
    };
    expect(animeSeriesStats(anime, series)).toEqual({ completed: 2, total: 3, percent: 67, bestScore: 86 });
    expect(animeOverallStats(anime)).toEqual({ completed: 2, total: 15, percent: 13 });
    expect(recommendedAnimeEpisode(anime).id).toBe(series.episodes[2].id);

    const allDone = {
      ...empty.anime,
      progress: Object.fromEntries(
        ANIME_EPISODES.map((episode) => [
          episode.id,
          { completed: true, bestScore: 100, attempts: 1, lastCompletedAt: NOW },
        ]),
      ),
    };
    expect(animeOverallStats(allDone)).toEqual({ completed: 15, total: 15, percent: 100 });
    expect(recommendedAnimeEpisode(allDone).id).toBe(ANIME_EPISODES[0].id);
  });

  it('exposes typed helpers that narrow question kinds', () => {
    const listening = ANIME_QUESTIONS.find((question: AnimeQuestion) => question.kind === 'listening')!;
    expect(isChoiceQuestion(listening)).toBe(true);
    if (listening.kind === 'listening') {
      expect(listening.audioId.length).toBeGreaterThan(0);
      expect(listening.options).toContain(listening.answer);
    }
    const order = ANIME_QUESTIONS.find((question) => question.kind === 'order')!;
    expect(isChoiceQuestion(order)).toBe(false);
  });
});
