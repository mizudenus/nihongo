import { useCallback, useEffect, useRef, useState } from 'react';
import { KANA, type KanaItem } from '../data';
import { Icon } from '../components/Icon';
import { playSfx } from '../game/audio';
import { mulberry32, randomSeed, shuffle, type Rng } from '../game/random';
import { useApp } from '../store/AppContext';

const ROUND_SECONDS = 60;
const XP_PER_HIT = 2;

interface BlitzQuestion {
  kana: KanaItem;
  options: string[];
  correctIndex: number;
}

function nextQuestion(pool: KanaItem[], rng: Rng): BlitzQuestion {
  const target = pool[Math.floor(rng() * pool.length)];
  const scriptPool = KANA.filter((item) => item.type === target.type && item.group !== 'yoon');
  const source = scriptPool.length >= 4 ? scriptPool : KANA;
  const seen = new Set<string>([target.romaji]);
  const distractors: string[] = [];
  for (const candidate of shuffle(source, rng)) {
    if (distractors.length === 3) break;
    if (seen.has(candidate.romaji)) continue;
    seen.add(candidate.romaji);
    distractors.push(candidate.romaji);
  }
  const options = shuffle([target.romaji, ...distractors], rng);
  return { kana: target, options, correctIndex: options.indexOf(target.romaji) };
}

interface KanaBlitzProps {
  pool: KanaItem[];
  onClose: () => void;
}

export function KanaBlitz({ pool, onClose }: KanaBlitzProps) {
  const { state, dispatch } = useApp();
  const stateRef = useRef(state);
  stateRef.current = state;
  const poolRef = useRef(pool);
  poolRef.current = pool;
  const rngRef = useRef<Rng>(mulberry32(randomSeed()));

  const [phase, setPhase] = useState<'play' | 'done'>('play');
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [seq, setSeq] = useState(0);
  const [question, setQuestion] = useState<BlitzQuestion>(() => nextQuestion(pool, rngRef.current));
  const [finalScore, setFinalScore] = useState(0);
  const [newBest, setNewBest] = useState(false);

  const doneRef = useRef(false);
  const scoreRef = useRef(0);
  const attemptsRef = useRef(0);
  const comboRef = useRef(0);
  const bestComboRef = useRef(0);
  const nextTimerRef = useRef<number | null>(null);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    const final = scoreRef.current;
    const currentState = stateRef.current;
    setFinalScore(final);
    setNewBest(final > currentState.arcade.blitzBest && final > 0);
    dispatch({ type: 'FINISH_ARCADE', game: 'blitz', score: final, xp: final * XP_PER_HIT, now: Date.now() });
    setPhase('done');
    playSfx('complete', currentState.sfx);
  }, [dispatch]);

  useEffect(() => {
    if (phase !== 'play') return undefined;
    const interval = window.setInterval(() => {
      setTimeLeft((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (phase === 'play' && timeLeft <= 0) finish();
  }, [phase, timeLeft, finish]);

  useEffect(
    () => () => {
      if (nextTimerRef.current !== null) window.clearTimeout(nextTimerRef.current);
    },
    [],
  );

  const answer = (index: number) => {
    if (phase !== 'play' || doneRef.current || picked !== null) return;
    setPicked(index);
    attemptsRef.current += 1;
    setAttempts(attemptsRef.current);
    if (index === question.correctIndex) {
      scoreRef.current += 1;
      setScore(scoreRef.current);
      comboRef.current += 1;
      setCombo(comboRef.current);
      if (comboRef.current > bestComboRef.current) {
        bestComboRef.current = comboRef.current;
        setBestCombo(comboRef.current);
      }
      playSfx('correct', stateRef.current.sfx);
    } else {
      comboRef.current = 0;
      setCombo(0);
      playSfx('wrong', stateRef.current.sfx);
    }
    nextTimerRef.current = window.setTimeout(() => {
      nextTimerRef.current = null;
      if (doneRef.current) return;
      setQuestion(nextQuestion(poolRef.current, rngRef.current));
      setSeq((value) => value + 1);
      setPicked(null);
    }, 460);
  };

  const restart = () => {
    if (nextTimerRef.current !== null) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    doneRef.current = false;
    scoreRef.current = 0;
    attemptsRef.current = 0;
    comboRef.current = 0;
    bestComboRef.current = 0;
    setScore(0);
    setAttempts(0);
    setCombo(0);
    setBestCombo(0);
    setPicked(null);
    setTimeLeft(ROUND_SECONDS);
    setFinalScore(0);
    setNewBest(false);
    setQuestion(nextQuestion(poolRef.current, rngRef.current));
    setSeq((value) => value + 1);
    setPhase('play');
  };

  useEffect(() => {
    if (phase !== 'play') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (document.querySelector('dialog[open]')) return;
      const n = Number(event.key);
      if (Number.isInteger(n) && n >= 1 && n <= question.options.length) {
        event.preventDefault();
        answer(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const accuracy = attempts > 0 ? Math.round((score / attempts) * 100) : 0;

  return (
    <div className="arcade arcade--blitz" role="dialog" aria-modal="true" aria-label="Kana Blitz">
      <div className="arcade__bg" aria-hidden="true" />
      <div className="arcade__inner">
        {phase === 'play' ? (
          <>
            <header className="arcade__top">
              <div className="arcade__brand">
                <span className="arcade__icon">
                  <Icon name="bolt" size={19} />
                </span>
                <div>
                  <p className="eyebrow">DOJO · KANA BLITZ</p>
                  <p className="arcade__title">60-second sprint</p>
                </div>
              </div>
              <div className="arcade__hud">
                <div className="hud-stat" aria-label={`Score: ${score}`}>
                  <span className="hud-stat__value">{score}</span>
                  <span className="hud-stat__label">score</span>
                </div>
                <div className={`hud-stat hud-stat--combo ${combo >= 2 ? 'is-hot' : ''}`} aria-label={`Combo: ${combo}`}>
                  <span className="hud-stat__value">{combo >= 2 ? `×${combo}` : '–'}</span>
                  <span className="hud-stat__label">combo</span>
                </div>
                <div className={`hud-stat hud-stat--time ${timeLeft <= 10 ? 'is-low' : ''}`} aria-label={`Time left: ${timeLeft} seconds`}>
                  <span className="hud-stat__value">
                    {timeLeft}
                    <small>s</small>
                  </span>
                  <span className="hud-stat__label">left</span>
                </div>
                <button type="button" className="btn btn--ghost btn--sm arcade__end" onClick={finish}>
                  End round
                </button>
              </div>
            </header>
            <div
              className="timer-track"
              role="progressbar"
              aria-label="Time remaining"
              aria-valuemin={0}
              aria-valuemax={ROUND_SECONDS}
              aria-valuenow={timeLeft}
            >
              <span
                className={`timer-track__fill ${timeLeft <= 10 ? 'is-low' : ''}`}
                style={{ width: `${(timeLeft / ROUND_SECONDS) * 100}%` }}
              />
            </div>
            <div className="blitz-stage">
              <p className="blitz-stage__prompt">
                Which sound does this kana make?
                <span className="kbd-hint" aria-hidden="true">
                  <kbd>1</kbd>–<kbd>{question.options.length}</kbd>
                </span>
              </p>
              <div className="blitz-card" key={`${question.kana.id}-${seq}`}>
                <span className="blitz-card__script">{question.kana.type === 'hiragana' ? 'Hiragana' : 'Katakana'}</span>
                <span className="blitz-card__kana" lang="ja">
                  {question.kana.kana}
                </span>
              </div>
              <div className="blitz-options" role="group" aria-label="Romaji choices">
                {question.options.map((option, index) => {
                  const answered = picked !== null;
                  let cls = '';
                  if (answered) {
                    if (index === question.correctIndex) cls = 'is-correct';
                    else if (index === picked) cls = 'is-wrong';
                    else cls = 'is-dim';
                  }
                  return (
                    <button
                      key={option}
                      type="button"
                      className={`blitz-option ${cls}`}
                      onClick={() => answer(index)}
                      disabled={answered}
                    >
                      <span className="option__key" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span className="blitz-option__label">{option}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="arcade-result">
            <div className="result-seal result-seal--sm" aria-hidden="true">
              速
            </div>
            <p className="eyebrow">KANA BLITZ · ROUND COMPLETE</p>
            <h1 className="result-title">{finalScore > 0 ? 'Sharp reflexes!' : 'A warm-up round'}</h1>
            <p className="result-sub">Sixty seconds of pure kana recognition, powered by what you’ve unlocked.</p>
            <div className="result-stats">
              <div className="result-stat">
                <span className="result-stat__value">{finalScore}</span>
                <span className="result-stat__label">Correct answers</span>
                <span className="result-stat__sub">
                  {newBest ? 'New personal best!' : `Personal best: ${Math.max(state.arcade.blitzBest, finalScore)}`}
                </span>
              </div>
              <div className="result-stat">
                <span className="result-stat__value">
                  {accuracy}
                  <small>%</small>
                </span>
                <span className="result-stat__label">Accuracy</span>
                <span className="result-stat__sub">
                  {attempts} answer{attempts === 1 ? '' : 's'} given
                </span>
              </div>
              <div className="result-stat">
                <span className="result-stat__value">×{bestCombo}</span>
                <span className="result-stat__label">Best combo</span>
                <span className="result-stat__sub">correct in a row</span>
              </div>
              <div className="result-stat">
                <span className="result-stat__value result-stat__value--xp">+{finalScore * XP_PER_HIT} XP</span>
                <span className="result-stat__label">XP earned</span>
                <span className="result-stat__sub">+{XP_PER_HIT} XP per hit</span>
              </div>
            </div>
            {newBest && (
              <p className="result-note result-note--best">
                <Icon name="trophy" size={16} /> New personal best saved to your progress.
              </p>
            )}
            <div className="result-actions">
              <button type="button" className="btn btn--primary btn--lg" onClick={restart}>
                <Icon name="play" size={18} /> Play again
              </button>
              <button type="button" className="btn btn--ghost" onClick={onClose}>
                Back to the dojo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
