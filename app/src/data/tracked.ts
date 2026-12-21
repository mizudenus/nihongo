import { ALL_ITEMS, ITEM_BY_ID } from './index';
import { ANIME_SRS_ITEMS, ANIME_SRS_ITEM_BY_ID } from './anime';
import { JLPT_ITEMS, JLPT_ITEM_BY_ID } from './jlpt';
import type { JlptItem } from './jlpt/types';
import type { AnimeSrsItem } from './anime/types';
import type { Item } from './types';

/** Every item that can hold SRS progress: Foundations + JLPT + Anime Lab items. */
export type TrackedItem = Item | JlptItem | AnimeSrsItem;

export const TRACKED_ITEMS: TrackedItem[] = [...ALL_ITEMS, ...JLPT_ITEMS, ...ANIME_SRS_ITEMS];

export const TRACKED_ITEM_BY_ID: Record<string, TrackedItem> = {
  ...ITEM_BY_ID,
  ...JLPT_ITEM_BY_ID,
  ...ANIME_SRS_ITEM_BY_ID,
};

export function getTrackedItem(id: string): TrackedItem | undefined {
  return TRACKED_ITEM_BY_ID[id];
}
