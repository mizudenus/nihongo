import { expect, type Page } from '@playwright/test';
import { GRAMMAR, KANA, LESSONS, PASSAGES, VOCAB } from '../../src/data';
import type { GrammarItem, KanaItem, VocabItem } from '../../src/data/types';
import { createDefaultState, makeItemProgress, STORAGE_KEY, type AppState, type ItemProgress, type LessonProgress } from '../../src/store/state';

export interface SeedOptions {
  xp?: number;
  completedLessons?: string[];
  items?: Record<string, Partial<ItemProgress>>;
  dailyGoal?: number;
  arcade?: Partial<AppState['arcade']>;
  reviewSessions?: number;
  autoSpeak?: boolean;
  sfx?: boolean;
}

export function buildSeedState(options: SeedOptions = {}): AppState {
  const now = Date.now();
  const base = createDefaultState(now);
  const lessons: Record<string, LessonProgress> = {};
  for (const id of options.completedLessons ?? []) {
    lessons[id] = { completed: true, bestAccuracy: 90, attempts: 1, lastCompletedAt: now };
  }
  const items: Record<string, ItemProgress> = {};
  for (const [id, overrides] of Object.entries(options.items ?? {})) {
    items[id] = makeItemProgress(now, overrides);
  }
  return {
    ...base,
    onboarded: true,
    dailyGoal: options.dailyGoal ?? 80,
    xp: options.xp ?? 0,
    lessons,
    items,
    arcade: { ...base.arcade, ...(options.arcade ?? {}) },
    reviewSessions: options.reviewSessions ?? 0,
    autoSpeak: options.autoSpeak ?? true,
    sfx: options.sfx ?? true,
  };
}

export async function seedApp(page: Page, state: AppState): Promise<void> {
  await page.goto('/');
  await page.evaluate(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [STORAGE_KEY, JSON.stringify(state)],
  );
  await page.reload();
}

export async function readState(page: Page): Promise<AppState> {
  return page.evaluate((key) => JSON.parse(window.localStorage.getItem(key) ?? '{}') as AppState, STORAGE_KEY);
}

export async function completeOnboarding(page: Page, goalLabel = 'Steady pace'): Promise<void> {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Learn Japanese/ })).toBeVisible();
  await page.getByRole('button', { name: /Start the climb/ }).click();
  await expect(page.getByRole('heading', { name: /How much Japanese/ })).toBeVisible();
  await page.getByRole('radio', { name: new RegExp(goalLabel) }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByRole('heading', { name: /Small steps/ })).toBeVisible();
  await page.getByRole('button', { name: /Begin learning/ }).click();
  await expect(page.locator('.page--learn')).toBeVisible();
}

export function lessonIdsThrough(lessonId: string): string[] {
  const index = LESSONS.findIndex((lesson) => lesson.id === lessonId);
  if (index < 0) throw new Error(`Unknown lesson ${lessonId}`);
  return LESSONS.slice(0, index).map((lesson) => lesson.id);
}

function extractQuoted(text: string): string | undefined {
  const match = text.match(/[“"](.+?)[”"]/);
  return match?.[1];
}

function cleanOption(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function findKanaByDisplay(display: string): KanaItem {
  const item = KANA.find((entry) => entry.kana === display);
  if (!item) throw new Error(`Unknown kana display: ${display}`);
  return item;
}

function findKanaByRomajiDisplay(display: string, katakana: boolean): KanaItem {
  const type = katakana ? 'katakana' : 'hiragana';
  const item = KANA.find(
    (entry) => entry.type === type && entry.romaji.toLowerCase() === display.trim().toLowerCase() && entry.reverse,
  );
  if (!item) throw new Error(`Unknown reverse kana display: ${display} (${type})`);
  return item;
}

function findVocabByMeaning(meaning: string): VocabItem {
  const item = VOCAB.find((entry) => entry.meaning === meaning);
  if (!item) throw new Error(`Unknown vocab meaning: ${meaning}`);
  return item;
}

function findVocabByAudio(word: string): VocabItem {
  const item = VOCAB.find((entry) => entry.kana === word || entry.word === word);
  if (!item) throw new Error(`Unknown vocab audio word: ${word}`);
  return item;
}

function findGrammarDrill(
  predicate: (drill: GrammarItem['drills'][number]) => boolean,
): GrammarItem['drills'][number] {
  for (const grammar of GRAMMAR) {
    for (const drill of grammar.drills) {
      if (predicate(drill)) return drill;
    }
  }
  throw new Error('Matching grammar drill not found');
}

async function textOf(page: Page, selector: string): Promise<string> {
  return cleanOption(await page.locator(selector).first().innerText());
}

async function choiceLabels(page: Page): Promise<string[]> {
  const options = page.locator('.options .option');
  const count = await options.count();
  const labels: string[] = [];
  for (let i = 0; i < count; i += 1) {
    labels.push(cleanOption(await options.nth(i).locator('.option__main').innerText()));
  }
  return labels;
}

async function correctChoiceLabel(page: Page): Promise<string> {
  const eyebrow = await textOf(page, '.question__eyebrow');
  const instruction = await textOf(page, '.question__instruction');

  if (eyebrow.includes('RECOGNIZE')) {
    return findKanaByDisplay(await textOf(page, '.q-display__main')).romaji;
  }
  if (eyebrow.includes('REVERSE RECALL')) {
    return findKanaByRomajiDisplay(await textOf(page, '.q-display__main'), eyebrow.includes('Katakana')).kana;
  }
  if (eyebrow.includes('SAY IT IN JAPANESE')) {
    const meaning = extractQuoted(instruction);
    if (!meaning) throw new Error(`No meaning in instruction: ${instruction}`);
    return findVocabByMeaning(meaning).word;
  }
  if (eyebrow.includes('LISTENING')) {
    let word: string;
    if (await page.locator('.audio-fallback__word').count()) {
      word = await textOf(page, '.audio-fallback__word');
    } else {
      if (!(await page.locator('.audio-reveal__kana').count())) {
        await page.locator('.text-btn').click();
      }
      word = await textOf(page, '.audio-reveal__kana');
    }
    return findVocabByAudio(word).meaning;
  }
  if (eyebrow.includes('VOCABULARY') && eyebrow.includes('MEANING')) {
    const display = await textOf(page, '.q-display__main');
    const item = VOCAB.find((entry) => entry.word === display);
    if (!item) throw new Error(`Unknown vocab display: ${display}`);
    return item.meaning;
  }
  if (eyebrow.includes('FILL IN THE BLANK')) {
    const prompt = await textOf(page, '.q-display__main');
    const drill = findGrammarDrill((entry) => entry.kind === 'fill' && entry.prompt === prompt);
    if (drill.kind !== 'fill') throw new Error('Expected fill drill');
    return drill.answer;
  }
  if (eyebrow.includes('CHOOSE THE SENTENCE')) {
    const drill = findGrammarDrill((entry) => entry.kind === 'choice' && entry.question === instruction);
    if (drill.kind !== 'choice') throw new Error('Expected choice drill');
    return drill.answer;
  }
  if (eyebrow.includes('READING')) {
    const title = await textOf(page, '.passage__title');
    const passage = PASSAGES.find((entry) => entry.title === title);
    if (!passage) throw new Error(`Unknown passage title: ${title}`);
    const question = passage.questions.find((entry) => entry.prompt === instruction);
    if (!question) throw new Error(`Unknown passage question: ${instruction}`);
    return question.answer;
  }
  throw new Error(`Could not determine answer for eyebrow: ${eyebrow}`);
}

async function answerChoice(page: Page, mode: 'correct' | 'wrong'): Promise<string> {
  const correct = await correctChoiceLabel(page);
  const labels = await choiceLabels(page);
  const correctIndex = labels.findIndex((label) => cleanOption(label) === cleanOption(correct));
  if (correctIndex < 0) {
    throw new Error(`Correct option "${correct}" not among ${JSON.stringify(labels)}`);
  }
  const index = mode === 'correct' ? correctIndex : labels.findIndex((_, i) => i !== correctIndex);
  await page.locator('.options .option').nth(index).click();
  await expect(page.locator('.feedback')).toBeVisible();
  return labels[index];
}

async function answerType(page: Page, mode: 'correct' | 'wrong'): Promise<string> {
  const display = await textOf(page, '.q-display__main');
  const answer = findKanaByDisplay(display).romaji;
  const value = mode === 'correct' ? answer : 'zzzz';
  await page.locator('.type-input').fill(value);
  await page.getByRole('button', { name: /Check/ }).click();
  await expect(page.locator('.feedback')).toBeVisible();
  return value;
}

async function answerBuild(page: Page, mode: 'correct' | 'wrong'): Promise<void> {
  if (mode === 'wrong') {
    await page.locator('.token--bank').first().click();
    await page.getByRole('button', { name: /Check/ }).click();
    await expect(page.locator('.feedback')).toBeVisible();
    return;
  }
  const translation = (await textOf(page, '.build-translation__text')).replace(/^[“"]|[”"]$/g, '');
  const drill = findGrammarDrill((entry) => entry.kind === 'build' && entry.translation === translation);
  if (drill.kind !== 'build') throw new Error('Expected build drill');
  for (const token of drill.tokens) {
    const bank = page.locator('.token--bank:not([disabled])');
    const count = await bank.count();
    let clicked = false;
    for (let i = 0; i < count; i += 1) {
      if (cleanOption(await bank.nth(i).innerText()) === cleanOption(token)) {
        await bank.nth(i).click();
        clicked = true;
        break;
      }
    }
    if (!clicked) throw new Error(`Token "${token}" not available for: ${translation}`);
  }
  await page.locator('.build-actions .btn--primary').click();
  await expect(page.locator('.feedback')).toBeVisible();
}

export async function answerQuestion(page: Page, mode: 'correct' | 'wrong' = 'correct'): Promise<void> {
  await expect(page.locator('.question-card')).toBeVisible();
  if (await page.locator('.type-form').count()) {
    await answerType(page, mode);
    return;
  }
  if (await page.locator('.build').count()) {
    await answerBuild(page, mode);
    return;
  }
  await answerChoice(page, mode);
}

export async function continueFeedback(page: Page): Promise<void> {
  await page.locator('.feedback__continue').click();
  await page.waitForTimeout(60);
}

export interface AnswerInfo {
  kind: 'choice' | 'type' | 'build';
  eyebrow: string;
}

export async function finishSession(
  page: Page,
  wrongQuestionNumbers: number[] = [],
  onQuestion?: (info: AnswerInfo) => void,
): Promise<void> {
  const wrongSet = new Set(wrongQuestionNumbers);
  for (let guard = 0; guard < 80; guard += 1) {
    if (await page.locator('.result-card').count()) return;
    if (await page.locator('.breathe').count()) {
      await page.getByRole('button', { name: /Refill hearts/ }).click();
      await page.waitForTimeout(60);
      continue;
    }
    if (await page.locator('.feedback').count()) {
      await continueFeedback(page);
      continue;
    }
    const retry = (await page.locator('.tag--retry').count()) > 0;
    const counter = await page.locator('.session__progress-count').innerText();
    const number = Number.parseInt(counter, 10);
    if (onQuestion) {
      const kind = (await page.locator('.type-form').count())
        ? 'type'
        : (await page.locator('.build').count())
          ? 'build'
          : 'choice';
      const eyebrow = cleanOption(await page.locator('.question__eyebrow').innerText());
      onQuestion({ kind, eyebrow });
    }
    const shouldMiss = !retry && Number.isFinite(number) && wrongSet.has(number);
    await answerQuestion(page, shouldMiss ? 'wrong' : 'correct');
  }
  throw new Error('Session did not reach the results screen');
}

export interface SpeechStubOptions {
  /** 'ja' installs a fake Japanese voice; 'none' simulates a device with no Japanese voice. */
  voices?: 'ja' | 'none';
  /** How the shared HTMLAudioElement behaves: play normally, fail like an unsupported codec, or be blocked. */
  audio?: 'ok' | 'unsupported' | 'blocked';
}

export interface SpokenUtterance {
  text: string;
  lang: string;
  voiceName: string | null;
  rate: number;
}

declare global {
  interface Window {
    __spoken: string[];
    __spokenUtterances: SpokenUtterance[];
    __playedAudio: string[];
  }
}

export async function installSpeechStub(page: Page, options: SpeechStubOptions = {}): Promise<void> {
  const voicesMode = options.voices ?? 'ja';
  const audioMode = options.audio ?? 'ok';
  await page.addInitScript(
    ({ voicesMode: voicesSetting, audioMode: audioSetting }) => {
      const spoken: string[] = [];
      const utterances: SpokenUtterance[] = [];
      const playedAudio: string[] = [];
      const voices =
        voicesSetting === 'ja'
          ? [{ lang: 'ja-JP', name: 'Test Hanako', default: true, localService: true, voiceURI: 'test-ja' }]
          : [];
      const synth = {
        getVoices: () => voices,
        speak: (utterance: {
          text: string;
          lang?: string;
          voice?: { name?: string } | null;
          rate?: number;
        }) => {
          spoken.push(utterance.text);
          utterances.push({
            text: utterance.text,
            lang: utterance.lang ?? '',
            voiceName: utterance.voice?.name ?? null,
            rate: utterance.rate ?? 1,
          });
        },
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      class Utterance {
        text: string;
        voice: unknown = null;
        lang = '';
        rate = 1;
        pitch = 1;
        volume = 1;
        constructor(text: string) {
          this.text = text;
        }
      }
      Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance, configurable: true });

      HTMLMediaElement.prototype.play = function patchedPlay(this: HTMLMediaElement) {
        const src = this.getAttribute('src') ?? this.src ?? '';
        const isSilentPrime = src.startsWith('data:audio/');
        // The silent priming WAV is an implementation detail; track only real clips/speech audio.
        if (!isSilentPrime) playedAudio.push(src);
        if (audioSetting === 'ok') return Promise.resolve();
        if (audioSetting === 'unsupported' && isSilentPrime) return Promise.resolve();
        const errorName = audioSetting === 'blocked' ? 'NotAllowedError' : 'NotSupportedError';
        return Promise.reject(new DOMException('Stubbed media failure', errorName));
      };

      window.__spoken = spoken;
      window.__spokenUtterances = utterances;
      window.__playedAudio = playedAudio;
    },
    { voicesMode, audioMode },
  );
}
