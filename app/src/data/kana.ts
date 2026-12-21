import type { KanaItem, KanaScript } from './types';

type KanaEntry = [kana: string, romaji: string, note?: string];

const HIRAGANA_ROWS: Record<string, KanaEntry[]> = {
  a: [['あ', 'a'], ['い', 'i'], ['う', 'u'], ['え', 'e'], ['お', 'o']],
  ka: [['か', 'ka'], ['き', 'ki'], ['く', 'ku'], ['け', 'ke'], ['こ', 'ko']],
  sa: [['さ', 'sa'], ['し', 'shi'], ['す', 'su'], ['せ', 'se'], ['そ', 'so']],
  ta: [['た', 'ta'], ['ち', 'chi', 'Pronounced like “chee” with a soft ch.'], ['つ', 'tsu'], ['て', 'te'], ['と', 'to']],
  na: [['な', 'na'], ['に', 'ni'], ['ぬ', 'nu'], ['ね', 'ne'], ['の', 'no']],
  ha: [['は', 'ha'], ['ひ', 'hi'], ['ふ', 'fu'], ['へ', 'he'], ['ほ', 'ho']],
  ma: [['ま', 'ma'], ['み', 'mi'], ['む', 'mu'], ['め', 'me'], ['も', 'mo']],
  ya: [['や', 'ya'], ['ゆ', 'yu'], ['よ', 'yo']],
  ra: [['ら', 'ra'], ['り', 'ri'], ['る', 'ru'], ['れ', 're'], ['ろ', 'ro']],
  wa: [
    ['わ', 'wa'],
    ['を', 'wo', 'Pronounced like “o”; used as the object particle を.'],
    ['ん', 'n', 'A standalone nasal sound; it never starts a word.'],
  ],
  ga: [['が', 'ga'], ['ぎ', 'gi'], ['ぐ', 'gu'], ['げ', 'ge'], ['ご', 'go']],
  za: [['ざ', 'za'], ['じ', 'ji'], ['ず', 'zu'], ['ぜ', 'ze'], ['ぞ', 'zo']],
  da: [
    ['だ', 'da'],
    ['ぢ', 'ji', 'Same sound as じ; found in a few words such as つづく.'],
    ['づ', 'zu', 'Same sound as ず; found in a few words such as つづく.'],
    ['で', 'de'],
    ['ど', 'do'],
  ],
  ba: [['ば', 'ba'], ['び', 'bi'], ['ぶ', 'bu'], ['べ', 'be'], ['ぼ', 'bo']],
  pa: [['ぱ', 'pa'], ['ぴ', 'pi'], ['ぷ', 'pu'], ['ぺ', 'pe'], ['ぽ', 'po']],
  kya: [['きゃ', 'kya'], ['きゅ', 'kyu'], ['きょ', 'kyo']],
  sha: [['しゃ', 'sha'], ['しゅ', 'shu'], ['しょ', 'sho']],
  cha: [['ちゃ', 'cha'], ['ちゅ', 'chu'], ['ちょ', 'cho']],
  nya: [['にゃ', 'nya'], ['にゅ', 'nyu'], ['にょ', 'nyo']],
  hya: [['ひゃ', 'hya'], ['ひゅ', 'hyu'], ['ひょ', 'hyo']],
  mya: [['みゃ', 'mya'], ['みゅ', 'myu'], ['みょ', 'myo']],
  rya: [['りゃ', 'rya'], ['りゅ', 'ryu'], ['りょ', 'ryo']],
  gya: [['ぎゃ', 'gya'], ['ぎゅ', 'gyu'], ['ぎょ', 'gyo']],
  ja: [['じゃ', 'ja'], ['じゅ', 'ju'], ['じょ', 'jo']],
  bya: [['びゃ', 'bya'], ['びゅ', 'byu'], ['びょ', 'byo']],
  pya: [['ぴゃ', 'pya'], ['ぴゅ', 'pyu'], ['ぴょ', 'pyo']],
};

const KATAKANA_ROWS: Record<string, KanaEntry[]> = {
  a: [['ア', 'a'], ['イ', 'i'], ['ウ', 'u'], ['エ', 'e'], ['オ', 'o']],
  ka: [['カ', 'ka'], ['キ', 'ki'], ['ク', 'ku'], ['ケ', 'ke'], ['コ', 'ko']],
  sa: [['サ', 'sa'], ['シ', 'shi'], ['ス', 'su'], ['セ', 'se'], ['ソ', 'so']],
  ta: [['タ', 'ta'], ['チ', 'chi'], ['ツ', 'tsu'], ['テ', 'te'], ['ト', 'to']],
  na: [['ナ', 'na'], ['ニ', 'ni'], ['ヌ', 'nu'], ['ネ', 'ne'], ['ノ', 'no']],
  ha: [['ハ', 'ha'], ['ヒ', 'hi'], ['フ', 'fu'], ['ヘ', 'he'], ['ホ', 'ho']],
  ma: [['マ', 'ma'], ['ミ', 'mi'], ['ム', 'mu'], ['メ', 'me'], ['モ', 'mo']],
  ya: [['ヤ', 'ya'], ['ユ', 'yu'], ['ヨ', 'yo']],
  ra: [['ラ', 'ra'], ['リ', 'ri'], ['ル', 'ru'], ['レ', 're'], ['ロ', 'ro']],
  wa: [
    ['ワ', 'wa'],
    ['ヲ', 'wo', 'Pronounced like “o”; rare in modern katakana words.'],
    ['ン', 'n', 'A standalone nasal sound; it never starts a word.'],
  ],
  ga: [['ガ', 'ga'], ['ギ', 'gi'], ['グ', 'gu'], ['ゲ', 'ge'], ['ゴ', 'go']],
  za: [['ザ', 'za'], ['ジ', 'ji'], ['ズ', 'zu'], ['ゼ', 'ze'], ['ゾ', 'zo']],
  da: [
    ['ダ', 'da'],
    ['ヂ', 'ji', 'Same sound as ジ; rarely used in modern katakana.'],
    ['ヅ', 'zu', 'Same sound as ズ; rarely used in modern katakana.'],
    ['デ', 'de'],
    ['ド', 'do'],
  ],
  ba: [['バ', 'ba'], ['ビ', 'bi'], ['ブ', 'bu'], ['ベ', 'be'], ['ボ', 'bo']],
  pa: [['パ', 'pa'], ['ピ', 'pi'], ['プ', 'pu'], ['ペ', 'pe'], ['ポ', 'po']],
  kya: [['キャ', 'kya'], ['キュ', 'kyu'], ['キョ', 'kyo']],
  sha: [['シャ', 'sha'], ['シュ', 'shu'], ['ショ', 'sho']],
  cha: [['チャ', 'cha'], ['チュ', 'chu'], ['チョ', 'cho']],
  nya: [['ニャ', 'nya'], ['ニュ', 'nyu'], ['ニョ', 'nyo']],
  hya: [['ヒャ', 'hya'], ['ヒュ', 'hyu'], ['ヒョ', 'hyo']],
  mya: [['ミャ', 'mya'], ['ミュ', 'myu'], ['ミョ', 'myo']],
  rya: [['リャ', 'rya'], ['リュ', 'ryu'], ['リョ', 'ryo']],
  gya: [['ギャ', 'gya'], ['ギュ', 'gyu'], ['ギョ', 'gyo']],
  ja: [['ジャ', 'ja'], ['ジュ', 'ju'], ['ジョ', 'jo']],
  bya: [['ビャ', 'bya'], ['ビュ', 'byu'], ['ビョ', 'byo']],
  pya: [['ピャ', 'pya'], ['ピュ', 'pyu'], ['ピョ', 'pyo']],
};

const YOON_ROWS = new Set(['kya', 'sha', 'cha', 'nya', 'hya', 'mya', 'rya', 'gya', 'ja', 'bya', 'pya']);
const DAKUTEN_ROWS = new Set(['ga', 'za', 'da', 'ba']);
const HANDAKUTEN_ROWS = new Set(['pa']);

function buildKana(script: KanaScript): KanaItem[] {
  const rows = script === 'hiragana' ? HIRAGANA_ROWS : KATAKANA_ROWS;
  const prefix = script === 'hiragana' ? 'h' : 'k';
  const items: KanaItem[] = [];
  for (const [row, entries] of Object.entries(rows)) {
    for (const [kana, romaji, note] of entries) {
      const group = YOON_ROWS.has(row)
        ? 'yoon'
        : DAKUTEN_ROWS.has(row)
          ? 'dakuten'
          : HANDAKUTEN_ROWS.has(row)
            ? 'handakuten'
            : 'basic';
      items.push({
        id: `${prefix}-${row}-${romaji}`,
        type: script,
        kana,
        romaji,
        row,
        group,
        reverse: !(row === 'da' && (romaji === 'ji' || romaji === 'zu')),
        note,
      });
    }
  }
  return items;
}

export const HIRAGANA: KanaItem[] = buildKana('hiragana');
export const KATAKANA: KanaItem[] = buildKana('katakana');
export const KANA: KanaItem[] = [...HIRAGANA, ...KATAKANA];

export function kanaByScript(script: KanaScript): KanaItem[] {
  return script === 'hiragana' ? HIRAGANA : KATAKANA;
}

export function kanaIds(script: KanaScript, rows: string[]): string[] {
  const prefix = script === 'hiragana' ? 'h' : 'k';
  return kanaByScript(script)
    .filter((item) => rows.includes(item.row))
    .map((item) => `${prefix}-${item.row}-${item.romaji}`);
}
