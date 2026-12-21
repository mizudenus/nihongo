import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  JLPT_LEVEL_CONTENT,
  JLPT_LEVEL_IDS,
  JLPT_LESSON_BY_ID,
  JLPT_SKILLS,
  JLPT_SKILL_META,
  type JlptLevelId,
  type JlptListeningItem,
  type JlptListeningLesson,
  type JlptPassage,
  type JlptPassageQuestion,
  type JlptSpeakingLesson,
  type JlptWritingDrill,
  type JlptWritingLesson,
} from '../../src/data/jlpt';
import type { AppState } from '../../src/store/state';
import { buildSeedState, continueFeedback, installSpeechStub, readState, seedApp } from './helpers';

declare global {
  interface Window {
    __mic: {
      getUserMedia: number;
      constraints: unknown;
      recorderStarts: number;
      recorderStops: number;
      stoppedTracks: number;
      blobUrls: number;
    };
    __uploads: string[];
  }
}

const ALL_PASSAGES: JlptPassage[] = Object.values(JLPT_LEVEL_CONTENT).flatMap((content) => content.passages);
const PASSWORD = 'password123';

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function uniqueName(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.slice(0, 24);
}

function sameSet(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const left = a.map(clean).sort();
  const right = b.map(clean).sort();
  return left.every((value, index) => value === right[index]);
}

function writingLesson(lessonId: string): JlptWritingLesson {
  const lesson = JLPT_LESSON_BY_ID[lessonId];
  if (!lesson || lesson.skill !== 'writing') throw new Error(`Not a JLPT writing lesson: ${lessonId}`);
  return lesson;
}

function listeningLesson(lessonId: string): JlptListeningLesson {
  const lesson = JLPT_LESSON_BY_ID[lessonId];
  if (!lesson || lesson.skill !== 'listening') throw new Error(`Not a JLPT listening lesson: ${lessonId}`);
  return lesson;
}

function speakingLesson(lessonId: string): JlptSpeakingLesson {
  const lesson = JLPT_LESSON_BY_ID[lessonId];
  if (!lesson || lesson.skill !== 'speaking') throw new Error(`Not a JLPT speaking lesson: ${lessonId}`);
  return lesson;
}

async function openLevels(page: Page): Promise<void> {
  const sideNav = page.locator('.sidebar .side-nav').filter({ hasText: 'Levels' });
  if (await sideNav.isVisible()) await sideNav.click();
  else await page.locator('.bottom-nav__btn').filter({ hasText: 'Levels' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
}

async function selectLevel(page: Page, level: JlptLevelId): Promise<Locator> {
  await page.locator(`.jlpt-tab[data-level="${level}"]`).click();
  await expect(page.locator(`.jlpt-tab[data-level="${level}"]`)).toHaveAttribute('aria-selected', 'true');
  const panel = page.locator(`#jlpt-panel-${level}`);
  await expect(panel).toBeVisible();
  return panel;
}

async function startJlptLesson(page: Page, level: JlptLevelId, lessonId: string): Promise<void> {
  const button = page.locator(`#jlpt-panel-${level} .jlpt-lesson[data-lesson-id="${lessonId}"]`);
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator('.question-card')).toBeVisible();
}

async function optionLabels(page: Page): Promise<string[]> {
  const options = page.locator('.options .option');
  const count = await options.count();
  const labels: string[] = [];
  for (let index = 0; index < count; index += 1) {
    labels.push(clean(await options.nth(index).locator('.option__main').innerText()));
  }
  return labels;
}

async function answerChoiceLabel(
  page: Page,
  correctLabel: string,
  mode: 'correct' | 'wrong' = 'correct',
): Promise<string[]> {
  const labels = await optionLabels(page);
  const correctIndex = labels.findIndex((label) => label === clean(correctLabel));
  if (correctIndex < 0) {
    throw new Error(`Correct option "${correctLabel}" not among ${JSON.stringify(labels)}`);
  }
  const index = mode === 'correct' ? correctIndex : labels.findIndex((_, position) => position !== correctIndex);
  await page.locator('.options .option').nth(index).click();
  await expect(page.locator('.feedback')).toBeVisible();
  return labels;
}

async function submitTyped(page: Page, value: string): Promise<void> {
  await page.locator('.type-input').fill(value);
  await page.locator('.type-check').click();
  await expect(page.locator('.feedback')).toBeVisible();
}

async function buildSentence(page: Page, tokens: readonly string[]): Promise<void> {
  for (const token of tokens) {
    const bank = page.locator('.token--bank:not([disabled])');
    const count = await bank.count();
    let clicked = false;
    for (let index = 0; index < count; index += 1) {
      if (clean(await bank.nth(index).innerText()) === clean(token)) {
        await bank.nth(index).click();
        clicked = true;
        break;
      }
    }
    if (!clicked) throw new Error(`Word tile "${token}" is not available`);
  }
  await page.locator('.build-actions .btn--primary').click();
  await expect(page.locator('.feedback')).toBeVisible();
}

async function currentPassageQuestion(page: Page): Promise<{ passage: JlptPassage; question: JlptPassageQuestion }> {
  const title = clean(await page.locator('.passage__title').innerText());
  const passage = ALL_PASSAGES.find((entry) => entry.title === title);
  if (!passage) throw new Error(`Unknown passage title: ${title}`);
  const instruction = clean(await page.locator('.question__instruction').innerText());
  const labels = await optionLabels(page);
  const question = passage.questions.find(
    (entry) => clean(entry.prompt) === instruction && sameSet(entry.options, labels),
  );
  if (!question) throw new Error(`Unknown passage question: ${instruction}`);
  return { passage, question };
}

interface VisibleWriting {
  kind: 'type' | 'choice' | 'build';
  eyebrow: string;
  drill: JlptWritingDrill;
}

async function currentWritingDrill(page: Page, lessonId: string): Promise<VisibleWriting> {
  const lesson = writingLesson(lessonId);
  const eyebrow = clean(await page.locator('.question__eyebrow').innerText());
  if (await page.locator('.type-form').count()) {
    const instruction = clean(await page.locator('.question__instruction').innerText());
    const drill = lesson.drills.find((entry) => entry.kind === 'type' && clean(entry.prompt) === instruction);
    if (!drill || drill.kind !== 'type') throw new Error(`Unknown typed writing drill: ${instruction}`);
    return { kind: 'type', eyebrow, drill };
  }
  if (await page.locator('.build').count()) {
    const translation = clean(await page.locator('.build-translation__text').innerText()).replace(/^[“"]|[”"]$/g, '');
    const drill = lesson.drills.find((entry) => entry.kind === 'build' && clean(entry.translation) === translation);
    if (!drill || drill.kind !== 'build') throw new Error(`Unknown build drill: ${translation}`);
    return { kind: 'build', eyebrow, drill };
  }
  if (eyebrow.includes('FILL IN THE BLANK')) {
    const display = clean(await page.locator('.q-display__main').innerText());
    const drill = lesson.drills.find((entry) => entry.kind === 'fill' && clean(entry.prompt) === display);
    if (!drill || drill.kind !== 'fill') throw new Error(`Unknown fill drill: ${display}`);
    return { kind: 'choice', eyebrow, drill };
  }
  if (eyebrow.includes('CHOOSE THE WORD')) {
    const instruction = clean(await page.locator('.question__instruction').innerText());
    const drill = lesson.drills.find((entry) => entry.kind === 'choice' && clean(entry.question) === instruction);
    if (!drill || drill.kind !== 'choice') throw new Error(`Unknown choice drill: ${instruction}`);
    return { kind: 'choice', eyebrow, drill };
  }
  throw new Error(`Unrecognised writing question: ${eyebrow}`);
}

async function answerWritingCorrect(page: Page, lessonId: string): Promise<VisibleWriting> {
  const current = await currentWritingDrill(page, lessonId);
  const { drill } = current;
  if (current.kind === 'type' && drill.kind === 'type') {
    await submitTyped(page, drill.answer);
  } else if (current.kind === 'build' && drill.kind === 'build') {
    await buildSentence(page, drill.tokens);
  } else if (drill.kind === 'fill' || drill.kind === 'choice') {
    await answerChoiceLabel(page, drill.answer);
  } else {
    throw new Error('Unexpected writing drill');
  }
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  return current;
}

async function answerListening(
  page: Page,
  lessonId: string,
  mode: 'correct' | 'wrong' = 'correct',
): Promise<JlptListeningItem> {
  const lesson = listeningLesson(lessonId);
  const instruction = clean(await page.locator('.question__instruction').innerText());
  const labels = await optionLabels(page);
  const item = lesson.items.find(
    (entry) => clean(entry.instruction) === instruction && sameSet(entry.options, labels),
  );
  if (!item) throw new Error(`Unknown listening item in ${lessonId}: ${instruction} / ${JSON.stringify(labels)}`);
  await answerChoiceLabel(page, item.answer, mode);
  return item;
}

async function installRecorderStub(page: Page, mode: 'ok' | 'denied' | 'unsupported' = 'ok'): Promise<void> {
  await page.addInitScript((stubMode) => {
    const log = {
      getUserMedia: 0,
      constraints: null as unknown,
      recorderStarts: 0,
      recorderStops: 0,
      stoppedTracks: 0,
      blobUrls: 0,
    };
    window.__mic = log;
    window.__uploads = [];

    const originalFetch = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const body = init?.body;
      if (body instanceof Blob || body instanceof FormData || body instanceof ArrayBuffer) {
        window.__uploads.push(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
      }
      return originalFetch(input, init);
    };
    const originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function patchedSend(
      this: XMLHttpRequest,
      body?: Document | XMLHttpRequestBodyInit | null,
    ) {
      if (body instanceof Blob || body instanceof FormData || body instanceof ArrayBuffer) {
        window.__uploads.push('xhr');
      }
      return originalSend.call(this, body);
    };
    const originalCreate = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob: Blob | MediaSource) => {
      log.blobUrls += 1;
      return originalCreate(blob);
    };

    if (stubMode === 'unsupported') {
      Object.defineProperty(window, 'MediaRecorder', { value: undefined, configurable: true });
      Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
      return;
    }

    Object.defineProperty(navigator, 'mediaDevices', {
      value: {
        getUserMedia: async (constraints?: MediaStreamConstraints) => {
          log.getUserMedia += 1;
          log.constraints = constraints ?? null;
          if (stubMode === 'denied') {
            throw new DOMException('Permission denied by stub', 'NotAllowedError');
          }
          return {
            getTracks: () => [{ stop: () => { log.stoppedTracks += 1; } }],
          };
        },
      },
      configurable: true,
    });

    class StubRecorder {
      state = 'inactive';
      mimeType = 'audio/webm';
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;
      onerror: (() => void) | null = null;
      start() {
        this.state = 'recording';
        log.recorderStarts += 1;
      }
      stop() {
        log.recorderStops += 1;
        this.state = 'inactive';
        const data = new Blob([new Uint8Array([26, 69, 223, 163, 1, 2, 3, 4])], { type: 'audio/webm' });
        this.ondataavailable?.({ data });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, 'MediaRecorder', { value: StubRecorder, configurable: true });
  }, mode);
}

async function submitAuth(dialog: Locator, username: string, password: string, submitName: string): Promise<void> {
  await dialog.getByLabel('Username').fill(username);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: submitName }).click();
}

async function registerViaHeader(page: Page, username: string): Promise<void> {
  await page.locator('.sidebar .account-chip--guest').click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Log in', exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(dialog.getByRole('heading', { name: 'Create account' })).toBeVisible();
  await submitAuth(dialog, username, PASSWORD, 'Create account & continue');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.sidebar .account-chip')).toHaveAttribute('aria-label', `Account: ${username}`);
}

async function loginFromWelcome(page: Page, username: string): Promise<void> {
  await page.locator('.onboarding__top-actions').getByRole('button', { name: 'Log in', exact: true }).click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Log in', exact: true })).toBeVisible();
  await submitAuth(dialog, username, PASSWORD, 'Log in & continue');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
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

test('browses all five levels and four skill cards each, with keyboard tabs and Foundations kept separate', async ({
  page,
}) => {
  await seedApp(page, buildSeedState());
  await openLevels(page);

  await expect(page.getByRole('heading', { name: 'Levels: N5 to N1' })).toBeVisible();
  await expect(page.locator('.jlpt-tab')).toHaveCount(5);
  await expect(page.locator('.jlpt-tab[data-level="N5"] .jlpt-tab__rec')).toHaveText('Start here');
  await expect(page.locator('.jlpt-tab[data-level="N4"] .jlpt-tab__rec')).toHaveCount(0);

  const blurbs = new Set<string>();
  for (const level of JLPT_LEVEL_IDS) {
    const panel = await selectLevel(page, level);
    const heading = clean(await panel.locator('.jlpt-level__title').innerText());
    expect(heading).toContain(`${level} —`);
    const blurb = clean(await panel.locator('.jlpt-level__blurb').innerText());
    expect(blurb.length).toBeGreaterThan(30);
    blurbs.add(blurb);
    expect(await panel.locator('.jlpt-level__can li').count()).toBeGreaterThanOrEqual(3);
    expect(await panel.locator('.jlpt-level__focus li').count()).toBeGreaterThanOrEqual(3);

    const cards = panel.locator('.jlpt-skill');
    await expect(cards).toHaveCount(4);
    for (const skill of JLPT_SKILLS) {
      const card = panel.locator(`.jlpt-skill[data-skill="${skill}"]`);
      await expect(card).toBeVisible();
      await expect(card.locator('.jlpt-skill__title')).toContainText(JLPT_SKILL_META[skill].label);
      await expect(card.locator('.jlpt-skill__desc')).not.toBeEmpty();
      await expect(card.locator('.jlpt-lesson')).toHaveCount(2);
      const lessonIds = await card
        .locator('.jlpt-lesson')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-lesson-id')));
      const expectedIds = JLPT_LEVEL_CONTENT[level][`${skill}Lessons`].map((lesson) => lesson.id);
      expect(lessonIds).toEqual(expectedIds);
    }
    await expect(panel.locator('.jlpt-lesson')).toHaveCount(8);
    const allEnabled = await panel
      .locator('.jlpt-lesson')
      .evaluateAll((nodes) => nodes.every((node) => !(node as HTMLButtonElement).disabled));
    expect(allEnabled).toBe(true);
    await expect(panel.locator('.jlpt-disclaimer').first()).toContainText('not an official JLPT');
    await expect(panel.locator('.jlpt-disclaimer').first()).toContainText(/Speaking.*beyond the official JLPT/i);
    await expect(panel.locator('.jlpt-disclaimer').nth(1)).toContainText(/no locks|open/i);
  }
  expect(blurbs.size).toBe(5);

  // Keyboard roving tabs: Home / End / arrows move selection and focus together.
  await page.locator('.jlpt-tab[data-level="N1"]').focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.jlpt-tab[data-level="N5"]')).toBeFocused();
  await expect(page.locator('.jlpt-tab[data-level="N5"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#jlpt-panel-N5')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.jlpt-tab[data-level="N4"]')).toBeFocused();
  await expect(page.locator('.jlpt-tab[data-level="N4"]')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.locator('.jlpt-tab[data-level="N1"]')).toBeFocused();
  await expect(page.locator('#jlpt-panel-N1')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.jlpt-tab[data-level="N2"]')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.jlpt-tab[data-level="N5"]')).toHaveAttribute('aria-selected', 'true');
  expect((await readState(page)).jlpt.lastLevel).toBe('N5');

  // Foundations stays a separate, working path.
  await page.getByRole('button', { name: /Foundations path/ }).click();
  await expect(page.locator('.page--learn')).toBeVisible();
  await expect(page.locator('#hero-title')).toBeVisible();
  await expect(page.locator('.jlpt-tab')).toHaveCount(0);
});

test('reads a graded N5 passage with furigana, translation toggle and comprehension questions', async ({ page }) => {
  await seedApp(page, buildSeedState({ autoSpeak: false }));
  await openLevels(page);
  await selectLevel(page, 'N5');

  const lesson = JLPT_LESSON_BY_ID['jn5-read-1'];
  if (!lesson || lesson.skill !== 'reading') throw new Error('Missing reading lesson jn5-read-1');
  const passages = lesson.passageIds.map((id) => JLPT_LEVEL_CONTENT.N5.passages.find((entry) => entry.id === id));
  const firstPassage = passages[0];
  if (!firstPassage) throw new Error('Missing first passage');
  const total = passages.reduce((sum, entry) => sum + (entry?.questions.length ?? 0), 0);

  await startJlptLesson(page, 'N5', 'jn5-read-1');
  await expect(page.locator('.session--reading')).toBeVisible();
  await expect(page.locator('.question__eyebrow')).toContainText(
    /READING · (MAIN IDEA|DETAIL|INFERENCE|VOCABULARY IN CONTEXT)/,
  );

  // Furigana is on by default; English toggle and furigana toggle both work.
  await expect(page.locator('.passage__title')).toHaveText(firstPassage.title);
  await expect(page.locator('.passage__notes summary')).toContainText(`Words to know (${firstPassage.notes.length})`);
  expect(await page.locator('.passage__jp ruby').count()).toBeGreaterThan(0);
  await expect(page.locator('.passage__en')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show English' }).click();
  await expect(page.locator('.passage__en')).toHaveText(firstPassage.lines.map((line) => line.en));
  await page.getByRole('button', { name: 'Hide English' }).click();
  await expect(page.locator('.passage__en')).toHaveCount(0);
  await page.getByRole('button', { name: /ふりがな/ }).click();
  await expect(page.locator('.passage__jp ruby')).toHaveCount(0);
  await page.getByRole('button', { name: /ふりがな/ }).click();
  expect(await page.locator('.passage__jp ruby').count()).toBeGreaterThan(0);

  const foci: string[] = [];
  const passagesSeen = new Set<string>();
  for (let guard = 0; guard < 40; guard += 1) {
    if (await page.locator('.result-card').count()) break;
    if (await page.locator('.feedback').count()) {
      await continueFeedback(page);
      continue;
    }
    await expect(page.locator('.question-card')).toBeVisible();
    const { passage, question } = await currentPassageQuestion(page);
    await answerChoiceLabel(page, question.answer);
    await expect(page.locator('.feedback__title')).toHaveText('Correct!');
    passagesSeen.add(passage.id);
    foci.push(question.focus);
  }

  await expect(page.locator('.result-card')).toBeVisible();
  expect(foci.length).toBe(total);
  expect(passagesSeen.size).toBe(2);
  expect(new Set(foci).size).toBeGreaterThanOrEqual(3);
  await expect(page.locator('.result-title')).toHaveText('Perfect run!');

  await page.getByRole('button', { name: 'Back to Levels' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
  await expect(page.locator('#jlpt-panel-N5')).toBeVisible();
  const card = page.locator('#jlpt-panel-N5 .jlpt-skill[data-skill="reading"]');
  await expect(card.locator('.jlpt-skill__stats div').filter({ hasText: 'Lessons' }).locator('dd')).toHaveText('1/2');
  await expect(card.locator('.jlpt-lesson[data-lesson-id="jn5-read-1"]')).toHaveClass(/is-done/);
  await expect(card.locator('.jlpt-lesson[data-lesson-id="jn5-read-1"] .jlpt-lesson__state')).toContainText(
    'Completed · best 100%',
  );
  await expect(page.locator('#jlpt-panel-N5 .jlpt-level__overall-meta')).toContainText('1 of 8 lessons complete');
  await expect(page.locator('.jlpt-tab[data-level="N5"] .jlpt-tab__pct')).toContainText('1/8 lessons');
  await expect(page.locator('#jlpt-panel-N5 .jlpt-level__pct span')).not.toHaveText('0%');

  const state = await readState(page);
  expect(state.lessons['jn5-read-1']?.completed).toBe(true);
  expect(state.lessons['jn5-read-1']?.bestAccuracy).toBe(100);
  expect(state.sessionOpen).toBe(false);
  expect(state.screen).toBe('jlpt');
});

test('writing grades typed Japanese with listed variants, corrects misses, and covers choice, fill and word tiles', async ({
  page,
}) => {
  await seedApp(page, buildSeedState({ autoSpeak: false }));
  await openLevels(page);
  await selectLevel(page, 'N5');

  const lessonId = 'jn5-write-2';
  const lesson = writingLesson(lessonId);
  const total = lesson.drills.length;
  await startJlptLesson(page, 'N5', lessonId);

  const kinds = new Set<string>();
  const feedbackTitles: string[] = [];
  let typedFirstTry = 0;
  let sawVariants = false;

  for (let guard = 0; guard < 40; guard += 1) {
    if (await page.locator('.result-card').count()) break;
    if (await page.locator('.feedback').count()) {
      await continueFeedback(page);
      continue;
    }
    await expect(page.locator('.question-card')).toBeVisible();
    const retry = (await page.locator('.tag--retry').count()) > 0;
    const current = await currentWritingDrill(page, lessonId);
    kinds.add(`${current.kind}:${current.drill.kind}`);
    expect(current.eyebrow).toMatch(/^N5 WRITING · /);

    if (current.kind === 'type' && current.drill.kind === 'type') {
      const { drill } = current;
      // `accepted` starts with the model answer; find the first genuinely different listed variant.
      const variant = drill.accepted.find((entry) => clean(entry) !== clean(drill.answer));
      if (retry) {
        // The retry is graded against the accepted variants too (kana instead of kanji).
        expect(variant).toBeTruthy();
        await submitTyped(page, variant ?? drill.answer);
        await expect(page.locator('.feedback__title')).toHaveText('Correction made!');
        feedbackTitles.push('Correction made!');
      } else {
        const index = typedFirstTry;
        typedFirstTry += 1;
        if (index === 0) {
          // A listed accepted variant (kana) counts as correct even though the model answer is kanji.
          expect(variant).toBeTruthy();
          await submitTyped(page, variant ?? drill.answer);
          await expect(page.locator('.feedback__title')).toHaveText('Correct!');
          feedbackTitles.push('Correct!');
        } else if (index === 1) {
          // A miss is corrected with the answer plus every accepted variant, and re-queued.
          await submitTyped(page, 'zzzz');
          await expect(page.locator('.feedback__title')).toHaveText('Not quite');
          await expect(page.locator('.feedback__variants')).toBeVisible();
          await expect(page.locator('.feedback__variants')).toContainText(drill.answer);
          if (variant) await expect(page.locator('.feedback__variants')).toContainText(variant);
          sawVariants = true;
          feedbackTitles.push('Not quite');
        } else {
          // Extra spacing and Japanese punctuation are normalised away.
          await submitTyped(page, ` ${drill.answer}。 `);
          await expect(page.locator('.feedback__title')).toHaveText('Correct!');
          feedbackTitles.push('Correct!');
        }
      }
    } else {
      await answerWritingCorrect(page, lessonId);
      feedbackTitles.push('Correct!');
    }
  }

  await expect(page.locator('.result-card')).toBeVisible();
  expect([...kinds].sort()).toEqual(['build:build', 'choice:choice', 'choice:fill', 'type:type']);
  expect(sawVariants).toBe(true);
  expect(feedbackTitles).toContain('Not quite');
  expect(feedbackTitles).toContain('Correction made!');
  expect(feedbackTitles.filter((title) => title === 'Correct!').length).toBe(total - 1);
  await expect(page.locator('.result-note')).toContainText('waiting in Smart Review');
  await expect(page.locator('.result-title')).toHaveText('Well done!');

  const state = await readState(page);
  expect(state.lessons[lessonId]?.completed).toBe(true);
  expect(state.lessons[lessonId]?.bestAccuracy).toBe(Math.round(((total - 1) / total) * 100));
  expect(state.items['jn5-v-01']?.seen).toBeGreaterThanOrEqual(1);
  expect(state.items['jn5-v-27']?.wrong).toBeGreaterThanOrEqual(1);
  expect(state.xp).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Back to Levels' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
  const card = page.locator('#jlpt-panel-N5 .jlpt-skill[data-skill="writing"]');
  await expect(card.locator('.jlpt-skill__stats div').filter({ hasText: 'Lessons' }).locator('dd')).toHaveText('1/2');
  await expect(card.locator('.jlpt-lesson[data-lesson-id="jn5-write-2"]')).toHaveClass(/is-done/);
});

test('listening plays real bundled audio first, keeps the transcript hidden until answering, and replays', async ({
  page,
}) => {
  await seedApp(page, buildSeedState({ autoSpeak: true }));
  await openLevels(page);
  await selectLevel(page, 'N5');

  const lesson = listeningLesson('jn5-listen-1');
  const first = lesson.items[0];
  await startJlptLesson(page, 'N5', 'jn5-listen-1');

  await expect(page.locator('.question__eyebrow')).toContainText(/^LISTENING · (WORD|PHRASE|DIALOGUE|SHORT PASSAGE)$/);
  await expect(page.locator('.audio-player')).toBeVisible();
  await expect(page.locator('.audio-replay')).toBeVisible();
  await expect(page.locator('.audio-fallback')).toHaveCount(0);
  await expect(page.locator('.listen-reveal')).toHaveCount(0);

  // The shared audio element is pointed at the bundled clip and really decodes it.
  const audio = page.locator('#nq-pronunciation-audio');
  await expect(audio).toHaveAttribute('src', new RegExp(`audio/jlpt/${first.id}\\.m4a$`));
  await page.locator('.audio-replay').click();
  await expect
    .poll(
      () =>
        audio.evaluate((element: HTMLAudioElement) => ({
          readyState: element.readyState,
          duration: element.duration,
          currentTime: element.currentTime,
          error: element.error,
        })),
      { timeout: 8_000 },
    )
    .toMatchObject({ readyState: expect.any(Number), error: null });
  await expect
    .poll(
      () =>
        audio.evaluate((element: HTMLAudioElement) => ({
          ok: element.error === null && element.readyState >= 2 && element.duration > 0.2,
          progressed: element.currentTime > 0.02 || element.ended,
        })),
      { timeout: 8_000 },
    )
    .toEqual({ ok: true, progressed: true });

  const answered = await answerListening(page, 'jn5-listen-1');
  expect(answered.id).toBe(first.id);
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await expect(page.locator('.listen-reveal')).toBeVisible();
  await expect(page.locator('.listen-reveal__jp')).toHaveText(first.transcript);
  await expect(page.locator('.listen-reveal__en')).toHaveText(first.translation);

  // Replay works from feedback as well and uses the same bundled clip.
  await page.locator('.audio-replay').click();

  for (let guard = 0; guard < 40; guard += 1) {
    if (await page.locator('.result-card').count()) break;
    if (await page.locator('.feedback').count()) {
      await continueFeedback(page);
      continue;
    }
    await expect(page.locator('.question-card')).toBeVisible();
    await expect(page.locator('.listen-reveal')).toHaveCount(0);
    const item = await answerListening(page, 'jn5-listen-1');
    await expect(page.locator('.feedback__title')).toHaveText('Correct!');
    await expect(page.locator('.listen-reveal__jp')).toHaveText(item.transcript);
    await expect(page.locator('.listen-reveal__en')).toHaveText(item.translation);
  }
  await expect(page.locator('.result-card')).toBeVisible();
  await expect(page.locator('.result-title')).toHaveText('Perfect run!');

  const served = await page.evaluate(async (ids: string[]) => {
    const results: { id: string; ok: boolean; size: number; type: string }[] = [];
    for (const id of ids) {
      const response = await fetch(`audio/jlpt/${id}.m4a`);
      const buffer = await response.arrayBuffer();
      results.push({
        id,
        ok: response.ok,
        size: buffer.byteLength,
        type: response.headers.get('content-type') ?? '',
      });
    }
    return results;
  }, lesson.items.map((item) => item.id));
  for (const clip of served) {
    expect(clip.ok).toBe(true);
    expect(clip.size).toBeGreaterThan(1000);
    expect(clip.type).toBe('audio/mp4');
  }

  await page.getByRole('button', { name: 'Back to Levels' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
  const card = page.locator('#jlpt-panel-N5 .jlpt-skill[data-skill="listening"]');
  await expect(card.locator('.jlpt-skill__stats div').filter({ hasText: 'Lessons' }).locator('dd')).toHaveText('1/2');
  const state = await readState(page);
  expect(state.lessons['jn5-listen-1']?.completed).toBe(true);
  expect(state.lessons['jn5-listen-1']?.bestAccuracy).toBe(100);
});

test('listening falls back to a visible script and transcript when audio cannot play', async ({ page }) => {
  await installSpeechStub(page, { voices: 'none', audio: 'unsupported' });
  await seedApp(page, buildSeedState({ autoSpeak: true }));
  await openLevels(page);
  await selectLevel(page, 'N5');

  const lesson = listeningLesson('jn5-listen-1');
  const first = lesson.items[0];
  await startJlptLesson(page, 'N5', 'jn5-listen-1');

  await expect(page.locator('.audio-fallback')).toBeVisible();
  await expect(page.locator('.audio-fallback__word')).toHaveText(first.transcript);
  await expect(page.locator('.audio-fallback__sub')).toHaveText(first.translation);
  await expect(page.locator('.audio-fallback__notice')).toContainText('transcript is shown');
  await expect(page.locator('.audio-replay')).toHaveCount(0);

  const answered = await answerListening(page, 'jn5-listen-1');
  expect(answered.id).toBe(first.id);
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await expect(page.locator('.listen-reveal')).toBeVisible();

  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.getByRole('button', { name: 'Leave session' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
  await expect(page.locator('#jlpt-panel-N5')).toBeVisible();
});

test('speaking lets learners shadow the model, record locally, play back, self-rate and retry', async ({ page }) => {
  await installSpeechStub(page, { voices: 'ja', audio: 'ok' });
  await installRecorderStub(page, 'ok');
  await seedApp(page, buildSeedState({ autoSpeak: false }));
  await openLevels(page);
  await selectLevel(page, 'N5');

  const lesson = speakingLesson('jn5-speak-1');
  const first = lesson.items[0];
  const total = lesson.items.length;
  await startJlptLesson(page, 'N5', 'jn5-speak-1');

  await expect(page.locator('.question__eyebrow')).toHaveText('SPEAKING · SHADOW & SELF-CHECK');
  await expect(page.locator('.speak-phrase__jp')).toHaveText(first.phrase);
  await expect(page.locator('.speak-phrase__romaji')).toHaveText(first.romaji);
  await expect(page.locator('.speak-phrase__meaning')).toHaveText(first.meaning);
  await expect(page.locator('.speak-tip')).toContainText(first.tip);
  await expect(page.locator('.speak-recorder__privacy')).toContainText('never uploaded');
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'idle');

  // The model phrase plays from the bundled local clip.
  await page.getByRole('button', { name: /Play model/ }).click();
  await expect
    .poll(() =>
      page.evaluate((clip) => window.__playedAudio.some((source) => source.endsWith(`/audio/jlpt/${clip}.m4a`)), first.id),
    )
    .toBe(true);

  // Record with the stubbed microphone (audio stays in-page as a blob URL).
  await page.getByRole('button', { name: 'Record yourself' }).click();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'recording');
  await expect(page.getByRole('button', { name: /Stop recording/ })).toBeVisible();
  let mic = await page.evaluate(() => window.__mic);
  expect(mic.getUserMedia).toBe(1);
  expect(mic.constraints).toEqual({ audio: true });
  expect(mic.recorderStarts).toBe(1);

  await page.getByRole('button', { name: /Stop recording/ }).click();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'recorded');
  await expect(page.getByRole('button', { name: /Play your recording/ })).toBeVisible();
  mic = await page.evaluate(() => window.__mic);
  expect(mic.stoppedTracks).toBe(1);
  expect(mic.blobUrls).toBe(1);

  await page.getByRole('button', { name: /Play your recording/ }).click();
  await expect(page.getByRole('button', { name: /Stop playback/ })).toBeVisible();
  expect(await page.evaluate(() => window.__playedAudio.filter((source) => source.startsWith('blob:')).length)).toBe(1);
  expect(await page.evaluate(() => window.__uploads)).toEqual([]);

  // Try again resets the recording, replays the model, and keeps the learner on the same phrase.
  const playedBefore = await page.evaluate(() => window.__playedAudio.length);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'idle');
  await expect.poll(() => page.evaluate(() => window.__playedAudio.length)).toBeGreaterThan(playedBefore);
  await expect(page.locator('.session__progress-count')).toHaveText(`1 / ${total}`);
  await expect(page.locator('.feedback')).toHaveCount(0);

  // Record once more, then self-rate with Got it.
  await page.getByRole('button', { name: 'Record yourself' }).click();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'recording');
  await page.getByRole('button', { name: /Stop recording/ }).click();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'recorded');
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('.feedback')).toBeVisible();
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  expect(await page.evaluate(() => window.__uploads)).toEqual([]);

  for (let guard = 0; guard < 40; guard += 1) {
    if (await page.locator('.result-card').count()) break;
    if (await page.locator('.feedback').count()) {
      await continueFeedback(page);
      continue;
    }
    await expect(page.locator('.question-card')).toBeVisible();
    await expect(page.locator('.speak-phrase__jp')).toBeVisible();
    await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'idle');
    await page.getByRole('button', { name: 'Got it' }).click();
    await expect(page.locator('.feedback')).toBeVisible();
    await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  }

  await expect(page.locator('.result-card')).toBeVisible();
  await expect(page.locator('.result-title')).toHaveText('Perfect run!');
  await expect(page.locator('.result-eyebrow')).toContainText('SPEAKING');
  const micAfter = await page.evaluate(() => window.__mic);
  expect(micAfter.recorderStops).toBe(2);
  expect(micAfter.stoppedTracks).toBe(2);
  expect(await page.evaluate(() => window.__uploads)).toEqual([]);

  await page.getByRole('button', { name: 'Back to Levels' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
  const card = page.locator('#jlpt-panel-N5 .jlpt-skill[data-skill="speaking"]');
  await expect(card.locator('.jlpt-skill__stats div').filter({ hasText: 'Lessons' }).locator('dd')).toHaveText('1/2');
  const state = await readState(page);
  expect(state.lessons['jn5-speak-1']?.completed).toBe(true);
  expect(state.lessons['jn5-speak-1']?.bestAccuracy).toBe(100);
  expect(state.items['jn5-g-01']?.seen).toBeGreaterThanOrEqual(1);
});

test('speaking handles a denied microphone with a no-mic practice and self-check fallback', async ({ page }) => {
  await installSpeechStub(page, { voices: 'ja', audio: 'ok' });
  await installRecorderStub(page, 'denied');
  await seedApp(page, buildSeedState({ autoSpeak: false }));
  await openLevels(page);
  await selectLevel(page, 'N5');
  await startJlptLesson(page, 'N5', 'jn5-speak-1');

  await page.getByRole('button', { name: 'Record yourself' }).click();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'denied');
  await expect(page.locator('.speak-recorder__fallback')).toContainText('Microphone access was blocked');
  await expect(page.locator('.speak-recorder__fallback')).toContainText('Got it');
  await expect(page.getByRole('button', { name: /Try microphone again/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Play your recording/ })).toHaveCount(0);

  // Trying again re-requests permission and lands back on the same friendly fallback.
  await page.getByRole('button', { name: /Try microphone again/ }).click();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'denied');
  expect(await page.evaluate(() => window.__mic.getUserMedia)).toBe(2);

  // The self-check path still grades the shadowing attempt and moves on.
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('.feedback')).toBeVisible();
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await continueFeedback(page);
  await expect(page.locator('.question-card')).toBeVisible();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'idle');
  expect(await page.evaluate(() => window.__uploads)).toEqual([]);
});

test('speaking handles missing MediaRecorder / microphone with an unsupported fallback', async ({ page }) => {
  await installSpeechStub(page, { voices: 'ja', audio: 'ok' });
  await installRecorderStub(page, 'unsupported');
  await seedApp(page, buildSeedState({ autoSpeak: false }));
  await openLevels(page);
  await selectLevel(page, 'N5');
  await startJlptLesson(page, 'N5', 'jn5-speak-2');

  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'idle');
  await expect(page.locator('.speak-recorder__note')).toContainText('No microphone?');
  await page.getByRole('button', { name: 'Record yourself' }).click();
  await expect(page.locator('.speak-recorder')).toHaveAttribute('data-mic-state', 'unsupported');
  await expect(page.locator('.speak-recorder__fallback')).toContainText('No microphone is available');
  await expect(page.locator('.speak-recorder__fallback')).toContainText('Got it');
  expect(await page.evaluate(() => window.__mic.getUserMedia)).toBe(0);

  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('.feedback')).toBeVisible();
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.getByRole('button', { name: 'Leave session' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
});

test('reload resumes a JLPT skill lesson in progress and leaving returns to Levels', async ({ page }) => {
  await seedApp(page, buildSeedState({ autoSpeak: false }));
  await openLevels(page);
  await selectLevel(page, 'N4');

  const lessonId = 'jn4-listen-1';
  const lesson = listeningLesson(lessonId);
  const total = lesson.items.length;
  await startJlptLesson(page, 'N4', lessonId);

  const first = await answerListening(page, lessonId);
  expect(first.id).toBe(lesson.items[0].id);
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await continueFeedback(page);

  await expect(page.locator('.session__progress-count')).toHaveText(`2 / ${total}`);
  const instructionBefore = clean(await page.locator('.question__instruction').innerText());
  const eyebrowBefore = clean(await page.locator('.question__eyebrow').innerText());
  const labelsBefore = await optionLabels(page);

  const beforeReload = await readState(page);
  expect(beforeReload.sessionOpen).toBe(true);
  expect(beforeReload.activeSession?.config.lessonId).toBe(lessonId);
  expect(beforeReload.activeSession?.config.returnTo).toBe('jlpt');
  expect(beforeReload.activeSession?.answeredCount).toBe(1);
  expect(Object.keys(beforeReload.items).some((id) => id.startsWith('jn4-'))).toBe(true);

  await page.reload();
  // The session is still open, so the player mounts straight back on the saved question.
  await expect(page.locator('.question-card')).toBeVisible();
  await expect(page.locator('.session__progress-count')).toHaveText(`2 / ${total}`);
  await expect(page.locator('.question__instruction')).toHaveText(instructionBefore);
  await expect(page.locator('.question__eyebrow')).toHaveText(eyebrowBefore);
  expect(await optionLabels(page)).toEqual(labelsBefore);
  await expect(page.locator('.feedback')).toHaveCount(0);
  await expect(page.locator('.result-card')).toHaveCount(0);

  const afterReload = await readState(page);
  expect(afterReload.sessionOpen).toBe(true);
  expect(afterReload.activeSession?.config.lessonId).toBe(lessonId);
  expect(afterReload.lessons[lessonId]?.completed).not.toBe(true);

  // Exiting pauses the session and returns to the Levels page it came from.
  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.getByRole('button', { name: 'Leave session' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
  await expect(page.locator('#jlpt-panel-N4')).toBeVisible();
  await expect(page.locator('.resume-card')).toBeVisible();
  await expect(page.locator('.resume-card__title')).toContainText(lesson.title);
  const paused = await readState(page);
  expect(paused.sessionOpen).toBe(false);
  expect(paused.activeSession?.config.lessonId).toBe(lessonId);
  expect(paused.screen).toBe('jlpt');

  // Resume from the card picks the same question back up.
  await page.locator('.resume-card').getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await expect(page.locator('.question__instruction')).toHaveText(instructionBefore);
  await expect(page.locator('.session__progress-count')).toHaveText(`2 / ${total}`);
});

test('a signed-in learner resumes a JLPT writing lesson after logging out and back in', async ({ page }) => {
  const username = uniqueName('jlpt');
  await seedApp(page, buildSeedState({ autoSpeak: false }));
  await registerViaHeader(page, username);
  await openLevels(page);
  await selectLevel(page, 'N3');

  const lessonId = 'jn3-write-1';
  const lesson = writingLesson(lessonId);
  const total = lesson.drills.length;
  await startJlptLesson(page, 'N3', lessonId);

  const first = await answerWritingCorrect(page, lessonId);
  expect(first.kind).toBeDefined();
  await expect(page.locator('.feedback__title')).toHaveText('Correct!');
  await continueFeedback(page);
  await expect(page.locator('.session__progress-count')).toHaveText(`2 / ${total}`);
  const instructionBefore = clean(await page.locator('.question__instruction').innerText());
  const eyebrowBefore = clean(await page.locator('.question__eyebrow').innerText());

  // Wait until the answer and the paused session snapshot are saved on the server.
  await waitForServerProgress(
    page,
    (progress) =>
      progress.activeSession?.config.lessonId === lessonId && progress.activeSession.answeredCount === 1,
  );

  await page.getByRole('button', { name: 'Exit session' }).click();
  await page.getByRole('button', { name: 'Leave session' }).click();
  await expect(page.locator('.page--jlpt')).toBeVisible();
  await expect(page.locator('.resume-card')).toBeVisible();

  await page.locator('.sidebar .account-logout').click();
  await expect(
    page.locator('.onboarding__top-actions').getByRole('button', { name: 'Log in', exact: true }),
  ).toBeVisible();

  await loginFromWelcome(page, username);
  await expect(page.locator('.page--jlpt')).toBeVisible();
  await expect(page.locator('.resume-card__title')).toContainText(lesson.title);
  await page.locator('.resume-card').getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('.question-card')).toBeVisible();
  await expect(page.locator('.session__progress-count')).toHaveText(`2 / ${total}`);
  await expect(page.locator('.question__instruction')).toHaveText(instructionBefore);
  await expect(page.locator('.question__eyebrow')).toHaveText(eyebrowBefore);
  await expect(page.locator('.feedback')).toHaveCount(0);

  // Progress made inside the resumed lesson is still synced to the same account.
  const saved = await waitForServerProgress(
    page,
    (progress) =>
      progress.activeSession?.config.lessonId === lessonId && progress.activeSession.answeredCount === 1,
  );
  expect(saved.lessons[lessonId]?.completed).not.toBe(true);
  expect(saved.screen).toBe('jlpt');
});

test('service worker ships a fresh v3 cache with JLPT and anime audio precached for offline use', async ({ context, page }) => {
  test.setTimeout(90_000);
  await seedApp(page, buildSeedState());
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, undefined, { timeout: 25_000 });

  const info = await page.evaluate(async () => {
    const names = await caches.keys();
    const name = names.find((entry) => entry.startsWith('nihongo-quest-')) ?? '';
    const cache = name ? await caches.open(name) : null;
    const keys = cache ? (await cache.keys()).map((request) => new URL(request.url).pathname) : [];
    return {
      name,
      total: keys.length,
      jlptClips: keys.filter((key) => key.startsWith('/audio/jlpt/')).length,
      hasListenClip: keys.some((key) => key.endsWith('/audio/jlpt/jn5-listen-1-i1.m4a')),
      hasSpeakClip: keys.some((key) => key.endsWith('/audio/jlpt/jn5-speak-1-i1.m4a')),
      animeClips: keys.filter((key) => key.startsWith('/audio/anime/')).length,
      hasAnimeClip: keys.some((key) => key.endsWith('/audio/anime/an-n5-e1-l1.m4a')),
      hasAppShell: keys.includes('/') && keys.includes('/index.html'),
    };
  });
  expect(info.name).toMatch(/^nihongo-quest-v3-/);
  expect(info.hasListenClip).toBe(true);
  expect(info.hasSpeakClip).toBe(true);
  expect(info.jlptClips).toBeGreaterThanOrEqual(370);
  expect(info.hasAnimeClip).toBe(true);
  expect(info.animeClips).toBeGreaterThanOrEqual(127);
  expect(info.hasAppShell).toBe(true);
  expect(info.total).toBeGreaterThan(430);

  await context.setOffline(true);
  const offline = await page.evaluate(async () => {
    const audio = await fetch('audio/jlpt/jn5-listen-1-i1.m4a');
    const buffer = await audio.arrayBuffer();
    const shell = await fetch('index.html');
    const html = await shell.text();
    return {
      audioOk: audio.ok,
      size: buffer.byteLength,
      type: audio.headers.get('content-type') ?? '',
      shellOk: shell.ok,
      hasRoot: html.includes('id="root"'),
    };
  });
  expect(offline.audioOk).toBe(true);
  expect(offline.size).toBeGreaterThan(1000);
  expect(offline.type).toBe('audio/mp4');
  expect(offline.shellOk).toBe(true);
  expect(offline.hasRoot).toBe(true);
  await context.setOffline(false);
});
