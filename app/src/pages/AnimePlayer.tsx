import { useEffect, useMemo, useState } from 'react';
import { AnimeScene } from '../components/AnimeScene';
import { Furigana } from '../components/Furigana';
import { Icon } from '../components/Icon';
import { ProgressRing } from '../components/ProgressRing';
import {
  ANIME_EPISODE_BY_ID,
  animeCharacter,
  animeSeriesForEpisode,
  type AnimeEpisode,
  type AnimeLine,
  type AnimeQuestion,
  type AnimeSeries,
} from '../data/anime';
import {
  ANIME_XP_PER_CORRECT,
  animeCompletionSrs,
  animeEpisodeXp,
  animeScorePercent,
  displayOptions,
  expectedResponse,
  isChoiceQuestion,
  isCorrectResponse,
  nextAnimeEpisode,
  orderBank,
  type AnimeAnswerRecord,
  type AnimeResumeState,
} from '../game/anime';
import { useJapaneseSpeech } from '../game/useJapaneseSpeech';
import { useApp } from '../store/AppContext';

export interface AnimeResult {
  episodeId: string;
  correct: number;
  total: number;
  score: number;
  xp: number;
  firstCompletion: boolean;
  answers: AnimeAnswerRecord[];
}

interface AnimePlayerProps {
  episodeId: string;
  onComplete: (result: AnimeResult) => void;
  onExit: () => void;
}

function describeAudioFailure(reason: string | undefined): string {
  if (reason === 'no-voice') {
    return 'No Japanese voice is available in this browser for this line. Check your system’s Japanese voice settings and try again.';
  }
  if (reason === 'blocked') return 'Your browser blocked the audio. Tap the play button again to hear it.';
  return 'Audio couldn’t be played. Please try again.';
}

function questionHeading(question: AnimeQuestion): string {
  switch (question.kind) {
    case 'listening':
      return question.transcript;
    case 'translation':
      return question.prompt;
    case 'fill':
      return question.sentence;
    case 'order':
      return question.translation;
    case 'shadow':
      return question.jp;
    case 'recall':
      return question.context ?? question.instruction;
  }
}

function speakerFor(series: AnimeSeries, line: AnimeLine) {
  return animeCharacter(series, line.speakerId) ?? series.characters[0];
}

/** Full-screen anime episode player: story study first, then audio-first practice. */
export function AnimePlayer({ episodeId, onComplete, onExit }: AnimePlayerProps) {
  const { state } = useApp();
  const episode = ANIME_EPISODE_BY_ID[episodeId];
  const resume = state.anime.resume;
  if (!episode || !resume || resume.episodeId !== episode.id) return null;
  return <AnimeSession key={episode.id} episode={episode} resume={resume} onComplete={onComplete} onExit={onExit} />;
}

interface AnimeSessionProps {
  episode: AnimeEpisode;
  resume: AnimeResumeState;
  onComplete: (result: AnimeResult) => void;
  onExit: () => void;
}

function AnimeSession({ episode, resume, onComplete, onExit }: AnimeSessionProps) {
  const { state, dispatch } = useApp();
  const speech = useJapaneseSpeech();
  const { cancel } = speech;
  const series = animeSeriesForEpisode(episode.id) as AnimeSeries;
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [feedbackFor, setFeedbackFor] = useState<number | null>(null);
  const [tiles, setTiles] = useState<string[]>([]);

  useEffect(() => () => cancel(), [cancel]);

  const totalQuestions = episode.questions.length;
  const totalLines = episode.lines.length;
  const lineIndex = Math.min(Math.max(0, resume.lineIndex), totalLines - 1);
  const line = episode.lines[lineIndex];
  const speaker = speakerFor(series, line);
  const answered = resume.answers.length;

  const update = (patch: Partial<AnimeResumeState>) => {
    dispatch({ type: 'ANIME_UPDATE_RESUME', resume: { ...resume, ...patch, updatedAt: Date.now() } });
  };

  const handleExit = () => {
    cancel();
    dispatch({ type: 'ANIME_CLOSE_EPISODE' });
    onExit();
  };

  /* ---------------- study phase ---------------- */

  const selectLine = (index: number) => {
    if (index === lineIndex) return;
    update({ lineIndex: Math.min(totalLines - 1, Math.max(0, index)) });
  };

  const playLine = (index: number) => {
    const target = episode.lines[index];
    if (!target) return;
    setAudioNotice(null);
    setPlayingIndex(null);
    if (index !== lineIndex) selectLine(index);
    void speech.speak({ text: target.kana, audioId: target.audioId }).then((result) => {
      if (!result.ok) setAudioNotice(describeAudioFailure(result.reason));
    });
  };

  const replayAll = () => {
    setAudioNotice(null);
    cancel();
    const cues = episode.lines.map((entry) => ({ text: entry.kana, audioId: entry.audioId }));
    void speech.speakSequence(cues, {
      rate: Math.max(0.7, Math.min(1.05, 0.82 + (150 - series.audioRate) / 400)),
      onCue: (index) => setPlayingIndex(index),
      onDone: () => setPlayingIndex(null),
      onFailure: (reason) => {
        setPlayingIndex(null);
        setAudioNotice(describeAudioFailure(reason));
      },
    });
  };

  const startPractice = () => {
    cancel();
    setPlayingIndex(null);
    setAudioNotice(null);
    setFeedbackFor(null);
    setTiles([]);
    update({ phase: 'practice', questionIndex: resume.answers.length });
  };

  /* ---------------- practice phase ---------------- */

  const finish = () => {
    const answers = resume.answers;
    const correct = answers.filter((answer) => answer.correct).length;
    const score = animeScorePercent(correct, totalQuestions);
    const firstCompletion = state.anime.progress[episode.id]?.completed !== true;
    const xp = animeEpisodeXp(episode, correct, firstCompletion);
    const srs = animeCompletionSrs(episode, answers);
    cancel();
    dispatch({
      type: 'ANIME_COMPLETE_EPISODE',
      episodeId: episode.id,
      score,
      xp,
      srs,
      now: Date.now(),
    });
    onComplete({ episodeId: episode.id, correct, total: totalQuestions, score, xp, firstCompletion, answers });
  };

  const submitAnswer = (response: string) => {
    if (feedbackFor !== null) return;
    if (resume.answers.length >= totalQuestions) return;
    const question = episode.questions[resume.answers.length];
    const correct = isCorrectResponse(question, response);
    const record: AnimeAnswerRecord = { questionId: question.id, correct, response };
    const answers = [...resume.answers, record];
    const correctCount = resume.correct + (correct ? 1 : 0);
    const wrongCount = resume.wrong + (correct ? 0 : 1);
    setFeedbackFor(resume.answers.length);
    dispatch({
      type: 'ANIME_UPDATE_RESUME',
      resume: {
        ...resume,
        phase: 'practice',
        answers,
        correct: correctCount,
        wrong: wrongCount,
        questionIndex: answers.length,
        earnedXp: correctCount * ANIME_XP_PER_CORRECT,
        updatedAt: Date.now(),
      },
    });
  };

  const goNext = () => {
    if (feedbackFor !== null && feedbackFor + 1 >= totalQuestions) {
      finish();
      return;
    }
    setFeedbackFor(null);
    setTiles([]);
    setAudioNotice(null);
  };

  const playQuestionAudio = (audioId: string, text: string) => {
    setAudioNotice(null);
    void speech.speak({ text, audioId }).then((result) => {
      if (!result.ok) setAudioNotice(describeAudioFailure(result.reason));
    });
  };

  /* ---------------- progress header ---------------- */

  const inStudy = resume.phase === 'study';
  const progressValue = inStudy ? lineIndex + 1 : answered;
  const progressMax = inStudy ? totalLines : totalQuestions;
  const progressPct = progressMax > 0 ? (progressValue / progressMax) * 100 : 0;
  const stepLabel = inStudy
    ? `Story · line ${lineIndex + 1} of ${totalLines}`
    : `Practice · ${Math.min(totalQuestions, Math.max(answered, feedbackFor !== null ? feedbackFor + 1 : answered + 1))} of ${totalQuestions}`;

  const lastFeedback =
    feedbackFor !== null && resume.answers[feedbackFor] && episode.questions[feedbackFor]
      ? { question: episode.questions[feedbackFor], record: resume.answers[feedbackFor], index: feedbackFor }
      : null;
  const allAnswered = answered >= totalQuestions;
  const currentQuestion = !lastFeedback && !allAnswered ? episode.questions[answered] : null;

  return (
    <div className={`anime-player anime-player--${series.palette}`}>
      <header className="anime-player__bar">
        <button type="button" className="btn btn--ghost btn--sm anime-player__exit" onClick={handleExit}>
          <Icon name="arrowLeft" size={16} /> Exit to Anime Lab
        </button>
        <div className="anime-player__heading">
          <p className="eyebrow">
            {series.level} · {series.genre}
          </p>
          <h1 className="anime-player__title">
            {episode.title} <span lang="ja">{episode.titleKana}</span>
          </h1>
        </div>
        <span className="pill pill--soft anime-player__step">{stepLabel}</span>
      </header>
      <div
        className="progress-track anime-player__progress"
        role="progressbar"
        aria-label={inStudy ? 'Story progress' : 'Practice progress'}
        aria-valuemin={0}
        aria-valuemax={progressMax}
        aria-valuenow={progressValue}
      >
        <span className="progress-track__fill" style={{ width: `${progressPct}%` }} />
      </div>

      {inStudy ? (
        <div className="anime-study">
          <section className="anime-stage" aria-labelledby="anime-episode-title">
            <AnimeScene palette={series.palette} className="anime-stage__art" />
            <div className="anime-stage__overlay">
              <p className="eyebrow anime-stage__eyebrow">
                {series.title} · Episode {episode.number} of {series.episodes.length}
              </p>
              <h2 id="anime-episode-title" className="anime-stage__title">
                {episode.title} <span className="anime-stage__en">{episode.titleEn}</span>
              </h2>
              <p className="anime-stage__scene">{episode.sceneLabel}</p>
              <p className="anime-stage__synopsis">{episode.synopsis}</p>
            </div>
          </section>

          <div className="anime-toolbar" role="toolbar" aria-label="Story reading controls">
            <button
              type="button"
              className={`btn btn--sm ${resume.furigana ? 'btn--secondary' : 'btn--ghost'}`}
              aria-pressed={resume.furigana}
              data-anime-toggle-furigana
              onClick={() => update({ furigana: !resume.furigana })}
            >
              <Icon name={resume.furigana ? 'eye' : 'eyeOff'} size={15} /> Furigana {resume.furigana ? 'on' : 'off'}
            </button>
            <button
              type="button"
              className={`btn btn--sm ${resume.english ? 'btn--secondary' : 'btn--ghost'}`}
              aria-pressed={resume.english}
              data-anime-toggle-english
              onClick={() => update({ english: !resume.english })}
            >
              <Icon name={resume.english ? 'eye' : 'eyeOff'} size={15} /> English {resume.english ? 'on' : 'off'}
            </button>
            <button type="button" className="btn btn--secondary btn--sm" data-anime-replay-all onClick={replayAll}>
              <Icon name="volume" size={15} /> Replay all
            </button>
          </div>

          {audioNotice && (
            <p className="anime-audio-notice" role="status" data-anime-audio-notice>
              <Icon name="info" size={15} /> {audioNotice}
            </p>
          )}

          <ul className="anime-cast" aria-label="Characters in this series">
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

          <article className="anime-focus" aria-labelledby="anime-focus-title">
            <header className="anime-focus__head">
              <span className="anime-speaker" style={{ background: speaker.color }}>
                {speaker.name}
              </span>
              <span className="anime-focus__who">
                <span lang="ja">{speaker.kana}</span> · {speaker.role}
              </span>
              <span className="anime-focus__count" id="anime-focus-title">
                Line {lineIndex + 1} / {totalLines}
              </span>
            </header>
            <p className="anime-focus__jp" lang="ja" data-anime-focus-jp>
              <Furigana segments={line.segments} show={resume.furigana} />
            </p>
            {resume.english && (
              <p className="anime-focus__en" data-anime-focus-en>
                {line.en}
              </p>
            )}
            <div className="anime-focus__actions">
              <button
                type="button"
                className="btn btn--primary"
                data-anime-play-line
                onClick={() => playLine(lineIndex)}
              >
                <Icon name="volume" size={16} /> Play line
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                disabled={lineIndex === 0}
                data-anime-prev-line
                onClick={() => selectLine(lineIndex - 1)}
              >
                <Icon name="arrowLeft" size={15} /> Back
              </button>
              {lineIndex < totalLines - 1 ? (
                <button
                  type="button"
                  className="btn btn--secondary"
                  data-anime-next-line
                  onClick={() => selectLine(lineIndex + 1)}
                >
                  Next line <Icon name="arrowRight" size={16} />
                </button>
              ) : (
                <button type="button" className="btn btn--secondary" data-anime-start-practice onClick={startPractice}>
                  Start practice <Icon name="arrowRight" size={16} />
                </button>
              )}
            </div>
          </article>

          <details className="anime-script" open>
            <summary className="anime-script__summary">
              Full script · {totalLines} lines <span className="anime-script__hint">Tap a line to focus it</span>
            </summary>
            <ol className="anime-script__list">
              {episode.lines.map((entry, index) => {
                const who = speakerFor(series, entry);
                const current = index === lineIndex;
                const playing = index === playingIndex;
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className={`anime-script__row ${current ? 'is-current' : ''} ${playing ? 'is-playing' : ''}`}
                      aria-current={current ? 'true' : undefined}
                      data-anime-line-index={index}
                      onClick={() => selectLine(index)}
                    >
                      <span className="anime-script__num" aria-hidden="true">
                        {playing ? <Icon name="volume" size={13} /> : index + 1}
                      </span>
                      <span className="anime-script__speaker" style={{ color: who.color }}>
                        {who.name}
                      </span>
                      <span className="anime-script__text">
                        <span className="anime-script__jp" lang="ja">
                          <Furigana segments={entry.segments} show={resume.furigana} />
                        </span>
                        {resume.english && <span className="anime-script__en">{entry.en}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </details>

          {resume.phase === 'study' && (
            <div className="anime-study__footer">
              <p className="anime-study__note">
                Reading first? {totalLines} lines, then {totalQuestions} practice questions with audio-first listening.
              </p>
              <button type="button" className="btn btn--primary btn--lg" data-anime-start-practice-footer onClick={startPractice}>
                <Icon name="play" size={17} /> Start practice
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="anime-practice">
          {lastFeedback ? (
            <FeedbackCard
              series={series}
              index={lastFeedback.index}
              total={totalQuestions}
              question={lastFeedback.question}
              record={lastFeedback.record}
              onNext={goNext}
              isLast={lastFeedback.index + 1 >= totalQuestions}
            />
          ) : currentQuestion ? (
            <section className="anime-question" aria-labelledby="anime-question-instruction">
              <header className="anime-question__head">
                <p className="eyebrow">
                  {currentQuestion.eyebrow} · Question {answered + 1} of {totalQuestions}
                </p>
                <h2 id="anime-question-instruction" className="anime-question__instruction">
                  {currentQuestion.instruction}
                </h2>
              </header>

              {audioNotice && (
                <p className="anime-audio-notice" role="status" data-anime-audio-notice>
                  <Icon name="info" size={15} /> {audioNotice}
                </p>
              )}

              <QuestionBody
                key={currentQuestion.id}
                question={currentQuestion}
                furigana={resume.furigana}
                tiles={tiles}
                setTiles={setTiles}
                onPlayAudio={playQuestionAudio}
                onSubmit={submitAnswer}
              />
            </section>
          ) : (
            <section className="anime-question anime-finalize">
              <p className="eyebrow">PRACTICE COMPLETE</p>
              <h2 className="anime-question__instruction">You’ve answered all {totalQuestions} questions.</h2>
              <p className="anime-finalize__note">
                Finish the episode to bank {resume.correct * ANIME_XP_PER_CORRECT} XP plus the episode bonus and add this
                episode’s words to Smart Review.
              </p>
              <button type="button" className="btn btn--primary btn--lg" data-anime-see-results onClick={finish}>
                <Icon name="check" size={18} /> See results
              </button>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Question body                                                       */
/* ------------------------------------------------------------------ */

interface QuestionBodyProps {
  question: AnimeQuestion;
  furigana: boolean;
  tiles: string[];
  setTiles: (tiles: string[]) => void;
  onPlayAudio: (audioId: string, text: string) => void;
  onSubmit: (response: string) => void;
}

function QuestionBody({ question, furigana, tiles, setTiles, onPlayAudio, onSubmit }: QuestionBodyProps) {
  const choiceOptions = useMemo(
    () => (isChoiceQuestion(question) ? displayOptions(question) : []),
    [question],
  );
  const bank = useMemo(() => (question.kind === 'order' ? orderBank(question) : []), [question]);

  if (question.kind === 'listening') {
    return (
      <div className="anime-question__body">
        <div className="anime-listen">
          <button
            type="button"
            className="anime-listen__btn"
            data-anime-question-audio
            onClick={() => onPlayAudio(question.audioId, question.transcript)}
          >
            <span className="anime-listen__icon" aria-hidden="true">
              <Icon name="volume" size={26} />
            </span>
            <span className="anime-listen__text">
              <span className="anime-listen__title">Play the line</span>
              <span className="anime-listen__sub">Audio only — tap again to replay as often as you like</span>
            </span>
          </button>
        </div>
        <p className="anime-question__hint">Choose the {question.options[0] && /[A-Za-z]/.test(question.options[0]) ? 'English meaning' : 'Japanese line'} that matches what you heard.</p>
        <ChoiceList options={choiceOptions} onPick={onSubmit} />
      </div>
    );
  }

  if (question.kind === 'translation' || question.kind === 'recall') {
    return (
      <div className="anime-question__body">
        {question.kind === 'translation' ? (
          <div className="anime-prompt">
            <p className="anime-prompt__jp" lang="ja" data-anime-question-prompt>
              {question.prompt}
            </p>
            {question.promptKana && furigana && (
              <p className="anime-prompt__kana" lang="ja">
                {question.promptKana}
              </p>
            )}
          </div>
        ) : (
          question.context && (
            <div className="anime-prompt anime-prompt--context">
              <p className="anime-prompt__jp" lang="ja" data-anime-question-prompt>
                {question.context}
              </p>
            </div>
          )
        )}
        <ChoiceList options={choiceOptions} onPick={onSubmit} />
      </div>
    );
  }

  if (question.kind === 'fill') {
    return (
      <div className="anime-question__body">
        <div className="anime-prompt">
          <p className="anime-prompt__jp anime-prompt__jp--sentence" lang="ja" data-anime-question-prompt>
            {question.sentence}
          </p>
          <p className="anime-prompt__en">{question.translation}</p>
        </div>
        <ChoiceList options={choiceOptions} onPick={onSubmit} />
      </div>
    );
  }

  if (question.kind === 'order') {
    const chosen = tiles
      .map((key) => bank.find((tile) => tile.key === key))
      .filter((tile): tile is NonNullable<typeof tile> => tile !== undefined);
    const toggle = (key: string) => {
      if (tiles.includes(key)) setTiles(tiles.filter((entry) => entry !== key));
      else setTiles([...tiles, key]);
    };
    return (
      <div className="anime-question__body">
        <div className="anime-prompt">
          <p className="anime-prompt__en anime-prompt__en--lead">{question.translation}</p>
        </div>
        <div className="anime-order__chosen" aria-label="Your sentence" data-anime-order-chosen>
          {chosen.length === 0 ? (
            <span className="anime-order__placeholder">Tap the tiles below in order…</span>
          ) : (
            chosen.map((tile) => (
              <button
                key={tile.key}
                type="button"
                className="anime-tile anime-tile--chosen"
                onClick={() => toggle(tile.key)}
                aria-label={`Remove ${tile.text} from your sentence`}
              >
                {tile.text}
              </button>
            ))
          )}
        </div>
        <div className="anime-order__bank" aria-label="Word tiles">
          {bank.map((tile) => (
            <button
              key={tile.key}
              type="button"
              className={`anime-tile ${tiles.includes(tile.key) ? 'is-used' : ''}`}
              disabled={tiles.includes(tile.key)}
              onClick={() => toggle(tile.key)}
              data-anime-order-tile
            >
              {tile.text}
            </button>
          ))}
        </div>
        <div className="anime-order__actions">
          <button
            type="button"
            className="btn btn--primary"
            disabled={chosen.length === 0}
            data-anime-order-check
            onClick={() => onSubmit(chosen.map((tile) => tile.text).join(''))}
          >
            <Icon name="check" size={16} /> Check sentence
          </button>
          {chosen.length > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setTiles([])}>
              <Icon name="reset" size={15} /> Clear
            </button>
          )}
        </div>
      </div>
    );
  }

  // Shadowing: listen to the model line, repeat aloud, then confirm.
  return (
    <div className="anime-question__body">
      <div className="anime-prompt">
        <p className="anime-prompt__jp" lang="ja" data-anime-question-prompt>
          {question.jp}
        </p>
        <p className="anime-prompt__kana" lang="ja">
          {question.kana}
        </p>
        <p className="anime-prompt__en">{question.en}</p>
      </div>
      <div className="anime-listen">
        <button
          type="button"
          className="anime-listen__btn"
          data-anime-question-audio
          onClick={() => onPlayAudio(question.audioId, question.kana)}
        >
          <span className="anime-listen__icon" aria-hidden="true">
            <Icon name="volume" size={26} />
          </span>
          <span className="anime-listen__text">
            <span className="anime-listen__title">Play the model line</span>
            <span className="anime-listen__sub">Listen, then repeat it aloud at the same speed</span>
          </span>
        </button>
      </div>
      {question.tip && (
        <p className="anime-shadow-tip">
          <Icon name="info" size={15} /> {question.tip}
        </p>
      )}
      <button
        type="button"
        className="btn btn--primary btn--lg anime-shadow-done"
        data-anime-shadow-done
        onClick={() => onSubmit('shadowed')}
      >
        <Icon name="mic" size={18} /> I said it aloud
      </button>
    </div>
  );
}

function ChoiceList({ options, onPick }: { options: string[]; onPick: (value: string) => void }) {
  return (
    <div className="anime-options" role="group" aria-label="Answer choices">
      {options.map((option, index) => (
        <button
          key={`${index}-${option}`}
          type="button"
          className="anime-option"
          data-anime-option={index}
          onClick={() => onPick(option)}
        >
          <span className="anime-option__badge" aria-hidden="true">
            {String.fromCharCode(65 + index)}
          </span>
          <span className="anime-option__text">{option}</span>
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Feedback                                                            */
/* ------------------------------------------------------------------ */

interface FeedbackCardProps {
  series: AnimeSeries;
  index: number;
  total: number;
  question: AnimeQuestion;
  record: AnimeAnswerRecord;
  onNext: () => void;
  isLast: boolean;
}

function FeedbackCard({ series, index, total, question, record, onNext, isLast }: FeedbackCardProps) {
  const correct = record.correct;
  return (
    <section
      className={`anime-feedback ${correct ? 'is-correct' : 'is-wrong'}`}
      role="status"
      aria-live="polite"
      data-anime-feedback={correct ? 'correct' : 'wrong'}
    >
      <p className="anime-feedback__verdict">
        <span className="anime-feedback__icon" aria-hidden="true">
          <Icon name={correct ? 'check' : 'close'} size={20} />
        </span>
        {question.kind === 'shadow'
          ? 'Shadowing logged — よくできました'
          : correct
            ? 'Correct — すごい！'
            : `Not quite — the answer is ${expectedResponse(question)}`}
      </p>

      <div className="anime-feedback__reveal">
        {question.kind === 'listening' && (
          <>
            <p className="anime-feedback__jp" lang="ja">
              「{question.transcript}」
            </p>
            <p className="anime-feedback__en">{question.translation}</p>
          </>
        )}
        {question.kind === 'translation' && (
          <>
            <p className="anime-feedback__jp" lang="ja">
              {question.prompt}
            </p>
            <p className="anime-feedback__en">
              {question.answer} <span className="anime-feedback__tag">· {series.level} pattern</span>
            </p>
          </>
        )}
        {question.kind === 'fill' && (
          <>
            <p className="anime-feedback__jp" lang="ja">
              {question.sentence.replace('＿＿', `【${question.answer}】`)}
            </p>
            <p className="anime-feedback__en">{question.translation}</p>
          </>
        )}
        {question.kind === 'order' && (
          <>
            <p className="anime-feedback__jp" lang="ja">
              {question.tokens.join(' ')}
            </p>
            <p className="anime-feedback__en">{question.translation}</p>
          </>
        )}
        {question.kind === 'shadow' && (
          <>
            <p className="anime-feedback__jp" lang="ja">
              「{question.jp}」
            </p>
            <p className="anime-feedback__en">{question.en}</p>
          </>
        )}
        {question.kind === 'recall' && (
          <>
            <p className="anime-feedback__jp" lang="ja">
              {question.answer}
            </p>
            {question.context && (
              <p className="anime-feedback__en">
                From: 「{question.context}」
              </p>
            )}
          </>
        )}
      </div>

      <p className="anime-feedback__explain">
        <Icon name="leaf" size={15} /> {question.explanation}
      </p>

      {!correct && record.response && question.kind !== 'order' && question.kind !== 'shadow' && (
        <p className="anime-feedback__yours">Your answer: {record.response}</p>
      )}
      {!correct && record.response && question.kind === 'order' && (
        <p className="anime-feedback__yours">Your sentence: {record.response || '—'}</p>
      )}

      <div className="anime-feedback__actions">
        <button type="button" className="btn btn--primary btn--lg" data-anime-next-question onClick={onNext}>
          {isLast ? (
            <>
              <Icon name="check" size={18} /> Finish episode
            </>
          ) : (
            <>
              Next question <Icon name="arrowRight" size={18} />
            </>
          )}
        </button>
        <span className="anime-feedback__count">
          Question {index + 1} of {total}
        </span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Result screen                                                       */
/* ------------------------------------------------------------------ */

interface AnimeResultScreenProps {
  result: AnimeResult;
  onNext: (episodeId: string) => void;
  onBackToLab: () => void;
}

export function AnimeResultScreen({ result, onNext, onBackToLab }: AnimeResultScreenProps) {
  const episode = ANIME_EPISODE_BY_ID[result.episodeId];
  const series = episode ? animeSeriesForEpisode(episode.id) : undefined;
  if (!episode || !series) return null;
  const next = nextAnimeEpisode(episode.id);
  const wrong = result.total - result.correct;
  const vocabCount = episode.vocab.length + episode.grammar.length;

  return (
    <div className={`anime-player anime-player--result anime-player--${series.palette}`}>
      <div className="anime-result__wrap">
        <section className="result-card anime-result" aria-labelledby="anime-result-title">
          <div className="result-seal" aria-hidden="true">
            完
          </div>
          <p className="eyebrow result-eyebrow">
            EPISODE COMPLETE · {series.level} · EPISODE {episode.number}
          </p>
          <h1 id="anime-result-title" className="result-title">
            {episode.title} <span className="anime-result__en">{episode.titleEn}</span>
          </h1>
          <p className="result-sub">
            {series.title} · {series.titleEn}
          </p>

          <div className="result-stats">
            <div className="result-stat result-stat--ring">
              <ProgressRing
                progress={result.score / 100}
                size={116}
                stroke={10}
                color="var(--matcha)"
                track="rgba(33, 28, 24, 0.1)"
                label={`Practice score: ${result.score} percent`}
              >
                <span className="result-ring-value" aria-hidden="true">
                  {result.score}
                  <small>%</small>
                </span>
              </ProgressRing>
              <span className="result-stat__label">Practice score</span>
            </div>
            <div className="result-stat">
              <span className="result-stat__value result-stat__value--xp">+{result.xp} XP</span>
              <span className="result-stat__label">Earned this episode</span>
              <span className="result-stat__sub">
                {result.correct * ANIME_XP_PER_CORRECT} from answers
                {result.firstCompletion ? ` · +${episode.xpBonus} first-time episode bonus` : ''}
              </span>
            </div>
            <div className="result-stat">
              <span className="result-stat__value">
                {result.correct}
                <small> / {result.total}</small>
              </span>
              <span className="result-stat__label">Correct on the first try</span>
              <span className="result-stat__sub">
                {wrong > 0 ? `${wrong} question${wrong === 1 ? '' : 's'} to revisit` : 'Clean sheet — beautifully done'}
              </span>
            </div>
          </div>

          {!result.firstCompletion && (
            <p className="result-note">
              Replay complete — the one-time +{episode.xpBonus} XP bonus for this episode was already earned.
            </p>
          )}
          <p className="result-note">
            {vocabCount} words and grammar patterns from this episode were credited to Smart Review
            {wrong > 0 ? ' — items you missed are scheduled to come back sooner.' : '.'}
          </p>

          <ol className="anime-review" aria-label="Question review">
            {episode.questions.map((question, index) => {
              const record = result.answers[index];
              const ok = record?.correct === true;
              return (
                <li key={question.id} className={`anime-review__item ${ok ? 'is-correct' : 'is-wrong'}`}>
                  <span className="anime-review__mark" aria-hidden="true">
                    <Icon name={ok ? 'check' : 'close'} size={14} />
                  </span>
                  <span className="anime-review__body">
                    <span className="anime-review__eyebrow">
                      {index + 1}. {question.eyebrow} · {ok ? 'Correct' : 'Revisit'}
                    </span>
                    <span className="anime-review__jp" lang="ja">
                      {questionHeading(question)}
                    </span>
                    <span className="anime-review__explain">{question.explanation}</span>
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="result-actions">
            {next ? (
              <button
                type="button"
                className="btn btn--primary btn--lg"
                data-anime-next-episode={next.id}
                onClick={() => onNext(next.id)}
              >
                Next episode: {next.title} <Icon name="arrowRight" size={18} />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary btn--lg"
                data-anime-replay-episode={episode.id}
                onClick={() => onNext(episode.id)}
              >
                <Icon name="review" size={18} /> Replay this episode
              </button>
            )}
            <button type="button" className={next ? 'btn btn--ghost' : 'btn btn--secondary'} onClick={onBackToLab}>
              Back to Anime Lab
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
