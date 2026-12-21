import { expect, test, type Page } from '@playwright/test';
import { GRAMMAR, KANA, LESSONS, PASSAGES, VOCAB } from '../../src/data';
import {
  answerQuestion,
  buildSeedState,
  completeOnboarding,
  continueFeedback,
  finishSession,
  installSpeechStub,
  lessonIdsThrough,
  readState,
  seedApp,
  type AnswerInfo,
} from './helpers';

test('onboarding, a full lesson with a retry, progression and persistence', async ({ page }) => {
  await completeOnboarding(page, 'Quick sip');

  let state = await readState(page);
  expect(state.onboarded).toBe(true);
  expect(state.dailyGoal).toBe(40);

  await expect(page.locator('#hero-title')).toHaveText('First Voices');
  await expect(page.locator('.lesson-card')).toHaveCount(54);
  await expect(page.locator('[data-lesson-id="h1"]')).toHaveAttribute('data-status', 'current');
  await expect(page.locator('[data-lesson-id="h2"]')).toBeDisabled();

  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await expect(page.locator('.hearts .heart.is-full')).toHaveCount(3);
  await expect(page.locator('.session__progress-count')).toHaveText('1 / 10');

  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback--correct')).toBeVisible();
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await expect(page.locator('.xp-pop')).toHaveText('+10 XP');
  state = await readState(page);
  expect(state.xp).toBe(10);
  await continueFeedback(page);
  await expect(page.locator('.session__progress-count')).toHaveText('2 / 10');

  await answerQuestion(page, 'wrong');
  await expect(page.locator('.feedback--wrong')).toBeVisible();
  await expect(page.locator('.feedback__title')).toHaveText('Not quite');
  await expect(page.locator('.feedback__explain')).not.toBeEmpty();
  await expect(page.locator('.feedback__note')).toContainText('One heart spent');
  await expect(page.locator('.hearts .heart.is-full')).toHaveCount(2);
  state = await readState(page);
  expect(state.xp).toBe(10);
  await continueFeedback(page);

  await answerQuestion(page, 'correct');
  await continueFeedback(page);
  await expect(page.locator('.session__progress-count')).toHaveText('4 / 10');
  await answerQuestion(page, 'correct');
  await continueFeedback(page);

  await expect(page.locator('.tag--retry')).toBeVisible();
  await expect(page.locator('.session__progress-count')).toHaveText('Practice again');
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__title')).toHaveText('Correction made!');
  await expect(page.locator('.xp-pop')).toHaveText('+5 XP');
  state = await readState(page);
  expect(state.xp).toBe(35);
  await continueFeedback(page);

  await finishSession(page);
  await expect(page.locator('.result-card')).toBeVisible();
  await expect(page.locator('.result-title')).toHaveText('Outstanding!');
  await expect(page.locator('.result-ring-value')).toContainText('90');
  await expect(page.locator('.result-stat__value--xp')).toHaveText('+115 XP');
  await expect(page.getByRole('button', { name: /Next lesson: Smooth Sailing/ })).toBeVisible();

  state = await readState(page);
  expect(state.xp).toBe(115);
  expect(state.lessons.h1.completed).toBe(true);
  expect(state.lessons.h1.bestAccuracy).toBe(90);
  expect(state.reviewSessions).toBe(0);

  await page.getByRole('button', { name: 'Back to the path' }).click();
  await expect(page.locator('.page--learn')).toBeVisible();
  await expect(page.locator('[data-lesson-id="h1"]')).toHaveAttribute('data-status', 'completed');
  await expect(page.locator('[data-lesson-id="h2"]')).toHaveAttribute('data-status', 'current');
  await expect(page.locator('[data-lesson-id="h2"]')).toBeEnabled();
  await expect(page.locator('[data-lesson-id="h3"]')).toBeDisabled();
  await expect(page.locator('#hero-title')).toHaveText('Smooth Sailing');

  await page.reload();
  await expect(page.locator('.page--learn')).toBeVisible();
  await expect(page.locator('#hero-title')).toHaveText('Smooth Sailing');
  await expect(page.locator('[data-lesson-id="h1"]')).toHaveAttribute('data-status', 'completed');
  await expect(page.locator('[data-lesson-id="h2"]')).toHaveAttribute('data-status', 'current');
  state = await readState(page);
  expect(state.xp).toBe(115);
});

test('hearts run out, refill for free, and an exited session is not completed', async ({ page }) => {
  await seedApp(page, buildSeedState());
  await expect(page.locator('.page--learn')).toBeVisible();
  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();

  for (let i = 0; i < 3; i += 1) {
    await answerQuestion(page, 'wrong');
    await expect(page.locator('.feedback--wrong')).toBeVisible();
    if (i === 2) {
      await expect(page.locator('.hearts .heart.is-full')).toHaveCount(0);
      await expect(page.locator('.feedback__note')).toContainText('quick breather');
    }
    await continueFeedback(page);
  }

  await expect(page.locator('.breathe')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Take a breath.' })).toBeVisible();
  await expect(page.locator('.hearts .heart.is-full')).toHaveCount(0);

  await page.getByRole('button', { name: /Refill hearts/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await expect(page.locator('.hearts .heart.is-full')).toHaveCount(3);
  await expect(page.locator('.tag--retry')).toBeVisible();
  await expect(page.locator('.session__progress-count')).toHaveText('Practice again');

  await page.getByRole('button', { name: 'Exit session' }).click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Leave this session?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep going' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.question-card')).toBeVisible();

  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Leave session' }).click();
  await expect(page.locator('.page--learn')).toBeVisible();
  await expect(page.locator('[data-lesson-id="h1"]')).toHaveAttribute('data-status', 'current');

  const state = await readState(page);
  expect(state.lessons.h1).toBeUndefined();
  expect(state.xp).toBe(0);
  expect(Object.keys(state.items).length).toBeGreaterThan(0);
  expect(Object.values(state.items).every((item) => item.wrong === 1 && item.mastery === 0)).toBe(true);
});

test('review due items, weak-spot fallback, and resetting from Progress', async ({ page }) => {
  const state = buildSeedState({
    xp: 50,
    completedLessons: ['h1'],
    items: {
      'h-a-a': {
        seen: 1,
        mastery: 1,
        correct: 0,
        wrong: 1,
        dueAt: Date.now() - 5_000,
        lastSeenAt: Date.now() - 30_000,
        lastWrongAt: Date.now() - 30_000,
        intervalDays: 0,
      },
    },
  });
  await seedApp(page, state);
  await expect(page.locator('#hero-title')).toHaveText('Smooth Sailing');

  await page.locator('.sidebar .side-nav').filter({ hasText: 'Review' }).click();
  await expect(page.getByRole('heading', { name: 'Review Garden' })).toBeVisible();
  await expect(page.locator('.review-hero__count')).toHaveText('1');
  await expect(page.locator('.review-hero__title')).toContainText('1 item ready to review');
  await expect(page.locator('.review-lists .panel').first().locator('.item-row')).toHaveCount(1);
  await expect(page.locator('.review-lists .panel').first().locator('.item-row__main')).toHaveText('あ');
  await expect(page.locator('.review-lists .panel').first().locator('.item-row__due')).toHaveText('Ready now');
  await expect(page.locator('.review-lists .panel').first().locator('.item-row .speak-btn--row')).toHaveCount(1);
  await expect(page.locator('.review-lists .panel').first().locator('.item-row .speak-btn--row')).toHaveAttribute(
    'aria-label',
    'Play pronunciation: あ',
  );
  await expect(page.locator('.review-lists .panel').nth(1).locator('.empty-note')).toContainText('already waiting');

  await page.getByRole('button', { name: /Start Smart Review/ }).click();
  await expect(page.locator('.session__progress-title')).toHaveText('Smart Review');
  await expect(page.locator('.session__progress-count')).toHaveText('1 / 1');
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await continueFeedback(page);
  await expect(page.locator('.result-card')).toBeVisible();
  await expect(page.locator('.result-ring-value')).toContainText('100');
  await expect(page.locator('.result-stat__value--xp')).toHaveText('+20 XP');

  let saved = await readState(page);
  expect(saved.reviewSessions).toBe(1);
  expect(saved.xp).toBe(70);
  expect(saved.items['h-a-a'].mastery).toBe(2);
  expect(saved.items['h-a-a'].dueAt).toBeGreaterThan(Date.now());

  await page.getByRole('button', { name: 'Back to review garden' }).click();
  await expect(page.locator('.page--review')).toBeVisible();
  await expect(page.locator('.review-hero__title')).toHaveText('Nothing is due just yet');
  await expect(page.locator('.review-hero__text')).toContainText('least securely');
  await expect(page.locator('.review-hero .btn')).toHaveText(/Start Weak-Spot Review/);
  await expect(page.locator('.review-lists .panel').nth(1).locator('.item-row')).toHaveCount(1);
  await expect(page.locator('.review-lists .panel').nth(1).locator('.item-row__miss')).toHaveText('Missed 1×');
  await expect(page.locator('.review-lists .panel').nth(1).locator('.item-row .speak-btn--row')).toHaveCount(1);

  await page.getByRole('button', { name: /Start Weak-Spot Review/ }).click();
  await expect(page.locator('.session__progress-title')).toHaveText('Weak-Spot Review');
  await finishSession(page);
  await expect(page.locator('.result-card')).toBeVisible();
  await page.getByRole('button', { name: 'Back to review garden' }).click();
  saved = await readState(page);
  expect(saved.reviewSessions).toBe(2);
  expect(saved.xp).toBe(90);

  await page.locator('.sidebar .side-nav').filter({ hasText: 'Progress' }).click();
  await expect(page.getByRole('heading', { name: 'Look how far you’ve come' })).toBeVisible();
  await page.getByRole('button', { name: /Reset all progress/ }).click();
  let dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Reset all progress?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep my progress' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.page--progress')).toBeVisible();

  await page.getByRole('button', { name: /Reset all progress/ }).click();
  dialog = page.locator('dialog[open]');
  await dialog.getByRole('button', { name: 'Erase everything' }).click();
  await expect(page.getByRole('heading', { name: /Learn Japanese/ })).toBeVisible();
  saved = await readState(page);
  expect(saved.onboarded).toBe(false);
  expect(saved.xp).toBe(0);
  expect(saved.lessons).toEqual({});
  expect(saved.items).toEqual({});
  expect(saved.reviewSessions).toBe(0);
});

test('settings, help, daily goal, sound toggle, and keyboard shortcuts', async ({ page }) => {
  await seedApp(page, buildSeedState());
  await expect(page.locator('.page--learn')).toBeVisible();

  await page.locator('.sidebar .side-util').filter({ hasText: 'How to play' }).click();
  await expect(page.locator('dialog[open]').getByRole('heading', { name: 'How to play' })).toBeVisible();
  await expect(page.locator('dialog[open] .shortcut-grid')).toContainText('Pick an answer');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await page.locator('.sidebar .side-util').filter({ hasText: 'Settings' }).click();
  await expect(page.locator('dialog[open]').getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.getByRole('radio', { name: /Deep dive/ }).click();
  let saved = await readState(page);
  expect(saved.dailyGoal).toBe(120);
  const sfx = page.getByRole('switch', { name: 'Sound effects' });
  await expect(sfx).toHaveAttribute('aria-checked', 'true');
  await sfx.click();
  await expect(sfx).toHaveAttribute('aria-checked', 'false');
  saved = await readState(page);
  expect(saved.sfx).toBe(false);

  const autoSpeak = page.getByRole('switch', { name: 'Speak words automatically' });
  await expect(autoSpeak).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('dialog[open] .settings__voice')).toContainText('Japanese browser voice');
  await autoSpeak.click();
  await expect(autoSpeak).toHaveAttribute('aria-checked', 'false');
  saved = await readState(page);
  expect(saved.autoSpeak).toBe(false);
  await autoSpeak.click();
  await expect(autoSpeak).toHaveAttribute('aria-checked', 'true');
  saved = await readState(page);
  expect(saved.autoSpeak).toBe(true);

  await page.locator('dialog[open]').getByRole('button', { name: /Open guide/ }).click();
  await expect(page.locator('dialog[open]').getByRole('heading', { name: 'How to play' })).toBeVisible();
  await expect(page.locator('dialog[open]')).toContainText('Pronunciation & audio');
  await page.locator('dialog[open]').getByRole('button', { name: 'Close dialog' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await page.locator('.sidebar .side-util').filter({ hasText: 'Settings' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: /Reset/ }).click();
  await expect(page.locator('dialog[open]').getByRole('heading', { name: 'Reset all progress?' })).toBeVisible();
  await page.locator('dialog[open]').getByRole('button', { name: 'Keep my progress' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.locator('.feedback')).toBeVisible();
  await expect(page.locator('.option.is-correct')).toHaveCount(1);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Enter');
  await expect(page.locator('.session__progress-count')).toHaveText('2 / 10');
  await expect(page.locator('.question-card')).toBeVisible();
});

test('reading lesson shows furigana and English, then completes', async ({ page }) => {
  await installSpeechStub(page);
  const state = buildSeedState({
    xp: 500,
    completedLessons: lessonIdsThrough('r5'),
  });
  await seedApp(page, state);
  await expect(page.locator('#hero-title')).toHaveText('Work & Travel');
  await expect(page.locator('[data-lesson-id="r5"]')).toHaveAttribute('data-status', 'current');

  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.session--reading')).toBeVisible();
  await expect(page.locator('.passage')).toBeVisible();
  await expect(page.locator('.passage__jp ruby')).not.toHaveCount(0);
  await expect(page.locator('.passage__en')).toHaveCount(0);

  const title = (await page.locator('.passage__title').innerText()).trim();
  const passage = PASSAGES.find((entry) => entry.title === title);
  expect(passage, `passage ${title}`).toBeTruthy();
  const titleCue = passage!.titleKana || passage!.title;
  await expect(page.locator('.speak-btn--title')).toBeVisible();
  await page.locator('.speak-btn--title').click();
  await page.waitForFunction((expected) => window.__spoken.includes(expected), titleCue);

  await expect(page.locator('.speak-btn--line')).toHaveCount(passage!.lines.length);
  const firstLine = passage!.lines[0].segments.map((segment) => segment.reading ?? segment.text).join('');
  await page.locator('.speak-btn--line').first().click();
  await page.waitForFunction((expected) => window.__spoken.includes(expected), firstLine);
  const firstLineUtterance = await page.evaluate(() => window.__spokenUtterances[window.__spokenUtterances.length - 1]);
  expect(firstLineUtterance.text).toBe(firstLine);
  expect(firstLineUtterance.lang).toMatch(/^ja/);
  expect(firstLineUtterance.voiceName).toBe('Test Hanako');
  expect(firstLineUtterance.rate).toBeGreaterThan(0.5);
  expect(firstLineUtterance.rate).toBeLessThanOrEqual(1.5);

  await page.getByRole('button', { name: 'Show English' }).click();
  await expect(page.locator('.passage__en')).not.toHaveCount(0);
  await page.getByRole('button', { name: /ふりがな/ }).click();
  await expect(page.locator('.passage__jp ruby')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /ふりがな/ })).toHaveText('ふりがな off');
  await page.getByRole('button', { name: /ふりがな/ }).click();
  await expect(page.locator('.passage__jp ruby')).not.toHaveCount(0);

  await page.locator('.passage__notes summary').click();
  await expect(page.locator('.passage__notes li')).not.toHaveCount(0);
  const firstNote = passage!.notes[0];
  const firstNoteCue = firstNote.reading || firstNote.word;
  await page.locator('.speak-btn--note').first().click();
  await page.waitForFunction((expected) => window.__spoken.includes(expected), firstNoteCue);

  await expect(page.locator('.option-cell .speak-btn--option')).toHaveCount(4);
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__say-text')).toBeVisible();
  const chosen = (await page.locator('.feedback__say-text').innerText()).trim();
  await page.waitForFunction((expected) => window.__spoken.includes(expected), chosen);

  await finishSession(page);
  await expect(page.locator('.result-card')).toBeVisible();
  await expect(page.locator('.result-ring-value')).toContainText('100');
  await expect(page.locator('.result-stat__value--xp')).toHaveText('+80 XP');

  const saved = await readState(page);
  expect(saved.lessons.r5.completed).toBe(true);
  expect(saved.lessons.r5.bestAccuracy).toBe(100);
  expect(saved.xp).toBe(580);
  expect(saved.items['r-tanaka'].mastery).toBe(1);
  expect(saved.items['r-hotel'].mastery).toBe(1);

  await page.getByRole('button', { name: 'Back to the path' }).click();
  await expect(page.locator('[data-lesson-id="r5"]')).toHaveAttribute('data-status', 'completed');
  await expect(page.locator('[data-lesson-id="r6"]')).toHaveAttribute('data-status', 'current');
});

function pairKeyFromLabel(label: string): string {
  const clean = label.replace(/, matched$/, '').trim();
  if (clean.startsWith('Kana ')) {
    const kana = clean.slice('Kana '.length);
    const item = KANA.find((entry) => entry.kana === kana);
    if (!item) throw new Error(`Unknown kana card: ${kana}`);
    return item.romaji;
  }
  if (clean.startsWith('Romaji ')) return clean.slice('Romaji '.length);
  throw new Error(`Unexpected card label: ${label}`);
}

async function solvePairs(page: Page): Promise<void> {
  const cards = page.locator('.pair-card');
  const total = await cards.count();
  const known = new Map<number, string>();
  const unmatched = async (index: number) =>
    cards.nth(index).evaluate((element: Element) => !element.classList.contains('is-matched'));

  for (let guard = 0; guard < 50; guard += 1) {
    if ((await page.locator('.arcade-result').count()) > 0) return;
    let first = -1;
    for (let i = 0; i < total; i += 1) {
      if (!(await unmatched(i))) continue;
      if ((await cards.nth(i).getAttribute('aria-label')) === 'Face-down card') {
        first = i;
        break;
      }
    }
    if (first < 0) break;
    await cards.nth(first).click();
    await page.waitForTimeout(40);
    const keyFirst = pairKeyFromLabel((await cards.nth(first).getAttribute('aria-label')) ?? '');
    known.set(first, keyFirst);

    let mate = -1;
    for (let j = 0; j < total; j += 1) {
      if (j === first || known.get(j) !== keyFirst || !(await unmatched(j))) continue;
      mate = j;
      break;
    }
    if (mate >= 0) {
      await cards.nth(mate).click();
      await page.waitForTimeout(70);
      continue;
    }

    let second = -1;
    for (let j = 0; j < total; j += 1) {
      if (j === first || known.has(j) || !(await unmatched(j))) continue;
      if ((await cards.nth(j).getAttribute('aria-label')) === 'Face-down card') {
        second = j;
        break;
      }
    }
    if (second < 0) throw new Error('Pairs solver could not find a second face-down card');
    await cards.nth(second).click();
    await page.waitForTimeout(40);
    if ((await page.locator('.arcade-result').count()) > 0) return;
    const keySecond = pairKeyFromLabel((await cards.nth(second).getAttribute('aria-label')) ?? '');
    known.set(second, keySecond);
    if (keyFirst !== keySecond) {
      await page.waitForTimeout(950);
    } else {
      await page.waitForTimeout(70);
    }
  }
  await expect(page.locator('.arcade-result')).toBeVisible();
}

test('dojo arcade: Kana Blitz and Kana Pairs award XP and save personal bests', async ({ page }) => {
  await seedApp(page, buildSeedState());
  await page.locator('.sidebar .side-nav').filter({ hasText: 'Dojo' }).click();
  await expect(page.getByRole('heading', { name: 'Sharpen what you know' })).toBeVisible();
  await expect(page.locator('.dojo-card.is-locked')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Meet a word first' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Unlock a grammar lesson' })).toBeDisabled();
  await expect(page.locator('.dojo-card__lock-note')).toHaveCount(2);

  await page.getByRole('button', { name: /Start Blitz/ }).click();
  const blitz = page.getByRole('dialog', { name: 'Kana Blitz' });
  await expect(blitz).toBeVisible();
  for (let i = 0; i < 2; i += 1) {
    const kanaText = (await blitz.locator('.blitz-card__kana').innerText()).trim();
    const item = KANA.find((entry) => entry.kana === kanaText);
    expect(item, `blitz kana ${kanaText}`).toBeTruthy();
    const options = blitz.locator('.blitz-option');
    const count = await options.count();
    let clicked = false;
    for (let j = 0; j < count; j += 1) {
      const label = (await options.nth(j).locator('.blitz-option__label').innerText()).trim();
      if (label === item?.romaji) {
        await options.nth(j).click();
        clicked = true;
        break;
      }
    }
    expect(clicked).toBe(true);
    if (i === 0) {
      await expect(blitz.locator('.blitz-option.is-correct')).toHaveCount(1);
      await page.waitForTimeout(560);
    }
  }
  await page.waitForTimeout(80);
  await blitz.getByRole('button', { name: 'End round' }).click();
  const blitzResult = blitz.locator('.arcade-result');
  await expect(blitzResult).toBeVisible();
  await expect(blitzResult.locator('.result-title')).toHaveText('Sharp reflexes!');
  await expect(blitzResult.locator('.result-stat__value').first()).toHaveText('2');
  await expect(blitzResult.locator('.result-stat__value--xp')).toHaveText('+4 XP');
  let saved = await readState(page);
  expect(saved.arcade.blitzPlays).toBe(1);
  expect(saved.arcade.blitzBest).toBe(2);
  expect(saved.xp).toBe(4);

  await blitz.getByRole('button', { name: /Play again/ }).click();
  await expect(blitz.locator('.blitz-card__kana')).toBeVisible();
  await blitz.getByRole('button', { name: 'End round' }).click();
  await expect(blitz.locator('.arcade-result')).toBeVisible();
  await blitz.getByRole('button', { name: 'Back to the dojo' }).click();
  await expect(blitz).toHaveCount(0);
  await expect(page.locator('.page--dojo')).toBeVisible();
  saved = await readState(page);
  expect(saved.arcade.blitzPlays).toBe(2);
  expect(saved.arcade.blitzBest).toBe(2);

  await page.getByRole('button', { name: /Start Pairs/ }).click();
  const pairs = page.getByRole('dialog', { name: 'Kana Pairs' });
  await expect(pairs).toBeVisible();
  await expect(pairs.locator('.pair-card')).toHaveCount(12);
  await solvePairs(page);
  await expect(pairs.locator('.arcade-result')).toBeVisible();
  await expect(pairs.locator('.result-title')).toHaveText('All matched!');
  const scoreText = (await pairs.locator('.arcade-result .result-stat__value').first().innerText()).trim();
  const score = Number.parseInt(scoreText, 10);
  expect(score).toBeGreaterThanOrEqual(20);
  saved = await readState(page);
  expect(saved.arcade.pairsPlays).toBe(1);
  expect(saved.arcade.pairsBest).toBe(score);
  expect(saved.xp).toBeGreaterThan(4);
  const pairsXp = saved.xp - 4;
  await expect(pairs.locator('.arcade-result .result-stat__value--xp')).toHaveText(`+${pairsXp} XP`);

  await pairs.getByRole('button', { name: 'Back to the dojo' }).click();
  await expect(pairs).toHaveCount(0);
  await expect(page.locator('.dojo-band__value').first()).toContainText('2');
});

test('dojo listening plays built-in word audio, with no speech fallback needed, and Grammar Gym mixes drills', async ({ page }) => {
  await installSpeechStub(page);
  const vocab = VOCAB[0];
  const state = buildSeedState({
    completedLessons: lessonIdsThrough('g1'),
    items: {
      [vocab.id]: {
        seen: 1,
        mastery: 1,
        correct: 1,
        wrong: 0,
        dueAt: Date.now() - 1_000,
        lastSeenAt: Date.now() - 10_000,
      },
      'g-desu': {
        seen: 1,
        mastery: 1,
        correct: 1,
        wrong: 0,
        dueAt: Date.now() - 1_000,
        lastSeenAt: Date.now() - 10_000,
      },
    },
  });
  await seedApp(page, state);
  await page.locator('.sidebar .side-nav').filter({ hasText: 'Dojo' }).click();
  await expect(page.getByRole('button', { name: /Start Listening/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /Start Grammar Gym/ })).toBeEnabled();

  await page.getByRole('button', { name: /Start Listening/ }).click();
  await expect(page.locator('.audio-player')).toBeVisible();
  await expect(page.locator('.audio-fallback')).toHaveCount(0);
  await page.waitForFunction(() => window.__playedAudio.length >= 1);
  let played = await page.evaluate(() => window.__playedAudio.slice());
  expect(played[0]).toMatch(new RegExp(`/audio/vocab/${vocab.id}\\.m4a$`));
  expect(await page.evaluate(() => window.__spoken.slice())).toHaveLength(0);

  await page.getByRole('button', { name: 'Show word' }).click();
  await expect(page.locator('.audio-reveal__kana')).toHaveText(vocab.kana);
  await page.getByRole('button', { name: /Play audio/ }).click();
  await page.waitForFunction(() => window.__playedAudio.length >= 2);
  played = await page.evaluate(() => window.__playedAudio.slice());
  expect(played[played.length - 1]).toMatch(new RegExp(`/audio/vocab/${vocab.id}\\.m4a$`));

  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await expect(page.locator('.feedback__say-text')).toHaveText(vocab.kana);
  await page.waitForFunction(() => window.__playedAudio.length >= 3);
  await page.locator('.feedback__say .speak-btn').click();
  await page.waitForFunction(() => window.__playedAudio.length >= 4);
  await expect(page.locator('.pronounce-notice')).toHaveCount(0);
  await continueFeedback(page);
  await expect(page.locator('.result-card')).toBeVisible();
  await expect(page.locator('.result-stat__value--xp')).toHaveText('+20 XP');
  await page.getByRole('button', { name: 'Back to the dojo' }).click();
  await expect(page.locator('.page--dojo')).toBeVisible();

  await page.getByRole('button', { name: /Start Grammar Gym/ }).click();
  await expect(page.locator('.session__progress-title')).toHaveText('Grammar Gym');
  const seenKinds = new Set<AnswerInfo['kind']>();
  const seenEyebrows: string[] = [];
  await finishSession(page, [], (info) => {
    seenKinds.add(info.kind);
    seenEyebrows.push(info.eyebrow);
  });
  expect(seenKinds.has('build')).toBe(true);
  expect(seenKinds.has('choice')).toBe(true);
  expect(seenEyebrows.some((text) => text.includes('FILL IN THE BLANK'))).toBe(true);
  expect(seenEyebrows.some((text) => text.includes('CHOOSE THE SENTENCE'))).toBe(true);
  await expect(page.locator('.result-card')).toBeVisible();
  await expect(page.locator('.result-ring-value')).toContainText('100');
  await expect(page.locator('.result-stat__value--xp')).toHaveText('+70 XP');
  // Grammar drills speak their Japanese answers through the browser voice (Japanese voice, no bundled clip).
  await page.waitForFunction(() => window.__spokenUtterances.length > 0);
  const grammarUtterances = await page.evaluate(() => window.__spokenUtterances.slice());
  expect(grammarUtterances.every((utterance) => utterance.lang.startsWith('ja'))).toBe(true);
  expect(grammarUtterances.every((utterance) => utterance.voiceName === 'Test Hanako')).toBe(true);
  const saved = await readState(page);
  expect(saved.xp).toBe(90);
  expect(saved.reviewSessions).toBe(0);
  expect(GRAMMAR.find((item) => item.id === 'g-desu')).toBeTruthy();
  await page.getByRole('button', { name: 'Back to the dojo' }).click();
  await expect(page.locator('.page--dojo')).toBeVisible();
});

test('listening falls back to the browser Japanese voice when the built-in clip cannot play', async ({ page }) => {
  await installSpeechStub(page, { voices: 'ja', audio: 'unsupported' });
  const vocab = VOCAB[0];
  const state = buildSeedState({
    items: {
      [vocab.id]: {
        seen: 1,
        mastery: 1,
        correct: 1,
        wrong: 0,
        dueAt: Date.now() + 86_400_000,
        lastSeenAt: Date.now() - 10_000,
      },
    },
  });
  await seedApp(page, state);
  await page.locator('.sidebar .side-nav').filter({ hasText: 'Dojo' }).click();
  await page.getByRole('button', { name: /Start Listening/ }).click();
  await expect(page.locator('.audio-player')).toBeVisible();
  await page.waitForFunction(() => window.__spoken.length >= 1);
  const utterances = await page.evaluate(() => window.__spokenUtterances.slice());
  expect(utterances[0].text).toBe(vocab.kana);
  expect(utterances[0].lang).toMatch(/^ja/);
  expect(utterances[0].voiceName).toBe('Test Hanako');
  await page.getByRole('button', { name: 'Show word' }).click();
  await expect(page.locator('.audio-reveal__kana')).toHaveText(vocab.kana);
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await continueFeedback(page);
  await expect(page.locator('.result-card')).toBeVisible();
});

test('listening shows the word and explains the fallback when audio and Japanese voice are unavailable', async ({ page }) => {
  await installSpeechStub(page, { voices: 'none', audio: 'unsupported' });
  const vocab = VOCAB[0];
  const state = buildSeedState({
    items: {
      [vocab.id]: {
        seen: 1,
        mastery: 1,
        correct: 1,
        wrong: 0,
        dueAt: Date.now() + 86_400_000,
        lastSeenAt: Date.now() - 10_000,
      },
    },
  });
  await seedApp(page, state);
  await page.locator('.sidebar .side-nav').filter({ hasText: 'Dojo' }).click();
  await page.getByRole('button', { name: /Start Listening/ }).click();
  await expect(page.locator('.audio-fallback')).toBeVisible();
  await expect(page.locator('.audio-fallback__word')).toHaveText(vocab.kana);
  await expect(page.locator('.audio-fallback__notice')).toContainText('Audio isn’t available');
  await expect(page.locator('.audio-player')).toHaveCount(0);
  // Automatic playback failures stay quiet instead of flashing a notice.
  await expect(page.locator('.pronounce-notice')).toHaveCount(0);
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await expect(page.locator('.feedback__say-text')).toHaveText(vocab.kana);
  await page.getByRole('button', { name: `Hear answer: ${vocab.kana}` }).click();
  await expect(page.locator('.pronounce-notice')).toBeVisible();
  await expect(page.locator('.pronounce-notice')).toContainText('No Japanese voice is available');
  await page.getByRole('button', { name: 'Dismiss pronunciation notice' }).click();
  await expect(page.locator('.pronounce-notice')).toHaveCount(0);
  await continueFeedback(page);
  await expect(page.locator('.result-card')).toBeVisible();
  await page.getByRole('button', { name: 'Back to the dojo' }).click();
  await expect(page.locator('.page--dojo')).toBeVisible();
});

test('vocabulary lessons auto-pronounce words when shown and revealed, never before answering', async ({ page }) => {
  await installSpeechStub(page, { voices: 'ja', audio: 'ok' });
  const v1 = LESSONS.find((lesson) => lesson.id === 'v1');
  expect(v1).toBeTruthy();
  const first = VOCAB.find((item) => item.id === v1!.itemIds[0]);
  const reverse = VOCAB.find((item) => item.id === v1!.itemIds[2]);
  expect(first && reverse).toBeTruthy();

  await seedApp(page, buildSeedState({ completedLessons: lessonIdsThrough('v1') }));
  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();

  // Q1 (meaning): the word plays automatically when the question appears, and can be replayed.
  await expect(page.locator('.question__eyebrow')).toContainText('· MEANING');
  const displaySpeaker = page.locator('.q-display .speak-btn--display');
  await expect(displaySpeaker).toBeVisible();
  await expect(displaySpeaker).toHaveAttribute('aria-label', `Hear pronunciation: ${first!.kana}`);
  await page.waitForFunction(() => window.__playedAudio.length >= 1);
  let played = await page.evaluate(() => window.__playedAudio.slice());
  expect(played[0]).toMatch(new RegExp(`/audio/vocab/${first!.id}\\.m4a$`));
  await displaySpeaker.click();
  await page.waitForFunction(() => window.__playedAudio.length >= 2);

  // Answering reveals the answer and pronounces it automatically; the feedback speaker replays it.
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__say-text')).toHaveText(first!.kana);
  await page.waitForFunction(() => window.__playedAudio.length >= 3);
  await page.locator('.feedback__say .speak-btn').click();
  await page.waitForFunction(() => window.__playedAudio.length >= 4);
  await continueFeedback(page);

  // Q2 (meaning): automatic prompt pronunciation again.
  await expect(page.locator('.question__eyebrow')).toContainText('· MEANING');
  await expect(page.locator('.q-display .speak-btn--display')).toBeVisible();
  await page.waitForFunction(() => window.__playedAudio.length >= 5);
  await answerQuestion(page, 'correct');
  await page.waitForFunction(() => window.__playedAudio.length >= 6);
  await continueFeedback(page);

  // Q3 (say it in Japanese): nothing is played before answering; option speakers are manual controls.
  await expect(page.locator('.question__eyebrow')).toContainText('SAY IT IN JAPANESE');
  await expect(page.locator('.q-display')).toHaveCount(0);
  await expect(page.locator('.option-cell .speak-btn--option')).toHaveCount(4);
  const beforeManual = await page.evaluate(() => window.__playedAudio.length);
  await page.waitForTimeout(650);
  expect(await page.evaluate(() => window.__playedAudio.length)).toBe(beforeManual);
  await page.locator('.option-cell .speak-btn--option').first().click();
  await page.waitForFunction((count) => window.__playedAudio.length >= count, beforeManual + 1);
  played = await page.evaluate(() => window.__playedAudio.slice());
  expect(played[played.length - 1]).toMatch(/\/audio\/vocab\/[\w-]+\.m4a$/);

  await answerQuestion(page, 'correct');
  await expect(page.locator('.option-cell .option.is-correct .option__main')).toHaveText(reverse!.word);
  await expect(page.locator('.feedback__say-text')).toHaveText(reverse!.kana);
  await page.waitForFunction((count) => window.__playedAudio.length >= count, beforeManual + 2);
  played = await page.evaluate(() => window.__playedAudio.slice());
  expect(played[played.length - 1]).toMatch(new RegExp(`/audio/vocab/${reverse!.id}\\.m4a$`));

  await finishSession(page);
  await expect(page.locator('.result-card')).toBeVisible();
  // Vocabulary clips cover every question, so the browser voice is never needed for the lesson.
  expect(await page.evaluate(() => window.__spoken.slice())).toHaveLength(0);
  const allPlayed = await page.evaluate(() => window.__playedAudio.slice());
  expect(allPlayed.every((url) => /\/audio\/vocab\/[\w-]+\.m4a$/.test(url))).toBe(true);
});

test('turning automatic pronunciation off keeps manual speaker buttons working', async ({ page }) => {
  await installSpeechStub(page, { voices: 'ja', audio: 'ok' });
  const v1 = LESSONS.find((lesson) => lesson.id === 'v1');
  const first = VOCAB.find((item) => item.id === v1!.itemIds[0]);
  expect(first).toBeTruthy();

  await seedApp(page, buildSeedState({ completedLessons: lessonIdsThrough('v1'), autoSpeak: false }));
  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  const displaySpeaker = page.locator('.q-display .speak-btn--display');
  await expect(displaySpeaker).toBeVisible();
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => window.__playedAudio.length)).toBe(0);

  await displaySpeaker.click();
  await page.waitForFunction(() => window.__playedAudio.length >= 1);
  const played = await page.evaluate(() => window.__playedAudio.slice());
  expect(played[0]).toMatch(new RegExp(`/audio/vocab/${first!.id}\\.m4a$`));

  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__say-text')).toHaveText(first!.kana);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__playedAudio.length)).toBe(1);
  await page.locator('.feedback__say .speak-btn').click();
  await page.waitForFunction(() => window.__playedAudio.length >= 2);
});

test('Japanese text without a browser voice shows a clear notice instead of failing silently', async ({ page }) => {
  await installSpeechStub(page, { voices: 'none', audio: 'ok' });
  await seedApp(page, buildSeedState({ completedLessons: lessonIdsThrough('r1') }));
  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.passage')).toBeVisible();
  await page.locator('.speak-btn--title').click();
  await expect(page.locator('.pronounce-notice')).toBeVisible();
  await expect(page.locator('.pronounce-notice')).toContainText('No Japanese voice is available');
  await page.getByRole('button', { name: 'Dismiss pronunciation notice' }).click();
  await expect(page.locator('.pronounce-notice')).toHaveCount(0);

  // Answering with auto-pronunciation on must not flash the notice automatically.
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await page.waitForTimeout(250);
  await expect(page.locator('.pronounce-notice')).toHaveCount(0);
  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Leave session' }).click();
  await expect(page.locator('.page--learn')).toBeVisible();
});

test.describe('mobile viewport', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('mobile navigation, no horizontal overflow, and skip link', async ({ page }) => {
    await seedApp(
      page,
      buildSeedState({
        xp: 240,
        completedLessons: ['h1', 'h2', 'h3'],
        items: {
          'h-a-a': { seen: 3, mastery: 3, correct: 2, wrong: 1, dueAt: Date.now() - 1_000, lastSeenAt: Date.now() - 10_000 },
        },
      }),
    );
    await expect(page.locator('.mobile-top')).toBeVisible();
    await expect(page.locator('.bottom-nav')).toBeVisible();
    await expect(page.locator('.sidebar')).toBeHidden();
    await expect(page.locator('.bottom-nav__btn')).toHaveCount(6);

    const checkOverflow = async () => {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(1);
    };
    await checkOverflow();

    await page.keyboard.press('Tab');
    await expect(page.locator('.skip-link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();

    await page.locator('.bottom-nav__btn').filter({ hasText: 'Review' }).click();
    await expect(page.locator('.page--review')).toBeVisible();
    await checkOverflow();
    await page.locator('.bottom-nav__btn').filter({ hasText: 'Dojo' }).click();
    await expect(page.locator('.page--dojo')).toBeVisible();
    await checkOverflow();
    await page.locator('.bottom-nav__btn').filter({ hasText: 'Progress' }).click();
    await expect(page.locator('.page--progress')).toBeVisible();
    await checkOverflow();
    await page.locator('.bottom-nav__btn').filter({ hasText: 'Anime Lab' }).click();
    await expect(page.locator('.page--anime')).toBeVisible();
    await checkOverflow();
    await page.locator('.bottom-nav__btn').filter({ hasText: 'Levels' }).click();
    await expect(page.locator('.page--jlpt')).toBeVisible();
    await checkOverflow();

    await page.locator('.mobile-top .icon-btn').click();
    await expect(page.locator('dialog[open]').getByRole('heading', { name: 'Settings' })).toBeVisible();
    const box = await page.locator('dialog[open] .modal-card').boundingBox();
    expect(box?.width ?? 0).toBeLessThanOrEqual(390);
    await page.keyboard.press('Escape');
    await expect(page.locator('dialog[open]')).toHaveCount(0);

    await page.locator('.bottom-nav__btn').filter({ hasText: 'Learn' }).click();
    await expect(page.locator('.page--learn')).toBeVisible();
    await expect(page.locator('#hero-title')).toHaveText('More Melodies');
  });
});

test('service worker keeps the production app available offline', async ({ context, page }) => {
  test.setTimeout(60_000);
  await seedApp(page, buildSeedState({ completedLessons: lessonIdsThrough('h3') }));
  await expect(page.locator('#hero-title')).toHaveText('Everyday Sounds');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 20_000 });
  const cacheNames = await page.evaluate(() => caches.keys());
  expect(cacheNames.some((name) => name.startsWith('nihongo-quest-'))).toBe(true);

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('#hero-title')).toHaveText('Everyday Sounds');
  await expect(page.locator('[data-lesson-id="h1"]')).toHaveAttribute('data-status', 'completed');
  const styles = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    return { bg: body.backgroundColor, font: body.fontFamily };
  });
  expect(styles.bg).toBe('rgb(246, 239, 226)');
  expect(styles.font).toContain('Karla');
  // Bundled pronunciation audio is precached and still loads with no network.
  const offlineAudio = await page.evaluate(async (url) => {
    const response = await fetch(url);
    const buffer = await response.arrayBuffer();
    return { ok: response.ok, size: buffer.byteLength };
  }, `audio/vocab/${VOCAB[0].id}.m4a`);
  expect(offlineAudio.ok).toBe(true);
  expect(offlineAudio.size).toBeGreaterThan(1000);
  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await context.setOffline(false);
});
