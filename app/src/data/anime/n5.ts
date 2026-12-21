import { gFill } from '../jlpt/helpers';
import { agrammar, alines, animeEpisode, animeSeries, avocab, fillQ, listeningQ, orderQ, recallQ, shadowQ, translationQ } from './helpers';

/* ------------------------------------------------------------------ */
/* N5 · 「ひだまり坂の留学生」 — school / exchange slice-of-life        */
/* 100% original story, characters and dialogue.                       */
/* ------------------------------------------------------------------ */

const E1 = 'an-n5-e1';
const e1Lines = alines(E1, [
  ['ema', 'おはようございます。わたしはエマです。オーストラリアから[来|き]ました。', 'Good morning. I’m Emma. I came from Australia.'],
  ['sakura', 'おはよう、エマさん！ わたしはさくらです。よろしくね。', 'Morning, Emma! I’m Sakura. Nice to meet you.'],
  ['ema', 'さくらさん、[教室|きょうしつ]はどこですか。', 'Sakura, where is the classroom?'],
  ['sakura', '[教室|きょうしつ]は[二階|にかい]です。いっしょに[行|い]きましょう。', 'The classroom is on the second floor. Let’s go together.'],
  ['yuuto', 'エマさん、[日本|にほん]の[学校|がっこう]はどうですか。', 'Emma, how is school in Japan?'],
  ['ema', 'とても[楽|たの]しいです。でも、まだ[友達|ともだち]がすくないです。', 'It’s a lot of fun. But I don’t have many friends yet.'],
  ['sakura', 'だいじょうぶ！ わたしたちが[友達|ともだち]ですよ。', 'Don’t worry! We’re your friends.'],
  ['ema', 'ありがとうございます。きょうからよろしくおねがいします。', 'Thank you. I look forward to being with you all from today.'],
]);

const e1Vocab = avocab(E1, 'N5', [
  ['教室', 'きょうしつ', 'kyōshitsu', 'classroom', '教室 = 教 (teach) + 室 (room).'],
  ['友達', 'ともだち', 'tomodachi', 'friend', '友達がすくない = to have few friends.'],
  ['楽しい', 'たのしい', 'tanoshii', 'fun; enjoyable', 'An い-adjective: 楽しいです = “It’s fun.”'],
  ['一緒に', 'いっしょに', 'issho ni', 'together', '一緒に行きましょう = “Let’s go together.”'],
  ['二階', 'にかい', 'nikai', 'second floor', '階 is the counter for floors: 一階 (first floor), 二階 (second floor).'],
]);

const e1Grammar = agrammar(E1, 'N5', [
  {
    title: 'Let’s ～ (invitation)',
    pattern: '～ましょう',
    meaning: 'Let’s do ～; shall we ～?',
    explanation:
      'Attach ましょう to the ます-stem of a verb to invite someone to do something together: 行きます → 行きましょう (“Let’s go”). It is friendly and slightly more proactive than ～ませんか.',
    examples: [
      ['いっしょに行きましょう。', 'いっしょにいきましょう。', 'Issho ni ikimashō.', 'Let’s go together.'],
      ['教室へ行きましょう。', 'きょうしつへいきましょう。', 'Kyōshitsu e ikimashō.', 'Let’s go to the classroom.'],
    ],
    drills: [
      gFill(
        'いっしょに教室へ＿＿。',
        '行きましょう',
        ['行きます', '行く', '行って'],
        'Let’s go to the classroom together.',
        '～ましょう invites someone to do something together: 行きます → 行きましょう.',
      ),
    ],
  },
]);

const e1 = animeEpisode({
  id: E1,
  seriesId: 'an-n5',
  level: 'N5',
  number: 1,
  title: 'はじめまして、エマです',
  titleKana: 'はじめまして、エマです',
  titleEn: 'Nice to Meet You, I’m Emma',
  synopsis:
    'Emma arrives at Hidamari Hill High School for her first day as an exchange student. She finds her classroom with a little help from Sakura and Yuuto — and learns that “where” is easier to ask than “how”.',
  sceneLabel: '朝の教室 · Morning classroom',
  lines: e1Lines,
  vocab: e1Vocab,
  grammar: e1Grammar,
  questions: [
    listeningQ(
      E1, 1, e1Lines[0].audioId,
      [
        'I’m Emma, and I came from Australia.',
        'I’m Sakura, and I’m from Japan.',
        'I’m Emma, and I’m a teacher.',
        'I’m from Australia, and I’m a teacher.',
      ],
      'I’m Emma, and I came from Australia.',
      e1Lines[0].jp, e1Lines[0].en,
      'オーストラリアから来ました = “I came from Australia.” Emma introduces herself and where she is from.',
      { srsItemId: `${E1}-v5` },
    ),
    listeningQ(
      E1, 2, e1Lines[2].audioId,
      [
        'She is asking where the classroom is.',
        'She is asking where the library is.',
        'She is asking who the teacher is.',
        'She is asking what time class starts.',
      ],
      'She is asking where the classroom is.',
      e1Lines[2].jp, e1Lines[2].en,
      '教室はどこですか = “Where is the classroom?” どこ asks for a place.',
    ),
    translationQ(
      E1, 3, e1Lines[3].jp,
      [
        'The classroom is on the second floor. Let’s go together.',
        'The classroom is on the first floor. Let’s go together.',
        'The classroom is on the second floor. Let’s eat lunch.',
        'The library is on the second floor. Let’s go together.',
      ],
      'The classroom is on the second floor. Let’s go together.',
      '二階 = second floor; いっしょに行きましょう = “Let’s go together.”',
      { srsItemId: `${E1}-v5` },
    ),
    fillQ(
      E1, 4,
      'エマさん、日本の学校は＿＿ですか。',
      'Emma, how is school in Japan?',
      ['どう', 'どこ', 'だれ', 'いつ'],
      'どう',
      'どう asks about a state or impression: “How is ～?” どこ would ask where, だれ who, and いつ when.',
    ),
    orderQ(
      E1, 5,
      'Don’t worry! We’re your friends.',
      ['だいじょうぶ！', 'わたしたちが', '友達', 'ですよ'],
      ['せんせいが', 'がくせい', 'ですか'],
      'Start with だいじょうぶ！ to reassure, then わたしたちが友達ですよ — “We are your friends.”',
      { srsItemId: `${E1}-v2` },
    ),
    shadowQ(
      E1, 6, e1Lines[7],
      'Shadow Emma’s polite closing. Keep the rhythm even and let your voice fall gently at the end of each sentence.',
      'ありがとうございます is a polite thank-you. よろしくおねがいします is a set phrase used when meeting people or starting something new.',
    ),
    recallQ(
      E1, 7,
      'Who says 「いっしょに行きましょう。」 to Emma?',
      ['さくら', 'ゆうと', 'エマ', '田中先生'],
      'さくら',
      'Sakura shows Emma the way: 教室は二階です。いっしょに行きましょう。',
      { context: '「教室は二階です。いっしょに行きましょう。」' },
    ),
  ],
});

const E2 = 'an-n5-e2';
const e2Lines = alines(E2, [
  ['ema', 'さくらさん、たいへんです！ [弁当|べんとう]を[家|いえ]に[忘|わす]れました。', 'Sakura, this is terrible! I left my bento at home.'],
  ['sakura', 'えっ、ほんとう？ [購買|こうばい]で[何|なに]か[買|か]いましょうか。おにぎりがありますよ。', 'Really? Shall we buy something at the school store? They have rice balls.'],
  ['ema', '[購買|こうばい]はどこですか。わたし、まだ[場所|ばしょ]を[知|し]りません。', 'Where is the school store? I still don’t know where it is.'],
  ['sakura', '[購買|こうばい]は[一階|いっかい]の[端|はし]です。おにぎりは[百円|ひゃくえん]です。やすいですよ。', 'The school store is at the end of the first floor. Rice balls are a hundred yen. They’re cheap.'],
  ['yuuto', 'エマさん、[鮭|さけ]のおにぎりと[梅|うめ]のおにぎり、どちらがいいですか。', 'Emma, which do you prefer — the salmon rice ball or the pickled plum rice ball?'],
  ['ema', '[鮭|さけ]のほうがいいです。でも、[梅|うめ]って[何|なん]ですか。', 'The salmon one, please. But what is ume?'],
  ['yuuto', '[梅|うめ]は[赤|あか]くて、[酸|す]っぱい[果物|くだもの]です。おにぎりの[中|なか]に[入|はい]っています。', 'Ume is a red, sour fruit. It’s inside the rice ball.'],
  ['ema', 'なるほど。じゃあ、[鮭|さけ]のおにぎりを[二|ふた]つください！ さくらさん、[案内|あんない]してくれてありがとうございます。', 'I see. Then two salmon rice balls, please! Sakura, thank you for showing me the way.'],
]);

const e2Vocab = avocab(E2, 'N5', [
  ['弁当', 'べんとう', 'bentō', 'boxed lunch', 'Often written お弁当 with the polite prefix お.'],
  ['購買', 'こうばい', 'kōbai', 'school store', 'Short for 購買部 — the little shop inside a school.'],
  ['おにぎり', 'おにぎり', 'onigiri', 'rice ball', 'A ball of rice, often wrapped in seaweed and filled with salmon (鮭) or pickled plum (梅).'],
  ['酸っぱい', 'すっぱい', 'suppai', 'sour', 'An い-adjective: 酸っぱい果物 = sour fruit.'],
  ['案内する', 'あんないする', 'annai suru', 'to show the way; to guide', '案内してくれてありがとう = “Thank you for showing me around.”'],
]);

const e2Grammar = agrammar(E2, 'N5', [
  {
    title: 'Please do ～',
    pattern: '～てください',
    meaning: 'Please do ～',
    explanation:
      'Put a verb in its て-form and add ください to make a polite request: 来てください (“Please come”), 二つください (“Two, please”). It is polite and direct at the same time.',
    examples: [
      ['鮭のおにぎりを二つください。', 'さけのおにぎりをふたつください。', 'Sake no onigiri o futatsu kudasai.', 'Two salmon rice balls, please.'],
      ['ここに名前を書いてください。', 'ここになまえをかいてください。', 'Koko ni namae o kaite kudasai.', 'Please write your name here.'],
    ],
    drills: [
      gFill(
        'エマさん、こっちへ来て＿＿。',
        'ください',
        ['くれて', 'あげて', 'もらって'],
        'Emma, please come this way.',
        '～てください makes a polite request: 来てください = “Please come.”',
      ),
    ],
  },
]);

const e2 = animeEpisode({
  id: E2,
  seriesId: 'an-n5',
  level: 'N5',
  number: 2,
  title: 'お弁当はどこ？',
  titleKana: 'おべんとうはどこ？',
  titleEn: 'Where’s My Bento?',
  synopsis:
    'Lunchtime at Hidamari Hill — and Emma’s bento is still at home. Sakura and Yuuto introduce her to the school store, the hundred-yen rice ball, and the mystery of ume.',
  sceneLabel: '昼の教室 · Lunchtime classroom',
  lines: e2Lines,
  vocab: e2Vocab,
  grammar: e2Grammar,
  questions: [
    listeningQ(
      E2, 1, e2Lines[0].audioId,
      [
        'She left her bento at home.',
        'She lost her bento at school.',
        'She forgot her wallet in the classroom.',
        'She doesn’t like Japanese rice balls.',
      ],
      'She left her bento at home.',
      e2Lines[0].jp, e2Lines[0].en,
      '弁当を家に忘れました = “I forgot my bento at home.” 忘れました is the polite past of 忘れる (to forget).',
      { srsItemId: `${E2}-v1` },
    ),
    listeningQ(
      E2, 2, e2Lines[3].audioId,
      [
        'It’s at the end of the first floor, and rice balls cost a hundred yen.',
        'It’s on the second floor, and rice balls cost two hundred yen.',
        'It’s next to the classroom, and only bread is sold there.',
        'It’s at the end of the first floor, and only bread is sold there.',
      ],
      'It’s at the end of the first floor, and rice balls cost a hundred yen.',
      e2Lines[3].jp, e2Lines[3].en,
      '一階の端 = “the end of the first floor”; 百円 = “a hundred yen”; やすい = “cheap.”',
    ),
    translationQ(
      E2, 3, e2Lines[6].jp,
      [
        'Ume is a red, sour fruit. It’s inside the rice ball.',
        'Ume is a sweet, red fruit. It’s inside the rice ball.',
        'Ume is a red, sour drink. It’s next to the rice ball.',
        'Ume is a small red fish. It’s inside the school store.',
      ],
      'Ume is a red, sour fruit. It’s inside the rice ball.',
      '赤くて = red and; 酸っぱい = sour; おにぎりの中に入っています = “it’s inside the rice ball.”',
      { srsItemId: `${E2}-v4` },
    ),
    fillQ(
      E2, 4,
      'エマさん、こっちへ来て＿＿。',
      'Emma, please come this way.',
      ['ください', 'くれて', 'あげて', 'もらって'],
      'ください',
      '～てください makes a request: 来てください = “Please come.” くれて / あげて / もらって cannot end a request like this.',
    ),
    orderQ(
      E2, 5,
      'Sakura, thank you for showing me the way.',
      ['さくらさん、', '案内して', 'くれて', 'ありがとうございます'],
      ['行って', 'ください'],
      '案内してくれてありがとうございます = “Thank you for showing me around.” ～てくれて thanks someone for doing something for you.',
      { srsItemId: `${E2}-v5` },
    ),
    shadowQ(
      E2, 6, e2Lines[7],
      'Shadow Emma’s line twice. Say なるほど with a small nod in your voice, then make 二つください bright and clear.',
      'なるほど = “I see.” 二つください = “Two, please.” ありがとうございます ends with a soft す sound.',
    ),
    recallQ(
      E2, 7,
      'Which rice balls does Emma order?',
      ['Two salmon rice balls', 'Two pickled plum rice balls', 'One of each kind', 'Bread from the school store'],
      'Two salmon rice balls',
      'Emma says 「鮭のほうがいいです」 and then 「鮭のおにぎりを二つください！」 — two salmon rice balls.',
      { context: '「鮭のほうがいいです。」' },
    ),
  ],
});

const E3 = 'an-n5-e3';
const e3Lines = alines(E3, [
  ['sakura', 'エマさん、[日曜日|にちようび]に[一緒|いっしょ]に[お花見|おはなみ]をしませんか。[公園|こうえん]の[桜|さくら]がとてもきれいですよ。', 'Emma, won’t you do hanami with me on Sunday? The cherry blossoms in the park are very beautiful.'],
  ['ema', 'お[花見|はなみ]？ [桜|さくら]の[木|き]の[下|した]で[弁当|べんとう]を[食|た]べるんですか。', 'Hanami? Is it eating bento under the cherry trees?'],
  ['sakura', 'そう、[正解|せいかい]！ [天気|てんき]がいい[日|ひ]は、みんなで[一日中|いちにちじゅう][楽|たの]しみます。', 'That’s right! On a day with nice weather, everyone enjoys it all day long.'],
  ['ema', 'すてきですね。わたしも[家族|かぞく]と[電話|でんわ]で[話|はな]しました。[母|はは]は「[写真|しゃしん]をたくさん[撮|と]ってください」と[言|い]いました。', 'Lovely. I also talked with my family on the phone. My mother said, “Please take lots of photos.”'],
  ['yuuto', 'じゃあ、エマさんのカメラで[桜|さくら]の[写真|しゃしん]を[撮|と]りましょう。[僕|ぼく]はお[茶|ちゃ]とお[菓子|かし]を[持|も]っていきます。', 'Then let’s take pictures of the cherry blossoms with your camera. I’ll bring tea and snacks.'],
  ['sakura', 'わたしはお[弁当|べんとう]を[作|つく]ります！ エマさんの[好|す]きな[卵焼|たまごや]きも[入|い]れておきますね。', 'I’ll make the bento! I’ll include your favorite tamagoyaki too.'],
  ['ema', 'ありがとう！ [日曜日|にちようび]がとても[待|ま]ち[遠|とお]しいです。あ、[雨|あめ]が[降|ふ]らないといいですね。', 'Thank you! I can’t wait for Sunday. Oh, I hope it doesn’t rain.'],
  ['sakura', '[大丈夫|だいじょうぶ]、[天気予報|てんきよほう]で[晴|は]れだと[言|い]っていましたよ。[十時|じゅうじ]に[公園|こうえん]の[入|い]り[口|ぐち]で[会|あ]いましょう！', 'Don’t worry, the weather forecast said it will be sunny. Let’s meet at the park entrance at ten o’clock!'],
]);

const e3Vocab = avocab(E3, 'N5', [
  ['お花見', 'おはなみ', 'ohanami', 'cherry-blossom viewing', 'A spring tradition: looking at cherry blossoms (桜) with friends and food.'],
  ['正解', 'せいかい', 'seikai', 'correct answer', 'Used when someone guesses right, like Sakura’s 「そう、正解！」.'],
  ['一日中', 'いちにちじゅう', 'ichinichijū', 'all day long', '一日 (one day) + 中 (throughout): 一日中 = the whole day.'],
  ['待ち遠しい', 'まちどおしい', 'machidōshii', 'can’t wait for; eagerly awaited', '日曜日が待ち遠しいです = “I can’t wait for Sunday.”'],
  ['天気予報', 'てんきよほう', 'tenkiyohō', 'weather forecast', '天気 (weather) + 予報 (forecast).'],
]);

const e3Grammar = agrammar(E3, 'N5', [
  {
    title: 'Won’t you ～? (invitation)',
    pattern: '～ませんか',
    meaning: 'Won’t you ～?; shall we ～?',
    explanation:
      'A verb in the negative ます-form plus か becomes a friendly invitation: 一緒にお花見をしませんか = “Won’t you do hanami with me?” It sounds softer than ～ましょう because it leaves the other person room to say no.',
    examples: [
      ['一緒に昼ごはんを食べませんか。', 'いっしょにひるごはんをたべませんか。', 'Issho ni hirugohan o tabemasen ka.', 'Won’t you have lunch with me?'],
      ['あした映画を見ませんか。', 'あしたえいがをみませんか。', 'Ashita eiga o mimasen ka.', 'Won’t you watch a movie tomorrow?'],
    ],
    drills: [
      gFill(
        '日曜日に一緒にお花見をし＿＿か。',
        'ません',
        ['ました', 'ませんでした', 'ています'],
        'Won’t you do cherry-blossom viewing together on Sunday?',
        '～ませんか turns a negative question into an invitation: しませんか = “Won’t we/you…?”',
      ),
    ],
  },
]);

const e3 = animeEpisode({
  id: E3,
  seriesId: 'an-n5',
  level: 'N5',
  number: 3,
  title: '日曜日のお花見',
  titleKana: 'にちようびのおはなみ',
  titleEn: 'Sunday Hanami',
  synopsis:
    'Sakura invites Emma to her first hanami. Yuuto brings tea, Sakura plans a bento with tamagoyaki, and Emma calls home to tell her mother all about the plan.',
  sceneLabel: '公園の桜 · Cherry trees in the park',
  lines: e3Lines,
  vocab: e3Vocab,
  grammar: e3Grammar,
  questions: [
    listeningQ(
      E3, 1, e3Lines[0].audioId,
      [
        'Go cherry-blossom viewing together on Sunday.',
        'Make bento together on Saturday.',
        'Study together in the park on Sunday morning.',
        'Call her family from the park.',
      ],
      'Go cherry-blossom viewing together on Sunday.',
      e3Lines[0].jp, e3Lines[0].en,
      '日曜日に一緒にお花見をしませんか = “Won’t you do hanami together on Sunday?” — an invitation.',
      { srsItemId: `${E3}-g1` },
    ),
    listeningQ(
      E3, 2, e3Lines[7].audioId,
      [
        'At ten o’clock at the park entrance.',
        'At ten o’clock at the school store.',
        'At noon under the cherry trees.',
        'At eleven o’clock at the station.',
      ],
      'At ten o’clock at the park entrance.',
      e3Lines[7].jp, e3Lines[7].en,
      '十時に = “at ten o’clock”; 公園の入り口で = “at the park entrance.”',
    ),
    translationQ(
      E3, 3, e3Lines[3].jp,
      [
        'Lovely. I also talked with my family on the phone. My mother said, “Please take lots of photos.”',
        'Lovely. I also talked with my family at school. My mother said, “Please eat lots of bento.”',
        'Lovely. I also called my mother on the phone. She said, “Please send lots of photos.”',
        'Lovely. I talked with my family on the phone yesterday. My father said, “Please take lots of photos.”',
      ],
      'Lovely. I also talked with my family on the phone. My mother said, “Please take lots of photos.”',
      '電話で話しました = “talked on the phone”; 母 = (my) mother; 写真を撮ってください = “Please take photos.”',
    ),
    fillQ(
      E3, 4,
      'エマさん、日曜日に一緒にお花見をし＿＿か。',
      'Emma, won’t you do cherry-blossom viewing together on Sunday?',
      ['ません', 'ました', 'ませんでした', 'ています'],
      'ません',
      '～ませんか is an invitation: “Won’t you ～?” しませんでしたか asks about the past, and していますか asks “are you doing?”',
    ),
    orderQ(
      E3, 5,
      'Let’s meet at the park entrance at ten o’clock!',
      ['十時に', '公園の', '入り口で', '会いましょう'],
      ['会いました', '公園を'],
      '十時に公園の入り口で会いましょう = “Let’s meet at the park entrance at ten.” で marks where an action happens.',
      { srsItemId: `${E3}-g1` },
    ),
    shadowQ(
      E3, 6, e3Lines[5],
      'Shadow Sakura’s cheerful plan. Lift your pitch slightly on わたしは and keep 入れておきますね light and friendly.',
      '作ります = “I’ll make.” 入れておきますね = “I’ll put it in (for you), okay?” — ～ておく means doing something in advance.',
    ),
    recallQ(
      E3, 7,
      'What will Yuuto bring to the hanami?',
      ['Tea and snacks', 'A camera and bento', 'Tamagoyaki and rice balls', 'A weather forecast'],
      'Tea and snacks',
      'Yuuto says 「僕はお茶とお菓子を持っていきます」 — “I’ll bring tea and snacks.”',
      { context: '「僕はお茶とお菓子を持っていきます。」' },
    ),
  ],
});

export const N5_SERIES = animeSeries({
  id: 'an-n5',
  level: 'N5',
  order: 1,
  genre: 'School slice-of-life',
  title: 'ひだまり坂の留学生',
  titleKana: 'ひだまりざかのりゅうがくせい',
  titleEn: 'The Exchange Student of Hidamari Hill',
  tagline: 'First days, new friends, and a hundred-yen rice ball.',
  synopsis:
    'An original slice-of-life mini-series. Emma Miller arrives from Australia to spend a term at a small hillside school, where Sakura and Yuuto help her turn “I don’t know yet” into “I’m home.” Short, gentle lines with plenty of kana support.',
  palette: 'sakura',
  sceneLabel: 'ひだまり坂高校 · Hidamari Hill High School',
  audioRate: 118,
  characters: [
    { id: 'ema', name: 'エマ', kana: 'エマ', role: 'Exchange student from Australia', color: '#c9688a' },
    { id: 'sakura', name: 'さくら', kana: 'さくら', role: 'Classmate', color: '#d58a3a' },
    { id: 'yuuto', name: 'ゆうと', kana: 'ゆうと', role: 'Classmate', color: '#3f78a8' },
  ],
  episodes: [e1, e2, e3],
});
