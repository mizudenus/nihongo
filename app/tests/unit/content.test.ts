import { describe, expect, it } from 'vitest';
import { ALL_ITEMS, GRAMMAR, HIRAGANA, ITEM_BY_ID, KANA, KATAKANA, LESSONS, PASSAGES, UNITS, VOCAB } from '../../src/data';
import type { GrammarItem, KanaItem, Passage, VocabItem } from '../../src/data/types';

const HIRAGANA_EXPECTED: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo', しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho', にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo', みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo', ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo', びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
};

const KATAKANA_EXPECTED: Record<string, string> = {
  ア: 'a', イ: 'i', ウ: 'u', エ: 'e', オ: 'o',
  カ: 'ka', キ: 'ki', ク: 'ku', ケ: 'ke', コ: 'ko',
  サ: 'sa', シ: 'shi', ス: 'su', セ: 'se', ソ: 'so',
  タ: 'ta', チ: 'chi', ツ: 'tsu', テ: 'te', ト: 'to',
  ナ: 'na', ニ: 'ni', ヌ: 'nu', ネ: 'ne', ノ: 'no',
  ハ: 'ha', ヒ: 'hi', フ: 'fu', ヘ: 'he', ホ: 'ho',
  マ: 'ma', ミ: 'mi', ム: 'mu', メ: 'me', モ: 'mo',
  ヤ: 'ya', ユ: 'yu', ヨ: 'yo',
  ラ: 'ra', リ: 'ri', ル: 'ru', レ: 're', ロ: 'ro',
  ワ: 'wa', ヲ: 'wo', ン: 'n',
  ガ: 'ga', ギ: 'gi', グ: 'gu', ゲ: 'ge', ゴ: 'go',
  ザ: 'za', ジ: 'ji', ズ: 'zu', ゼ: 'ze', ゾ: 'zo',
  ダ: 'da', ヂ: 'ji', ヅ: 'zu', デ: 'de', ド: 'do',
  バ: 'ba', ビ: 'bi', ブ: 'bu', ベ: 'be', ボ: 'bo',
  パ: 'pa', ピ: 'pi', プ: 'pu', ペ: 'pe', ポ: 'po',
};

describe('content bank integrity', () => {
  it('has unique IDs across every item, lesson and unit', () => {
    const ids = ALL_ITEMS.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(LESSONS.map((lesson) => lesson.id)).size).toBe(LESSONS.length);
    expect(new Set(UNITS.map((unit) => unit.id)).size).toBe(UNITS.length);
  });

  it('covers all 104 hiragana and 104 katakana with verified readings', () => {
    expect(HIRAGANA).toHaveLength(104);
    expect(KATAKANA).toHaveLength(104);
    for (const item of HIRAGANA) {
      expect(HIRAGANA_EXPECTED[item.kana], `hiragana ${item.kana}`).toBe(item.romaji);
    }
    for (const item of KATAKANA) {
      const expected = KATAKANA_EXPECTED[item.kana];
      if (expected) expect(item.romaji, `katakana ${item.kana}`).toBe(expected);
      if (item.kana === 'ヂ' || item.kana === 'ヅ') {
        expect(item.romaji).toBe(item.kana === 'ヂ' ? 'ji' : 'zu');
      } else {
        const hira = HIRAGANA.find((h) => h.romaji === item.romaji && h.row === item.row);
        expect(hira, `matching hiragana for ${item.kana}`).toBeTruthy();
      }
    }
    expect(HIRAGANA.filter((item) => item.group === 'basic')).toHaveLength(46);
    expect(HIRAGANA.filter((item) => item.group === 'yoon')).toHaveLength(33);
    expect(KATAKANA.filter((item) => item.group === 'basic')).toHaveLength(46);
    expect(KATAKANA.filter((item) => item.group === 'yoon')).toHaveLength(33);
    expect(KANA).toHaveLength(208);
  });

  it('disables ambiguous reverse prompts for ぢ/づ and ヂ/ヅ', () => {
    for (const id of ['h-da-ji', 'h-da-zu', 'k-da-ji', 'k-da-zu']) {
      const item = ITEM_BY_ID[id] as KanaItem;
      expect(item.reverse).toBe(false);
    }
    const hiraReverse = HIRAGANA.filter((item) => item.reverse);
    expect(new Set(hiraReverse.map((item) => item.romaji)).size).toBe(hiraReverse.length);
    const kataReverse = KATAKANA.filter((item) => item.reverse && item.group !== 'yoon');
    expect(new Set(kataReverse.map((item) => item.romaji)).size).toBe(kataReverse.length);
  });

  it('every lesson points at the right kind of item and every item belongs to exactly one lesson', () => {
    const assigned = new Map<string, string>();
    for (const lesson of LESSONS) {
      expect(lesson.itemIds.length, `lesson ${lesson.id} has items`).toBeGreaterThan(0);
      for (const id of lesson.itemIds) {
        const item = ITEM_BY_ID[id];
        expect(item, `lesson ${lesson.id} -> ${id}`).toBeTruthy();
        if (lesson.kind === 'kana') expect(['hiragana', 'katakana']).toContain(item.type);
        else expect(item.type).toBe(lesson.kind);
        expect(assigned.has(id), `${id} assigned twice`).toBe(false);
        assigned.set(id, lesson.id);
      }
    }
    expect(assigned.size).toBe(ALL_ITEMS.length);
    expect(UNITS.flatMap((unit) => unit.lessons).map((l) => l.id)).toEqual(LESSONS.map((l) => l.id));
  });

  it('has exactly 54 lessons across 9 units', () => {
    expect(UNITS).toHaveLength(9);
    expect(LESSONS).toHaveLength(54);
    expect(LESSONS.map((l) => l.kind).filter((k) => k === 'kana')).toHaveLength(22);
    expect(LESSONS.map((l) => l.kind).filter((k) => k === 'vocab')).toHaveLength(13);
    expect(LESSONS.map((l) => l.kind).filter((k) => k === 'grammar')).toHaveLength(13);
    expect(LESSONS.map((l) => l.kind).filter((k) => k === 'reading')).toHaveLength(6);
  });

  it('vocabulary items have complete, unique fields and examples', () => {
    expect(VOCAB).toHaveLength(108);
    expect(new Set(VOCAB.map((v) => v.id)).size).toBe(VOCAB.length);
    expect(new Set(VOCAB.map((v) => v.word)).size).toBe(VOCAB.length);
    expect(new Set(VOCAB.map((v) => v.meaning)).size).toBe(VOCAB.length);
    for (const item of VOCAB as VocabItem[]) {
      expect(item.word.length).toBeGreaterThan(0);
      expect(item.kana.length).toBeGreaterThan(0);
      expect(item.romaji.length).toBeGreaterThan(0);
      expect(item.meaning.length).toBeGreaterThan(0);
      expect(item.example?.ja.length, `${item.id} example`).toBeGreaterThan(0);
      expect(item.example?.en.length, `${item.id} example en`).toBeGreaterThan(0);
      if (/^[ぁ-んァ-ヶー]+$/.test(item.word)) expect(item.kana).toBe(item.word);
    }
  });

  it('grammar items have explanations, examples and valid drills', () => {
    expect(GRAMMAR).toHaveLength(26);
    for (const item of GRAMMAR as GrammarItem[]) {
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.pattern.length).toBeGreaterThan(0);
      expect(item.explanation.length).toBeGreaterThan(30);
      expect(item.examples.length).toBeGreaterThanOrEqual(2);
      expect(item.drills).toHaveLength(3);
      expect(item.drills.filter((drill) => drill.kind === 'build').length).toBeGreaterThanOrEqual(1);
      for (const drill of item.drills) {
        if (drill.kind === 'fill') {
          expect(drill.options, `${item.id} fill options`).toContain(drill.answer);
          expect(new Set(drill.options).size).toBe(drill.options.length);
          expect(drill.options.length).toBe(4);
          expect(drill.prompt).toContain('＿');
          expect(drill.translation.length).toBeGreaterThan(0);
        } else if (drill.kind === 'choice') {
          expect(drill.options, `${item.id} choice answer`).toContain(drill.answer);
          expect(new Set(drill.options).size).toBe(drill.options.length);
          expect(drill.options.length).toBe(4);
        } else {
          expect(drill.tokens.length).toBeGreaterThanOrEqual(3);
          expect(drill.extras.length).toBeGreaterThanOrEqual(1);
          for (const extra of drill.extras) expect(drill.tokens).not.toContain(extra);
          expect(drill.translation.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('reading passages have complete lines, notes and valid questions', () => {
    expect(PASSAGES).toHaveLength(12);
    for (const passage of PASSAGES as Passage[]) {
      expect(passage.lines.length).toBeGreaterThanOrEqual(4);
      expect(passage.notes.length).toBeGreaterThanOrEqual(3);
      expect(passage.questions).toHaveLength(3);
      for (const line of passage.lines) {
        expect(line.segments.length).toBeGreaterThan(0);
        expect(line.en.length).toBeGreaterThan(0);
        for (const seg of line.segments) {
          expect(seg.text.length).toBeGreaterThan(0);
          if (seg.reading) expect(/^[ぁ-んァ-ヶー]+$/.test(seg.reading), `${passage.id} reading ${seg.reading}`).toBe(true);
        }
      }
      for (const question of passage.questions) {
        expect(question.options).toContain(question.answer);
        expect(new Set(question.options).size).toBe(question.options.length);
        expect(question.options.length).toBe(4);
        expect(question.explanation.length).toBeGreaterThan(20);
      }
    }
  });
});
