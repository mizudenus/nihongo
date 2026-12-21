import { useState } from 'react';
import { Icon } from '../components/Icon';
import { seenItems, unlockedKana, unlockedLessonItems } from '../game/progress';
import { useApp } from '../store/AppContext';
import { KanaBlitz } from './KanaBlitz';
import { KanaPairs } from './KanaPairs';

interface DojoPageProps {
  onStartCustom: (kind: 'listening' | 'grammar') => void;
}

export function DojoPage({ onStartCustom }: DojoPageProps) {
  const { state } = useApp();
  const [arcade, setArcade] = useState<'blitz' | 'pairs' | null>(null);
  const pool = unlockedKana(state);
  const seenVocab = seenItems(state).filter(({ item }) => item.type === 'vocab').length;
  const grammarCount = unlockedLessonItems(state).filter((item) => item.type === 'grammar').length;

  return (
    <div className="page page--dojo">
      <header className="page-head">
        <div>
          <p className="eyebrow">THE DOJO · 道場</p>
          <h1 className="page-title">Sharpen what you know</h1>
          <p className="page-sub">
            Quick rounds to make kana automatic, tune your ear and practice building sentences. Arcade rounds
            draw from the kana you’ve unlocked; listening and grammar use items you’ve already met.
          </p>
        </div>
      </header>

      <section className="dojo-band" aria-label="Dojo records">
        <div className="dojo-band__item">
          <span className="dojo-band__icon dojo-band__icon--vermilion">
            <Icon name="bolt" size={20} />
          </span>
          <div>
            <p className="dojo-band__label">Kana Blitz best</p>
            <p className="dojo-band__value">
              {state.arcade.blitzBest}
              <small> hits</small>
            </p>
            <p className="dojo-band__sub">
              {state.arcade.blitzPlays} round{state.arcade.blitzPlays === 1 ? '' : 's'} played
            </p>
          </div>
        </div>
        <div className="dojo-band__item">
          <span className="dojo-band__icon dojo-band__icon--indigo">
            <Icon name="pairs" size={20} />
          </span>
          <div>
            <p className="dojo-band__label">Kana Pairs best</p>
            <p className="dojo-band__value">
              {state.arcade.pairsBest}
              <small> pts</small>
            </p>
            <p className="dojo-band__sub">
              {state.arcade.pairsPlays} board{state.arcade.pairsPlays === 1 ? '' : 's'} cleared
            </p>
          </div>
        </div>
        <div className="dojo-band__item">
          <span className="dojo-band__icon dojo-band__icon--matcha">
            <Icon name="leaf" size={20} />
          </span>
          <div>
            <p className="dojo-band__label">Kana in your arsenal</p>
            <p className="dojo-band__value">
              {pool.length}
              <small> unlocked</small>
            </p>
            <p className="dojo-band__sub">Grows as you finish lessons</p>
          </div>
        </div>
      </section>

      <div className="dojo-grid">
        <article className="dojo-card dojo-card--blitz">
          <div className="dojo-card__art" aria-hidden="true">
            <span className="dojo-card__art-kana" lang="ja">
              あ
            </span>
            <span className="dojo-card__art-kana dojo-card__art-kana--ghost" lang="ja">
              ア
            </span>
          </div>
          <div className="dojo-card__head">
            <span className="dojo-card__icon dojo-card__icon--vermilion">
              <Icon name="bolt" size={22} />
            </span>
            <div>
              <p className="eyebrow">ARCADE · 60 SECONDS</p>
              <h2 className="dojo-card__title">Kana Blitz</h2>
            </div>
          </div>
          <p className="dojo-card__jp" lang="ja">
              かなブリッツ
          </p>
          <p className="dojo-card__desc">
            A fast, friendly sprint: see a kana, pick its romaji. Chain correct answers for a combo and chase
            your personal best.
          </p>
          <ul className="dojo-card__rules">
            <li>
              <Icon name="check" size={15} /> 60 seconds, four choices each
            </li>
            <li>
              <Icon name="check" size={15} /> +2 XP per correct answer
            </li>
            <li>
              <Icon name="check" size={15} /> Uses {pool.length} unlocked kana
            </li>
          </ul>
          <div className="dojo-card__foot">
            <span className="dojo-card__record">
              <Icon name="trophy" size={15} /> Best {state.arcade.blitzBest}
            </span>
            <button type="button" className="btn btn--primary" onClick={() => setArcade('blitz')}>
              <Icon name="play" size={16} /> Start Blitz
            </button>
          </div>
        </article>

        <article className="dojo-card dojo-card--pairs">
          <div className="dojo-card__art" aria-hidden="true">
            <span className="dojo-card__art-kana" lang="ja">
              か
            </span>
            <span className="dojo-card__art-kana dojo-card__art-kana--ghost" lang="ja">
              カ
            </span>
          </div>
          <div className="dojo-card__head">
            <span className="dojo-card__icon dojo-card__icon--indigo">
              <Icon name="pairs" size={22} />
            </span>
            <div>
              <p className="eyebrow">ARCADE · MEMORY</p>
              <h2 className="dojo-card__title">Kana Pairs</h2>
            </div>
          </div>
          <p className="dojo-card__jp" lang="ja">
              かな合わせ
          </p>
          <p className="dojo-card__desc">
            Turn over cards to pair each kana with its romaji. A calm memory challenge — fewer moves and a
            quicker finish earn a higher score.
          </p>
          <ul className="dojo-card__rules">
            <li>
              <Icon name="check" size={15} /> 6 pairs, 12 cards, no timer pressure
            </li>
            <li>
              <Icon name="check" size={15} /> Score up to 100; XP equals score ÷ 2
            </li>
            <li>
              <Icon name="check" size={15} /> Uses {pool.length} unlocked kana
            </li>
          </ul>
          <div className="dojo-card__foot">
            <span className="dojo-card__record">
              <Icon name="trophy" size={15} /> Best {state.arcade.pairsBest} pts
            </span>
            <button type="button" className="btn btn--primary" onClick={() => setArcade('pairs')}>
              <Icon name="play" size={16} /> Start Pairs
            </button>
          </div>
        </article>

        <article className={`dojo-card dojo-card--listen ${seenVocab > 0 ? '' : 'is-locked'}`}>
          <div className="dojo-card__head">
            <span className="dojo-card__icon dojo-card__icon--matcha">
              <Icon name="headphones" size={22} />
            </span>
            <div>
              <p className="eyebrow">TRAINING · LISTENING</p>
              <h2 className="dojo-card__title">Listening Lounge</h2>
            </div>
          </div>
          <p className="dojo-card__jp" lang="ja">
            リスニング
          </p>
          <p className="dojo-card__desc">
            Hear words from your vocabulary bank and choose the meaning. Every word plays from the built-in
            pronunciation audio, with your browser’s Japanese voice as a backup; if sound can’t play, the word is
            shown as text so you can still practice.
          </p>
          <ul className="dojo-card__rules">
            <li>
              <Icon name="check" size={15} /> Up to 8 words you’ve already met
            </li>
            <li>
              <Icon name="check" size={15} /> +10 XP per first-try answer, +10 session bonus
            </li>
            <li>
              <Icon name="check" size={15} /> {seenVocab} vocabulary word{seenVocab === 1 ? '' : 's'} in your bank
            </li>
          </ul>
          <div className="dojo-card__foot">
            <span className="dojo-card__record">
              {seenVocab > 0 ? (
                <>
                  <Icon name="volume" size={15} /> Ready when you are
                </>
              ) : (
                <>
                  <Icon name="lock" size={15} /> Locked
                </>
              )}
            </span>
            <button
              type="button"
              className="btn btn--secondary"
              disabled={seenVocab === 0}
              onClick={() => onStartCustom('listening')}
            >
              {seenVocab > 0 ? (
                <>
                  <Icon name="headphones" size={16} /> Start Listening
                </>
              ) : (
                'Meet a word first'
              )}
            </button>
          </div>
          {seenVocab === 0 && (
            <p className="dojo-card__lock-note">Unlocks when you see your first vocabulary word in a lesson or review.</p>
          )}
        </article>

        <article className={`dojo-card dojo-card--grammar ${grammarCount > 0 ? '' : 'is-locked'}`}>
          <div className="dojo-card__head">
            <span className="dojo-card__icon dojo-card__icon--plum">
              <Icon name="book" size={22} />
            </span>
            <div>
              <p className="eyebrow">TRAINING · GRAMMAR</p>
              <h2 className="dojo-card__title">Grammar Gym</h2>
            </div>
          </div>
          <p className="dojo-card__jp" lang="ja">
            文法ジム
          </p>
          <p className="dojo-card__desc">
            Three unlocked grammar rules, three varied drills each — fill the blank, choose the sentence, then
            build your own with word tiles — shuffled into one focused set.
          </p>
          <ul className="dojo-card__rules">
            <li>
              <Icon name="check" size={15} /> Up to 9 questions across 3 rules
            </li>
            <li>
              <Icon name="check" size={15} /> +10 XP per first-try answer, +10 session bonus
            </li>
            <li>
              <Icon name="check" size={15} /> {grammarCount} grammar rule{grammarCount === 1 ? '' : 's'} unlocked
            </li>
          </ul>
          <div className="dojo-card__foot">
            <span className="dojo-card__record">
              {grammarCount > 0 ? (
                <>
                  <Icon name="bolt" size={15} /> Ready when you are
                </>
              ) : (
                <>
                  <Icon name="lock" size={15} /> Locked
                </>
              )}
            </span>
            <button
              type="button"
              className="btn btn--secondary"
              disabled={grammarCount === 0}
              onClick={() => onStartCustom('grammar')}
            >
              {grammarCount > 0 ? (
                <>
                  <Icon name="book" size={16} /> Start Grammar Gym
                </>
              ) : (
                'Unlock a grammar lesson'
              )}
            </button>
          </div>
          {grammarCount === 0 && (
            <p className="dojo-card__lock-note">
              Unlocks when you reach Grammar Garden I on your path.
            </p>
          )}
        </article>
      </div>

      <p className="dojo-note">
        <Icon name="info" size={16} /> Arcade XP is awarded when a round ends, and personal bests are saved with
        your progress in this browser. Replaying a board never costs anything.
      </p>

      {arcade === 'blitz' && <KanaBlitz pool={pool} onClose={() => setArcade(null)} />}
      {arcade === 'pairs' && <KanaPairs pool={pool} onClose={() => setArcade(null)} />}
    </div>
  );
}
