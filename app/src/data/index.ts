import { GRAMMAR } from './grammar';
import { HIRAGANA, KANA, KATAKANA, kanaByScript, kanaIds } from './kana';
import { LESSONS, LESSON_BY_ID, LESSON_INDEX, UNITS, UNIT_BY_ID, lessonUnit } from './lessons';
import { PASSAGES } from './reading';
import type { GrammarItem, Item, KanaItem, Passage, VocabItem } from './types';
import { VOCAB } from './vocab';

export const ALL_ITEMS: Item[] = [...KANA, ...VOCAB, ...GRAMMAR, ...PASSAGES];

export const ITEM_BY_ID: Record<string, Item> = Object.fromEntries(ALL_ITEMS.map((item) => [item.id, item]));

export function getItem(id: string): Item {
  const item = ITEM_BY_ID[id];
  if (!item) throw new Error(`Unknown item: ${id}`);
  return item;
}

export function getKana(id: string): KanaItem {
  const item = getItem(id);
  if (item.type !== 'hiragana' && item.type !== 'katakana') throw new Error(`Not a kana item: ${id}`);
  return item;
}

export function getVocab(id: string): VocabItem {
  const item = getItem(id);
  if (item.type !== 'vocab') throw new Error(`Not a vocab item: ${id}`);
  return item;
}

export function getGrammar(id: string): GrammarItem {
  const item = getItem(id);
  if (item.type !== 'grammar') throw new Error(`Not a grammar item: ${id}`);
  return item;
}

export function getPassage(id: string): Passage {
  const item = getItem(id);
  if (item.type !== 'reading') throw new Error(`Not a reading item: ${id}`);
  return item;
}

export {
  GRAMMAR,
  HIRAGANA,
  KANA,
  KATAKANA,
  LESSONS,
  LESSON_BY_ID,
  LESSON_INDEX,
  PASSAGES,
  UNITS,
  UNIT_BY_ID,
  VOCAB,
  kanaByScript,
  kanaIds,
  lessonUnit,
};
export type { GrammarItem, Item, KanaItem, Passage, VocabItem };
