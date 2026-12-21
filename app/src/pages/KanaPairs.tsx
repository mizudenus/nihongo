import { useCallback, useEffect, useRef, useState } from 'react';
import { HIRAGANA, type KanaItem } from '../data';
import { Icon } from '../components/Icon';
import { playSfx } from '../game/audio';
import { mulberry32, randomSeed, shuffle, type Rng } from '../game/random';
import { useApp } from '../store/AppContext';

const PAIRS = 6;

interface PairCard {
  id: string;
  pairId: string;
  face: 'kana' | 'romaji';
  kana: string;
  romaji: string;
}

function buildDeck(pool: KanaItem[], rng: Rng): PairCard[] {
  const chosen: KanaItem[] = [];
  const seen = new Set<string>();
  const collect = (source: KanaItem[]) => {
    for (const item of shuffle(source, rng)) {
      if (chosen.length >= PAIRS) break;
      if (!item.reverse || seen.has(item.romaji)) continue;
      seen.add(item.romaji);
      chosen.push(item);
    }
  };
  collect(pool);
  if (chosen.length < PAIRS) {
    collect(HIRAGANA.filter((item) => item.reverse && item.group === 'basic'));
  }
  const cards: PairCard[] = chosen.flatMap((item) => [
    { id: `${item.id}-kana`, pairId: item.id, face: 'kana' as const, kana: item.kana, romaji: item.romaji },
    { id: `${item.id}-romaji`, pairId: item.id, face: 'romaji' as const, kana: item.kana, romaji: item.romaji },
  ]);
  return shuffle(cards, rng);
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface FinalStats {
  score: number;
  xp: number;
  moves: number;
  seconds: number;
  newBest: boolean;
}

interface KanaPairsProps {
  pool: KanaItem[];
  onClose: () => void;
}

export function KanaPairs({ pool, onClose }: KanaPairsProps) {
  const { state, dispatch } = useApp();
  const stateRef = useRef(state);
  stateRef.current = state;
  const poolRef = useRef(pool);
  poolRef.current = pool;
  const rngRef = useRef<Rng>(mulberry32(randomSeed()));

  const [deck, setDeck] = useState<PairCard[]>(() => buildDeck(pool, rngRef.current));
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<'play' | 'done'>('play');
  const [final, setFinal] = useState<FinalStats | null>(null);

  const doneRef = useRef(false);
  const movesRef = useRef(0);
  const elapsedRef = useRef(0);
  const mismatchRef = useRef<number | null>(null);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    const seconds = elapsedRef.current;
    const moveCount = movesRef.current;
    const score = Math.max(20, 100 - Math.max(0, moveCount - PAIRS) * 5 - Math.max(0, seconds - 15) * 2);
    const xp = Math.round(score / 2);
    const currentState = stateRef.current;
    setFinal({
      score,
      xp,
      moves: moveCount,
      seconds,
      newBest: score > currentState.arcade.pairsBest && score > 0,
    });
    dispatch({ type: 'FINISH_ARCADE', game: 'pairs', score, xp, now: Date.now() });
    setPhase('done');
    playSfx('complete', currentState.sfx);
  }, [dispatch]);

  useEffect(() => {
    if (phase !== 'play') return undefined;
    const id = window.setInterval(() => {
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === 'play' && matched.length === PAIRS) finish();
  }, [phase, matched.length, finish]);

  useEffect(
    () => () => {
      if (mismatchRef.current !== null) window.clearTimeout(mismatchRef.current);
    },
    [],
  );

  const flipCard = (card: PairCard) => {
    if (phase !== 'play' || busy || doneRef.current) return;
    if (flipped.includes(card.id) || matched.includes(card.pairId)) return;
    if (flipped.length === 0) {
      playSfx('tap', stateRef.current.sfx);
      setFlipped([card.id]);
      return;
    }
    if (flipped.length >= 2) return;
    const first = deck.find((entry) => entry.id === flipped[0]);
    if (!first) return;
    playSfx('tap', stateRef.current.sfx);
    setFlipped([...flipped, card.id]);
    movesRef.current += 1;
    setMoves(movesRef.current);
    if (first.pairId === card.pairId) {
      playSfx('correct', stateRef.current.sfx);
      setMatched((prev) => [...prev, card.pairId]);
      setFlipped([]);
    } else {
      playSfx('wrong', stateRef.current.sfx);
      setBusy(true);
      mismatchRef.current = window.setTimeout(() => {
        mismatchRef.current = null;
        setFlipped([]);
        setBusy(false);
      }, 820);
    }
  };

  const restart = () => {
    if (mismatchRef.current !== null) {
      window.clearTimeout(mismatchRef.current);
      mismatchRef.current = null;
    }
    doneRef.current = false;
    movesRef.current = 0;
    elapsedRef.current = 0;
    setDeck(buildDeck(poolRef.current, rngRef.current));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setElapsed(0);
    setBusy(false);
    setFinal(null);
    setPhase('play');
  };

  return (
    <div className="arcade arcade--pairs" role="dialog" aria-modal="true" aria-label="Kana Pairs">
      <div className="arcade__bg" aria-hidden="true" />
      <div className="arcade__inner">
        {phase === 'play' ? (
          <>
            <header className="arcade__top">
              <div className="arcade__brand">
                <span className="arcade__icon arcade__icon--indigo">
                  <Icon name="pairs" size={19} />
                </span>
                <div>
                  <p className="eyebrow">DOJO · KANA PAIRS</p>
                  <p className="arcade__title">Match kana with romaji</p>
                </div>
              </div>
              <div className="arcade__hud">
                <div className="hud-stat" aria-label={`Pairs found: ${matched.length} of ${PAIRS}`}>
                  <span className="hud-stat__value">
                    {matched.length}
                    <small>/{PAIRS}</small>
                  </span>
                  <span className="hud-stat__label">pairs</span>
                </div>
                <div className="hud-stat" aria-label={`Moves: ${moves}`}>
                  <span className="hud-stat__value">{moves}</span>
                  <span className="hud-stat__label">moves</span>
                </div>
                <div className="hud-stat" aria-label={`Time: ${formatTime(elapsed)}`}>
                  <span className="hud-stat__value">{formatTime(elapsed)}</span>
                  <span className="hud-stat__label">time</span>
                </div>
                <button type="button" className="btn btn--ghost btn--sm arcade__end" onClick={onClose}>
                  Leave
                </button>
              </div>
            </header>
            <div className="pairs-stage">
              <p className="pairs-stage__prompt">
                Flip two cards to pair a kana with its romaji. Fewer moves and a quicker finish mean a higher
                score — {matched.length} of {PAIRS} pairs found.
              </p>
              <div className={`pairs-grid ${busy ? 'is-busy' : ''}`}>
                {deck.map((card) => {
                  const isMatched = matched.includes(card.pairId);
                  const isFaceUp = flipped.includes(card.id) || isMatched;
                  const label = isFaceUp
                    ? `${card.face === 'kana' ? 'Kana' : 'Romaji'} ${card.face === 'kana' ? card.kana : card.romaji}${
                        isMatched ? ', matched' : ''
                      }`
                    : 'Face-down card';
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={`pair-card ${isFaceUp ? 'is-flipped' : ''} ${isMatched ? 'is-matched' : ''}`}
                      onClick={() => flipCard(card)}
                      disabled={isMatched || phase !== 'play'}
                      aria-label={label}
                    >
                      <span className="pair-card__inner">
                        <span className="pair-card__face pair-card__back" aria-hidden="true">
                          <span className="pair-card__pattern" />
                          <span className="pair-card__seal">日</span>
                        </span>
                        <span
                          className={`pair-card__face pair-card__front pair-card__front--${card.face}`}
                          aria-hidden="true"
                          lang={card.face === 'kana' ? 'ja' : undefined}
                        >
                          {card.face === 'kana' ? card.kana : card.romaji}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="arcade-result">
            <div className="result-seal result-seal--sm" aria-hidden="true">
              対
            </div>
            <p className="eyebrow">KANA PAIRS · BOARD CLEARED</p>
            <h1 className="result-title">All matched!</h1>
            <p className="result-sub">Six kana, six sounds, one tidy board.</p>
            {final && (
              <>
                <div className="result-stats">
                  <div className="result-stat">
                    <span className="result-stat__value">{final.score}</span>
                    <span className="result-stat__label">Score</span>
                    <span className="result-stat__sub">
                      {final.newBest
                        ? 'New personal best!'
                        : `Personal best: ${Math.max(state.arcade.pairsBest, final.score)}`}
                    </span>
                  </div>
                  <div className="result-stat">
                    <span className="result-stat__value">{final.moves}</span>
                    <span className="result-stat__label">Moves</span>
                    <span className="result-stat__sub">{PAIRS} is a flawless board</span>
                  </div>
                  <div className="result-stat">
                    <span className="result-stat__value">{formatTime(final.seconds)}</span>
                    <span className="result-stat__label">Time</span>
                    <span className="result-stat__sub">speed bonus at 15s or less</span>
                  </div>
                  <div className="result-stat">
                    <span className="result-stat__value result-stat__value--xp">+{final.xp} XP</span>
                    <span className="result-stat__label">XP earned</span>
                    <span className="result-stat__sub">score ÷ 2</span>
                  </div>
                </div>
                {final.newBest && (
                  <p className="result-note result-note--best">
                    <Icon name="trophy" size={16} /> New personal best saved to your progress.
                  </p>
                )}
              </>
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
