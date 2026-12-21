import { N1_SERIES } from './n1';
import { N2_SERIES } from './n2';
import { N3_SERIES } from './n3';
import { N4_SERIES } from './n4';
import { N5_SERIES } from './n5';
import type {
  AnimeAudioSource,
  AnimeCharacter,
  AnimeEpisode,
  AnimeGrammarItem,
  AnimeLevelId,
  AnimeLevelMeta,
  AnimeLine,
  AnimeQuestion,
  AnimeSeries,
  AnimeSrsItem,
  AnimeVocabItem,
} from './types';

export * from './types';

/** Built-in original mini-series, ordered N5 → N1. */
export const ANIME_SERIES: AnimeSeries[] = [N5_SERIES, N4_SERIES, N3_SERIES, N2_SERIES, N1_SERIES];

export const ANIME_LEVEL_IDS: readonly AnimeLevelId[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export const ANIME_LEVELS: AnimeLevelMeta[] = [
  {
    id: 'N5',
    order: 1,
    genre: 'School slice-of-life',
    jp: 'ひだまり坂の留学生',
    palette: 'sakura',
    blurb: 'Short, gentle exchanges in the present tense — first-day nerves, lunch, and a Sunday picnic under the blossoms.',
  },
  {
    id: 'N4',
    order: 2,
    genre: 'Festival mystery',
    jp: '灯籠祭りの謎',
    palette: 'matsuri',
    blurb: 'A small-town lantern festival, a missing lantern, and a trail of clues that leads to a quiet act of kindness.',
  },
  {
    id: 'N3',
    order: 3,
    genre: 'Time-loop comedy',
    jp: '三時十五分のループ',
    palette: 'loop',
    blurb: 'Every afternoon the classroom clock strikes 3:15 again — unless someone stays behind long enough to face what she has been avoiding.',
  },
  {
    id: 'N2',
    order: 4,
    genre: 'Suspense drama',
    jp: '霧の駅',
    palette: 'fog',
    blurb: 'A newly appointed stationmaster, a train that is not on the timetable, and a record that someone would rather erase.',
  },
  {
    id: 'N1',
    order: 5,
    genre: 'Literary psychological drama',
    jp: '紙の月',
    palette: 'ink',
    blurb: 'A translator in a seaside sanatorium, a visitor who may be a character from her own manuscript, and a moon made of paper.',
  },
];

export const ANIME_SERIES_BY_ID: Record<string, AnimeSeries> = Object.fromEntries(
  ANIME_SERIES.map((series) => [series.id, series]),
);

export const ANIME_SERIES_BY_LEVEL: Record<AnimeLevelId, AnimeSeries> = {
  N5: N5_SERIES,
  N4: N4_SERIES,
  N3: N3_SERIES,
  N2: N2_SERIES,
  N1: N1_SERIES,
};

export const ANIME_EPISODES: AnimeEpisode[] = ANIME_SERIES.flatMap((series) => series.episodes);

export const ANIME_EPISODE_BY_ID: Record<string, AnimeEpisode> = Object.fromEntries(
  ANIME_EPISODES.map((episode) => [episode.id, episode]),
);

export const ANIME_VOCAB: AnimeVocabItem[] = ANIME_SERIES.flatMap((series) => series.vocab);

export const ANIME_GRAMMAR: AnimeGrammarItem[] = ANIME_SERIES.flatMap((series) => series.grammar);

export const ANIME_SRS_ITEMS: AnimeSrsItem[] = [...ANIME_VOCAB, ...ANIME_GRAMMAR];

export const ANIME_SRS_ITEM_BY_ID: Record<string, AnimeSrsItem> = Object.fromEntries(
  ANIME_SRS_ITEMS.map((item) => [item.id, item]),
);

export const ANIME_LINES: AnimeLine[] = ANIME_EPISODES.flatMap((episode) => episode.lines);

export const ANIME_LINE_BY_ID: Record<string, AnimeLine> = Object.fromEntries(
  ANIME_LINES.map((line) => [line.id, line]),
);

export const ANIME_QUESTIONS: AnimeQuestion[] = ANIME_EPISODES.flatMap((episode) => episode.questions);

export const ANIME_QUESTION_BY_ID: Record<string, AnimeQuestion> = Object.fromEntries(
  ANIME_QUESTIONS.map((question) => [question.id, question]),
);

/** One audio clip per dialogue line, spoken from the kana reading at the series' rate. */
export const ANIME_AUDIO_SOURCES: AnimeAudioSource[] = ANIME_SERIES.flatMap((series) =>
  series.episodes.flatMap((episode) =>
    episode.lines.map((line) => ({ id: line.audioId, text: line.kana, rate: series.audioRate })),
  ),
);

/** Episode ids in course order (N5 → N1, episode 1 → 3). */
export const ANIME_EPISODE_ORDER: string[] = ANIME_EPISODES.map((episode) => episode.id);

export const ANIME_EPISODE_INDEX: Record<string, number> = Object.fromEntries(
  ANIME_EPISODE_ORDER.map((id, index) => [id, index]),
);

export function getAnimeSeries(id: string): AnimeSeries | undefined {
  return ANIME_SERIES_BY_ID[id];
}

export function getAnimeEpisode(id: string): AnimeEpisode | undefined {
  return ANIME_EPISODE_BY_ID[id];
}

export function getAnimeLine(id: string): AnimeLine | undefined {
  return ANIME_LINE_BY_ID[id];
}

export function animeSeriesForEpisode(episodeId: string): AnimeSeries | undefined {
  const episode = ANIME_EPISODE_BY_ID[episodeId];
  return episode ? ANIME_SERIES_BY_ID[episode.seriesId] : undefined;
}

export function animeCharacter(series: AnimeSeries, characterId: string): AnimeCharacter | undefined {
  return series.characters.find((character) => character.id === characterId);
}

export function animeEpisodeLabel(episodeId: string): string {
  const episode = ANIME_EPISODE_BY_ID[episodeId];
  if (!episode) return episodeId;
  return `${episode.level} · Episode ${episode.number}「${episode.title}」`;
}
