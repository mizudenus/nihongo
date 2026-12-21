import { gChoice, gFill } from '../jlpt/helpers';
import { agrammar, alines, animeEpisode, animeSeries, avocab, fillQ, listeningQ, orderQ, recallQ, shadowQ, translationQ } from './helpers';

/* ------------------------------------------------------------------ */
/* N3 · 「三時十五分のループ」 — time-loop comedy                       */
/* 100% original story, characters and dialogue.                       */
/* ------------------------------------------------------------------ */

const E1 = 'an-n3-e1';
const e1Lines = alines(E1, [
  ['kento', 'あれ？ また[三時十五分|さんじじゅうごふん]だ。[教室|きょうしつ]の[時計|とけい]、さっきもこの[時間|じかん]だったような……。', 'Huh? It’s 3:15 again. I feel like the classroom clock showed this exact time a moment ago...'],
  ['nanami', '[健斗|けんと]、[早|はや]く[帰|かえ]らないの？ [日直|にっちょく]の[仕事|しごと]、[私|わたし]が[手伝|てつだ]ってあげようか？', 'Kento, aren’t you going home soon? Want me to help with your class-duty work?'],
  ['kento', '[七海|ななみ]、[今日|きょう]って[何曜日|なんようび]？ [給食|きゅうしょく]の[後|あと]、[何|なに]があったっけ？', 'Nanami, what day is it today? What happened after lunch again?'],
  ['nanami', 'へんなの。[金曜日|きんようび]でしょ？ それより、[黒板|こくばん]の[当番|とうばん]、[忘|わす]れないでね。', 'You’re being weird. It’s Friday. More importantly, don’t forget your blackboard duty.'],
  ['kento', '[金曜日|きんようび]……。じゃあ、[下校|げこう]の[途中|とちゅう]であの[猫|ねこ]に[会|あ]うんだよな。', 'Friday... Then on the way home I’m going to run into that cat.'],
  ['nanami', 'あの[猫|ねこ]？ モモのこと？ [商店街|しょうてんがい]のパン[屋|や]の[前|まえ]にいる、[茶色|ちゃいろ]い[猫|ねこ]でしょ。', 'That cat? You mean Momo? The brown cat in front of the bakery on the shopping street.'],
  ['kento', 'そう、モモ。……って、まずい、もうこんな[時間|じかん]！ [早|はや]く[帰|かえ]らないと。', 'Yeah, Momo. ...Wait, this is bad — it’s already this late! I have to go home.'],
  ['nanami', '[何|なに]を[慌|あわ]ててるのよ。ほら、[忘|わす]れ[物|もの]ない？ [明日|あした]は[土曜日|どようび]だから、[宿題|しゅくだい]も[忘|わす]れずにね。', 'What are you panicking about? Hey, did you forget anything? Tomorrow’s Saturday, so don’t forget your homework either.'],
]);

const e1Vocab = avocab(E1, 'N3', [
  ['日直', 'にっちょく', 'nitchoku', 'student on daily class duty', '日直の仕事 = the class-duty chores for the day.'],
  ['当番', 'とうばん', 'tōban', 'person on duty; turn', '黒板の当番 = the person on blackboard duty.'],
  ['慌てる', 'あわてる', 'awateru', 'to panic; to hurry in confusion', '何を慌ててるのよ = “What are you panicking about?”'],
  ['忘れ物', 'わすれもの', 'wasuremono', 'forgotten item; something left behind', '忘れ物ない？ = “Did you forget anything?”'],
  ['茶色', 'ちゃいろ', 'chairo', 'brown', '茶色い猫 = a brown cat. 茶色い is the い-adjective form of 茶色.'],
]);

const e1Grammar = agrammar(E1, 'N3', [
  {
    title: 'Do something in advance',
    pattern: '～ておく',
    meaning: 'to do ～ ahead of time; to leave ～ done',
    explanation:
      'Attach ておく to a verb to say you do something ahead of time or leave a result in place: 鍵を閉めておく = “lock it (so it’s done).” In casual speech it often shrinks to ～とく: やっておく → やっとく.',
    examples: [
      ['窓の鍵を閉めておくね。', 'まどのかぎをしめておくね。', 'Mado no kagi o shimete oku ne.', 'I’ll lock the window, okay?'],
      ['宿題は先にやっておいた。', 'しゅくだいはさきにやっておいた。', 'Shukudai wa saki ni yatte oita.', 'I did my homework in advance.'],
    ],
    drills: [
      gFill(
        '明日の朝までに、宿題をやって＿＿。',
        'おこう',
        ['しまう', 'みよう', 'いこう'],
        'I’ll get my homework done in advance before tomorrow morning.',
        '～ておく = do something in advance: やっておく → やっておこう (“let’s get it done ahead of time”).',
      ),
    ],
  },
  {
    title: 'It seems like ～',
    pattern: '～ような + noun / ～ようだ',
    meaning: 'seems like ～; as if ～ (vague impression)',
    explanation:
      'Use ようだ after a plain-form clause to describe an impression or guess: だったような…… = “it feels as though it was….” Before a noun it becomes ような: 夢のような話 = “a dream-like story.” ～ような気がする (“I have a feeling that…”) is a very common pairing.',
    examples: [
      ['外は雨が降っているようだ。', 'そとはあめがふっているようだ。', 'Soto wa ame ga futte iru yō da.', 'It seems to be raining outside.'],
      ['誰かが来たような気がする。', 'だれかがきたようなきがする。', 'Dareka ga kita yō na ki ga suru.', 'I have a feeling that someone came.'],
    ],
    drills: [
      gChoice(
        'Which sentence uses ～ような to express a vague impression?',
        '教室の時計、さっきもこの時間だったような気がする。',
        [
          '教室の時計をこの時間に直しておいた。',
          '教室の時計はこの時間になるはずがない。',
          '教室の時計をこの時間に戻してみよう。',
        ],
        'ような気がする = “I have a feeling that….” The others use ～ておいた (did in advance), はずがない (cannot be), and ～てみよう (let’s try).',
      ),
    ],
  },
]);

const e1 = animeEpisode({
  id: E1,
  seriesId: 'an-n3',
  level: 'N3',
  number: 1,
  title: 'また三時十五分だ',
  titleKana: 'またさんじじゅうごふんだ',
  titleEn: '3:15 Again',
  synopsis:
    'Kento’s after-school hour will not end. At 3:15 the classroom clock refuses to move, Nanami keeps offering to help with his class duty, and the brown cat Momo is waiting in the shopping street — again.',
  sceneLabel: '放課後の教室 · After-school classroom',
  lines: e1Lines,
  vocab: e1Vocab,
  grammar: e1Grammar,
  questions: [
    listeningQ(
      E1, 1, e1Lines[2].audioId,
      [
        'What day it is and what happened after lunch.',
        'Whether she has seen his homework.',
        'What time the clock stopped.',
        'Whether she will go to the bakery with him.',
      ],
      'What day it is and what happened after lunch.',
      e1Lines[2].jp, e1Lines[2].en,
      '今日って何曜日？ = “What day is it today?” 給食の後、何があったっけ？ = “What happened after lunch again?”',
    ),
    listeningQ(
      E1, 2, e1Lines[7].audioId,
      [
        'Not to forget his homework, since tomorrow is Saturday.',
        'To lock the classroom windows before he leaves.',
        'To bring his lunch box tomorrow.',
        'To feed the cat in front of the bakery.',
      ],
      'Not to forget his homework, since tomorrow is Saturday.',
      e1Lines[7].jp, e1Lines[7].en,
      '明日は土曜日だから、宿題も忘れずにね = “Tomorrow is Saturday, so don’t forget your homework either.”',
    ),
    translationQ(
      E1, 3, e1Lines[5].jp,
      [
        'That cat? You mean Momo? The brown cat in front of the bakery on the shopping street.',
        'That cat? You mean Momo? The brown cat in front of the school on the shopping street.',
        'That cat? You mean Momo? The black cat behind the bakery on the shopping street.',
        'That dog? You mean Momo? The brown dog in front of the bakery on the shopping street.',
      ],
      'That cat? You mean Momo? The brown cat in front of the bakery on the shopping street.',
      '商店街 = shopping street; パン屋の前 = in front of the bakery; 茶色い猫 = brown cat.',
      { srsItemId: `${E1}-v5` },
    ),
    fillQ(
      E1, 4,
      '日直の仕事、私が手伝って＿＿から。',
      'I’ll help you with your class duty.',
      ['あげる', 'くれる', 'もらう', 'いただく'],
      'あげる',
      '～てあげる = do something for someone else: 私が手伝ってあげる = “I’ll help you.” くれる puts the helper as the other person; もらう / いただく mean “receive.”',
    ),
    orderQ(
      E1, 5,
      'I feel like the classroom clock showed this exact time a moment ago.',
      ['教室の', '時計、', 'さっきも', 'この時間', 'だった', 'ような……'],
      ['なのに', 'でしょう'],
      '～ような…… / ～ような気がする = a vague impression. さっきも = “also a moment ago.”',
      { srsItemId: `${E1}-g2` },
    ),
    shadowQ(
      E1, 6, e1Lines[6],
      'Shadow Kento’s flustered line. Snap out まずい quickly, then speed up on 早く帰らないと.',
      'まずい = “uh-oh; this is bad.” ～ないと = “I have to ～” (short for ～ないといけない).',
    ),
    recallQ(
      E1, 7,
      'Which line comes right after Kento says he will run into the cat on the way home?',
      ['「あの猫？ モモのこと？」', '「へんなの。金曜日でしょ？」', '「何を慌ててるのよ。」', '「あれ？ また三時十五分だ。」'],
      '「あの猫？ モモのこと？」',
      'Nanami answers 「あの猫？ モモのこと？」 and explains which cat she means.',
      { context: '「下校の途中であの猫に会うんだよな。」' },
    ),
  ],
});

const E2 = 'an-n3-e2';
const e2Lines = alines(E2, [
  ['kento', '[十回目|じゅっかいめ]の[金曜日|きんようび]だ。いいかげん、このループを[抜|ぬ]け[出|だ]す[方法|ほうほう]を[見|み]つけないと。', 'It’s my tenth Friday. I really need to find a way out of this loop.'],
  ['nanami', '[健斗|けんと]、また[何|なに]か[企|たくら]んでるでしょ。さっきから[時計|とけい]ばかり[見|み]て。', 'Kento, you’re plotting something again, aren’t you? You’ve been staring at the clock for a while.'],
  ['kento', '[七海|ななみ]、[今日|きょう]の[放課後|ほうかご]、[一緒|いっしょ]に[商店街|しょうてんがい]へ[行|い]かない？ [試|ため]したいことがあるんだ。', 'Nanami, want to go to the shopping street together after school today? There’s something I want to try.'],
  ['nanami', 'いいけど……。[試|ため]したいことって、[何|なに]？ [怪|あや]しい[顔|かお]してるよ。', 'Sure, but... what is it you want to try? You’ve got a suspicious look on your face.'],
  ['kimura', 'あら、[健斗|けんと]くん、いらっしゃい。[今日|きょう]は[新作|しんさく]のメロンパン、[焼|や]きたてだよ。', 'Oh, Kento, welcome. Today’s new melon bread is fresh out of the oven.'],
  ['kento', '[木村|きむら]さん、そのメロンパン、[全部|ぜんぶ]ください！ ……って、あれ？ [財布|さいふ]にお[金|かね]が[入|はい]ってない。', 'Kimura-san, I’ll take all of those melon breads! ...Huh? There’s no money in my wallet.'],
  ['nanami', '[何|なに][言|い]ってるの？ [朝|あさ]、[購買|こうばい]でパンを[買|か]ったんじゃないの？ そんなに[食|た]べるつもり？', 'What are you talking about? Didn’t you buy bread at the school store this morning? Do you really intend to eat that much?'],
  ['kento', 'くそ……。[食|た]べてやる、[全部|ぜんぶ]！ ……[無理|むり]だ、おなかが[破裂|はれつ]しそう。', 'Darn... I’ll eat them all! ...No good, my stomach is about to burst.'],
]);

const e2Vocab = avocab(E2, 'N3', [
  ['抜け出す', 'ぬけだす', 'nukedasu', 'to slip out of; to break out of', 'ループを抜け出す = to break out of the loop.'],
  ['企む', 'たくらむ', 'takuramu', 'to plot; to scheme', '何か企んでるでしょ = “You’re plotting something, aren’t you?”'],
  ['怪しい', 'あやしい', 'ayashii', 'suspicious; fishy', '怪しい顔してるよ = “You’ve got a suspicious look on your face.”'],
  ['新作', 'しんさく', 'shinsaku', 'new creation; new release', '新作のメロンパン = the new melon bread.'],
  ['焼きたて', 'やきたて', 'yakitate', 'freshly baked; fresh from the oven', '焼きたてだよ = “It’s fresh out of the oven.”'],
]);

const e2Grammar = agrammar(E2, 'N3', [
  {
    title: 'Nothing but ～',
    pattern: '～ばかり',
    meaning: 'only ～; nothing but ～',
    explanation:
      'Noun + ばかり means “only,” often with a hint of criticism: 時計ばかり見ている = “doing nothing but looking at the clock.” After a verb て-form it means “always doing ～”: 遊んでばかりいる = “always playing.”',
    examples: [
      ['彼はゲームばかりしている。', 'かれはゲームばかりしている。', 'Kare wa gēmu bakari shite iru.', 'He does nothing but play games.'],
      ['甘い物ばかり食べないで。', 'あまいものばかりたべないで。', 'Amai mono bakari tabenaide.', 'Don’t eat only sweets.'],
    ],
    drills: [
      gFill(
        '健斗はさっきから時計＿＿見ている。',
        'ばかり',
        ['ほど', 'より', 'ながら'],
        'Kento has been doing nothing but looking at the clock.',
        '～ばかり = only / nothing but: 時計ばかり見ている = “doing nothing but looking at the clock.”',
      ),
    ],
  },
  {
    title: 'I’ll do it (strong will)',
    pattern: '～てやる',
    meaning: 'I’ll do ～ (just you watch); do ～ for someone',
    explanation:
      'Verb て-form + やる shows strong determination or doing something for someone. It is casual and often masculine: 全部食べてやる = “I’ll eat them all (just you watch).” It can also describe doing something for someone “below” you, like a pet or a younger sibling.',
    examples: [
      ['自分で直してやる。', 'じぶんでなおしてやる。', 'Jibun de naoshite yaru.', 'I’ll fix it myself (just you watch).'],
      ['弟に本を読んでやった。', 'おとうとにほんをよんでやった。', 'Otōto ni hon o yonde yatta.', 'I read a book to my little brother.'],
    ],
    drills: [
      gChoice(
        'Which sentence expresses “I’ll do it myself — just you watch”?',
        'そんなの、自分でやってやるよ。',
        [
          'そんなの、自分でやってもらうつもりだ。',
          'そんなの、自分でやるわけがない。',
          'そんなの、自分でやったことがない。',
        ],
        '～てやる expresses strong determination: やってやる = “I’ll do it (all right?).” ～てもらう = have someone do it, わけがない = “there’s no way,” ～たことがない = “have never done.”',
      ),
    ],
  },
]);

const e2 = animeEpisode({
  id: E2,
  seriesId: 'an-n3',
  level: 'N3',
  number: 2,
  title: 'ループの攻略法',
  titleKana: 'ループのこうりゃくほう',
  titleEn: 'Loop Strategy',
  synopsis:
    'On his tenth Friday, Kento tries a bold new plan: buy every melon bread in the bakery and see what changes. Nanami tags along, the bread is fresh from the oven, and the loop reveals its own strange rules about wallets.',
  sceneLabel: '商店街のパン屋 · Bakery on the shopping street',
  lines: e2Lines,
  vocab: e2Vocab,
  grammar: e2Grammar,
  questions: [
    listeningQ(
      E2, 1, e2Lines[0].audioId,
      [
        'Find a way to get out of the loop.',
        'Finish his homework before Friday.',
        'Buy all the melon bread at the bakery.',
        'Ask Nanami to lend him some money.',
      ],
      'Find a way to get out of the loop.',
      e2Lines[0].jp, e2Lines[0].en,
      'ループを抜け出す方法を見つけないと = “I need to find a way out of the loop.” 抜け出す = to slip out of.',
      { srsItemId: `${E2}-v1` },
    ),
    listeningQ(
      E2, 2, e2Lines[5].audioId,
      [
        'He has no money in his wallet.',
        'The melon bread is already sold out.',
        'He forgot his wallet at school.',
        'Kimura-san refuses to sell to him.',
      ],
      'He has no money in his wallet.',
      e2Lines[5].jp, e2Lines[5].en,
      '財布にお金が入ってない = “There’s no money in my wallet.” お金が入ってない = “money isn’t in it.”',
    ),
    translationQ(
      E2, 3, e2Lines[3].jp,
      [
        'Sure, but... what is it you want to try? You’ve got a suspicious look on your face.',
        'Sure, but... where is it you want to go? You’ve got a tired look on your face.',
        'No way... what is it you want to try? You’ve got a happy look on your face.',
        'Sure, but... what is it you want to eat? You’ve got a suspicious look on your face.',
      ],
      'Sure, but... what is it you want to try? You’ve got a suspicious look on your face.',
      '試したいこと = “the thing you want to try”; 怪しい顔してる = “you’re making a suspicious face.”',
      { srsItemId: `${E2}-v3` },
    ),
    fillQ(
      E2, 4,
      'そんなに食べる＿＿？',
      'Do you really intend to eat that much?',
      ['つもり', 'ばかり', 'ながら', 'そう'],
      'つもり',
      'A plain-form verb + つもり = intention: 食べるつもり？ = “Do you intend to eat (that much)?” ばかり would mean “only eat,” ながら needs a second verb, and そう attaches differently (食べそう = “looks like (he) will eat”).',
    ),
    orderQ(
      E2, 5,
      'It’s my tenth Friday. I really need to find a way out of this loop.',
      ['十回目の', '金曜日だ。', 'いいかげん、', 'このループを', '抜け出す', '方法を', '見つけないと'],
      ['見つけた', '見つかる'],
      'いいかげん = “about time; enough already”; 見つけないと = “I have to find” (short for 見つけないといけない).',
      { srsItemId: `${E2}-v1` },
    ),
    shadowQ(
      E2, 6, e2Lines[7],
      'Shadow Kento’s dramatic resolve. Make 食べてやる strong, then let the air rush out on ……無理だ.',
      '～てやる = a determined “I’ll do it!” 無理だ = “I can’t (do this)!” おなかが破裂しそう = “my stomach is about to burst.”',
      { srsItemId: `${E2}-g2` },
    ),
    recallQ(
      E2, 7,
      'Who says 「あら、健斗くん、いらっしゃい」?',
      ['木村さん', '七海', 'モモ', '健斗'],
      '木村さん',
      'The bakery owner Kimura-san greets Kento at the shop.',
      { context: '「あら、健斗くん、いらっしゃい。今日は新作のメロンパン、焼きたてだよ。」' },
    ),
  ],
});

const E3 = 'an-n3-e3';
const e3Lines = alines(E3, [
  ['kento', '[十一回目|じゅういっかいめ]の[三時十五分|さんじじゅうごふん]。もう[全部|ぜんぶ][試|ため]した。お[菓子|かし]を[買|か]うのも、[逃|に]げるのも、[逆|ぎゃく]に[早|はや]く[帰|かえ]るのも、ダメだった。', 'The eleventh 3:15. I’ve tried everything. Buying snacks, running away, even going home early — nothing worked.'],
  ['nanami', '[健斗|けんと]、[今日|きょう]も[日直|にっちょく]の[仕事|しごと]、[終|お]わってないでしょ。[黒板|こくばん]、[消|け]してあげようか？', 'Kento, you haven’t finished your class-duty work today either, right? Want me to erase the blackboard for you?'],
  ['kento', 'いや、[自分|じぶん]でやるよ。……[七海|ななみ]、[僕|ぼく]、ずっとこの[金曜日|きんようび]を[繰|く]り[返|かえ]してるんだ。', 'No, I’ll do it myself. ...Nanami, I’ve been repeating this Friday over and over.'],
  ['nanami', 'え？ また[変|へん]なこと[言|い]ってる。[昨日|きのう]の[数学|すうがく]の[宿題|しゅくだい]、[提出|ていしゅつ]した？', 'Huh? You’re saying weird things again. Did you turn in yesterday’s math homework?'],
  ['kento', '[宿題|しゅくだい]……そうだ、[僕|ぼく]、[宿題|しゅくだい]を[後回|あとまわ]しにしてたんだ。[毎回|まいかい]、[金曜日|きんようび]の[放課後|ほうかご]に[慌|あわ]ててた。', 'Homework... right, I kept putting off my homework. Every time, I was panicking after school on Friday.'],
  ['nanami', 'ふふ、[自覚|じかく]あったんだ。じゃあ、[今日|きょう]は[一緒|いっしょ]にやっちゃおうよ。[図書室|としょしつ]、まだ[空|あ]いてるよ。', 'Heh, so you were aware of it. Then let’s just get it done together today. The library is still open.'],
  ['kento', '[図書室|としょしつ]で[宿題|しゅくだい]……。そうか、[逃|に]げずに[向|む]き[合|あ]えばよかったんだ。', 'Homework in the library... I see. I should have faced it instead of running away.'],
  ['nanami', '[何|なに]を[深刻|しんこく]に[言|い]ってるのよ。ほら、[鉛筆|えんぴつ][貸|か]してあげるから、[早|はや]く[行|い]くよ！', 'Why are you being so serious? Here, I’ll lend you a pencil, so let’s go!'],
  ['kento', 'ああ、[行|い]く！ ……あれ？ [時計|とけい]が[動|うご]いてる。やっと[三時|さんじ]、[十六分|じゅうろっぷん]になった。', 'Yeah, let’s go! ...Huh? The clock is moving. It’s finally 3:16.'],
]);

const e3Vocab = avocab(E3, 'N3', [
  ['繰り返す', 'くりかえす', 'kurikaesu', 'to repeat', 'この金曜日を繰り返してる = “I keep repeating this Friday.”'],
  ['後回し', 'あとまわし', 'atomawashi', 'putting off; postponing', '宿題を後回しにする = to put homework off until later.'],
  ['自覚', 'じかく', 'jikaku', 'awareness (of one’s own state)', '自覚があったんだ = “So you were aware of it.”'],
  ['向き合う', 'むきあう', 'mukiau', 'to face (a problem); to confront', '逃げずに向き合う = to face it without running away.'],
  ['深刻', 'しんこく', 'shinkoku', 'serious; grave', '深刻な顔 = a serious face.'],
]);

const e3Grammar = agrammar(E3, 'N3', [
  {
    title: 'Should have ～',
    pattern: '～ばよかった',
    meaning: 'should have done ～ (regret)',
    explanation:
      'Put a verb in its ば-form and add よかった to express regret that something was not done: 向き合えばよかった = “I should have faced it.” For い-adjectives use ～ければよかった (早ければよかった = “I should have been earlier”).',
    examples: [
      ['もっと早く来ればよかった。', 'もっとはやくくればよかった。', 'Motto hayaku kureba yokatta.', 'I should have come earlier.'],
      ['先生に聞けばよかった。', 'せんせいにきけばよかった。', 'Sensei ni kikeba yokatta.', 'I should have asked the teacher.'],
    ],
    drills: [
      gFill(
        '逃げずに向き合えば＿＿。',
        'よかった',
        ['いけない', 'ください', 'おく'],
        'I should have faced it instead of running away.',
        '～ばよかった = “I should have….” ～ばいけない would mean “must,” and ください cannot follow a ば-form.',
      ),
    ],
  },
  {
    title: 'Shall I do it for you?',
    pattern: '～てあげようか',
    meaning: 'Shall I do ～ for you? (an offer)',
    explanation:
      '～てあげる means doing something for someone else. As a question, ～てあげようか？ is a friendly offer: 黒板、消してあげようか？ = “Shall I erase the blackboard for you?” Use it with people you are close to — it can sound a little forward with strangers.',
    examples: [
      ['黒板を消してあげようか？', 'こくばんをけしてあげようか？', 'Kokuban o keshite ageyō ka?', 'Shall I erase the blackboard for you?'],
      ['重い荷物を持ってあげるよ。', 'おもいにもつをもってあげるよ。', 'Omoi nimotsu o motte ageru yo.', 'I’ll carry your heavy bag for you.'],
    ],
    drills: [
      gChoice(
        'Which sentence offers to do something for someone else?',
        '黒板、消してあげようか？',
        ['黒板、消してもらおうか？', '黒板、消してください。', '黒板を消すつもりはない。'],
        '～てあげようか？ = “Shall I do it for you?” ～てもらおうか is asking for a favor instead, ～てください is a request, and つもりはない = “I have no intention to.”',
      ),
    ],
  },
]);

const e3 = animeEpisode({
  id: E3,
  seriesId: 'an-n3',
  level: 'N3',
  number: 3,
  title: 'ループの終わらせ方',
  titleKana: 'ループのおわらせかた',
  titleEn: 'How to End the Loop',
  synopsis:
    'The eleventh 3:15. Kento has tried snacks, escape and early exits. When Nanami offers to erase the blackboard for him, he finally admits the truth — and discovers that what he had been avoiding all along was a math assignment.',
  sceneLabel: '教室・夕方 · Classroom at dusk',
  lines: e3Lines,
  vocab: e3Vocab,
  grammar: e3Grammar,
  questions: [
    listeningQ(
      E3, 1, e3Lines[2].audioId,
      [
        'That he has been repeating this Friday over and over.',
        'That he finished his math homework.',
        'That he wants to go to the bakery again.',
        'That he lost his pencil in the library.',
      ],
      'That he has been repeating this Friday over and over.',
      e3Lines[2].jp, e3Lines[2].en,
      'ずっとこの金曜日を繰り返してるんだ = “I’ve been repeating this Friday the whole time.”',
      { srsItemId: `${E3}-v1` },
    ),
    listeningQ(
      E3, 2, e3Lines[5].audioId,
      [
        'Finish the homework together in the library.',
        'Go home and do the homework on Sunday.',
        'Ask the teacher for more time.',
        'Erase the blackboard first and then go home.',
      ],
      'Finish the homework together in the library.',
      e3Lines[5].jp, e3Lines[5].en,
      '今日は一緒にやっちゃおうよ = “Let’s just get it done together today.” 図書室、まだ空いてるよ = “The library is still open.”',
      { srsItemId: `${E3}-v2` },
    ),
    translationQ(
      E3, 3, e3Lines[6].jp,
      [
        'Homework in the library... I see. I should have faced it instead of running away.',
        'Homework in the library... I see. I should have run away instead of facing it.',
        'Homework in the library... I see. I must face it instead of running away.',
        'Homework in the classroom... I see. I should have finished it instead of going to the library.',
      ],
      'Homework in the library... I see. I should have faced it instead of running away.',
      '～ばよかった = “should have”; 逃げずに = “without running away”; 向き合う = to face (a problem).',
      { srsItemId: `${E3}-v4` },
    ),
    fillQ(
      E3, 4,
      '逃げずに＿＿ばよかったんだ。',
      'I should have faced it instead of running away.',
      ['向き合え', '向き合い', '向き合う', '向き合って'],
      '向き合え',
      '～ば attaches to the ば-form (仮定形). For godan verbs that ends in -e: 向き合う → 向き合えば. 向き合い is the ます-stem and 向き合って is the て-form.',
      { srsItemId: `${E3}-g1` },
    ),
    orderQ(
      E3, 5,
      'Buying snacks, running away, even going home early — nothing worked.',
      ['お菓子を', '買うのも、', '逃げるのも、', '逆に', '早く帰るのも、', 'ダメだった'],
      ['よかった', 'みた'],
      '～のも…のも lists actions as topics: 買うのも、逃げるのも = “buying snacks, and running away, too.” 逆に = “conversely; on the contrary.”',
    ),
    shadowQ(
      E3, 6, e3Lines[8],
      'Shadow Kento’s relief. Let やっと stretch a little, then land 十六分になった with a satisfied drop.',
      'やっと = “finally”; 動いてる = “is moving”; ～になった = “it became ～.”',
    ),
    recallQ(
      E3, 7,
      'What makes Kento realize the loop has ended?',
      ['The clock moves forward to 3:16.', 'Nanami tells him it is Saturday.', 'He finishes eating all the melon bread.', 'Momo the cat walks into the classroom.'],
      'The clock moves forward to 3:16.',
      '「時計が動いてる。やっと三時、十六分になった。」 — the clock is finally moving past 3:15.',
      { context: '「あれ？ 時計が動いてる。」' },
    ),
  ],
});

export const N3_SERIES = animeSeries({
  id: 'an-n3',
  level: 'N3',
  order: 3,
  genre: 'Time-loop comedy',
  title: '三時十五分のループ',
  titleKana: 'さんじじゅうごふんのループ',
  titleEn: 'The 3:15 Loop',
  tagline: 'Every Friday at 3:15, the afternoon starts over.',
  synopsis:
    'An original time-loop comedy mini-series. Every afternoon at 3:15, Kento’s after-school hour begins again — homework untouched, class duty unfinished, Nanami still offering to help, and the bakery still full of melon bread. It takes ten Fridays to notice that the way out was never about escaping.',
  palette: 'loop',
  sceneLabel: '放課後の教室 · After-school classroom',
  audioRate: 138,
  characters: [
    { id: 'kento', name: '健斗', kana: 'けんと', role: 'Cram-school student, stuck at 3:15', color: '#3b6ea5' },
    { id: 'nanami', name: '七海', kana: 'ななみ', role: 'Classmate who helps too much', color: '#c8553d' },
    { id: 'kimura', name: '木村さん', kana: 'きむらさん', role: 'Bakery owner', color: '#6f8a3a' },
    { id: 'momo', name: 'モモ', kana: 'モモ', role: 'Brown cat of the shopping street', color: '#8a6a3a' },
  ],
  episodes: [e1, e2, e3],
});
