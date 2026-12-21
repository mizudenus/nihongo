import type { PassageSegment } from '../data/types';

interface FuriganaProps {
  segments: PassageSegment[];
  show: boolean;
}

/** Renders Japanese text with ruby furigana, or as plain text when furigana is hidden. */
export function Furigana({ segments, show }: FuriganaProps) {
  return (
    <>
      {segments.map((segment, index) =>
        show && segment.reading ? (
          <ruby key={index}>
            {segment.text}
            <rp>(</rp>
            <rt>{segment.reading}</rt>
            <rp>)</rp>
          </ruby>
        ) : (
          <span key={index}>{segment.text}</span>
        ),
      )}
    </>
  );
}
