import { expect, test, type Locator, type Page } from '@playwright/test';
import { BLANK_MARKER, clozeCandidates } from '../../src/subtitles/drills';
import type { DeckProgress, SubtitleDeck } from '../../src/subtitles/types';
import { STORAGE_KEY, type AppState } from '../../src/store/state';
import { buildSeedState, readState, seedApp, installSpeechStub } from './helpers';

const PASSWORD = 'password123';

/* ------------------------------------------------------------------ */
/* Fixtures — tiny original JP/EN lines written for this test.         */
/* ------------------------------------------------------------------ */

const JP_LINES: [string, string][] = [
  ['おはようございます。今日はいい天気ですね。', 'Good morning. The weather is nice today.'],
  ['駅はどこですか。', 'Where is the station?'],
  ['図書館で本を借りました。', 'I borrowed a book at the library.'],
  ['明日の会議は三時から始まります。', 'Tomorrow’s meeting starts at three.'],
  ['この店のラーメンはとてもおいしいです。', 'The ramen at this shop is really delicious.'],
  ['電車が遅れていますから、少し待ちましょう。', 'The train is delayed, so let’s wait a little.'],
];

interface FixtureCue {
  start: string;
  end: string;
  lines: string[];
}

function srt(cues: FixtureCue[]): string {
  return cues.map((cue, index) => `${index + 1}\n${cue.start} --> ${cue.end}\n${cue.lines.join('\n')}\n`).join('\n');
}

/** Monolingual Japanese SRT with all six lines. */
const JP_ONLY_SRT = srt([
  { start: '00:00:01,000', end: '00:00:03,500', lines: [JP_LINES[0][0]] },
  { start: '00:00:04,000', end: '00:00:06,000', lines: [JP_LINES[1][0]] },
  { start: '00:00:07,000', end: '00:00:09,000', lines: [JP_LINES[2][0]] },
  { start: '00:00:10,000', end: '00:00:12,000', lines: [JP_LINES[3][0]] },
  { start: '00:00:13,000', end: '00:00:15,000', lines: [JP_LINES[4][0]] },
  { start: '00:00:16,000', end: '00:00:18,000', lines: [JP_LINES[5][0]] },
]);

/** Four Japanese cues for pairing with an English file. */
const JP_FOUR_SRT = srt([
  { start: '00:00:01,000', end: '00:00:03,000', lines: [JP_LINES[0][0]] },
  { start: '00:00:05,000', end: '00:00:07,000', lines: [JP_LINES[1][0]] },
  { start: '00:00:09,000', end: '00:00:11,000', lines: [JP_LINES[2][0]] },
  { start: '00:00:13,000', end: '00:00:15,000', lines: [JP_LINES[3][0]] },
]);

/**
 * English VTT for the pairing test: cue 1 is 0.8s late (offset note), cue 3 is 0.1s late
 * (within tolerance, no note), Japanese cue 4 has no English partner, and one extra
 * English cue has no Japanese partner.
 */
const EN_SEPARATE_VTT = [
  'WEBVTT',
  '',
  'e1',
  '00:00:01.800 --> 00:00:03.500',
  JP_LINES[0][1],
  '',
  'e2',
  '00:00:05.000 --> 00:00:07.000',
  JP_LINES[1][1],
  '',
  'e3',
  '00:00:09.100 --> 00:00:11.000',
  JP_LINES[2][1],
  '',
  'e4',
  '00:01:00.000 --> 00:01:02.000',
  'Another line with no Japanese partner.',
  '',
  'e5',
  '00:01:10.000 --> 00:01:12.000',
  'This line has no Japanese partner.',
  '',
].join('\n');

/** Single-file bilingual VTT: BOM, CRLF, cue ids, settings, ASS/HTML tags, JP + EN lines per cue. */
const BILINGUAL_INLINE_VTT =
  '\uFEFFWEBVTT - Matsuri Picnic\r\n\r\nNOTE Original fixture dialogue written for this test\r\n\r\n' +
  [
    { id: 'p1', start: '00:00:01.000', end: '00:00:03.500', jp: JP_LINES[0][0], en: JP_LINES[0][1] },
    { id: 'p2', start: '00:00:04.000', end: '00:00:06.000', jp: JP_LINES[1][0], en: JP_LINES[1][1] },
    { id: 'p3', start: '00:00:07.000', end: '00:00:09.000', jp: JP_LINES[2][0], en: JP_LINES[2][1] },
    {
      id: 'p4',
      start: '00:00:10.000',
      end: '00:00:12.000',
      jp: `{\\an8}<v Speaker>${JP_LINES[3][0]}</v>`,
      en: `<i>${JP_LINES[3][1]}</i>`,
    },
  ]
    .map((cue) => `${cue.id}\r\n${cue.start} --> ${cue.end} align:start line:90%\r\n${cue.jp}\r\n${cue.en}\r\n`)
    .join('\r\n');

const EN_ONLY_SRT = srt([
  { start: '00:00:01,000', end: '00:00:03,000', lines: [JP_LINES[0][1]] },
  { start: '00:00:04,000', end: '00:00:06,000', lines: [JP_LINES[1][1]] },
]);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function uniqueName(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.slice(0, 24);
}

/** Finds the cloze answer that turns one of the deck lines into the displayed blanked sentence. */
function solveCloze(sentence: string, lines: readonly string[]): string | null {
  for (const line of lines) {
    for (const candidate of clozeCandidates(line)) {
      if (line.replace(candidate, BLANK_MARKER) === sentence) return candidate;
    }
  }
  return null;
}

async function openDecksTab(page: Page): Promise<void> {
  await page.locator('.sidebar').getByRole('button', { name: 'Anime Lab', exact: true }).click();
  await expect(page.locator('.page--anime')).toBeVisible();
  await page.locator('[data-anime-mode="decks"]').click();
  await expect(page.locator('#anime-mode-panel-decks')).toBeVisible();
  await expect(page.locator('[data-subs-library]')).toBeVisible();
}

/** Opens the import dialog and waits for its reset effect to remount the file inputs. */
async function openImportDialog(page: Page): Promise<Locator> {
  await page.locator('[data-subs-import-open]').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.locator('[data-subs-import]')).toBeVisible();
  await page.waitForTimeout(150);
  return dialog;
}

async function previewValue(preview: Locator, label: string): Promise<Locator> {
  return preview.locator('.subs-preview__stats > div').filter({ hasText: label }).locator('dd');
}

async function readLocalDb(page: Page): Promise<{ decks: SubtitleDeck[]; progress: DeckProgress[] }> {
  return page.evaluate(
    () =>
      new Promise<{ decks: unknown[]; progress: unknown[] }>((resolve, reject) => {
        const request = indexedDB.open('nihongo-quest-subtitles');
        request.onerror = () => reject(request.error ?? new Error('Could not open subtitle database'));
        request.onsuccess = () => {
          const db = request.result;
          try {
            const tx = db.transaction(['decks', 'progress'], 'readonly');
            const decks = tx.objectStore('decks').getAll();
            const progress = tx.objectStore('progress').getAll();
            tx.oncomplete = () => {
              db.close();
              resolve({ decks: decks.result as unknown[], progress: progress.result as unknown[] });
            };
            tx.onerror = () => reject(tx.error ?? new Error('Subtitle transaction failed'));
          } catch (error) {
            db.close();
            reject(error);
          }
        };
      }),
  ) as Promise<{ decks: SubtitleDeck[]; progress: DeckProgress[] }>;
}

/** Restores the shared localStorage from any fixture text (privacy check). */
async function expectNoFixtureTextInLocalStorage(page: Page, secrets: readonly string[]): Promise<void> {
  const dump = await page.evaluate(() => JSON.stringify(window.localStorage));
  for (const secret of secrets) {
    expect(dump, `localStorage must not contain “${secret}”`).not.toContain(secret);
  }
}

/**
 * Answers the current subtitle drill correctly using only what the UI (and the speech
 * stub) exposes, then checks the "correct" feedback. Returns the drill kind.
 */
async function playDrill(page: Page, lines: readonly [string, string][], voice: 'ja' | 'none'): Promise<string> {
  const player = page.locator('[data-subs-player]');
  await expect(player).toBeVisible();
  const kind = (await player.getAttribute('data-subs-kind')) ?? '';

  if (kind === 'listen') {
    const before = await page.evaluate(() => window.__spokenUtterances.length);
    await page.locator('[data-subs-listen-play]').click();
    let heard = '';
    if (voice === 'ja') {
      await page.waitForFunction((count) => window.__spokenUtterances.length > count, before);
      await expect(page.locator('[data-subs-audio-notice]')).toHaveCount(0);
      await expect(page.locator('[data-subs-listen-fallback]')).toHaveCount(0);
      const utterance = await page.evaluate(() => {
        const list = window.__spokenUtterances;
        return list[list.length - 1];
      });
      expect(utterance.lang).toBe('ja-JP');
      expect(utterance.voiceName).toBe('Test Hanako');
      heard = clean(utterance.text);
    } else {
      await expect(page.locator('[data-subs-audio-notice]')).toContainText('No Japanese voice is available in this browser');
      await expect(page.locator('[data-subs-listen-fallback]')).toBeVisible();
      heard = clean(await page.locator('[data-subs-listen-fallback]').innerText());
    }
    const source = lines.find(([jp]) => clean(jp) === heard);
    expect(source, `listening line “${heard}” should come from the deck`).toBeTruthy();
    const options = (await page.locator('.subs-option__text').allInnerTexts()).map(clean);
    expect(options.length).toBeGreaterThanOrEqual(3);
    expect(new Set(options).size, 'options must be unique').toBe(options.length);
    // Bilingual decks offer English translations; Japanese-only decks offer other Japanese lines.
    const wanted = options.includes(clean(source![1])) ? clean(source![1]) : clean(source![0]);
    const index = options.indexOf(wanted);
    expect(index, 'the correct listening option should be offered').toBeGreaterThanOrEqual(0);
    await page.locator(`.subs-option[data-subs-option="${index}"]`).click();
  } else if (kind === 'meaning') {
    const prompt = clean(await page.locator('[data-subs-question-prompt]').innerText());
    const source = lines.find(([jp]) => clean(jp) === prompt);
    expect(source, `meaning prompt “${prompt}” should come from the deck`).toBeTruthy();
    const options = (await page.locator('.subs-option__text').allInnerTexts()).map(clean);
    expect(options.length).toBeGreaterThanOrEqual(3);
    expect(new Set(options).size, 'options must be unique').toBe(options.length);
    const index = options.indexOf(clean(source![1]));
    expect(index, 'the English translation should be offered').toBeGreaterThanOrEqual(0);
    await page.locator(`.subs-option[data-subs-option="${index}"]`).click();
  } else if (kind === 'cloze') {
    const sentence = clean(await page.locator('[data-subs-question-prompt]').innerText());
    expect(sentence).toContain(BLANK_MARKER);
    const answer = solveCloze(sentence, lines.map(([jp]) => jp));
    expect(answer, `cloze answer for “${sentence}”`).toBeTruthy();
    // Extra spaces are ignored by grading, so this also checks answer normalisation.
    await page.locator('[data-subs-cloze-input]').fill(` ${answer} `);
    await page.locator('[data-subs-cloze-check]').click();
  } else if (kind === 'shadow') {
    const before = await page.evaluate(() => window.__spokenUtterances.length);
    await page.locator('[data-subs-shadow-play]').click();
    if (voice === 'ja') {
      await page.waitForFunction((count) => window.__spokenUtterances.length > count, before);
      await expect(page.locator('[data-subs-audio-notice]')).toHaveCount(0);
    } else {
      await expect(page.locator('[data-subs-audio-notice]')).toContainText('No Japanese voice is available in this browser');
    }
    await page.locator('[data-subs-shadow-done]').click();
  } else {
    throw new Error(`Unexpected subtitle drill kind: ${kind}`);
  }

  await expect(page.locator('[data-subs-feedback]')).toHaveAttribute('data-subs-feedback', 'correct');
  return kind;
}

/* ------------------------------------------------------------------ */
/* Account helpers (same patterns as accounts.spec.ts)                 */
/* ------------------------------------------------------------------ */

async function submitAuth(dialog: Locator, username: string, password: string, submitName: string): Promise<void> {
  await dialog.getByLabel('Username').fill(username);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: submitName }).click();
}

async function registerViaHeader(page: Page, username: string, password = PASSWORD): Promise<void> {
  await page.locator('.sidebar .account-chip--guest').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Log in', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(dialog.getByRole('heading', { name: 'Create account' })).toBeVisible();
  await submitAuth(dialog, username, password, 'Create account & continue');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.sidebar .account-chip')).toHaveAttribute('aria-label', `Account: ${username}`);
}

async function waitForSaved(page: Page): Promise<void> {
  await expect(page.locator('.sidebar .account-chip__meta')).toHaveAttribute('data-sync-status', 'saved', {
    timeout: 10_000,
  });
}

async function readServerProgress(page: Page): Promise<{ status: number; progress: AppState | null }> {
  return page.evaluate(async () => {
    try {
      const response = await fetch('/api/progress', { headers: { Accept: 'application/json' } });
      const body = (await response.json()) as { progress?: AppState | null };
      return { status: response.status, progress: body.progress ?? null };
    } catch {
      return { status: 0, progress: null };
    }
  });
}

async function waitForServerProgress(
  page: Page,
  predicate: (progress: AppState) => boolean,
  timeout = 12_000,
): Promise<AppState> {
  const start = Date.now();
  let last: { status: number; progress: AppState | null } = { status: 0, progress: null };
  while (Date.now() - start < timeout) {
    last = await readServerProgress(page);
    if (last.status === 200 && last.progress && predicate(last.progress)) return last.progress;
    await page.waitForTimeout(150);
  }
  throw new Error(`Timed out waiting for server progress (last status ${last.status})`);
}

/* ------------------------------------------------------------------ */
/* Tests                                                               */
/* ------------------------------------------------------------------ */

test('imports a Japanese-only SRT into IndexedDB, resumes after reload, completes a local session and deletes the deck', async ({
  page,
}) => {
  await installSpeechStub(page, { voices: 'ja' });
  await seedApp(page, buildSeedState());
  await openDecksTab(page);

  // Keyboard-driven mode tabs: the “My Subtitle Decks” tab is reachable from the series tab.
  await page.locator('[data-anime-mode="series"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-anime-mode="decks"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#anime-mode-panel-decks')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-anime-mode="series"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#anime-mode-panel-series')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-anime-mode="decks"]')).toHaveAttribute('aria-selected', 'true');

  // Empty library explains the local-only model.
  await expect(page.locator('.subs-empty__title')).toHaveText('No subtitle decks yet');
  const libraryPrivacy = page.locator('[data-subs-library] .subs-privacy--inline');
  await expect(libraryPrivacy).toContainText('stored in this browser’s IndexedDB');
  await expect(libraryPrivacy).toContainText('Subtitle text is never uploaded and never included in account sync');
  await expect(libraryPrivacy).toContainText('Only import files you have the right to use');

  // Import dialog: privacy note, file inputs and live preview.
  const dialog = await openImportDialog(page);
  await expect(dialog.getByRole('heading', { name: 'Import subtitle decks' })).toBeVisible();
  const dialogPrivacy = dialog.locator('[data-subs-import] .subs-privacy');
  await expect(dialogPrivacy).toContainText('Files are read on this device and stored only in this browser’s IndexedDB');
  await expect(dialogPrivacy).toContainText('Subtitle text is never uploaded and is never part of your account sync');
  await expect(dialogPrivacy).toContainText('only import files you have the right to use locally');

  await dialog
    .locator('[data-subs-jp-file]')
    .setInputFiles({ name: 'hidamari.ep01.ja.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(JP_ONLY_SRT, 'utf8') });
  const preview = dialog.locator('[data-subs-preview]');
  await expect(preview).toBeVisible();
  await expect(preview.locator('[data-subs-preview-cues]')).toHaveText('6');
  await expect(preview.locator('[data-subs-preview-mode]')).toHaveText('Japanese only');
  await expect(await previewValue(preview, 'Language')).toHaveText('Japanese only');
  await expect(await previewValue(preview, 'Detected')).toHaveText('SRT');
  await expect(preview).toContainText('Japanese-only deck: listening drills offer other Japanese lines and meaning drills are skipped.');
  await expect(dialog.locator('[data-subs-alignment]')).toHaveCount(0);
  await expect(preview.locator('.subs-cue-preview__row')).toHaveCount(3);
  await expect(preview.locator('.subs-cue-preview__row').nth(0).locator('.subs-cue-preview__jp')).toHaveText(JP_LINES[0][0]);
  await expect(preview.locator('.subs-cue-preview__en')).toHaveCount(0);
  const titleInput = dialog.locator('[data-subs-title]');
  await expect(titleInput).toHaveValue('hidamari ep01');
  await titleInput.fill('Hidamari Picnic');
  await dialog.locator('[data-subs-save]').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Deck card and IndexedDB contents.
  let cards = page.locator('li.subs-deck[data-subs-deck-id]');
  await expect(cards).toHaveCount(1);
  const card = cards.first();
  const deckId = await card.getAttribute('data-subs-deck-id');
  expect(deckId).toMatch(/^deck-/);
  await expect(card.locator('.subs-deck__title')).toHaveText('Hidamari Picnic');
  await expect(card.locator('.subs-deck__meta')).toContainText('JP only');
  await expect(card.locator('.subs-deck__meta')).toContainText('6 cues');
  await expect(card.locator('.subs-deck__meta')).toContainText('Japanese only');
  await expect(card.locator('.subs-deck__meta')).toContainText('SRT');
  await expect(card.locator('.subs-deck__files')).toHaveText('hidamari.ep01.ja.srt');
  await expect(card.locator('.subs-deck__stats dd').nth(0)).toHaveText('—');
  await expect(card.locator('.subs-deck__stats dd').nth(1)).toHaveText('0');
  await expect(card.locator('[data-subs-start]')).toHaveAttribute('data-subs-start', 'new');
  await expect(card.locator('[data-subs-start]')).toContainText('Start session');
  await expect(card.locator('[data-subs-delete]')).toHaveAttribute('aria-label', 'Delete deck Hidamari Picnic');

  let db = await readLocalDb(page);
  expect(db.decks).toHaveLength(1);
  expect(db.progress).toHaveLength(0);
  expect(db.decks[0]).toMatchObject({
    id: deckId,
    title: 'Hidamari Picnic',
    hasEnglish: false,
    source: {
      format: 'srt',
      jpFileName: 'hidamari.ep01.ja.srt',
      bilingual: undefined,
      originalCueCount: 6,
      ignored: 0,
      malformed: 0,
    },
  });
  expect(db.decks[0].cues).toHaveLength(6);
  expect(db.decks[0].cues.map((cue) => cue.jp)).toEqual(JP_LINES.map(([jp]) => jp));
  expect(db.decks[0].cues.every((cue) => cue.en === undefined)).toBe(true);
  await expectNoFixtureTextInLocalStorage(page, [...JP_LINES.flat(), 'Hidamari Picnic']);

  // Decks are stored in IndexedDB and survive a reload; game state never holds the text.
  await page.reload();
  await openDecksTab(page);
  cards = page.locator('li.subs-deck[data-subs-deck-id]');
  await expect(cards).toHaveCount(1);
  await expect(cards.first().locator('.subs-deck__title')).toHaveText('Hidamari Picnic');
  expect((await readState(page)).anime.progress).toEqual({});

  // Start a session: 6 drills (listen / cloze / shadow ×2 for this JP-only deck).
  await cards.first().locator('[data-subs-start="new"]').click();
  const player = page.locator('[data-subs-player]');
  await expect(player).toBeVisible();
  await expect(page.locator('.subs-player__bar .pill')).toHaveText('1 / 6');
  await expect(page.locator('#subs-question-instruction')).toHaveText('Listen, then choose what you heard.');
  const optionsLang = await page.locator('.subs-option__text').first().getAttribute('lang');
  expect(optionsLang).toBe('ja');

  const kinds: string[] = [];
  for (let position = 1; position <= 2; position += 1) {
    await expect(page.locator('.subs-player__bar .pill')).toHaveText(`${position} / 6`);
    kinds.push(await playDrill(page, JP_LINES, 'ja'));
    await expect(page.locator('.subs-feedback__count')).toContainText(`${position} of 6`);
    await page.locator('[data-subs-next]').click();
  }
  expect(kinds).toEqual(['listen', 'cloze']);
  expect(await page.evaluate(() => window.__spokenUtterances.length)).toBeGreaterThanOrEqual(1);
  expect(await page.evaluate(() => window.__spokenUtterances.every((u) => u.lang === 'ja-JP'))).toBe(true);

  // Mid-session snapshot lives in IndexedDB; reloading returns to Anime Lab with a Resume button.
  db = await readLocalDb(page);
  expect(db.progress).toHaveLength(1);
  expect(db.progress[0].deckId).toBe(deckId);
  expect(db.progress[0].resume?.drillIndex).toBe(2);
  expect(db.progress[0].resume?.records).toHaveLength(2);
  expect(db.progress[0].resume?.records.every((record) => record.correct)).toBe(true);
  expect(db.progress[0].resume?.records[0].drillId.startsWith('listen:')).toBe(true);
  expect(db.progress[0].resume?.records[1].drillId.startsWith('cloze:')).toBe(true);

  await page.reload();
  await openDecksTab(page);
  cards = page.locator('li.subs-deck[data-subs-deck-id]');
  const resumedCard = cards.first();
  await expect(resumedCard.locator('.subs-deck__resume')).toContainText('In progress · drill 3 of 6');
  await expect(resumedCard.locator('[data-subs-start]')).toHaveAttribute('data-subs-start', 'resume');
  await expect(resumedCard.locator('[data-subs-start]')).toContainText('Resume session');
  await expect(resumedCard.locator('[data-subs-restart]')).toBeVisible();
  await expect(resumedCard.locator('.subs-deck__stats dd').nth(1)).toHaveText('0');

  // Resume restores the exact drill (position, kind and prompt).
  await resumedCard.locator('[data-subs-start]').click();
  await expect(page.locator('.subs-player__bar .pill')).toHaveText('3 / 6');
  const thirdKind = await page.locator('[data-subs-player]').getAttribute('data-subs-kind');
  const thirdInstruction = clean(await page.locator('#subs-question-instruction').innerText());
  expect(thirdKind).toBe('shadow');
  expect(thirdInstruction).toBe('Listen to the model line, repeat it aloud, then mark it done.');
  kinds.push(await playDrill(page, JP_LINES, 'ja'));
  await page.locator('[data-subs-next]').click();

  for (let position = 4; position <= 6; position += 1) {
    await expect(page.locator('.subs-player__bar .pill')).toHaveText(`${position} / 6`);
    kinds.push(await playDrill(page, JP_LINES, 'ja'));
    await page.locator('[data-subs-next]').click();
  }
  expect(kinds).toHaveLength(6);
  expect(kinds.filter((kind) => kind === 'listen')).toHaveLength(2);
  expect(kinds.filter((kind) => kind === 'cloze')).toHaveLength(2);
  expect(kinds.filter((kind) => kind === 'shadow')).toHaveLength(2);
  expect(kinds).not.toContain('meaning');

  // Result screen: clean sheet.
  await expect(page.locator('[data-subs-player][data-subs-done]')).toBeVisible();
  await expect(page.locator('.subs-result')).toBeVisible();
  await expect(page.locator('.subs-result .subs-ring__value')).toHaveText('100%');
  await expect(page.locator('.subs-result')).toContainText('6 / 6');
  await expect(page.locator('.subs-result')).toContainText('Clean sheet — nicely done');
  await expect(page.locator('.subs-result .result-note')).toContainText('lives only in this browser and is never synced to an account');
  await expect(page.locator('[data-subs-study-again]')).toBeVisible();
  db = await readLocalDb(page);
  expect(db.progress).toHaveLength(1);
  expect(db.progress[0]).toMatchObject({ deckId, sessions: 1, bestScore: 100, lastScore: 100, resume: null });
  expect(db.progress[0].lastStudiedAt).toBeGreaterThan(0);

  // Back to the library: the card shows best score + session count and no resume line.
  await page.locator('[data-subs-back]').click();
  await expect(page.locator('[data-subs-library]')).toBeVisible();
  const finishedCard = page.locator(`li.subs-deck[data-subs-deck-id="${deckId}"]`);
  await expect(finishedCard.locator('.subs-deck__stats dd').nth(0)).toHaveText('100%');
  await expect(finishedCard.locator('.subs-deck__stats dd').nth(1)).toHaveText('1');
  await expect(finishedCard.locator('.subs-deck__resume')).toHaveCount(0);
  await expect(finishedCard.locator('[data-subs-start]')).toHaveAttribute('data-subs-start', 'new');
  await expect(finishedCard.locator('[data-subs-restart]')).toHaveCount(0);

  // Delete the deck (with confirmation): deck and its progress are removed from IndexedDB.
  await finishedCard.locator('[data-subs-delete]').click();
  const confirm = page.locator('.subs-confirm--deck');
  await expect(confirm).toContainText('Delete “Hidamari Picnic” and its local progress? This can’t be undone.');
  await confirm.locator('[data-subs-confirm-delete]').click();
  await expect(page.locator('li.subs-deck')).toHaveCount(0);
  await expect(page.locator('.subs-empty__title')).toHaveText('No subtitle decks yet');
  db = await readLocalDb(page);
  expect(db.decks).toHaveLength(0);
  expect(db.progress).toHaveLength(0);
});

test('imports bilingual VTT and separate JP/EN files, shows alignment notes, runs all four drill kinds, and never sends subtitle text over the network', async ({
  page,
}) => {
  await installSpeechStub(page, { voices: 'ja' });
  await seedApp(page, buildSeedState());
  const username = uniqueName('sub');
  await registerViaHeader(page, username);
  await waitForSaved(page);
  await openDecksTab(page);

  // Start capturing every network request from here on (imports, session, a state sync).
  const captured: { url: string; method: string; body: string }[] = [];
  page.on('request', (request) => {
    captured.push({ url: request.url(), method: request.method(), body: request.postData() ?? '' });
  });

  /* ---- Deck 1: single-file bilingual VTT (JP + EN lines inside each cue) ---- */
  let dialog = await openImportDialog(page);
  await dialog
    .locator('[data-subs-jp-file]')
    .setInputFiles({ name: 'matsuri.ep01.vtt', mimeType: 'text/vtt', buffer: Buffer.from(BILINGUAL_INLINE_VTT, 'utf8') });
  let preview = dialog.locator('[data-subs-preview]');
  await expect(preview).toBeVisible();
  await expect(preview.locator('[data-subs-preview-cues]')).toHaveText('4');
  await expect(preview.locator('[data-subs-preview-mode]')).toHaveText('Bilingual lines inside each cue');
  await expect(await previewValue(preview, 'Language')).toHaveText('Japanese + English');
  await expect(await previewValue(preview, 'Detected')).toHaveText('VTT');
  await expect(preview).toContainText('Listening and meaning drills use English; the cloze hint shows the translation.');
  await expect(preview.locator('.subs-cue-preview__row')).toHaveCount(3);
  await expect(preview.locator('.subs-cue-preview__row').nth(0).locator('.subs-cue-preview__jp')).toHaveText(JP_LINES[0][0]);
  await expect(preview.locator('.subs-cue-preview__row').nth(0).locator('.subs-cue-preview__en')).toHaveText(JP_LINES[0][1]);
  await expect(preview.locator('.subs-cue-preview__more')).toHaveText('+ 1 more cues');
  // Tags, ASS overrides and cue ids were stripped from the cue text (cue 4 uses them in the fixture).
  await expect(await previewValue(preview, 'Mode')).toHaveText('Bilingual lines inside each cue');
  const titleInput = dialog.locator('[data-subs-title]');
  await expect(titleInput).toHaveValue('matsuri ep01');
  await titleInput.fill('Matsuri Bilingual');
  await dialog.locator('[data-subs-save]').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  /* ---- Deck 2: separate JP SRT + EN VTT with an offset, a missing EN cue and an extra EN cue ---- */
  dialog = await openImportDialog(page);
  await dialog
    .locator('[data-subs-jp-file]')
    .setInputFiles({ name: 'festival.ep02.ja.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(JP_FOUR_SRT, 'utf8') });
  await expect(dialog.locator('[data-subs-preview]')).toBeVisible();
  await dialog
    .locator('[data-subs-en-file]')
    .setInputFiles({ name: 'festival.ep02.en.vtt', mimeType: 'text/vtt', buffer: Buffer.from(EN_SEPARATE_VTT, 'utf8') });
  preview = dialog.locator('[data-subs-preview]');
  await expect(preview.locator('[data-subs-preview-mode]')).toHaveText('Japanese file paired with English file');
  await expect(preview.locator('[data-subs-preview-cues]')).toHaveText('4');
  await expect(await previewValue(preview, 'Language')).toHaveText('Japanese + English');
  await expect(await previewValue(preview, 'Detected')).toHaveText('SRT + VTT');
  const previewMeta = preview.locator('.subs-preview__meta');
  await expect(previewMeta).toContainText('2 English cues had no Japanese match and were skipped.');
  await expect(previewMeta).toContainText('Listening and meaning drills use English; the cloze hint shows the translation.');

  const alignment = dialog.locator('[data-subs-alignment]');
  await expect(alignment).toBeVisible();
  await expect(alignment.locator('.subs-alignment__title')).toContainText('Alignment check: 3 of 4 cues paired with English · 2 to review');
  await expect(alignment.locator('.subs-alignment__list li')).toHaveCount(2);
  await expect(alignment.locator('li.is-offset')).toHaveCount(1);
  await expect(alignment.locator('li.is-offset')).toContainText('Japanese at 0:01 ↔ English at 0:01 (0.8s offset)');
  await expect(alignment.locator('li.is-unmatched')).toHaveCount(1);
  await expect(alignment.locator('li.is-unmatched')).toContainText('Japanese cue at 0:13 has no matching English cue');
  // Cue 1 preview shows the paired English line even though it is 0.8s later.
  await expect(preview.locator('.subs-cue-preview__row').nth(0).locator('.subs-cue-preview__en')).toHaveText(JP_LINES[0][1]);
  await expect(preview.locator('.subs-cue-preview__row').nth(1).locator('.subs-cue-preview__en')).toHaveText(JP_LINES[1][1]);
  await expect(preview.locator('.subs-cue-preview__row').nth(2).locator('.subs-cue-preview__en')).toHaveText(JP_LINES[2][1]);

  const festivalTitle = dialog.locator('[data-subs-title]');
  await expect(festivalTitle).toHaveValue('festival ep02');
  await festivalTitle.fill('Festival Bilingual');
  await dialog.locator('[data-subs-save]').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Library lists both decks with their source details.
  const cards = page.locator('li.subs-deck[data-subs-deck-id]');
  await expect(cards).toHaveCount(2);
  const festivalCard = cards.filter({ hasText: 'Festival Bilingual' });
  await expect(festivalCard.locator('.subs-deck__meta')).toContainText('JP + EN');
  await expect(festivalCard.locator('.subs-deck__meta')).toContainText('4 cues');
  await expect(festivalCard.locator('.subs-deck__meta')).toContainText('separate English file');
  await expect(festivalCard.locator('.subs-deck__meta')).toContainText('SRT');
  await expect(festivalCard.locator('.subs-deck__files')).toHaveText('festival.ep02.ja.srt + festival.ep02.en.vtt');
  const inlineCard = cards.filter({ hasText: 'Matsuri Bilingual' });
  await expect(inlineCard.locator('.subs-deck__meta')).toContainText('inline bilingual');
  await expect(inlineCard.locator('.subs-deck__meta')).toContainText('VTT');

  // IndexedDB holds the stripped, paired cues: cue 4 fell back to Japanese only.
  let db = await readLocalDb(page);
  expect(db.decks).toHaveLength(2);
  const festivalDeck = db.decks.find((deck) => deck.title === 'Festival Bilingual')!;
  expect(festivalDeck.hasEnglish).toBe(true);
  expect(festivalDeck.cues).toHaveLength(4);
  expect(festivalDeck.cues[0]).toMatchObject({ jp: JP_LINES[0][0], en: JP_LINES[0][1], startMs: 1000 });
  expect(festivalDeck.cues[1]).toMatchObject({ jp: JP_LINES[1][0], en: JP_LINES[1][1] });
  expect(festivalDeck.cues[2]).toMatchObject({ jp: JP_LINES[2][0], en: JP_LINES[2][1] });
  expect(festivalDeck.cues[3].jp).toBe(JP_LINES[3][0]);
  expect(festivalDeck.cues[3].en).toBeUndefined();
  expect(festivalDeck.source).toMatchObject({
    format: 'srt',
    englishFormat: 'vtt',
    jpFileName: 'festival.ep02.ja.srt',
    enFileName: 'festival.ep02.en.vtt',
    bilingual: 'separate',
    originalCueCount: 4,
    unmatchedEnglish: 2,
  });
  const inlineDeck = db.decks.find((deck) => deck.title === 'Matsuri Bilingual')!;
  expect(inlineDeck.hasEnglish).toBe(true);
  // Tags and ASS overrides were stripped when importing the VTT.
  expect(inlineDeck.cues.map((cue) => cue.jp)).toEqual(JP_LINES.slice(0, 4).map(([jp]) => jp));
  expect(inlineDeck.cues.map((cue) => cue.en)).toEqual(JP_LINES.slice(0, 4).map(([, en]) => en));
  expect(inlineDeck.source).toMatchObject({ format: 'vtt', bilingual: 'inline', jpFileName: 'matsuri.ep01.vtt', originalCueCount: 4 });

  // Decks persist across a reload (IndexedDB) and are absent from game state + localStorage.
  await page.reload();
  await openDecksTab(page);
  await expect(page.locator('li.subs-deck[data-subs-deck-id]')).toHaveCount(2);

  const secrets = [
    ...JP_LINES.flat(),
    'Matsuri Bilingual',
    'Festival Bilingual',
    'matsuri.ep01.vtt',
    'festival.ep02.ja.srt',
    'Another line with no Japanese partner.',
    'This line has no Japanese partner.',
  ];
  await expectNoFixtureTextInLocalStorage(page, secrets);
  expect(JSON.stringify((await readState(page)).anime ?? {})).not.toContain('Festival Bilingual');

  // Trigger a real account sync while the decks exist: open and leave an anime episode.
  // The PUT /api/progress payload must not contain any subtitle text.
  await page.locator('[data-anime-mode="series"]').click();
  await expect(page.locator('#anime-mode-panel-series')).toBeVisible();
  await page.locator('[data-anime-open-episode="an-n5-e1"]').click();
  await expect(page.locator('.anime-player')).toBeVisible();
  await page.locator('.anime-player__exit').click();
  await expect(page.locator('.page--anime')).toBeVisible();
  await waitForServerProgress(page, (progress) => progress.anime?.resume?.episodeId === 'an-n5-e1');
  await waitForSaved(page);
  expect(captured.some((request) => request.method === 'PUT' && request.url.endsWith('/api/progress'))).toBe(true);

  // Run a full session on the separate-files deck: listen → meaning → cloze → shadow.
  await page.locator('[data-anime-mode="decks"]').click();
  await expect(page.locator('#anime-mode-panel-decks')).toBeVisible();
  const festivalNow = page.locator('li.subs-deck[data-subs-deck-id]').filter({ hasText: 'Festival Bilingual' });
  await festivalNow.locator('[data-subs-start="new"]').click();
  await expect(page.locator('[data-subs-player]')).toBeVisible();
  const kinds: string[] = [];
  for (let position = 1; position <= 4; position += 1) {
    await expect(page.locator('.subs-player__bar .pill')).toHaveText(`${position} / 4`);
    kinds.push(await playDrill(page, JP_LINES, 'ja'));
    await page.locator('[data-subs-next]').click();
  }
  expect(kinds).toEqual(['listen', 'meaning', 'cloze', 'shadow']);

  // Result screen + local progress.
  await expect(page.locator('[data-subs-player][data-subs-done]')).toBeVisible();
  await expect(page.locator('.subs-result .subs-ring__value')).toHaveText('100%');
  await expect(page.locator('.subs-result')).toContainText('4 / 4');
  await expect(page.locator('.subs-result')).toContainText('Best score for this deck');
  db = await readLocalDb(page);
  expect(db.progress).toHaveLength(1);
  expect(db.progress[0]).toMatchObject({ deckId: festivalDeck.id, sessions: 1, bestScore: 100, lastScore: 100, resume: null });

  await page.locator('[data-subs-back]').click();
  await expect(page.locator('[data-subs-library]')).toBeVisible();
  const festivalAfter = page.locator(`li.subs-deck[data-subs-deck-id="${festivalDeck.id}"]`);
  await expect(festivalAfter.locator('.subs-deck__stats dd').nth(0)).toHaveText('100%');
  await expect(festivalAfter.locator('.subs-deck__stats dd').nth(1)).toHaveText('1');
  await waitForSaved(page);

  // Privacy: subtitle text never appeared in any request URL/body, nor in the synced account progress.
  expect(captured.length).toBeGreaterThan(5);
  for (const request of captured) {
    if (!request.url.startsWith('http')) continue;
    expect(new URL(request.url).origin, `unexpected origin for ${request.url}`).toBe('http://127.0.0.1:4173');
    if (request.url.includes('/api/')) {
      expect(new URL(request.url).pathname, `no API route for subtitles: ${request.url}`).not.toMatch(/subtitle|deck/i);
    }
    for (const secret of secrets) {
      expect(request.url, `request URL leaked “${secret}”`).not.toContain(secret);
      expect(request.url, `request URL leaked “${secret}”`).not.toContain(encodeURIComponent(secret));
      expect(request.body, `${request.method} ${request.url} leaked “${secret}”`).not.toContain(secret);
    }
  }
  const synced = await readServerProgress(page);
  expect(synced.status).toBe(200);
  const serverDump = JSON.stringify(synced.progress ?? {});
  for (const secret of secrets) {
    expect(serverDump, `server progress leaked “${secret}”`).not.toContain(secret);
  }
  expect(serverDump).not.toContain('deck-');
  await expectNoFixtureTextInLocalStorage(page, secrets);
});

test('shows a readable listening fallback without a Japanese voice, counts revealed cloze answers as misses, and rejects unusable files', async ({
  page,
}) => {
  await installSpeechStub(page, { voices: 'none' });
  await seedApp(page, buildSeedState());
  await openDecksTab(page);

  /* ---- Import dialog: clear error messages for unusable files ---- */
  const dialog = await openImportDialog(page);
  await expect(dialog.locator('[data-subs-import]')).toBeVisible();
  const error = dialog.locator('[data-subs-import-error]');

  await dialog
    .locator('[data-subs-jp-file]')
    .setInputFiles({ name: 'too-big.srt', mimeType: 'application/x-subrip', buffer: Buffer.alloc(2 * 1024 * 1024 + 64, 0x61) });
  await expect(error).toContainText('The Japanese subtitle file is larger than the 2 MB limit.');
  await expect(dialog.locator('[data-subs-preview]')).toHaveCount(0);
  await expect(dialog.locator('[data-subs-save]')).toHaveCount(0);

  await dialog
    .locator('[data-subs-jp-file]')
    .setInputFiles({ name: 'english-only.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(EN_ONLY_SRT, 'utf8') });
  await expect(error).toContainText('No Japanese lines were found in this file. Check that it contains Japanese subtitles, or add the English file separately.');
  await expect(dialog.locator('[data-subs-preview]')).toHaveCount(0);

  // Valid Japanese-only SRT in the first slot, then a Japanese-only file in the English slot.
  await dialog
    .locator('[data-subs-jp-file]')
    .setInputFiles({ name: 'jp-only.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(JP_ONLY_SRT, 'utf8') });
  await expect(dialog.locator('[data-subs-preview]')).toBeVisible();
  await expect(error).toHaveCount(0);
  await dialog
    .locator('[data-subs-en-file]')
    .setInputFiles({ name: 'not-english.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(JP_ONLY_SRT, 'utf8') });
  await expect(error).toContainText('The English subtitle file has no English lines.');
  await expect(dialog.locator('[data-subs-preview]')).toHaveCount(0);

  // Removing the wrong English file restores the Japanese-only preview, then swap in the bilingual VTT.
  await dialog.locator('[data-subs-en-file]').setInputFiles([]);
  await expect(dialog.locator('[data-subs-preview]')).toBeVisible();
  await dialog
    .locator('[data-subs-jp-file]')
    .setInputFiles({ name: 'matsuri.ep01.vtt', mimeType: 'text/vtt', buffer: Buffer.from(BILINGUAL_INLINE_VTT, 'utf8') });
  const preview = dialog.locator('[data-subs-preview]');
  await expect(preview.locator('[data-subs-preview-cues]')).toHaveText('4');
  await expect(preview.locator('[data-subs-preview-mode]')).toHaveText('Bilingual lines inside each cue');
  await expect(error).toHaveCount(0);
  await dialog.locator('[data-subs-title]').fill('Matsuri inline');
  await dialog.locator('[data-subs-save]').click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  const card = page.locator('li.subs-deck[data-subs-deck-id]');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.subs-deck__title')).toHaveText('Matsuri inline');
  await expect(card.locator('.subs-deck__meta')).toContainText('JP + EN');
  await expect(card.locator('.subs-deck__meta')).toContainText('4 cues');
  await expect(card.locator('.subs-deck__meta')).toContainText('inline bilingual');
  await expect(card.locator('.subs-deck__meta')).toContainText('VTT');

  /* ---- Session without any Japanese voice ---- */
  await card.locator('[data-subs-start="new"]').click();
  await expect(page.locator('[data-subs-player]')).toBeVisible();
  const kinds: string[] = [];

  // Drill 1 — listening: the notice explains why audio can't play and the line is shown as text
  // (both are asserted inside playDrill while the question is still on screen).
  await expect(page.locator('.subs-player__bar .pill')).toHaveText('1 / 4');
  kinds.push(await playDrill(page, JP_LINES, 'none'));
  const revealText = clean(await page.locator('[data-subs-feedback="correct"] .subs-feedback__reveal').innerText());
  expect(JP_LINES.some(([jp]) => revealText.includes(`「${jp}」`)), 'feedback should reveal the heard line').toBe(true);
  await page.locator('[data-subs-next]').click();

  // Drill 2 — meaning works without any audio.
  await expect(page.locator('.subs-player__bar .pill')).toHaveText('2 / 4');
  kinds.push(await playDrill(page, JP_LINES, 'none'));
  await page.locator('[data-subs-next]').click();

  // Drill 3 — cloze: Show answer counts as a miss and reveals the full sentence with the answer.
  await expect(page.locator('.subs-player__bar .pill')).toHaveText('3 / 4');
  await expect(page.locator('[data-subs-player]')).toHaveAttribute('data-subs-kind', 'cloze');
  expect(kinds).toEqual(['listen', 'meaning']);
  const clozeSentence = clean(await page.locator('[data-subs-question-prompt]').innerText());
  expect(clozeSentence).toContain(BLANK_MARKER);
  const clozeAnswer = solveCloze(clozeSentence, JP_LINES.map(([jp]) => jp));
  expect(clozeAnswer, `cloze answer for “${clozeSentence}”`).toBeTruthy();
  const clozeLine = JP_LINES.find(([jp]) => jp.replace(clozeAnswer!, BLANK_MARKER) === clozeSentence);
  expect(clozeLine, 'cloze sentence should come from the deck').toBeTruthy();
  // Bilingual deck: the English translation is offered as a hint.
  await expect(page.locator('.subs-prompt__hint')).toContainText('Hint:');
  await expect(page.locator('.subs-prompt__hint')).toContainText(clozeLine![1]);
  await expect(page.locator('[data-subs-cloze-check]')).toBeDisabled();
  await page.locator('[data-subs-cloze-reveal]').click();
  const wrong = page.locator('[data-subs-feedback="wrong"]');
  await expect(wrong).toBeVisible();
  await expect(wrong.locator('.subs-feedback__verdict')).toContainText(`Not quite — the answer is ${clozeAnswer}`);
  await expect(wrong.locator('.subs-feedback__reveal')).toContainText(`【${clozeAnswer}】`);
  await expect(wrong.locator('.subs-feedback__explain')).toContainText(clozeLine![0]);
  await expect(wrong.locator('.subs-feedback__explain')).toContainText(clozeLine![1]);
  await expect(wrong.locator('.subs-feedback__count')).toHaveText('Cloze · 3 of 4');
  await page.locator('[data-subs-next]').click();

  // Drill 4 — shadowing still works without a voice: the play button reports the missing voice,
  // and confirming the spoken attempt completes the drill.
  await expect(page.locator('.subs-player__bar .pill')).toHaveText('4 / 4');
  expect(await playDrill(page, JP_LINES, 'none')).toBe('shadow');

  // Finish: three of four correct → 75%, stored locally with no resume snapshot.
  await page.locator('[data-subs-next]').click();
  await expect(page.locator('[data-subs-player][data-subs-done]')).toBeVisible();
  await expect(page.locator('.subs-result .subs-ring__value')).toHaveText('75%');
  await expect(page.locator('.subs-result')).toContainText('3 / 4');
  await expect(page.locator('.subs-result')).toContainText('1 to practice again');
  await expect(page.locator('.subs-result .result-note')).toContainText('never synced to an account');
  const db = await readLocalDb(page);
  expect(db.progress).toHaveLength(1);
  expect(db.progress[0]).toMatchObject({ sessions: 1, bestScore: 75, lastScore: 75, resume: null });

  // Back to the library: stats update; then Clear all removes decks and progress.
  await page.locator('[data-subs-back]').click();
  await expect(page.locator('[data-subs-library]')).toBeVisible();
  const afterCard = page.locator('li.subs-deck[data-subs-deck-id]');
  await expect(afterCard.locator('.subs-deck__stats dd').nth(0)).toHaveText('75%');
  await expect(afterCard.locator('.subs-deck__stats dd').nth(1)).toHaveText('1');
  await expect(afterCard.locator('.subs-deck__resume')).toHaveCount(0);

  await page.locator('[data-subs-clear-all]').click();
  const clearConfirm = page.locator('.subs-confirm').filter({ hasText: 'Remove all 1 imported deck and their local progress from this browser? This can’t be undone.' });
  await expect(clearConfirm).toBeVisible();
  await clearConfirm.locator('[data-subs-confirm-clear]').click();
  await expect(page.locator('li.subs-deck')).toHaveCount(0);
  await expect(page.locator('.subs-empty__title')).toHaveText('No subtitle decks yet');
  await expect(page.locator('[data-subs-clear-all]')).toHaveCount(0);
  const cleared = await readLocalDb(page);
  expect(cleared.decks).toHaveLength(0);
  expect(cleared.progress).toHaveLength(0);
  expect(await page.evaluate((key) => window.localStorage.getItem(key) !== null, STORAGE_KEY)).toBe(true);
});
