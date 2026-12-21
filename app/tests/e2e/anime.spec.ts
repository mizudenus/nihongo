import { expect, test, type Locator, type Page } from '@playwright/test';
import { ANIME_EPISODE_BY_ID } from '../../src/data/anime';
import { ANIME_XP_PER_CORRECT, displayOptions, expectedResponse } from '../../src/game/anime';
import { STORAGE_KEY, type AppState } from '../../src/store/state';
import { buildSeedState, readState, seedApp } from './helpers';

const PASSWORD = 'password123';

type AnimeEpisodeData = (typeof ANIME_EPISODE_BY_ID)[string];
type AnimeQuestionData = AnimeEpisodeData['questions'][number];

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function uniqueName(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`.slice(0, 24);
}

async function openAnimeLab(page: Page): Promise<void> {
  await page.locator('.sidebar').getByRole('button', { name: 'Anime Lab', exact: true }).click();
  await expect(page.locator('.page--anime')).toBeVisible();
}

/* ------------------------------------------------------------------ */
/* Shared audio element helpers (real bundled clips)                   */
/* ------------------------------------------------------------------ */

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

/** Waits until the shared <audio> element is playing the given bundled anime clip and advancing. */
async function waitForAnimeClip(page: Page, clipId: string): Promise<AudioState> {
  await page.waitForFunction(
    (id) => {
      const audio = document.querySelector('#nq-pronunciation-audio') as HTMLAudioElement | null;
      if (!audio) return false;
      const src = audio.getAttribute('src') || audio.src || '';
      if (!src.includes(`/audio/anime/${id}.m4a`)) return false;
      return audio.currentTime > 0.03 || audio.ended;
    },
    clipId,
    { timeout: 8_000 },
  );
  const state = await readSharedAudio(page);
  expect(state, 'shared audio element should exist').not.toBeNull();
  return state!;
}

/* ------------------------------------------------------------------ */
/* Answering anime practice questions                                  */
/* ------------------------------------------------------------------ */

async function pickOrderTile(page: Page, text: string): Promise<void> {
  const tiles = page.locator('[data-anime-order-tile]:not([disabled])');
  const count = await tiles.count();
  for (let index = 0; index < count; index += 1) {
    const tile = tiles.nth(index);
    if (clean(await tile.innerText()) === clean(text)) {
      await tile.click();
      return;
    }
  }
  throw new Error(`No order tile found for “${text}”`);
}

async function answerChoice(page: Page, question: Extract<AnimeQuestionData, { options: string[] }>, correct: boolean) {
  const options = displayOptions(question);
  expect(options.length).toBeGreaterThanOrEqual(3);
  const answer = expectedResponse(question);
  const answerIndex = options.indexOf(answer);
  expect(answerIndex, 'authored answer must be one of the options').toBeGreaterThanOrEqual(0);
  const chosen = correct ? answerIndex : (answerIndex + 1) % options.length;
  await expect(page.locator('.anime-option')).toHaveCount(options.length);
  // Unique options, and the answer is never pre-selected in first position.
  expect(new Set(options).size).toBe(options.length);
  expect(answerIndex).not.toBe(0);
  await page.locator(`.anime-option[data-anime-option="${chosen}"]`).click();
}

async function answerAnimeQuestion(page: Page, question: AnimeQuestionData, correct: boolean): Promise<void> {
  if (question.kind === 'listening') {
    // Audio-first: no written prompt is shown before answering, only the play button and options.
    await expect(page.locator('[data-anime-question-audio]')).toBeVisible();
    await expect(page.locator('.anime-question .anime-prompt')).toHaveCount(0);
    await answerChoice(page, question, correct);
    return;
  }
  if (question.kind === 'translation' || question.kind === 'fill') {
    await expect(page.locator('[data-anime-question-prompt]')).toBeVisible();
    await answerChoice(page, question, correct);
    return;
  }
  if (question.kind === 'recall') {
    if (question.context) {
      await expect(page.locator('[data-anime-question-prompt]')).toHaveText(question.context);
    }
    await answerChoice(page, question, correct);
    return;
  }
  if (question.kind === 'order') {
    await expect(page.locator('[data-anime-order-chosen]')).toBeVisible();
    await expect(page.locator('[data-anime-order-check]')).toBeDisabled();
    const tiles = correct ? question.tokens : question.extras.slice(0, 1);
    for (const tile of tiles) await pickOrderTile(page, tile);
    await expect(page.locator('[data-anime-order-check]')).toBeEnabled();
    await page.locator('[data-anime-order-check]').click();
    return;
  }
  // Shadowing: play the model line, then confirm speaking it aloud.
  await expect(page.locator('[data-anime-question-prompt]')).toHaveText(question.jp);
  await expect(page.locator('.anime-shadow-tip')).toBeVisible();
  await page.locator('[data-anime-shadow-done]').click();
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

async function loginFromWelcome(page: Page, username: string, password = PASSWORD): Promise<void> {
  await page.locator('.onboarding__top-actions').getByRole('button', { name: 'Log in', exact: true }).click();
  const dialog = page.locator('dialog[open]');
  await expect(dialog.getByRole('heading', { name: 'Log in', exact: true })).toBeVisible();
  await submitAuth(dialog, username, password, 'Log in & continue');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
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

test('Anime Lab browses five levels, plays real bundled audio, resumes after reload, and completes an episode into progress and SRS', async ({
  page,
}) => {
  await seedApp(page, buildSeedState());
  await openAnimeLab(page);

  await expect(page.getByRole('heading', { name: 'Anime-style lessons & local subtitles' })).toBeVisible();
  await expect(page.locator('.anime-tab')).toHaveCount(5);
  const n5Tab = page.locator('.anime-tab[data-anime-level-tab="N5"]');
  await expect(n5Tab).toHaveAttribute('aria-selected', 'true');
  await expect(n5Tab.locator('.anime-tab__rec')).toHaveText('Up next');
  const n5Panel = page.locator('#anime-panel-an-n5');
  await expect(n5Panel).toBeVisible();
  await expect(n5Panel.locator('.anime-series__title')).toContainText('ひだまり坂の留学生');
  await expect(n5Panel.locator('article.anime-episode')).toHaveCount(3);
  await expect(n5Panel.locator('.anime-episode__status.is-new')).toHaveCount(3);
  await expect(n5Panel.locator('.anime-cast__item')).toHaveCount(3);
  await expect(n5Panel.locator('.anime-series__side')).toContainText('24 dialogue lines with bundled audio');
  await expect(n5Panel.locator('.anime-series__side')).toContainText('15 words · 3 grammar patterns');
  await expect(n5Panel.locator('.anime-series__side')).toContainText('21 practice questions');
  await expect(page.locator('.anime-foundation__text')).toContainText('0 of 15 episodes complete · 0% of the Anime Lab');

  // Original-content + local-import notes are visible on the series page.
  const notes = page.locator('.anime-notes .anime-note');
  await expect(notes).toHaveCount(2);
  await expect(notes.nth(0)).toContainText('100% original stories.');
  await expect(notes.nth(0)).toContainText('Nothing is adapted from, affiliated with or endorsed by any actual anime');
  await expect(notes.nth(1)).toContainText('questions marked “audio only”');
  await expect(notes.nth(1)).toContainText('files you have the right to use locally');

  // Level tabs are a keyboard-driven tablist: ArrowRight moves N5 → N4, End jumps to N1, Home returns to N5.
  await n5Tab.focus();
  await page.keyboard.press('ArrowRight');
  const n4Tab = page.locator('.anime-tab[data-anime-level-tab="N4"]');
  await expect(n4Tab).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#anime-panel-an-n4 .anime-series__title')).toContainText('灯籠祭りの謎');
  await page.keyboard.press('End');
  await expect(page.locator('.anime-tab[data-anime-level-tab="N1"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#anime-panel-an-n1')).toBeVisible();
  await page.keyboard.press('Home');
  await expect(n5Tab).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#anime-panel-an-n5')).toBeVisible();
  expect((await readState(page)).anime.lastLevel).toBe('N5');

  // Open episode 1 of N5.
  const episode = ANIME_EPISODE_BY_ID['an-n5-e1'];
  const totalLines = episode.lines.length;
  const totalQuestions = episode.questions.length;
  await page.locator('[data-anime-open-episode="an-n5-e1"]').click();
  await expect(page.locator('.anime-player')).toBeVisible();
  await expect(page.locator('.anime-player__title')).toContainText(episode.title);
  await expect(page.locator('.anime-player__step')).toHaveText(`Story · line 1 of ${totalLines}`);
  await expect(page.locator('.anime-focus__count')).toHaveText(`Line 1 / ${totalLines}`);
  await expect(page.locator('.anime-stage__scene')).toHaveText(episode.sceneLabel);
  await expect(page.locator('.anime-script__row')).toHaveCount(totalLines);

  // Real bundled audio: "Play line" feeds the shared <audio> element with the episode clip and it advances.
  await expect(page.locator('[data-anime-audio-notice]')).toHaveCount(0);
  await page.locator('[data-anime-play-line]').click();
  const firstClip = await waitForAnimeClip(page, episode.lines[0].audioId);
  expect(firstClip.src).toMatch(/\/audio\/anime\/an-n5-e1-l1\.m4a$/);
  expect(firstClip.duration).toBeGreaterThan(0.2);
  expect(firstClip.ended).toBe(false);
  await expect(page.locator('[data-anime-audio-notice]')).toHaveCount(0);
  await page.waitForTimeout(220);
  const laterClip = await readSharedAudio(page);
  expect(laterClip).not.toBeNull();
  expect(laterClip!.ended || laterClip!.currentTime > firstClip.currentTime).toBe(true);

  // Furigana and English can be toggled independently; preferences persist in the resume snapshot.
  const furiganaBtn = page.locator('[data-anime-toggle-furigana]');
  const englishBtn = page.locator('[data-anime-toggle-english]');
  await expect(furiganaBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-anime-focus-jp] rt').first()).toBeVisible();
  await englishBtn.click();
  await expect(page.locator('[data-anime-focus-en]')).toHaveText(episode.lines[0].en);
  await furiganaBtn.click();
  await expect(furiganaBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-anime-focus-jp] rt')).toHaveCount(0);
  await furiganaBtn.click();
  await expect(page.locator('[data-anime-focus-jp] rt').first()).toBeVisible();

  // Line navigation updates the snapshot in game state.
  await expect(page.locator('[data-anime-prev-line]')).toBeDisabled();
  await page.locator('[data-anime-next-line]').click();
  await expect(page.locator('.anime-player__step')).toHaveText(`Story · line 2 of ${totalLines}`);
  await expect(page.locator('.anime-focus__count')).toHaveText(`Line 2 / ${totalLines}`);
  await expect(page.locator('[data-anime-focus-en]')).toHaveText(episode.lines[1].en);
  await expect(page.locator('[data-anime-prev-line]')).toBeEnabled();
  let state = await readState(page);
  expect(state.anime.openEpisodeId).toBe('an-n5-e1');
  expect(state.anime.resume?.phase).toBe('study');
  expect(state.anime.resume?.lineIndex).toBe(1);
  expect(state.anime.resume?.furigana).toBe(true);
  expect(state.anime.resume?.english).toBe(true);

  // Reload mid-story: the player reopens on the same line with the saved preferences.
  await page.reload();
  await expect(page.locator('.anime-player')).toBeVisible();
  await expect(page.locator('.anime-player__step')).toHaveText(`Story · line 2 of ${totalLines}`);
  await expect(englishBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-anime-focus-en]')).toHaveText(episode.lines[1].en);

  // Jump with the script list, then exit: Anime Lab offers a resume card that can be discarded.
  await page.locator('[data-anime-line-index="3"]').click();
  await expect(page.locator('.anime-player__step')).toHaveText(`Story · line 4 of ${totalLines}`);
  await page.locator('.anime-player__exit').click();
  await expect(page.locator('.page--anime')).toBeVisible();
  const resumeCard = page.locator('[data-anime-resume]');
  await expect(resumeCard).toBeVisible();
  await expect(resumeCard.locator('.anime-resume__title')).toContainText(episode.title);
  await expect(resumeCard.locator('.anime-resume__meta')).toContainText(`Story · line 4 of ${totalLines}`);
  await expect(resumeCard.locator('.anime-resume__meta')).toContainText('story study in progress');
  const e1Article = page.locator('article.anime-episode[data-anime-episode="an-n5-e1"]');
  await expect(e1Article).toHaveClass(/is-progress/);
  await expect(e1Article.locator('.anime-episode__status')).toHaveText('In progress');
  await expect(e1Article.locator('[data-anime-open-episode="an-n5-e1"]')).toContainText('Continue episode');

  await page.locator('[data-anime-discard-btn]').click();
  await expect(resumeCard).toHaveCount(0);
  state = await readState(page);
  expect(state.anime.resume).toBeNull();
  expect(state.anime.openEpisodeId).toBeNull();
  await expect(e1Article.locator('.anime-episode__status')).toHaveText('Not started');

  // Start the episode fresh and go straight to practice from the study footer.
  await page.locator('[data-anime-open-episode="an-n5-e1"]').click();
  await expect(page.locator('.anime-player__step')).toHaveText(`Story · line 1 of ${totalLines}`);
  await expect(englishBtn).toHaveAttribute('aria-pressed', 'false');
  await page.locator('[data-anime-start-practice-footer]').click();
  await expect(page.locator('.anime-practice')).toBeVisible();
  await expect(page.locator('.anime-player__step')).toHaveText(`Practice · 1 of ${totalQuestions}`);

  // Answer every question; miss the fill-in-the-blank one on purpose so the score is 6/7 = 86%.
  let listeningClipChecked = false;
  for (let index = 0; index < totalQuestions; index += 1) {
    const question = episode.questions[index];
    const expectWrong = question.kind === 'fill';
    if (question.kind === 'listening') {
      const audioButton = page.locator('[data-anime-question-audio]');
      await expect(audioButton).toBeVisible();
      await audioButton.click();
      if (!listeningClipChecked) {
        const clip = await waitForAnimeClip(page, question.audioId);
        expect(clip.src).toContain(`/audio/anime/${question.audioId}.m4a`);
        listeningClipChecked = true;
      }
    }
    await answerAnimeQuestion(page, question, !expectWrong);

    const feedback = page.locator(`[data-anime-feedback="${expectWrong ? 'wrong' : 'correct'}"]`);
    await expect(feedback).toBeVisible();
    await expect(feedback.locator('.anime-feedback__count')).toHaveText(`Question ${index + 1} of ${totalQuestions}`);
    if (expectWrong && question.kind === 'fill') {
      await expect(feedback.locator('.anime-feedback__verdict')).toContainText(`Not quite — the answer is ${question.answer}`);
      await expect(feedback.locator('.anime-feedback__jp')).toContainText(`【${question.answer}】`);
      await expect(feedback.locator('.anime-feedback__yours')).toContainText('Your answer:');
      await expect(feedback.locator('.anime-feedback__explain')).toContainText('どう asks about a state');
    } else {
      await expect(feedback.locator('.anime-feedback__explain')).not.toBeEmpty();
    }
    if (question.kind === 'order') {
      await expect(feedback.locator('.anime-feedback__jp')).toHaveText(question.tokens.join(' '));
    }
    if (question.kind === 'listening') {
      await expect(feedback.locator('.anime-feedback__jp')).toContainText(question.transcript);
      await expect(feedback.locator('.anime-feedback__en')).toHaveText(question.translation);
    }
    const nextButton = page.locator('[data-anime-next-question]');
    await expect(nextButton).toContainText(index === totalQuestions - 1 ? 'Finish episode' : 'Next question');
    await nextButton.click();
  }
  expect(listeningClipChecked).toBe(true);

  // Result screen.
  const correctCount = totalQuestions - 1;
  const score = Math.round((correctCount / totalQuestions) * 100);
  const expectedXp = correctCount * ANIME_XP_PER_CORRECT + episode.xpBonus;
  await expect(page.locator('.anime-player--result')).toBeVisible();
  await expect(page.locator('#anime-result-title')).toContainText(episode.title);
  await expect(page.locator('.anime-result .result-stat--ring')).toContainText(`${score}%`);
  await expect(page.locator('.anime-result .result-stat__value--xp')).toHaveText(`+${expectedXp} XP`);
  await expect(page.locator('.anime-result')).toContainText('first-time episode bonus');
  await expect(page.locator('.anime-review__item')).toHaveCount(totalQuestions);
  await expect(page.locator('.anime-review__item.is-correct')).toHaveCount(correctCount);
  await expect(page.locator('.anime-review__item.is-wrong')).toHaveCount(1);
  await expect(page.locator('[data-anime-next-episode="an-n5-e2"]')).toBeVisible();

  // Game state: progress, XP, cleared resume, and SRS credits for every vocab/grammar item.
  state = await readState(page);
  const saved = state.anime.progress['an-n5-e1'];
  expect(saved).toMatchObject({ completed: true, bestScore: score, attempts: 1 });
  expect(saved?.lastCompletedAt).toBeGreaterThan(0);
  expect(state.anime.resume).toBeNull();
  expect(state.anime.openEpisodeId).toBeNull();
  expect(state.anime.lastLevel).toBe('N5');
  expect(state.xp).toBe(expectedXp);
  const srsItems = [...episode.vocab, ...episode.grammar];
  expect(srsItems.length).toBeGreaterThanOrEqual(6);
  for (const item of srsItems) {
    const progress = state.items[item.id];
    expect(progress, `SRS progress for ${item.id}`).toBeTruthy();
    expect(progress.seen).toBe(1);
    expect(progress.mastery).toBe(1);
    expect(progress.dueAt).toBeGreaterThan(Date.now() - 60_000);
  }

  // Back in Anime Lab: the completed card, series/overall progress and no resume card.
  await page.getByRole('button', { name: 'Back to Anime Lab' }).click();
  await expect(page.locator('.page--anime')).toBeVisible();
  const doneArticle = page.locator('article.anime-episode[data-anime-episode="an-n5-e1"]');
  await expect(doneArticle).toHaveClass(/is-done/);
  await expect(doneArticle.locator('.anime-episode__status')).toHaveText('Completed');
  await expect(doneArticle.locator('.anime-episode__best')).toContainText(`Best score ${score}%`);
  await expect(doneArticle.locator('.anime-episode__best')).toContainText('1 attempt');
  await expect(doneArticle.locator('[data-anime-open-episode="an-n5-e1"]')).toContainText('Review episode');
  await expect(page.locator('[data-anime-resume]')).toHaveCount(0);
  await expect(page.locator('.anime-foundation__text')).toContainText('1 of 15 episodes complete · 7% of the Anime Lab');
  await expect(page.locator('.anime-tab[data-anime-level-tab="N5"]')).toContainText(`1/3 episodes · best ${score}%`);
  // The next unfinished episode (an-n5-e2) keeps the “Up next” badge on N5; N4 has none.
  await expect(page.locator('.anime-tab[data-anime-level-tab="N5"] .anime-tab__rec')).toHaveCount(1);
  await expect(page.locator('.anime-tab[data-anime-level-tab="N4"] .anime-tab__rec')).toHaveCount(0);
  await expect(page.locator('article.anime-episode[data-anime-episode="an-n5-e2"] .anime-episode__status')).toHaveText(
    'Not started',
  );
});

test('a signed-in anime episode in progress survives reload, logout and login, and resumes from the Anime Lab card', async ({
  page,
}) => {
  const username = uniqueName('an');
  await seedApp(page, buildSeedState());
  await registerViaHeader(page, username);
  await waitForSaved(page);

  await openAnimeLab(page);
  await page.locator('.anime-tab[data-anime-level-tab="N4"]').click();
  await expect(page.locator('#anime-panel-an-n4')).toBeVisible();
  const episode = ANIME_EPISODE_BY_ID['an-n4-e1'];
  const totalQuestions = episode.questions.length;
  await page.locator('[data-anime-open-episode="an-n4-e1"]').click();
  await expect(page.locator('.anime-player__step')).toHaveText(`Story · line 1 of ${episode.lines.length}`);

  // Go straight to practice, answer question 1 correctly, and move on to question 2.
  await page.locator('[data-anime-start-practice-footer]').click();
  await expect(page.locator('.anime-player__step')).toHaveText(`Practice · 1 of ${totalQuestions}`);
  await answerAnimeQuestion(page, episode.questions[0], true);
  await expect(page.locator('[data-anime-feedback="correct"]')).toBeVisible();
  await page.locator('[data-anime-next-question]').click();
  await expect(page.locator('.anime-player__step')).toHaveText(`Practice · 2 of ${totalQuestions}`);
  const q2Instruction = clean(await page.locator('.anime-question__instruction').innerText());
  expect(q2Instruction).toBe(episode.questions[1].instruction);
  await expect(page.locator('[data-anime-feedback]')).toHaveCount(0);

  // The in-progress snapshot syncs to the account on the server (git-free, no PII beyond the username).
  const synced = await waitForServerProgress(
    page,
    (progress) =>
      progress.anime?.openEpisodeId === 'an-n4-e1' &&
      progress.anime?.resume?.episodeId === 'an-n4-e1' &&
      progress.anime?.resume?.phase === 'practice' &&
      progress.anime?.resume?.answers.length === 1 &&
      progress.anime?.lastLevel === 'N4',
  );
  expect(synced.anime.resume?.correct).toBe(1);
  expect(synced.anime.resume?.wrong).toBe(0);
  expect(synced.anime.resume?.answers[0]?.questionId).toBe(episode.questions[0].id);
  expect(synced.anime.resume?.answers[0]?.correct).toBe(true);

  // Reloading reopens the player on question 2 without feedback.
  await page.reload();
  await expect(page.locator('.anime-player')).toBeVisible();
  await expect(page.locator('.anime-player__step')).toHaveText(`Practice · 2 of ${totalQuestions}`);
  expect(clean(await page.locator('.anime-question__instruction').innerText())).toBe(q2Instruction);
  await expect(page.locator('[data-anime-feedback]')).toHaveCount(0);
  await expect(page.locator('.anime-player__title')).toContainText(episode.title);

  // Exit to the lab (keeps the resume, closes the player), then log out from the sidebar.
  await page.locator('.anime-player__exit').click();
  await expect(page.locator('.page--anime')).toBeVisible();
  const resumeCard = page.locator('[data-anime-resume]');
  await expect(resumeCard).toBeVisible();
  await expect(resumeCard.locator('.anime-resume__meta')).toContainText(
    `Practice · question 2 of ${totalQuestions} · 1 of ${totalQuestions} questions answered`,
  );
  await expect(page.locator('.anime-tab[data-anime-level-tab="N4"]')).toHaveAttribute('aria-selected', 'true');

  await page.locator('.sidebar .account-logout').click();
  await expect(page.locator('.onboarding__top-actions')).toBeVisible();
  expect(await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY)).toBeNull();
  const guestState = await readState(page);
  expect(guestState.anime?.resume ?? null).toBeNull();

  // Log back in: the account's saved screen is Anime Lab, with the resume card ready.
  await loginFromWelcome(page, username);
  await expect(page.locator('.page--anime')).toBeVisible();
  await expect(page.locator('.anime-player')).toHaveCount(0);
  await expect(resumeCard).toBeVisible();
  await expect(resumeCard.locator('.anime-resume__title')).toContainText(episode.title);
  await expect(resumeCard.locator('.anime-resume__meta')).toContainText(`Practice · question 2 of ${totalQuestions}`);

  // Resume from the card: back on question 2, same instructions, no feedback.
  await page.locator('[data-anime-resume-btn]').click();
  await expect(page.locator('.anime-player')).toBeVisible();
  await expect(page.locator('.anime-player__step')).toHaveText(`Practice · 2 of ${totalQuestions}`);
  expect(clean(await page.locator('.anime-question__instruction').innerText())).toBe(q2Instruction);
  await expect(page.locator('[data-anime-feedback]')).toHaveCount(0);

  // Answer question 2 too: the saved answers accumulate in the account's server progress.
  await answerAnimeQuestion(page, episode.questions[1], true);
  await expect(page.locator('[data-anime-feedback="correct"]')).toBeVisible();
  await waitForServerProgress(
    page,
    (progress) =>
      progress.anime?.resume?.answers.length === 2 &&
      progress.anime?.resume?.answers[1]?.questionId === episode.questions[1].id &&
      progress.anime?.resume?.correct === 2,
  );
});
