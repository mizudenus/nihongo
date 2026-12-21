import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { VOCAB } from '../../src/data';
import { STORAGE_KEY, type AppState } from '../../src/store/state';
import {
  answerQuestion,
  buildSeedState,
  continueFeedback,
  installSpeechStub,
  lessonIdsThrough,
  readState,
  seedApp,
} from './helpers';

const BASE_URL = 'http://127.0.0.1:4173';
const PASSWORD = 'password123';

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function uniqueName(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.slice(0, 24);
}

async function newDesktopPage(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL: BASE_URL, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  return { context, page };
}

/** Reads the state that is currently active in the UI (signed-in account cache or guest). */
async function readActiveState(page: Page): Promise<AppState> {
  return page.evaluate((guestKey) => {
    const rawLast = window.localStorage.getItem(`${guestKey}:last-user`);
    if (rawLast) {
      try {
        const last = JSON.parse(rawLast) as { id?: number };
        if (last && typeof last.id === 'number') {
          const cached = window.localStorage.getItem(`${guestKey}:user:${last.id}`);
          if (cached) return JSON.parse(cached) as AppState;
        }
      } catch {
        // Fall through to the guest key.
      }
    }
    return JSON.parse(window.localStorage.getItem(guestKey) ?? '{}') as AppState;
  }, STORAGE_KEY);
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

async function waitForSaved(page: Page): Promise<void> {
  await expect(page.locator('.sidebar .account-chip__meta')).toHaveAttribute('data-sync-status', 'saved', {
    timeout: 10_000,
  });
}

async function submitAuth(
  dialog: Locator,
  username: string,
  password: string,
  submitName: string,
): Promise<void> {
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

async function loginViaHeader(page: Page, username: string, password = PASSWORD): Promise<void> {
  await page.locator('.sidebar .account-chip--guest').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Log in', exact: true })).toBeVisible();
  await submitAuth(dialog, username, password, 'Log in & continue');
  await expect(page.locator('dialog[open]').getByRole('heading', { name: 'Log in', exact: true })).toHaveCount(0);
  await expect(page.locator('.sidebar .account-chip')).toHaveAttribute('aria-label', `Account: ${username}`);
}

async function openLoginFromWelcome(page: Page): Promise<Locator> {
  await page.locator('.onboarding__top-actions').getByRole('button', { name: 'Log in', exact: true }).click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Log in', exact: true })).toBeVisible();
  return dialog;
}

async function loginFromWelcome(page: Page, username: string, password = PASSWORD): Promise<void> {
  const dialog = await openLoginFromWelcome(page);
  await submitAuth(dialog, username, password, 'Log in & continue');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
}

test('welcome account creation validates input, syncs, and rejects wrong passwords and duplicates', async ({ page }) => {
  const username = uniqueName('w');
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Learn Japanese/ })).toBeVisible();

  await page.locator('.onboarding__top-actions').getByRole('button', { name: 'Create account', exact: true }).click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Create account' })).toBeVisible();

  await dialog.getByLabel('Username').fill('ab');
  await dialog.getByLabel('Password').fill('short');
  await dialog.getByRole('button', { name: 'Create account & continue' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Username must be 3–24 characters');

  await dialog.getByLabel('Username').fill(username);
  await dialog.getByRole('button', { name: 'Create account & continue' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Password must be at least 8 characters');

  await dialog.getByLabel('Password').fill(PASSWORD);
  await dialog.getByRole('button', { name: 'Create account & continue' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Still on onboarding, now signed in; finish onboarding and wait for the server save.
  const top = page.locator('.onboarding__top-actions');
  await expect(top.getByRole('button', { name: username })).toBeVisible();
  await page.getByRole('button', { name: /Start the climb/ }).click();
  await page.getByRole('radio', { name: /Steady pace/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.getByRole('button', { name: /Begin learning/ }).click();
  await expect(page.locator('.page--learn')).toBeVisible();
  await waitForSaved(page);
  const saved = await waitForServerProgress(page, (progress) => progress.onboarded === true);
  expect(saved.dailyGoal).toBe(80);

  // Log out and return to a clean guest welcome screen.
  await page.locator('.sidebar .account-logout').click();
  await expect(page.locator('.onboarding__top-actions')).toBeVisible();
  const afterLogout = await page.evaluate(async () => {
    const response = await fetch('/api/auth/session');
    return (await response.json()) as { authenticated: boolean };
  });
  expect(afterLogout.authenticated).toBe(false);

  // Wrong password shows the generic error and leaves the dialog open.
  const loginDialog = await openLoginFromWelcome(page);
  await submitAuth(loginDialog, username, 'wrong-password', 'Log in & continue');
  await expect(loginDialog.getByRole('alert')).toHaveText('Invalid username or password.');
  await expect(loginDialog).toBeVisible();

  // Duplicate username registration is rejected clearly.
  await loginDialog.getByRole('button', { name: 'Create account', exact: true }).click();
  await submitAuth(loginDialog, username, PASSWORD, 'Create account & continue');
  await expect(loginDialog.getByRole('alert')).toContainText('That username is already taken.');
  await loginDialog.getByRole('button', { name: 'Not now' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Correct login from the welcome screen restores the account.
  await loginFromWelcome(page, username);
  await expect(page.locator('.page--learn')).toBeVisible();
  const state = await readActiveState(page);
  expect(state.onboarded).toBe(true);
  expect(state.dailyGoal).toBe(80);
  await waitForSaved(page);
});

test('guest progress migrates into a new account and logout returns to a clean guest', async ({ page }) => {
  const username = uniqueName('m');
  await seedApp(page, buildSeedState({ xp: 180, completedLessons: ['h1', 'h2'], dailyGoal: 80 }));
  await expect(page.locator('#hero-title')).toBeVisible();

  await registerViaHeader(page, username);
  await waitForSaved(page);

  const server = await waitForServerProgress(
    page,
    (progress) => progress.xp === 180 && progress.lessons?.h2?.completed === true,
  );
  expect(server.lessons.h1.completed).toBe(true);
  expect(server.dailyGoal).toBe(80);
  expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).toBeNull();

  const cached = await readActiveState(page);
  expect(cached.xp).toBe(180);

  await page.locator('.sidebar .account-logout').click();
  await expect(page.locator('.onboarding__top-actions')).toBeVisible();
  expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).toBeNull();
  const session = await page.evaluate(async () => {
    const response = await fetch('/api/auth/session');
    return (await response.json()) as { authenticated: boolean };
  });
  expect(session.authenticated).toBe(false);
});

test('logging into an account with server progress keeps the server authoritative and offers a backup choice', async ({
  browser,
}) => {
  const username = uniqueName('b');

  // Account with saved server progress.
  const first = await newDesktopPage(browser);
  await seedApp(first.page, buildSeedState({ xp: 160, completedLessons: ['h1'] }));
  await registerViaHeader(first.page, username);
  await first.page.locator('.sidebar .side-nav').filter({ hasText: 'Learn' }).click();
  await waitForSaved(first.page);
  await first.context.close();

  // A different browser profile with different guest progress.
  const second = await newDesktopPage(browser);
  const page = second.page;
  await seedApp(page, buildSeedState({ xp: 45, completedLessons: lessonIdsThrough('h3') }));
  await loginViaHeader(page, username);

  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Use progress from this browser?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Keep account progress' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  // Server progress stays active; h2 only exists in the browser backup, not the account.
  let active = await readActiveState(page);
  expect(active.xp).toBe(160);
  expect(active.lessons.h1.completed).toBe(true);
  expect(active.lessons.h2).toBeUndefined();
  expect((await readState(page)).xp).toBe(45);
  const backupRaw = await page.evaluate((key) => window.localStorage.getItem(`${key}:backup`), STORAGE_KEY);
  expect(backupRaw).toBeTruthy();
  expect((JSON.parse(backupRaw ?? '{}') as { state?: { xp?: number } }).state?.xp).toBe(45);

  // Logging out restores the guest's own progress, not the account's.
  await page.locator('.sidebar .account-logout').click();
  await expect(page.locator('.sidebar .account-chip--guest')).toBeVisible();
  await expect(page.locator('.page--learn')).toBeVisible();
  active = await readActiveState(page);
  expect(active.xp).toBe(45);
  expect(active.lessons.h2.completed).toBe(true);

  // Log in again and explicitly choose the browser backup; it replaces account progress and syncs.
  await loginViaHeader(page, username);
  await expect(page.locator('dialog[open]').getByRole('heading', { name: 'Use progress from this browser?' })).toBeVisible();
  await page.locator('dialog[open]').getByRole('button', { name: 'Use browser progress' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  active = await readActiveState(page);
  expect(active.xp).toBe(45);
  expect(active.lessons.h2.completed).toBe(true);
  const synced = await waitForServerProgress(
    page,
    (progress) => progress.xp === 45 && progress.lessons?.h2?.completed === true,
  );
  expect(synced.lessons.h1.completed).toBe(true);
  expect(await page.evaluate((key) => window.localStorage.getItem(`${key}:backup`), STORAGE_KEY)).toBeNull();
  await second.context.close();
});

test('accounts stay isolated across logout and login', async ({ browser }) => {
  const alice = uniqueName('a');
  const bob = uniqueName('b');

  const first = await newDesktopPage(browser);
  await seedApp(first.page, buildSeedState({ xp: 150, completedLessons: ['h1'] }));
  await registerViaHeader(first.page, alice);
  await waitForSaved(first.page);
  await first.context.close();

  const second = await newDesktopPage(browser);
  await seedApp(second.page, buildSeedState({ xp: 70, completedLessons: ['h1', 'h2'] }));
  await registerViaHeader(second.page, bob);
  await waitForSaved(second.page);
  await second.context.close();

  const third = await newDesktopPage(browser);
  const page = third.page;
  await page.goto('/');
  await loginFromWelcome(page, alice);
  await expect(page.locator('.page--learn')).toBeVisible();
  let active = await readActiveState(page);
  expect(active.xp).toBe(150);
  expect(active.lessons.h1.completed).toBe(true);
  expect(active.lessons.h2).toBeUndefined();

  await page.locator('.sidebar .account-logout').click();
  await expect(page.locator('.onboarding__top-actions')).toBeVisible();
  active = await readActiveState(page);
  expect(active.onboarded).not.toBe(true);
  expect(active.xp ?? 0).toBe(0);

  await loginFromWelcome(page, bob);
  await expect(page.locator('.page--learn')).toBeVisible();
  active = await readActiveState(page);
  expect(active.xp).toBe(70);
  expect(active.lessons.h2.completed).toBe(true);

  await page.locator('.sidebar .account-logout').click();
  await expect(page.locator('.onboarding__top-actions')).toBeVisible();
  await loginFromWelcome(page, alice);
  await expect(page.locator('.page--learn')).toBeVisible();
  active = await readActiveState(page);
  expect(active.xp).toBe(150);
  expect(active.lessons.h2).toBeUndefined();
  await third.context.close();
});

test('a paused lesson resumes at the exact question in a fresh browser context and after reload', async ({
  browser,
}) => {
  const username = uniqueName('r');
  const first = await newDesktopPage(browser);
  const p1 = first.page;
  await seedApp(p1, buildSeedState({ xp: 100, completedLessons: lessonIdsThrough('v1') }));
  await registerViaHeader(p1, username);
  await waitForSaved(p1);

  await p1.getByRole('button', { name: /Start lesson/ }).click();
  await expect(p1.locator('.question-card')).toBeVisible();
  const lessonTitle = clean(await p1.locator('.session__progress-title').innerText());
  expect(lessonTitle).toBe('First Hellos');

  await answerQuestion(p1, 'correct');
  await expect(p1.locator('.feedback__title')).toHaveText('Correct!');
  await continueFeedback(p1);
  await expect(p1.locator('.session__progress-count')).toHaveText('2 / 10');

  const q2Eyebrow = clean(await p1.locator('.question__eyebrow').innerText());
  const q2Instruction = clean(await p1.locator('.question__instruction').innerText());
  await answerQuestion(p1, 'wrong');
  await expect(p1.locator('.feedback__title')).toHaveText('Not quite');
  await expect(p1.locator('.hearts .heart.is-full')).toHaveCount(2);

  // Stop mid-lesson by closing the browser without finishing or leaving the session.
  const saved = await waitForServerProgress(
    p1,
    (progress) =>
      progress.sessionOpen === true &&
      progress.activeSession?.phase === 'feedback' &&
      progress.activeSession.answeredCount === 2 &&
      progress.activeSession.hearts === 2 &&
      progress.activeSession.queue[0]?.question.eyebrow === q2Eyebrow &&
      progress.activeSession.queue[0]?.question.instruction === q2Instruction,
  );
  expect(saved.xp).toBe(110);
  await first.context.close();

  // Fresh browser profile: sign in and land straight back on the answered question's feedback.
  const second = await newDesktopPage(browser);
  const p2 = second.page;
  await p2.goto('/');
  await expect(p2.getByRole('heading', { name: /Learn Japanese/ })).toBeVisible();
  await loginFromWelcome(p2, username);

  await expect(p2.locator('.question-card')).toBeVisible();
  await expect(p2.locator('.feedback--wrong')).toBeVisible();
  await expect(p2.locator('.feedback__title')).toHaveText('Not quite');
  await expect(p2.locator('.session__progress-title')).toHaveText(lessonTitle);
  await expect(p2.locator('.session__progress-count')).toHaveText('3 / 10');
  await expect(p2.locator('.hearts .heart.is-full')).toHaveCount(2);
  await expect(p2.locator('.option.is-wrong')).toHaveCount(1);
  expect(clean(await p2.locator('.question__eyebrow').innerText())).toBe(q2Eyebrow);
  expect(clean(await p2.locator('.question__instruction').innerText())).toBe(q2Instruction);
  await expect(p2.locator('.resume-card')).toHaveCount(0);

  await continueFeedback(p2);
  await expect(p2.locator('.session__progress-count')).toHaveText('3 / 10');
  await expect(p2.locator('.feedback')).toHaveCount(0);
  await expect(p2.locator('.question-card')).toBeVisible();
  const q3Eyebrow = clean(await p2.locator('.question__eyebrow').innerText());
  const q3Instruction = clean(await p2.locator('.question__instruction').innerText());

  await waitForServerProgress(
    p2,
    (progress) =>
      progress.sessionOpen === true &&
      progress.activeSession?.phase === 'answer' &&
      progress.activeSession.answeredCount === 2 &&
      progress.activeSession.queue[0]?.question.eyebrow === q3Eyebrow &&
      progress.activeSession.queue[0]?.question.instruction === q3Instruction,
  );

  // Reloading mid-lesson resumes the same question, heart count and score.
  await p2.reload();
  await expect(p2.locator('.question-card')).toBeVisible();
  await expect(p2.locator('.session__progress-title')).toHaveText(lessonTitle);
  await expect(p2.locator('.session__progress-count')).toHaveText('3 / 10');
  await expect(p2.locator('.hearts .heart.is-full')).toHaveCount(2);
  await expect(p2.locator('.feedback')).toHaveCount(0);
  expect(clean(await p2.locator('.question__eyebrow').innerText())).toBe(q3Eyebrow);
  expect(clean(await p2.locator('.question__instruction').innerText())).toBe(q3Instruction);
  await second.context.close();
});

test('the Continue card can resume, restart and discard a paused session', async ({ page }) => {
  await seedApp(page, buildSeedState());
  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await answerQuestion(page, 'correct');
  await continueFeedback(page);
  await expect(page.locator('.session__progress-count')).toHaveText('2 / 10');
  await answerQuestion(page, 'wrong');
  await expect(page.locator('.feedback__title')).toHaveText('Not quite');

  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Leave session' }).click();
  const card = page.locator('.resume-card');
  await expect(card).toBeVisible();
  await expect(card.locator('.resume-card__meta')).toContainText('Reviewing your answer · question 2 of 10');

  await card.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('.feedback__title')).toHaveText('Not quite');
  await expect(page.locator('.hearts .heart.is-full')).toHaveCount(2);
  await continueFeedback(page);
  await expect(page.locator('.session__progress-count')).toHaveText('3 / 10');

  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Leave session' }).click();
  await expect(card.locator('.resume-card__meta')).toContainText('Question 3 of 10');

  await card.getByRole('button', { name: 'Restart' }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await expect(page.locator('.session__progress-count')).toHaveText('1 / 10');
  await expect(page.locator('.hearts .heart.is-full')).toHaveCount(3);
  await expect(page.locator('.feedback')).toHaveCount(0);

  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Leave session' }).click();
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Discard' }).click();
  await expect(card).toHaveCount(0);
  const state = await readState(page);
  expect(state.activeSession ?? null).toBeNull();
  expect(state.sessionOpen).toBe(false);

  await page.reload();
  await expect(page.locator('.page--learn')).toBeVisible();
  await expect(page.locator('.resume-card')).toHaveCount(0);
  await expect(page.locator('#hero-title')).toHaveText('First Voices');
  expect((await readState(page)).lessons?.h1).toBeUndefined();
});

test('signed-in progress made while offline is kept locally and syncs after reconnect', async ({ browser }) => {
  const username = uniqueName('o');
  const { context, page } = await newDesktopPage(browser);
  await installSpeechStub(page, { voices: 'ja', audio: 'ok' });
  await seedApp(page, buildSeedState({ xp: 100, completedLessons: lessonIdsThrough('v1') }));
  await registerViaHeader(page, username);
  await waitForSaved(page);

  await page.getByRole('button', { name: /Start lesson/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await answerQuestion(page, 'correct');
  await continueFeedback(page);
  await expect(page.locator('.session__progress-count')).toHaveText('2 / 10');
  await waitForServerProgress(
    page,
    (progress) => progress.xp === 110 && progress.activeSession?.phase === 'answer' && progress.activeSession.answeredCount === 1,
  );

  await context.setOffline(true);
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Leave session' }).click();
  await expect(page.locator('.resume-card')).toBeVisible();
  await expect(page.locator('.sidebar .account-chip__meta')).toHaveAttribute('data-sync-status', 'offline', {
    timeout: 10_000,
  });
  expect(clean(await page.locator('.sidebar .account-chip__meta').innerText())).toContain('Offline');

  const local = await readActiveState(page);
  expect(local.xp).toBe(120);
  expect(local.activeSession?.answeredCount).toBe(2);
  expect(local.sessionOpen).toBe(false);

  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await waitForSaved(page);
  const synced = await waitForServerProgress(
    page,
    (progress) =>
      progress.xp === 120 &&
      progress.sessionOpen === false &&
      progress.activeSession?.phase === 'feedback' &&
      progress.activeSession.answeredCount === 2,
  );
  expect(synced.activeSession?.hearts).toBe(3);
  await expect(page.locator('.resume-card')).toBeVisible();
  await context.close();
});

interface AudioState {
  src: string;
  currentTime: number;
  paused: boolean;
  ended: boolean;
  duration: number;
}

async function readSharedAudio(page: Page): Promise<AudioState | null> {
  return page.evaluate(() => {
    const audio = document.querySelector('#nq-pronunciation-audio') as HTMLAudioElement | null;
    if (!audio) return null;
    const src = audio.getAttribute('src') || audio.src || '';
    return {
      src,
      currentTime: audio.currentTime,
      paused: audio.paused,
      ended: audio.ended,
      duration: Number.isFinite(audio.duration) ? audio.duration : 0,
    };
  });
}

async function waitForRealPlayback(page: Page, excludeSrc = ''): Promise<void> {
  await page.waitForFunction(
    ({ exclude }) => {
      const audio = document.querySelector('#nq-pronunciation-audio') as HTMLAudioElement | null;
      if (!audio) return false;
      const src = audio.getAttribute('src') || audio.src || '';
      if (!/\/audio\/vocab\/[^/]+\.m4a$/.test(src)) return false;
      if (exclude && src === exclude) return false;
      return !audio.paused && !audio.ended && audio.currentTime > 0.03;
    },
    { exclude: excludeSrc },
    { timeout: 8_000 },
  );
}

function greetingSeedState() {
  const greetings = VOCAB.filter((item) => item.category === 'greetings').slice(0, 3);
  return {
    items: Object.fromEntries(greetings.map((item) => [item.id, { seen: 1 }])),
    ids: greetings.map((item) => item.id),
    state: buildSeedState({
      xp: 10,
      items: Object.fromEntries(greetings.map((item) => [item.id, { seen: 1 }])),
    }),
  };
}

test('real browser audio auto-plays from the shared element and advances after reveal and replay', async ({
  page,
}) => {
  const { state, ids } = greetingSeedState();
  await seedApp(page, state);
  await page.locator('.sidebar .side-nav').filter({ hasText: 'Dojo' }).click();
  const start = page.getByRole('button', { name: /Start Listening/ });
  await expect(start).toBeEnabled();
  await start.click();
  await expect(page.locator('.question-card')).toBeVisible();
  // Listening prompts never show the answer word before submission.
  await expect(page.locator('.audio-reveal__kana')).toHaveCount(0);
  await expect(page.locator('.audio-fallback')).toHaveCount(0);

  // The real HTMLAudioElement is playing a bundled clip started by the Start click.
  await waitForRealPlayback(page);
  const first = await readSharedAudio(page);
  expect(first).not.toBeNull();
  expect(first!.paused).toBe(false);
  expect(first!.duration).toBeGreaterThan(0.2);
  expect(ids.some((id) => first!.src.includes(`/audio/vocab/${id}.m4a`))).toBe(true);
  await page.waitForTimeout(150);
  const second = await readSharedAudio(page);
  expect(second!.ended || second!.currentTime > first!.currentTime).toBe(true);

  // Let the prompt clip finish so the reveal playback clearly starts from the beginning.
  await page.waitForFunction(
    () => {
      const audio = document.querySelector('#nq-pronunciation-audio') as HTMLAudioElement | null;
      return !!audio && (audio.ended || audio.currentTime > 0.6);
    },
    undefined,
    { timeout: 4_000 },
  );
  await answerQuestion(page, 'correct');
  await expect(page.locator('.feedback')).toBeVisible();
  await waitForRealPlayback(page);
  const reveal = await readSharedAudio(page);
  expect(reveal!.paused).toBe(false);
  expect(reveal!.currentTime).toBeLessThan(0.6);
  expect(reveal!.src).toBe(first!.src);
  const revealStart = reveal!.currentTime;
  await page.waitForTimeout(150);
  const revealLater = await readSharedAudio(page);
  expect(revealLater!.ended || revealLater!.currentTime > revealStart).toBe(true);

  // Let the reveal clip finish, then replay it with the feedback speaker button.
  await page.waitForFunction(
    () => {
      const audio = document.querySelector('#nq-pronunciation-audio') as HTMLAudioElement | null;
      return !!audio && audio.ended;
    },
    undefined,
    { timeout: 4_000 },
  );
  expect((await readSharedAudio(page))!.ended).toBe(true);
  await page.locator('.feedback').getByRole('button', { name: /^Hear word:/ }).click();
  await waitForRealPlayback(page);
  const replayed = await readSharedAudio(page);
  expect(replayed!.paused).toBe(false);
  expect(replayed!.currentTime).toBeLessThan(0.6);
  await page.waitForTimeout(150);
  const replayedLater = await readSharedAudio(page);
  expect(replayedLater!.ended || replayedLater!.currentTime > replayed!.currentTime).toBe(true);

  // Continue starts the next question's clip synchronously in the click handler.
  await continueFeedback(page);
  await waitForRealPlayback(page, first!.src);
  const next = await readSharedAudio(page);
  expect(next!.paused).toBe(false);
  expect(next!.src).not.toBe(first!.src);
  expect(ids.some((id) => next!.src.includes(`/audio/vocab/${id}.m4a`))).toBe(true);
  const nextStart = next!.currentTime;
  await page.waitForTimeout(150);
  const nextLater = await readSharedAudio(page);
  expect(nextLater!.ended || nextLater!.currentTime > nextStart).toBe(true);
});

test('a blocked first autoplay raises the one-tap Enable sound state and then really plays', async ({ page }) => {
  // Reject only the first non-silent play() call like a strict browser autoplay policy.
  await page.addInitScript(() => {
    const realPlay = HTMLMediaElement.prototype.play;
    let blockedOnce = false;
    HTMLMediaElement.prototype.play = function patchedPlay(this: HTMLMediaElement): Promise<void> {
      const src = this.getAttribute('src') ?? this.src ?? '';
      if (!src.startsWith('data:audio/') && !blockedOnce) {
        blockedOnce = true;
        return Promise.reject(new DOMException('Blocked by test autoplay policy', 'NotAllowedError'));
      }
      return realPlay.call(this);
    };
  });

  const { state } = greetingSeedState();
  await seedApp(page, state);
  await page.locator('.sidebar .side-nav').filter({ hasText: 'Dojo' }).click();
  await page.getByRole('button', { name: /Start Listening/ }).click();
  await expect(page.locator('.question-card')).toBeVisible();

  const notice = page.locator('.pronounce-notice');
  await expect(notice).toHaveAttribute('data-pronounce-state', 'enable', { timeout: 8_000 });
  await expect(notice).toContainText('Sound is waiting for one tap');
  await expect(notice.getByRole('button', { name: /Enable sound/ })).toBeVisible();
  const blocked = await readSharedAudio(page);
  expect(blocked).not.toBeNull();
  expect(blocked!.paused || blocked!.currentTime === 0).toBe(true);

  await notice.getByRole('button', { name: /Enable sound/ }).click();
  await expect(notice).toHaveCount(0);
  await waitForRealPlayback(page);
  const enabled = await readSharedAudio(page);
  expect(enabled!.paused).toBe(false);
  const before = enabled!.currentTime;
  await page.waitForTimeout(150);
  const later = await readSharedAudio(page);
  expect(later!.ended || later!.currentTime > before).toBe(true);
});
