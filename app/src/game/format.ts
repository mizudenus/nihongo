import type { QuestionItemType } from '../data/types';

const JAPANESE_PATTERN = /[\u3000-\u30ff\u3400-\u9fff\uff66-\uff9f]/;

export function isJapaneseText(text: string | null | undefined): boolean {
  return !!text && JAPANESE_PATTERN.test(text);
}

export function langFor(text: string | null | undefined): 'ja' | undefined {
  return isJapaneseText(text) ? 'ja' : undefined;
}

export function itemTypeLabel(type: QuestionItemType): string {
  switch (type) {
    case 'hiragana':
      return 'Hiragana';
    case 'katakana':
      return 'Katakana';
    case 'vocab':
      return 'Vocabulary';
    case 'grammar':
      return 'Grammar';
    case 'reading':
      return 'Reading';
    case 'kanji':
      return 'Kanji';
  }
}

export function formatInterval(days: number): string {
  if (days <= 0) return 'now';
  if (days < 1) return `${Math.round(days * 24)} hours`;
  return `${days} day${days === 1 ? '' : 's'}`;
}
