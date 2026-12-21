import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GRAMMAR, KANA, PASSAGES, VOCAB } from '../../src/data';
import {
  hasVocabAudio,
  pickBestJapaneseVoice,
  speechCueForItem,
  vocabAudioUrl,
} from '../../src/game/pronunciation';
import { VOCAB_AUDIO_IDS } from '../../src/game/vocabAudio.generated';
import {
  createQuestionContext,
  makeGrammarQuestion,
  makeKanaQuestion,
  makeReadingQuestions,
  makeVocabQuestion,
  type BuildQuestion,
  type ChoiceQuestion,
} from '../../src/game/questions';
import { buildLessonSession } from '../../src/game/session';
import {
  createDefaultState,
  reducer,
  sanitizeState,
} from '../../src/store/state';

const NOW = new Date(2026, 11, 15, 12, 0, 0).getTime();
const AUDIO_DIR = join(process.cwd(), 'public', 'audio', 'vocab');

function ctx(prefix = 't') {
  return createQuestionContext(() => 0.37, prefix);
}

describe('Japanese voice selection', () => {
  it('prefers a local ja-JP voice such as Kyoko over other Japanese voices', () => {
    const voices = [
      { name: 'Samantha', lang: 'en-US', default: true, localService: true },
      { name: 'Kyoko', lang: 'ja-JP', default: false, localService: true },
      { name: 'Google 日本語', lang: 'ja-JP', default: false, localService: false },
      { name: 'Grandma', lang: 'ja-JP', default: false, localService: true },
    ];
    expect(pickBestJapaneseVoice(voices)?.name).toBe('Kyoko');
  });

  it('accepts underscore locale tags and returns null when no Japanese voice exists', () => {
    expect(pickBestJapaneseVoice([{ name: 'Otoya', lang: 'ja_JP' }])?.name).toBe('Otoya');
    expect(pickBestJapaneseVoice([{ name: 'Samantha', lang: 'en-US' }])).toBeNull();
    expect(pickBestJapaneseVoice([])).toBeNull();
  });

  it('falls back to any Japanese voice when no preferred voice is installed', () => {
    const voices = [
      { name: 'English', lang: 'en-GB' },
      { name: 'Japanese Voice', lang: 'ja-JP' },
    ];
    expect(pickBestJapaneseVoice(voices)?.name).toBe('Japanese Voice');
  });
});

describe('bundled vocabulary audio', () => {
  it('has one manifest entry and one non-empty AAC clip for every vocabulary item', () => {
    const vocabIds = VOCAB.map((item) => item.id);
    expect([...VOCAB_AUDIO_IDS].sort()).toEqual([...vocabIds].sort());
    expect(new Set(VOCAB_AUDIO_IDS).size).toBe(VOCAB_AUDIO_IDS.length);
    for (const id of VOCAB_AUDIO_IDS) {
      const file = join(AUDIO_DIR, `${id}.m4a`);
      expect(existsSync(file), `missing audio clip for ${id}`).toBe(true);
      expect(statSync(file).size).toBeGreaterThan(1000);
      const header = readFileSync(file).subarray(0, 16);
      expect(header.includes(Buffer.from('ftyp'))).toBe(true);
    }
  });

  it('builds relative audio URLs and exposes helper checks', () => {
    const id = VOCAB[0].id;
    expect(hasVocabAudio(id)).toBe(true);
    expect(hasVocabAudio('not-a-word')).toBe(false);
    expect(hasVocabAudio(undefined)).toBe(false);
    expect(vocabAudioUrl(id)?.endsWith(`audio/vocab/${id}.m4a`)).toBe(true);
    expect(vocabAudioUrl('not-a-word')).toBeNull();
  });

  it('maps items to speech cues for manual playback outside sessions', () => {
    expect(speechCueForItem(VOCAB[0])).toEqual({ text: VOCAB[0].kana, audioId: VOCAB[0].id });
    expect(speechCueForItem(KANA[0])).toEqual({ text: KANA[0].kana });
    expect(speechCueForItem(PASSAGES[0])).toEqual({ text: PASSAGES[0].titleKana || PASSAGES[0].title });
    expect(speechCueForItem(GRAMMAR[0])).toBeUndefined();
  });
});

describe('auto-speak preference', () => {
  it('defaults to on and toggles without touching other progress', () => {
    let state = createDefaultState(NOW);
    expect(state.autoSpeak).toBe(true);
    state = reducer(state, { type: 'COMPLETE_ONBOARDING', goal: 80, now: NOW });
    state = reducer(state, { type: 'RECORD_ANSWER', itemId: 'h-a-a', correct: true, xp: 10, applySrs: true, now: NOW });
    state = reducer(state, { type: 'TOGGLE_AUTO_SPEAK' });
    expect(state.autoSpeak).toBe(false);
    expect(state.xp).toBe(10);
    state = reducer(state, { type: 'TOGGLE_AUTO_SPEAK' });
    expect(state.autoSpeak).toBe(true);

    const reset = reducer(state, { type: 'RESET', now: NOW + 10 });
    expect(reset.autoSpeak).toBe(true);
  });

  it('keeps existing saves working: missing autoSpeak defaults to on, explicit off is preserved', () => {
    const base: Record<string, unknown> = { ...createDefaultState(NOW) };
    delete base.autoSpeak;
    expect(sanitizeState(base, NOW).autoSpeak).toBe(true);
    expect(sanitizeState({ ...base, onboarded: true, xp: 120 }, NOW)).toMatchObject({
      onboarded: true,
      xp: 120,
      autoSpeak: true,
    });
    expect(sanitizeState({ ...createDefaultState(NOW), autoSpeak: false }, NOW).autoSpeak).toBe(false);
    expect(sanitizeState({ ...createDefaultState(NOW), autoSpeak: 'yes' }, NOW).autoSpeak).toBe(true);
  });
});

describe('question speech cues', () => {
  it('speaks the vocabulary word as prompt and answer for meaning questions', () => {
    const item = VOCAB[0];
    const question = makeVocabQuestion(item, 'meaning', ctx()) as ChoiceQuestion;
    expect(question.promptSpeech).toEqual({ text: item.kana, audioId: item.id });
    expect(question.answerSpeech).toEqual({ text: item.kana, audioId: item.id });
    expect(question.detail?.speech).toEqual({ text: item.kana, audioId: item.id });
    expect(question.options.every((option) => !option.speech)).toBe(true);
  });

  it('never speaks the Japanese answer before answering in reverse-recall questions', () => {
    const item = VOCAB[0];
    const question = makeVocabQuestion(item, 'reverse', ctx('rev')) as ChoiceQuestion;
    expect(question.promptSpeech).toBeUndefined();
    expect(question.answerSpeech).toEqual({ text: item.kana, audioId: item.id });
    expect(question.options).toHaveLength(4);
    for (const option of question.options) {
      expect(option.speech?.audioId && hasVocabAudio(option.speech.audioId)).toBe(true);
    }
    const correct = question.options[question.correctIndex];
    expect(correct.speech).toEqual({ text: item.kana, audioId: item.id });
  });

  it('keeps listening questions silent about the answer text but replays the word after answering', () => {
    const item = VOCAB[1];
    const question = makeVocabQuestion(item, 'listen', ctx('lis')) as ChoiceQuestion;
    expect(question.promptSpeech).toBeUndefined();
    expect(question.audio?.text).toBe(item.kana);
    expect(question.answerSpeech).toEqual({ text: item.kana, audioId: item.id });
    expect(question.options.every((option) => !option.speech)).toBe(true);
  });

  it('does not attach speech cues to kana quizzes', () => {
    for (const variant of ['kana-mc', 'romaji-mc', 'kana-type'] as const) {
      const question = makeKanaQuestion(KANA[0], variant, ctx(variant)) as ChoiceQuestion;
      expect(question.promptSpeech).toBeUndefined();
      expect(question.answerSpeech).toBeUndefined();
      if (question.kind === 'choice') {
        expect(question.options.every((option) => !option.speech)).toBe(true);
      }
    }
  });

  it('adds Japanese answer cues to grammar drills', () => {
    const grammar = GRAMMAR[0];
    const fillDrill = grammar.drills.find((drill) => drill.kind === 'fill');
    const buildDrill = grammar.drills.find((drill) => drill.kind === 'build');
    const choiceDrill = GRAMMAR[1].drills.find((drill) => drill.kind === 'choice');
    expect(fillDrill && buildDrill && choiceDrill).toBeTruthy();
    if (!fillDrill || !buildDrill || !choiceDrill) return;

    const fill = makeGrammarQuestion(grammar, fillDrill, 0, ctx('fill')) as ChoiceQuestion;
    expect(fill.promptSpeech).toBeUndefined();
    expect(fill.answerSpeech?.text).toContain(fillDrill.answer);
    expect(fill.answerSpeech?.text).not.toContain('＿');
    expect(fill.options.every((option) => option.speech?.text === option.label)).toBe(true);

    const build = makeGrammarQuestion(grammar, buildDrill, 1, ctx('build')) as BuildQuestion;
    expect(build.promptSpeech).toBeUndefined();
    expect(build.answerSpeech).toEqual({ text: build.displayAnswer });

    const choice = makeGrammarQuestion(GRAMMAR[1], choiceDrill, 0, ctx('choice')) as ChoiceQuestion;
    expect(choice.answerSpeech).toEqual({ text: choiceDrill.answer });
    expect(choice.options.every((option) => option.speech?.text === option.label)).toBe(true);
  });

  it('adds cues to reading comprehension options and answers', () => {
    const passage = PASSAGES[0];
    const questions = makeReadingQuestions(passage, ctx('read'));
    expect(questions).toHaveLength(passage.questions.length);
    questions.forEach((question, index) => {
      const source = passage.questions[index];
      expect(question.answerSpeech).toEqual({ text: source.answer });
      for (const option of question.options) {
        expect(option.speech).toEqual({ text: option.label });
      }
    });
  });

  it('gives every vocabulary lesson question an answer cue backed by a bundled clip', () => {
    const state = createDefaultState(NOW);
    const session = buildLessonSession('v1', state, { seed: 21, now: NOW });
    const vocabQuestions = session.questions.filter((question) => question.itemType === 'vocab');
    expect(vocabQuestions.length).toBeGreaterThan(0);
    for (const question of vocabQuestions) {
      expect(question.answerSpeech?.audioId).toBe(question.itemId);
      expect(hasVocabAudio(question.answerSpeech?.audioId)).toBe(true);
      if (question.eyebrow.includes('SAY IT IN JAPANESE') || question.eyebrow.includes('LISTENING')) {
        expect(question.promptSpeech).toBeUndefined();
      }
      if (question.eyebrow.includes('· MEANING')) {
        expect(question.promptSpeech?.audioId).toBe(question.itemId);
      }
    }
  });
});
