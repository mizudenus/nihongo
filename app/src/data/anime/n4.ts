import { gChoice, gFill } from '../jlpt/helpers';
import { agrammar, alines, animeEpisode, animeSeries, avocab, fillQ, listeningQ, orderQ, recallQ, shadowQ, translationQ } from './helpers';

/* ------------------------------------------------------------------ */
/* N4 · 「灯籠祭りの謎」 — festival mystery                             */
/* 100% original story, characters and dialogue.                       */
/* ------------------------------------------------------------------ */

const E1 = 'an-n4-e1';
const e1Lines = alines(E1, [
  ['hina', '[颯太|そうた]、ちょっと[来|き]て！ [神社|じんじゃ]の[石段|いしだん]から[灯籠|とうろう]が[消|き]えてる！', 'Souta, come here a second! The lanterns have disappeared from the shrine steps!'],
  ['souta', 'えっ、ほんとだ。[昨日|きのう]の[夜|よる]は[全部|ぜんぶ]あったよね。[台風|たいふう]の[風|かぜ]で[飛|と]んだのかな。', 'Huh, you’re right. They were all there last night. Maybe the typhoon wind blew them away.'],
  ['hina', 'でも、[壊|こわ]れた[灯籠|とうろう]が[一|ひと]つも[落|お]ちてないよ。[誰|だれ]かが[持|も]っていったんじゃない？', 'But not a single broken lantern is on the ground. Maybe someone took them?'],
  ['souta', '[美咲|みさき]さんに[聞|き]いてみよう。[祭|まつ]りの[委員|いいん]だから、[何|なに]か[知|し]ってるかもしれない。', 'Let’s ask Misaki. She’s on the festival committee, so she might know something.'],
  ['misaki', 'え？ [灯籠|とうろう]が[消|き]えた？ わたし、[夕方|ゆうがた]まで[見回|みまわ]りをしてたけど、[全部|ぜんぶ]あったわよ。', 'Huh? The lanterns disappeared? I was patrolling until evening, and they were all there.'],
  ['souta', 'じゃあ、[夜|よる]の[間|あいだ]に[誰|だれ]かが[持|も]っていったんだ。', 'Then someone took them during the night.'],
  ['hina', 'あ、[石段|いしだん]に[白|しろ]い[紙|かみ]が[落|お]ちてる。[何|なに]か[書|か]いてあるみたい。', 'Oh, there’s a piece of white paper on the steps. It looks like something is written on it.'],
  ['misaki', '「[川|かわ]の[音|おと]の[聞|き]こえる[場所|ばしょ]で[待|ま]つ」……これ、[源|げん]さんの[字|じ]じゃない？', '“Wait where you can hear the river”... Isn’t this Gen-san’s handwriting?'],
]);

const e1Vocab = avocab(E1, 'N4', [
  ['灯籠', 'とうろう', 'tōrō', 'lantern (paper lantern)', '祭りで使う紙の灯籠 = paper lanterns used at festivals. 灯 = light, 籠 = basket.'],
  ['石段', 'いしだん', 'ishidan', 'stone steps', '石 (stone) + 段 (steps): the stone steps leading up to a shrine.'],
  ['消える', 'きえる', 'kieru', 'to disappear; to go out (of a light)', 'Intransitive verb: 灯りが消える = “the light goes out.” Polite past: 消えました.'],
  ['見回り', 'みまわり', 'mimawari', 'patrol; lookout round', '見回りをする = to do a patrol round.'],
  ['紙', 'かみ', 'kami', 'paper', '白い紙が落ちてる = “a piece of white paper is lying (there).”'],
]);

const e1Grammar = agrammar(E1, 'N4', [
  {
    title: 'Maybe ～; might ～',
    pattern: '～かもしれない',
    meaning: 'might ～; maybe ～ (a guess)',
    explanation:
      'Put かもしれない after a plain-form verb, adjective or noun to make a soft guess: 飛んだかもしれない = “It might have blown away.” It sounds less certain than でしょう or はず, and it is very common in everyday conversation.',
    examples: [
      ['颯太は来ないかもしれない。', 'そうたはこないかもしれない。', 'Sōta wa konai kashirenai.', 'Sōta might not come.'],
      ['雨が降るかもしれない。', 'あめがふるかもしれない。', 'Ame ga furu kashirenai.', 'It might rain.'],
    ],
    drills: [
      gChoice(
        'Which sentence means “Maybe someone took them during the night”?',
        '夜の間に誰かが持っていったかもしれない。',
        [
          '夜の間に誰かが持っていくつもりだ。',
          '夜の間に誰かが持っていかなければならない。',
          '夜の間に誰かが持っていったことがある。',
        ],
        '～かもしれない adds a guess: “might have.” つもり = intention, なければならない = must, and ～たことがある = “have done before.”',
      ),
    ],
  },
]);

const e1 = animeEpisode({
  id: E1,
  seriesId: 'an-n4',
  level: 'N4',
  number: 1,
  title: '消えた灯籠',
  titleKana: 'きえたとうろう',
  titleEn: 'The Vanishing Lanterns',
  synopsis:
    'Three days before the Minase Shrine summer festival, the paper lanterns vanish from the stone steps. Hina and Souta find no broken pieces, no footprints — only a note that seems to be in the old craftsman’s hand.',
  sceneLabel: '水無瀬神社・石段 · Shrine stone steps',
  lines: e1Lines,
  vocab: e1Vocab,
  grammar: e1Grammar,
  questions: [
    listeningQ(
      E1, 1, e1Lines[0].audioId,
      [
        'The lanterns have disappeared from the shrine steps.',
        'The festival has been cancelled this year.',
        'She found a paper lantern on the ground.',
        'Souta should bring a lantern from home.',
      ],
      'The lanterns have disappeared from the shrine steps.',
      e1Lines[0].jp, e1Lines[0].en,
      '灯籠が消えてる = “the lanterns have disappeared.” 消えてる is short for 消えている. 石段 = the stone steps.',
      { srsItemId: `${E1}-v1` },
    ),
    listeningQ(
      E1, 2, e1Lines[4].audioId,
      [
        'They were all there when she patrolled in the evening.',
        'She took them to the shrine office herself.',
        'They were broken by the typhoon wind.',
        'She has never seen the lanterns before.',
      ],
      'They were all there when she patrolled in the evening.',
      e1Lines[4].jp, e1Lines[4].en,
      '夕方まで見回りをしてたけど、全部あったわよ = “I was patrolling until evening, and they were all there.” 見回り = a patrol round.',
      { srsItemId: `${E1}-v4` },
    ),
    translationQ(
      E1, 3, e1Lines[2].jp,
      [
        'But not a single broken lantern is on the ground. Maybe someone took them?',
        'But there is only one broken lantern on the ground. Maybe someone took it?',
        'And a single broken lantern fell down. Did someone bring it here?',
        'But no one knows where the broken lanterns are. Maybe someone broke them?',
      ],
      'But not a single broken lantern is on the ground. Maybe someone took them?',
      '一つも with a negative verb = “not even one”; 落ちてない = “is not lying (there)”; ～んじゃない？ = “Maybe/Isn’t it that…?”',
    ),
    fillQ(
      E1, 4,
      '夜の間に誰かが持っていった＿＿。',
      'Someone might have taken them during the night.',
      ['かもしれない', 'ながら', 'ておく', 'そうもない'],
      'かもしれない',
      '～かもしれない makes a guess: “might have.” 夜の間に = “during the night.”',
    ),
    orderQ(
      E1, 5,
      'Wait where you can hear the river.',
      ['川の', '音の', '聞こえる', '場所で', '待つ'],
      ['見える', '消える'],
      '川の音の聞こえる場所 = “a place where the river can be heard.” The verb 聞こえる comes right before 場所.',
      { srsItemId: `${E1}-v2` },
    ),
    shadowQ(
      E1, 6, e1Lines[6],
      'Shadow Hina’s discovery. Pause slightly after あ、 then let 何か書いてあるみたい rise with curiosity.',
      '落ちてる is short for 落ちている. 書いてある = “is written (and stays there)”; ～みたい = “it seems like.”',
    ),
    recallQ(
      E1, 7,
      'Who does Souta suggest they ask about the lanterns?',
      ['美咲', '源さん', '田中先生', '陽菜のお母さん'],
      '美咲',
      'Souta says 「美咲さんに聞いてみよう。祭りの委員だから…」 — she is on the festival committee.',
      { context: '「美咲さんに聞いてみよう。」' },
    ),
  ],
});

const E2 = 'an-n4-e2';
const e2Lines = alines(E2, [
  ['hina', '[川|かわ]に[沿|そ]って[歩|ある]いてみよう。[何|なに]か[見|み]つかるかもしれない。', 'Let’s walk along the river. We might find something.'],
  ['souta', 'あ、[橋|はし]の[下|した]に[箱|はこ]がある！ [灯籠|とうろう]が[入|はい]ってるのかな。', 'Oh, there’s a box under the bridge! I wonder if the lanterns are inside.'],
  ['hina', 'でも、[箱|はこ]は[空|から]っぽだよ。[中|なか]に[紙|かみ]が[一枚|いちまい][入|はい]ってるだけ。', 'But the box is empty. There’s only one piece of paper inside.'],
  ['souta', '「[明後日|あさって]の[朝|あさ]、また[来|き]てください」だって。[明後日|あさって]って、お[祭|まつ]りの[前|まえ]の[日|ひ]だよね。', 'It says, “Please come again on the morning of the day after tomorrow.” The day after tomorrow is the day before the festival, right?'],
  ['hina', 'ねえ、[源|げん]さんの[工房|こうぼう]に[行|い]ってみない？ [灯籠|とうろう]を[作|つく]ってる[人|ひと]なら、[何|なに]か[知|し]ってるはずだよ。', 'Hey, why don’t we go to Gen-san’s workshop? He makes the lanterns, so he must know something.'],
  ['gen', 'おや、[陽菜|ひな]ちゃんに[颯太|そうた]くんか。[灯籠|とうろう]なら、[今|いま]、[直|なお]しているところだよ。お[祭|まつ]りまでに[間|ま]に[合|あ]うといいがね。', 'Oh, Hina and Souta. If it’s the lanterns, I’m repairing them right now. I hope they’ll be ready in time for the festival.'],
  ['souta', 'えっ、[源|げん]さんが[持|も]っていったんですか？ どうして[黙|だま]ってたんですか。', 'Wait, you’re the one who took them, Gen-san? Why didn’t you say anything?'],
  ['gen', '[美咲|みさき]ちゃんと[一緒|いっしょ]に、[陽菜|ひな]ちゃんのおばあちゃんに[贈|おく]る[秘密|ひみつ]の[灯籠|とうろう]を[作|つく]ってたんだ。', 'Together with Misaki, I was making a secret lantern to give to your grandmother, Hina.'],
]);

const e2Vocab = avocab(E2, 'N4', [
  ['沿って', 'そって', 'sotte', 'along; following (a line)', '川に沿って歩く = to walk along the river.'],
  ['空っぽ', 'からっぽ', 'karappo', 'empty', '箱は空っぽだ = “the box is empty.”'],
  ['工房', 'こうぼう', 'kōbō', 'workshop', 'A craftsman’s workshop — here, where Gen-san makes lanterns.'],
  ['直す', 'なおす', 'naosu', 'to repair; to fix', '直しているところ = “in the middle of repairing.”'],
  ['秘密', 'ひみつ', 'himitsu', 'secret', '秘密の灯籠 = a secret lantern.'],
]);

const e2Grammar = agrammar(E2, 'N4', [
  {
    title: 'Try doing ～',
    pattern: '～てみる',
    meaning: 'to try doing ～ (and see what happens)',
    explanation:
      'Put a verb in its て-form and add みる to say you will try something out: 行ってみる = “try going.” In the negative question ～てみない？ it becomes a friendly suggestion: “Why don’t we try ～?”',
    examples: [
      ['源さんの工房に行ってみない？', 'げんさんのこうぼうにいってみない？', 'Gen-san no kōbō ni itte minai?', 'Why don’t we go to Gen-san’s workshop?'],
      ['この本を読んでみてください。', 'このほんをよんでみてください。', 'Kono hon o yonde mite kudasai.', 'Please try reading this book.'],
    ],
    drills: [
      gFill(
        '源さんの工房に行って＿＿？',
        'みない',
        ['しまう', 'おく', 'いる'],
        'Why don’t we go to Gen-san’s workshop?',
        '～てみる = try doing something; ～てみない？ = “Why don’t we try…?”',
      ),
    ],
  },
]);

const e2 = animeEpisode({
  id: E2,
  seriesId: 'an-n4',
  level: 'N4',
  number: 2,
  title: '川辺の手がかり',
  titleKana: 'かわべのてがかり',
  titleEn: 'Clues by the River',
  synopsis:
    'Following the note, Hina and Souta walk along the river and find an empty box with a strange appointment inside. At the old lantern workshop, the truth turns out to be warmer than a mystery — and better kept secret.',
  sceneLabel: '川辺の道 · Riverside path',
  lines: e2Lines,
  vocab: e2Vocab,
  grammar: e2Grammar,
  questions: [
    listeningQ(
      E2, 1, e2Lines[1].audioId,
      [
        'A box that seems to have lanterns in it.',
        'A broken lantern lying on the ground.',
        'Gen-san’s toolbox with his name on it.',
        'A letter from Misaki to Hina.',
      ],
      'A box that seems to have lanterns in it.',
      e2Lines[1].jp, e2Lines[1].en,
      '橋の下に箱がある = “There’s a box under the bridge.” 入ってるのかな = “I wonder if they’re inside.”',
    ),
    listeningQ(
      E2, 2, e2Lines[5].audioId,
      [
        'Repairing the lanterns so they will be ready for the festival.',
        'Selling lanterns to people visiting the shrine.',
        'Looking for the missing lanterns along the river.',
        'Cleaning his workshop before the festival starts.',
      ],
      'Repairing the lanterns so they will be ready for the festival.',
      e2Lines[5].jp, e2Lines[5].en,
      '直しているところだよ = “I’m in the middle of repairing them.” 間に合う = “to be in time.”',
    ),
    translationQ(
      E2, 3, e2Lines[4].jp,
      [
        'Hey, why don’t we go to Gen-san’s workshop? He’s the one who makes the lanterns, so he must know something.',
        'Hey, let’s go to Gen-san’s workshop. He’s the one who took the lanterns, so he must know something.',
        'Hey, why don’t we ask Gen-san to come here? He’s the one who makes the lanterns, so he might know something.',
        'Hey, why don’t we go to the shrine office? The person who sells lanterns must know something.',
      ],
      'Hey, why don’t we go to Gen-san’s workshop? He’s the one who makes the lanterns, so he must know something.',
      '～てみない？ = “Why don’t we try…?” 作ってる人 = “the person who makes (them)”; はずだ = “must be / should be.”',
      { srsItemId: `${E2}-g1` },
    ),
    fillQ(
      E2, 4,
      '美咲ちゃんと一緒に、陽菜ちゃんのおばあちゃんに＿＿灯籠を作ってたんだ。',
      'Together with Misaki, I was making a secret lantern to give to Hina’s grandmother.',
      ['贈る', '贈らない', '贈ろう', '贈れ'],
      '贈る',
      'A plain-form verb before a noun (贈る灯籠) describes the lantern: “a lantern to give.” 贈らない灯籠 would mean “a lantern that doesn’t give,” and 贈ろう / 贈れ cannot modify a noun here.',
    ),
    orderQ(
      E2, 5,
      'Together with Misaki, I was making a secret lantern to give to Hina’s grandmother.',
      ['美咲ちゃんと', '一緒に', 'おばあちゃんに', '贈る', '秘密の', '灯籠を', '作ってた'],
      ['作った', '見た'],
      '美咲ちゃんと一緒に = “together with Misaki”; おばあちゃんに贈る秘密の灯籠を = “a secret lantern to give to your grandmother”; 作ってた = “was making.”',
      { srsItemId: `${E2}-v5` },
    ),
    shadowQ(
      E2, 6, e2Lines[7],
      'Shadow Gen-san’s warm confession. Group 美咲ちゃんと一緒に together, and slow down on 秘密の灯籠.',
      '～てた is the casual short form of ～ていた: 作ってた = “I was making.” 贈る = “to give (as a present).”',
    ),
    recallQ(
      E2, 7,
      'What did the note in the box say?',
      [
        'Please come again on the morning of the day after tomorrow.',
        'Please bring the lanterns to the shrine office.',
        'Wait where you can hear the river.',
        'Please don’t tell anyone about the festival.',
      ],
      'Please come again on the morning of the day after tomorrow.',
      '「明後日の朝、また来てください」 = “Please come again on the morning of the day after tomorrow.” 明後日 = the day after tomorrow.',
      { context: '「明後日の朝、また来てください」' },
    ),
  ],
});

const E3 = 'an-n4-e3';
const e3Lines = alines(E3, [
  ['hina', 'おばあちゃん、[今年|ことし]の[灯籠|とうろう]は[全部|ぜんぶ][手作|てづく]りなんだって。', 'Grandma, this year’s lanterns are all handmade, I hear.'],
  ['gen', 'おばあちゃんが[若|わか]い[頃|ころ]、この[祭|まつ]りを[始|はじ]めたんだよ。だから、[特別|とくべつ]な[灯籠|とうろう]を[用意|ようい]したんだ。', 'Your grandmother started this festival when she was young. So we prepared a special lantern for her.'],
  ['misaki', 'ほら、[石段|いしだん]を[見|み]て！ [灯籠|とうろう]に[明|あ]かりが[点|つ]いたよ。もうすぐ[祭|まつ]りが[始|はじ]まる！', 'Look at the stone steps! The lanterns are lit. The festival is about to begin!'],
  ['hina', 'わあ、きれい……。[灯籠|とうろう]の[明|あ]かりが、[川|かわ]の[水|みず]に[映|うつ]ってる。', 'Wow, beautiful... The lantern light is reflected in the river water.'],
  ['souta', '[陽菜|ひな]、[来年|らいねん]も[一緒|いっしょ]に[探検|たんけん]しようぜ。', 'Hina, let’s go exploring together again next year.'],
  ['hina', 'うん、[約束|やくそく]！ でも[次|つぎ]は、[最初|さいしょ]から[源|げん]さんに[聞|き]くからね。', 'Yeah, promise! But next time, I’m asking Gen-san from the start.'],
  ['gen', 'はっはっは。それじゃ、[来年|らいねん]は[忙|いそが]しくなるな。', 'Hahaha. Well then, next year is going to be busy.'],
  ['misaki', '[皆|みな]さん、お[祭|まつ]りが[始|はじ]まりますよ。おばあちゃんも、こっちへどうぞ！', 'Everyone, the festival is starting. Grandma, please come this way too!'],
]);

const e3Vocab = avocab(E3, 'N4', [
  ['手作り', 'てづくり', 'tezukuri', 'handmade', '手 (hand) + 作り (making): 手作りの灯籠 = handmade lanterns.'],
  ['特別', 'とくべつ', 'tokubetsu', 'special', '特別な灯籠 = a special lantern. The な links it to a noun.'],
  ['明かり', 'あかり', 'akari', 'light; glow', '灯籠の明かり = the glow of the lanterns.'],
  ['映る', 'うつる', 'utsuru', 'to be reflected', '水に映る = to be reflected in water.'],
  ['約束', 'やくそく', 'yakusoku', 'promise', '約束！ = “Promise!” 約束をする = to make a promise.'],
]);

const e3Grammar = agrammar(E3, 'N4', [
  {
    title: 'Someone does ～ for us',
    pattern: '～てくれる',
    meaning: 'someone does ～ for me / for us (and I’m grateful)',
    explanation:
      'Use the て-form + くれる when someone does something kind for you or your group. The person who does it is the subject: おばあちゃんが開いてくれた = “Grandma held it (for us).” In a thank-you, it becomes ～てくれてありがとう.',
    examples: [
      ['手伝ってくれてありがとう。', 'てつだってくれてありがとう。', 'Tetsudatte kurete arigatō.', 'Thank you for helping me.'],
      ['母が弁当を作ってくれた。', 'ははがべんとうをつくってくれた。', 'Haha ga bentō o tsukutte kureta.', 'My mother made a bento for me.'],
    ],
    drills: [
      gChoice(
        'Which sentence thanks Grandma for holding the festival?',
        'お祭りを開いてくれて、ありがとう。',
        [
          'お祭りを開かないで、ありがとう。',
          'お祭りを開くそうで、ありがとう。',
          'お祭りを開くために、ありがとう。',
        ],
        '～てくれてありがとう thanks someone for doing something for you. 開かないで = “without holding,” 開くそうで = “I hear that (someone) will hold,” and 開くために = “in order to hold.”',
      ),
    ],
  },
]);

const e3 = animeEpisode({
  id: E3,
  seriesId: 'an-n4',
  level: 'N4',
  number: 3,
  title: '祭りの夜に',
  titleKana: 'まつりのよるに',
  titleEn: 'On the Festival Night',
  synopsis:
    'The lanterns are lit and the festival begins. Hina learns why the whole hillside glows tonight, Souta makes her promise to explore again next year, and one secret lantern is handed over at last.',
  sceneLabel: '水無瀬神社・祭りの夜 · Festival night',
  lines: e3Lines,
  vocab: e3Vocab,
  grammar: e3Grammar,
  questions: [
    listeningQ(
      E3, 1, e3Lines[1].audioId,
      [
        'Because Hina’s grandmother started the festival when she was young.',
        'Because the old lanterns were broken by the typhoon.',
        'Because Misaki asked him to make lanterns for the school.',
        'Because Hina’s grandmother asked for a lantern for next year.',
      ],
      'Because Hina’s grandmother started the festival when she was young.',
      e3Lines[1].jp, e3Lines[1].en,
      '若い頃 = “when she was young”; 祭りを始めた = “started the festival”; だから = “that’s why.”',
      { srsItemId: `${E3}-v2` },
    ),
    listeningQ(
      E3, 2, e3Lines[3].audioId,
      [
        'The lantern light is reflected in the river water.',
        'The stone steps are wet from the evening rain.',
        'A lantern has fallen into the river.',
        'The lanterns on the stone steps have gone out.',
      ],
      'The lantern light is reflected in the river water.',
      e3Lines[3].jp, e3Lines[3].en,
      '明かりが川の水に映ってる = “the lantern light is reflected in the river water.” 映る = to be reflected.',
      { srsItemId: `${E3}-v4` },
    ),
    translationQ(
      E3, 3, e3Lines[5].jp,
      [
        'Yeah, promise! But next time, I’m asking Gen-san from the start.',
        'Yeah, promise! But next time, I’m asking Gen-san at the end.',
        'Yeah, promise! But next time, Gen-san is asking me first.',
        'Yeah, promise! But this time, I asked Gen-san from the start.',
      ],
      'Yeah, promise! But next time, I’m asking Gen-san from the start.',
      '次は = “next time”; 最初から = “from the start”; 聞くからね = “I’m going to ask, okay?” から at the end gives a reason / reassuring tone.',
      { srsItemId: `${E3}-v5` },
    ),
    fillQ(
      E3, 4,
      'もうすぐ祭りが＿＿！',
      'The festival is about to begin!',
      ['始まる', '始めた', '始まって', '始めよう'],
      '始まる',
      '始まる is intransitive — the festival begins by itself: 祭りが始まる. 始めた is “someone started it,” 始まって is the て-form, and 始めよう is “let’s start (it).”',
    ),
    orderQ(
      E3, 5,
      'The lantern light is reflected in the river water.',
      ['灯籠の', '明かりが', '川の', '水に', '映ってる'],
      ['消えてる', '落ちてる'],
      '灯籠の明かりが = “the lantern light”; 川の水に映ってる = “is reflected in the river water.” に marks the surface it is reflected on.',
      { srsItemId: `${E3}-v3` },
    ),
    shadowQ(
      E3, 6, e3Lines[3],
      'Shadow Hina’s wonder. Let わあ、きれい…… trail slowly, then say the second sentence smoothly in one breath.',
      '映ってる is short for 映っている. 川の水に = “in the river water.”',
    ),
    recallQ(
      E3, 7,
      'What does Souta want to do next year?',
      ['Explore together with Hina again.', 'Make lanterns by himself.', 'Travel to Australia with Sakura.', 'Join the festival committee.'],
      'Explore together with Hina again.',
      '「来年も一緒に探検しようぜ」 = “Let’s go exploring together again next year.”',
      { context: '「陽菜、来年も一緒に探検しようぜ。」' },
    ),
  ],
});

export const N4_SERIES = animeSeries({
  id: 'an-n4',
  level: 'N4',
  order: 2,
  genre: 'Festival mystery',
  title: '灯籠祭りの謎',
  titleKana: 'とうろうまつりのなぞ',
  titleEn: 'The Lantern Festival Mystery',
  tagline: 'Three days before the festival, the lanterns start to vanish.',
  synopsis:
    'An original small-town mystery mini-series. Every summer the Minase Shrine lights a path of paper lanterns. This year they disappear one night — and Hina and Souta follow a trail of notes, empty boxes and old workshop secrets to find out who is keeping the light alive.',
  palette: 'matsuri',
  sceneLabel: '水無瀬神社 · Minase Shrine',
  audioRate: 128,
  characters: [
    { id: 'hina', name: '陽菜', kana: 'ひな', role: 'High-school student', color: '#c8553d' },
    { id: 'souta', name: '颯太', kana: 'そうた', role: 'Childhood friend', color: '#2f6f8f' },
    { id: 'misaki', name: '美咲', kana: 'みさき', role: 'Festival committee', color: '#8a5a9e' },
    { id: 'gen', name: '源さん', kana: 'げんさん', role: 'Lantern craftsman', color: '#8a6a3a' },
  ],
  episodes: [e1, e2, e3],
});
