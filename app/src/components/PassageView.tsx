import { useEffect, useState } from 'react';
import type { Passage } from '../data/types';
import { SpeakButton } from './SpeakButton';

type PassageLike = Passage & { level?: string; kindLabel?: string };

export function PassageView({ passage }: { passage: PassageLike }) {
  const [showFurigana, setShowFurigana] = useState(true);
  const [showEnglish, setShowEnglish] = useState(false);

  useEffect(() => {
    setShowFurigana(true);
    setShowEnglish(false);
  }, [passage.id]);

  const titleSpeech = { text: passage.titleKana || passage.title };

  return (
    <article className="passage" aria-label={`Reading passage: ${passage.title}`}>
      <header className="passage__head">
        <div>
          <p className="eyebrow">
            {passage.level ? `${passage.level} · ` : ''}
            {passage.kindLabel ?? 'Reading passage'}
          </p>
          <div className="passage__title-row">
            <h2 className="passage__title" lang="ja">
              {passage.title}
            </h2>
            <SpeakButton
              cue={titleSpeech}
              className="speak-btn--title"
              size={17}
              label={`Play passage title: ${passage.title}`}
            />
          </div>
        </div>
        <div className="passage__controls">
          <button
            type="button"
            className={`chip-btn ${showFurigana ? 'is-on' : ''}`}
            aria-pressed={showFurigana}
            onClick={() => setShowFurigana((value) => !value)}
          >
            ふりがな {showFurigana ? 'on' : 'off'}
          </button>
          <button
            type="button"
            className={`chip-btn ${showEnglish ? 'is-on' : ''}`}
            aria-pressed={showEnglish}
            onClick={() => setShowEnglish((value) => !value)}
          >
            {showEnglish ? 'Hide English' : 'Show English'}
          </button>
        </div>
      </header>
      <div className="passage__lines" lang="ja">
        {passage.lines.map((line, index) => {
          const lineSpeech = {
            text: line.segments.map((segment) => segment.reading ?? segment.text).join(''),
          };
          return (
            <div className="passage__line" key={`${passage.id}-line-${index}`}>
              <div className="passage__line-head">
                <p className="passage__jp">
                  {line.segments.map((segment, segIndex) =>
                    segment.reading && showFurigana ? (
                      <ruby key={segIndex}>
                        {segment.text}
                        <rt>{segment.reading}</rt>
                      </ruby>
                    ) : (
                      <span key={segIndex}>{segment.text}</span>
                    ),
                  )}
                </p>
                <SpeakButton
                  cue={lineSpeech}
                  className="speak-btn--line"
                  size={16}
                  label={`Play line ${index + 1}: ${lineSpeech.text}`}
                />
              </div>
              {showEnglish && (
                <p className="passage__en" lang="en">
                  {line.en}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <details className="passage__notes">
        <summary>Words to know ({passage.notes.length})</summary>
        <ul>
          {passage.notes.map((note) => {
            const noteSpeech = { text: note.reading || note.word };
            return (
              <li key={note.word}>
                <span className="passage__note-word" lang="ja">
                  {note.word}
                </span>
                <SpeakButton
                  cue={noteSpeech}
                  className="speak-btn--note"
                  size={14}
                  label={`Play pronunciation: ${noteSpeech.text}`}
                />
                <span>{note.meaning}</span>
              </li>
            );
          })}
        </ul>
      </details>
    </article>
  );
}
