import { useRef, useState, type KeyboardEvent } from 'react';
import { AnimeScene } from '../components/AnimeScene';
import { Icon } from '../components/Icon';
import { SubtitleDecksPanel } from '../components/SubtitleDecksPanel';
import {
  ANIME_EPISODE_BY_ID,
  ANIME_LEVELS,
  ANIME_SERIES_BY_LEVEL,
  animeSeriesForEpisode,
  type AnimeLevelId,
} from '../data/anime';
import {
  animeOverallStats,
  animeResumeLabel,
  animeSeriesStats,
  recommendedAnimeEpisode,
} from '../game/anime';
import { useApp } from '../store/AppContext';

type AnimeLabTab = 'series' | 'decks';

const MODE_TABS: { id: AnimeLabTab; label: string; sub: string; icon: 'anime' | 'subtitles' }[] = [
  { id: 'series', label: 'Original series', sub: '5 series · 15 episodes', icon: 'anime' },
  { id: 'decks', label: 'My Subtitle Decks', sub: 'Imported locally · IndexedDB', icon: 'subtitles' },
];

export function AnimeLabPage() {
  const { state, dispatch } = useApp();
  const [tab, setTab] = useState<AnimeLabTab>('series');
  const modeRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const recommended = recommendedAnimeEpisode(state.anime);
  const stored = state.anime.lastLevel;
  const level: AnimeLevelId = stored ?? recommended.level;
  const series = ANIME_SERIES_BY_LEVEL[level];
  const meta = ANIME_LEVELS.find((entry) => entry.id === level) ?? ANIME_LEVELS[0];
  const stats = animeSeriesStats(state.anime, series);
  const overall = animeOverallStats(state.anime);

  const resume = state.anime.resume;
  const resumeEpisode = resume ? ANIME_EPISODE_BY_ID[resume.episodeId] : null;
  const resumeSeries = resumeEpisode ? animeSeriesForEpisode(resumeEpisode.id) : undefined;

  const openEpisode = (episodeId: string) => {
    dispatch({ type: 'ANIME_OPEN_EPISODE', episodeId, now: Date.now() });
  };

  const resumeSaved = () => {
    if (!resume) return;
    openEpisode(resume.episodeId);
  };

  const restartSaved = () => {
    if (!resume) return;
    const episodeId = resume.episodeId;
    dispatch({ type: 'ANIME_DISCARD_RESUME' });
    openEpisode(episodeId);
  };

  const discardSaved = () => {
    dispatch({ type: 'ANIME_DISCARD_RESUME' });
  };

  const selectLevel = (next: AnimeLevelId) => {
    dispatch({ type: 'SET_ANIME_LEVEL', level: next });
  };

  const onModeKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % MODE_TABS.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + MODE_TABS.length) % MODE_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = MODE_TABS.length - 1;
    else return;
    event.preventDefault();
    const next = MODE_TABS[nextIndex].id;
    setTab(next);
    modeRefs.current[next]?.focus();
  };

  const onLevelKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % ANIME_LEVELS.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + ANIME_LEVELS.length) % ANIME_LEVELS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = ANIME_LEVELS.length - 1;
    else return;
    event.preventDefault();
    const next = ANIME_LEVELS[nextIndex].id;
    selectLevel(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div className="page page--anime">
      <header className="page-head">
        <div>
          <p className="eyebrow">ANIME LAB · アニメっぽいレッスン</p>
          <h1 className="page-title">Anime-style lessons &amp; local subtitles</h1>
          <p className="page-sub">
            Five original mini-series, one per JLPT level from N5 to N1 — each with three short episodes, original
            characters, bundled model audio and audio-first practice. Or import your own subtitle files to build local
            drills that never leave this browser. Finished episodes feed their words and grammar straight into Smart
            Review.
          </p>
        </div>
        <div className="anime-foundation">
          <p className="anime-foundation__text">
            <strong>{overall.completed}</strong> of {overall.total} episodes complete · {overall.percent}% of the Anime
            Lab. Levels are inspired by JLPT difficulty and stay separate from the Foundations path.
          </p>
          <span className="anime-foundation__bar" aria-hidden="true">
            <span className="anime-foundation__fill" style={{ width: `${overall.percent}%` }} />
          </span>
        </div>
      </header>

      <div className="anime-modes" role="tablist" aria-label="Anime Lab sections">
        {MODE_TABS.map((entry, index) => {
          const selected = tab === entry.id;
          return (
            <button
              key={entry.id}
              ref={(element) => {
                modeRefs.current[entry.id] = element;
              }}
              id={`anime-mode-${entry.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`anime-mode-panel-${entry.id}`}
              tabIndex={selected ? 0 : -1}
              className={`anime-mode ${selected ? 'is-active' : ''}`}
              data-anime-mode={entry.id}
              onClick={() => setTab(entry.id)}
              onKeyDown={(event) => onModeKeyDown(event, index)}
            >
              <span className="anime-mode__icon" aria-hidden="true">
                <Icon name={entry.icon} size={20} />
              </span>
              <span className="anime-mode__text">
                <span className="anime-mode__label">{entry.label}</span>
                <span className="anime-mode__sub">{entry.sub}</span>
              </span>
            </button>
          );
        })}
      </div>

      {tab === 'series' && (
        <div id="anime-mode-panel-series" role="tabpanel" aria-labelledby="anime-mode-series">
          {resume && resumeEpisode && resumeSeries && (
            <section className="anime-resume" aria-labelledby="anime-resume-title" data-anime-resume>
              <span className="anime-resume__icon" aria-hidden="true">
                <Icon name="play" size={20} />
              </span>
              <div className="anime-resume__body">
                <p className="eyebrow">PICK UP YOUR EPISODE · つづきから</p>
                <h2 id="anime-resume-title" className="anime-resume__title">
                  {resumeEpisode.title} <span className="anime-resume__en">{resumeEpisode.titleEn}</span>
                </h2>
                <p className="anime-resume__meta">
                  {resumeEpisode.level} · {resumeSeries.title} · {animeResumeLabel(resume)} ·{' '}
                  {resume.phase === 'study'
                    ? 'story study in progress'
                    : `${resume.answers.length} of ${resumeEpisode.questions.length} questions answered`}
                </p>
                <div className="anime-resume__actions">
                  <button type="button" className="btn btn--primary" data-anime-resume-btn onClick={resumeSaved}>
                    <Icon name="play" size={16} /> Resume episode
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm" data-anime-restart-btn onClick={restartSaved}>
                    <Icon name="reset" size={15} /> Restart episode
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm" data-anime-discard-btn onClick={discardSaved}>
                    <Icon name="close" size={15} /> Discard
                  </button>
                </div>
              </div>
            </section>
          )}

          <div className="anime-tabs" role="tablist" aria-label="Anime Lab levels">
            {ANIME_LEVELS.map((entry, index) => {
              const entrySeries = ANIME_SERIES_BY_LEVEL[entry.id];
              const entryStats = animeSeriesStats(state.anime, entrySeries);
              const selected = entry.id === level;
              return (
                <button
                  key={entry.id}
                  ref={(element) => {
                    tabRefs.current[entry.id] = element;
                  }}
                  id={`anime-tab-${entry.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`anime-panel-${entry.id}`}
                  tabIndex={selected ? 0 : -1}
                  className={`anime-tab anime-tab--${entry.palette} ${selected ? 'is-active' : ''}`}
                  data-anime-level-tab={entry.id}
                  onClick={() => selectLevel(entry.id)}
                  onKeyDown={(event) => onLevelKeyDown(event, index)}
                >
                  <span className="anime-tab__top">
                    <span className="anime-tab__id">{entry.id}</span>
                    {recommended.level === entry.id && <span className="anime-tab__rec">Up next</span>}
                  </span>
                  <span className="anime-tab__title" lang="ja">
                    {entrySeries.title}
                  </span>
                  <span className="anime-tab__genre">{entry.genre}</span>
                  <span className="anime-tab__bar" aria-hidden="true">
                    <span className="anime-tab__fill" style={{ width: `${entryStats.percent}%` }} />
                  </span>
                  <span className="anime-tab__pct">
                    {entryStats.completed}/{entryStats.total} episodes
                    {entryStats.completed > 0 ? ` · best ${entryStats.bestScore}%` : ''}
                  </span>
                </button>
              );
            })}
          </div>

          <section
            key={series.id}
            id={`anime-panel-${series.id}`}
            role="tabpanel"
            aria-labelledby={`anime-tab-${series.id}`}
            className={`anime-series anime-series--${series.palette}`}
          >
            <div className="anime-series__banner">
              <AnimeScene palette={series.palette} className="anime-series__art" />
              <div className="anime-series__intro">
                <p className="eyebrow">
                  Level {meta.order} of 5 · {series.level} · {series.genre}
                </p>
                <h2 className="anime-series__title">
                  {series.title} <span className="anime-series__kana" lang="ja">{series.titleKana}</span>
                </h2>
                <p className="anime-series__en">{series.titleEn}</p>
                <p className="anime-series__tagline">{series.tagline}</p>
                <p className="anime-series__synopsis">{series.synopsis}</p>
                <ul className="anime-cast" aria-label={`Characters in ${series.titleEn}`}>
                  {series.characters.map((character) => (
                    <li key={character.id} className="anime-cast__item">
                      <span className="anime-cast__dot" style={{ background: character.color }} aria-hidden="true" />
                      <span className="anime-cast__text">
                        <span className="anime-cast__name">
                          {character.name} <span lang="ja">{character.kana}</span>
                        </span>
                        <span className="anime-cast__role">{character.role}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="anime-series__side">
                <p className="anime-series__side-pct">
                  <span>{stats.percent}%</span> of {series.level}
                </p>
                <span className="anime-series__side-bar" aria-hidden="true">
                  <span className="anime-series__side-fill" style={{ width: `${stats.percent}%` }} />
                </span>
                <p className="anime-series__side-meta">
                  {stats.completed} of {stats.total} episodes complete
                  {stats.completed > 0 ? ` · best score ${stats.bestScore}%` : ''}
                </p>
                <ul className="anime-series__side-facts">
                  <li>
                    <Icon name="book" size={14} /> {series.episodes.reduce((sum, episode) => sum + episode.lines.length, 0)} dialogue lines with bundled audio
                  </li>
                  <li>
                    <Icon name="star" size={14} /> {series.vocab.length} words · {series.grammar.length} grammar patterns
                  </li>
                  <li>
                    <Icon name="keyboard" size={14} /> {series.episodes.reduce((sum, episode) => sum + episode.questions.length, 0)} practice questions
                  </li>
                  <li>
                    <Icon name="levels" size={14} /> {meta.blurb}
                  </li>
                </ul>
              </div>
            </div>

            <div className="anime-episodes">
              {series.episodes.map((episode) => {
                const progress = state.anime.progress[episode.id];
                const done = progress?.completed === true;
                const isResume = resume?.episodeId === episode.id;
                const status = isResume ? 'In progress' : done ? 'Completed' : 'Not started';
                return (
                  <article
                    key={episode.id}
                    className={`anime-episode ${done ? 'is-done' : ''} ${isResume ? 'is-progress' : ''}`}
                    data-anime-episode={episode.id}
                    aria-labelledby={`anime-episode-title-${episode.id}`}
                  >
                    <header className="anime-episode__head">
                      <span className="anime-episode__num" aria-hidden="true">
                        {String(episode.number).padStart(2, '0')}
                      </span>
                      <div className="anime-episode__titles">
                        <p className="eyebrow">Episode {episode.number} of {series.episodes.length}</p>
                        <h3 id={`anime-episode-title-${episode.id}`} className="anime-episode__title">
                          {episode.title} <span className="anime-episode__kana" lang="ja">{episode.titleKana}</span>
                        </h3>
                        <p className="anime-episode__en">{episode.titleEn}</p>
                      </div>
                      <span className={`anime-episode__status is-${isResume ? 'progress' : done ? 'done' : 'new'}`}>
                        {status}
                      </span>
                    </header>
                    <p className="anime-episode__synopsis">{episode.synopsis}</p>
                    <p className="anime-episode__scene">
                      <Icon name="anime" size={13} /> {episode.sceneLabel}
                    </p>
                    <ul className="anime-episode__meta">
                      <li>
                        <Icon name="book" size={13} /> {episode.lines.length} lines
                      </li>
                      <li>
                        <Icon name="keyboard" size={13} /> {episode.questions.length} questions
                      </li>
                      <li>
                        <Icon name="star" size={13} /> {episode.vocab.length} words · {episode.grammar.length} grammar
                      </li>
                      <li>
                        <Icon name="clock" size={13} /> {episode.minutes} min
                      </li>
                      <li>
                        <Icon name="bolt" size={13} /> +{episode.xpBonus} XP first time
                      </li>
                    </ul>
                    {done && progress && (
                      <p className="anime-episode__best">
                        <Icon name="target" size={14} /> Best score {progress.bestScore}% · {progress.attempts} attempt
                        {progress.attempts === 1 ? '' : 's'}
                      </p>
                    )}
                    <button
                      type="button"
                      className={`btn ${done && !isResume ? 'btn--secondary' : 'btn--primary'} anime-episode__btn`}
                      data-anime-open-episode={episode.id}
                      onClick={() => openEpisode(episode.id)}
                    >
                      <Icon name={isResume ? 'play' : done ? 'review' : 'play'} size={16} />{' '}
                      {isResume ? 'Continue episode' : done ? 'Review episode' : 'Start episode'}
                    </button>
                  </article>
                );
              })}
            </div>

            <section className="anime-notes" aria-label="About the Anime Lab">
              <p className="anime-note">
                <Icon name="info" size={15} />
                <span>
                  <strong>100% original stories.</strong> Every series, character, line of dialogue, scene and illustration
                  here was written for Nihongo Quest as an anime-style lesson. Nothing is adapted from, affiliated with or
                  endorsed by any actual anime, manga, game or publisher.
                </span>
              </p>
              <p className="anime-note">
                <Icon name="volume" size={15} />
                <span>
                  Dialogue audio is synthesized in Japanese with the macOS <code>say</code> voice at each level’s pace and
                  bundled with the app, so lines play offline; questions marked “audio only” are meant to be answered by
                  ear. The importer in “My Subtitle Decks” is for files you have the right to use locally.
                </span>
              </p>
            </section>
          </section>
        </div>
      )}

      {tab === 'decks' && (
        <div id="anime-mode-panel-decks" role="tabpanel" aria-labelledby="anime-mode-decks">
          <SubtitleDecksPanel />
        </div>
      )}
    </div>
  );
}
