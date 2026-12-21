import { gChoice, gFill } from '../jlpt/helpers';
import { agrammar, alines, animeEpisode, animeSeries, avocab, fillQ, listeningQ, orderQ, recallQ, shadowQ, translationQ } from './helpers';

/* ------------------------------------------------------------------ */
/* N2 · 「霧の駅」 — suspense drama                                     */
/* 100% original story, characters and dialogue.                       */
/* ------------------------------------------------------------------ */

const E1 = 'an-n2-e1';
const e1Lines = alines(E1, [
  ['saeki', '[霧|きり]が[深|ふか]いな。[終電|しゅうでん]を[見送|みおく]ってから、もう[三十分|さんじっぷん]は[経|た]つというのに、この[駅|えき]には[人|ひと]の[気配|けはい]すらない。', 'The fog is thick. It’s already been thirty minutes since the last train left, yet there isn’t even a hint of anyone at this station.'],
  ['reiko', '[取材|しゅざい]ですか。[霧ヶ谷|きりがたに]の[廃線|はいせん]の[記事|きじ]を[書|か]くのは、あなたで[何人目|なんにんめ]でしょうね。', 'A reporter? You’d be how many people to write an article about the closure of the Kirigatani line, I wonder.'],
  ['saeki', '[宮下|みやした]さん、でしたか。[駅名標|えきめいひょう]の[脇|わき]の[貼|は]り[紙|がみ]に、そう[書|か]いてありましたね。[廃線|はいせん]まではまだ[半年|はんとし]あると[聞|き]きましたが。', 'Miyashita-san, was it? The notice beside the station sign said so. I heard the line won’t close for another six months.'],
  ['reiko', 'ええ。[会社|かいしゃ]は[半年後|はんとしご]の[廃止|はいし]を[発表|はっぴょう]しました。だからこそ、こんな[山奥|やまおく]の[無人駅|むじんえき]に[毎晩|まいばん][灯|あか]りが[灯|とも]るのはおかしいと、[皆|みな]さん[気|き]づくんです。', 'Yes. The company announced the closure in six months. That’s precisely why everyone notices that the lights in this remote unmanned station come on every night — it’s strange.'],
  ['saeki', '[灯|あか]りが[灯|とも]る？ ここは[無人駅|むじんえき]のはずでは？', 'Lights come on? This is supposed to be an unmanned station, isn’t it?'],
  ['reiko', 'ええ。[私|わたし]が[着任|ちゃくにん]した[春|はる]から、[夜|よる]の[八時|はちじ]を[過|す]ぎると、[誰|だれ]もいないホームに[古|ふる]い[列車|れっしゃ]が[現|あらわ]れるんです。そして、[夜明|よあ]けと[同時|どうじ]に[消|き]える。', 'Yes. Since I was posted here in the spring, once eight at night passes, an old train appears at the empty platform. And it disappears at dawn.'],
  ['saeki', '[幽霊|ゆうれい][列車|れっしゃ]、ですか。[雑誌|ざっし]の[記事|きじ]にするには、[少々|しょうしょう][出来|でき]すぎた[話|はなし]ですね。', 'A ghost train, then. For a magazine article, it’s a story that’s a little too neat, don’t you think?'],
  ['reiko', '[笑|わら]い[事|こと]ではありません。……[見|み]えますか。[霧|きり]の[向|む]こう、[線路|せんろ]の[先|さき]に、[薄|うす]い[明|あか]かりが。', 'It’s no laughing matter. ...Can you see it? Beyond the fog, down the tracks — a faint light.'],
  ['saeki', '……[確|たし]かに[見|み]える。あれは……[列車|れっしゃ]のヘッドライトだ。', '...I can see it, all right. That’s... a train’s headlight.'],
]);

const e1Vocab = avocab(E1, 'N2', [
  ['気配', 'けはい', 'kehai', 'sign; hint (of someone’s presence)', '人の気配すらない = “there isn’t even a hint of anyone.”'],
  ['廃線', 'はいせん', 'haisen', 'abandoned / closed railway line', '廃 = abolish, 線 = line. 廃線になる = the line is closed.'],
  ['無人駅', 'むじんえき', 'mujin’eki', 'unmanned station', '無人 (no people) + 駅 (station): a station with no staff.'],
  ['着任', 'ちゃくにん', 'chakunin', 'arrival at a new post; taking up a posting', '着任した春 = the spring when I was posted here.'],
  ['灯り', 'あかり', 'akari', 'light; lamp', '灯りが灯る = the lights come on. Note the different verbs 灯る (ともる, to be lit) and 灯ける (to light).'],
  ['出来すぎ', 'できすぎ', 'dekisugi', 'too good to be true; too neat', '出来すぎた話 = “a story that’s too convenient.” From 出来る + すぎる.'],
]);

const e1Grammar = agrammar(E1, 'N2', [
  {
    title: 'Precisely because ～',
    pattern: '～からこそ',
    meaning: 'precisely because ～; it is exactly because ～',
    explanation:
      '～からこそ puts strong emphasis on a reason: 発表したからこそ、気づく = “precisely because they announced it, people notice.” It often connects an action with a contrasting or especially meaningful result.',
    examples: [
      ['努力したからこそ、合格できた。', 'どりょくしたからこそ、ごうかくできた。', 'Doryoku shita kara koso, gōkaku dekita.', 'Precisely because I worked hard, I passed.'],
      ['あなたがいたからこそ、続けられた。', 'あなたがいたからこそ、つづけられた。', 'Anata ga ita kara koso, tsuzukerareta.', 'It was only because you were there that I could keep going.'],
    ],
    drills: [
      gFill(
        '会社が廃止を発表した＿＿、誰もが異変に気づいた。',
        'からこそ',
        ['ばかりか', 'ながらも', 'にしても'],
        'Precisely because the company announced the closure, everyone noticed something strange.',
        '～からこそ = “precisely because.” ばかりか = “not only,” ながらも = “although,” にしても = “even if.”',
      ),
    ],
  },
  {
    title: 'Too much ～',
    pattern: '～すぎる',
    meaning: 'too ～; to overdo ～',
    explanation:
      'Attach すぎる to a verb ます-stem or an adjective stem to say something is excessive: 出来すぎた話 = “a story that’s too neat,” 飲みすぎる = “drink too much,” 高すぎる = “too expensive.” When it describes a noun, the past form ～すぎた is common.',
    examples: [
      ['この問題は難しすぎる。', 'このもんだいはむずかしすぎる。', 'Kono mondai wa muzukashi-sugiru.', 'This problem is too difficult.'],
      ['昨夜は飲みすぎた。', 'さくやはのみすぎた。', 'Sakuya wa nomisugita.', 'I drank too much last night.'],
    ],
    drills: [
      gFill(
        'それは雑誌の記事にするには、少々出来＿＿話ですね。',
        'すぎた',
        ['がちな', 'っぽい', '気味な'],
        'For a magazine article, that’s a story that’s a little too neat, isn’t it?',
        '～すぎる = “too much”: 出来すぎた話 = a story that is too convenient / too good to be true.',
      ),
    ],
  },
]);

const e1 = animeEpisode({
  id: E1,
  seriesId: 'an-n2',
  level: 'N2',
  number: 1,
  title: '時刻表にない列車',
  titleKana: 'じこくひょうにないれっしゃ',
  titleEn: 'The Train That Isn’t on the Timetable',
  synopsis:
    'A magazine journalist steps off at Kirigatani, a mountain station due to close in six months. The attendant has a story for him: every night after eight, an old train pulls into the empty platform — and at dawn it is gone.',
  sceneLabel: '霧ヶ谷駅・夜のホーム · Kirigatani Station at night',
  lines: e1Lines,
  vocab: e1Vocab,
  grammar: e1Grammar,
  questions: [
    listeningQ(
      E1, 1, e1Lines[0].audioId,
      [
        'It has been thirty minutes since the last train left, yet there is no sign of anyone.',
        'The last train is late because of the thick fog.',
        'Many reporters are waiting for the last train.',
        'The station is crowded with people going to the mountains.',
      ],
      'It has been thirty minutes since the last train left, yet there is no sign of anyone.',
      e1Lines[0].jp, e1Lines[0].en,
      '終電を見送ってからもう三十分は経つ = “thirty minutes have already passed since the last train left”; 人の気配すらない = “there isn’t even a hint of anyone.”',
      { srsItemId: `${E1}-v1` },
    ),
    listeningQ(
      E1, 2, e1Lines[5].audioId,
      [
        'An old train appears at the empty platform and vanishes at dawn.',
        'The station lights go out and the doors are locked at eight.',
        'A man in a grey coat arrives on the last train.',
        'The station timetable is quietly replaced at night.',
      ],
      'An old train appears at the empty platform and vanishes at dawn.',
      e1Lines[5].jp, e1Lines[5].en,
      '夜の八時を過ぎると…古い列車が現れる = “once eight at night passes, an old train appears”; 夜明けと同時に消える = “disappears at the same time as dawn.”',
    ),
    translationQ(
      E1, 3, e1Lines[3].jp,
      [
        'Yes. The company announced the closure in six months. That’s precisely why everyone notices that the lights in this remote unmanned station come on every night — it’s strange.',
        'Yes. The company announced the closure in six months. That’s why everyone ignored the lights in this remote unmanned station — it’s not strange.',
        'Yes. The company announced the closure in six years. That’s precisely why everyone notices that the lights in this mountain station go out every night.',
        'Yes. The company cancelled the closure six months ago. That’s precisely why everyone notices the old train at this unmanned station every night.',
      ],
      'Yes. The company announced the closure in six months. That’s precisely why everyone notices that the lights in this remote unmanned station come on every night — it’s strange.',
      'だからこそ = “precisely because of that”; 毎晩灯りが灯る = “the lights come on every night”; おかしい = “strange.”',
      { srsItemId: `${E1}-g1` },
    ),
    fillQ(
      E1, 4,
      'それは雑誌の記事にするには、少々出来＿＿話ですね。',
      'For a magazine article, that’s a story that’s a little too neat, isn’t it?',
      ['すぎた', 'がちな', '気味な', 'っぽい'],
      'すぎた',
      'Verb stem + すぎる = “too much / excessively”: 出来すぎた = “too good to be true; too neat.” がち = “tends to,” 気味 = “a touch of,” っぽい = “-ish,” and none fits 出来 here.',
      { srsItemId: `${E1}-g2` },
    ),
    orderQ(
      E1, 5,
      'Since I was posted here in the spring, once eight at night passes, an old train appears at the empty platform.',
      ['着任した', '春から、', '夜の八時を', '過ぎると、', '誰もいない', 'ホームに', '古い列車が', '現れるんです'],
      ['消えるんです', '見えますか'],
      '着任した春から = “since the spring I was posted here”; 八時を過ぎると = “when eight o’clock passes”; 古い列車が現れるんです = “an old train appears.”',
    ),
    shadowQ(
      E1, 6, e1Lines[7],
      'Shadow Reiko’s quiet warning. Leave a real pause at ……見えますか, and let 薄い明かりが fade almost to a whisper.',
      '笑い事ではありません = “It’s no laughing matter.” 見えますか = “Can you see it?” 薄い明かり = “a faint light.”',
    ),
    recallQ(
      E1, 7,
      'Which detail does Reiko mention to show that the station is supposed to be unmanned?',
      [
        'The lights come on every night even though no one works there.',
        'The closure was announced six months ago.',
        'The station sign has a paper notice next to it.',
        'The last train left thirty minutes ago.',
      ],
      'The lights come on every night even though no one works there.',
      '「こんな山奥の無人駅に毎晩灯りが灯るのはおかしい」 — lights coming on at an unmanned station is what makes everyone suspicious.',
      { context: '「こんな山奥の無人駅に毎晩灯りが灯るのはおかしいと、皆さん気づくんです。」' },
    ),
  ],
});

const E2 = 'an-n2-e2';
const e2Lines = alines(E2, [
  ['reiko', '[昨夜|さくや]の[列車|れっしゃ]、[時刻表|じこくひょう]のどこにも[載|の]っていませんでした。それなのに、[駅|えき]の[事務室|じむしつ]には[古|ふる]い[運行|うんこう][記録|きろく]が[残|のこ]っているんです。', 'Last night’s train wasn’t listed anywhere on the timetable. And yet, old operation records remain in the station office.'],
  ['saeki', '[見|み]せていただけますか。……これは、[三十年|さんじゅうねん][前|まえ]の[日付|ひづけ]ですね。[事故|じこ]の[報告書|ほうこくしょ]まで[挟|はさ]まっている。', 'May I see them? ...These are dated thirty years ago. There’s even an accident report tucked inside.'],
  ['reiko', 'ええ。でも、[大事|だいじ]なページが[何枚|なんまい]か[破|やぶ]り[取|と]られていて、[誰|だれ]かが[記録|きろく]を[消|け]そうとした[形跡|けいせき]があります。[上|うえ]に[命|めい]じられてでもいなければ、[私|わたし]には[触|ふ]れられないと[思|おも]っていました。', 'Yes. But several important pages have been torn out, and there are signs that someone tried to erase the records. Unless ordered from above, I didn’t think I could touch them.'],
  ['saeki', '[上|うえ]というのは？', 'Above — you mean?'],
  ['reiko', '[本社|ほんしゃ]の[鉄道|てつどう][管理局|かんりきょく]です。……[高瀬|たかせ]という[男|おとこ]が、[先月|せんげつ]から[何度|なんど]もこの[駅|えき]に[来|き]ています。', 'The railway bureau at head office. ...A man named Takase has come to this station many times since last month.'],
  ['takase', '[宮下|みやした]さん、[余計|よけい]なことを[話|はな]すのはやめたほうがいい。[古|ふる]い[記録|きろく]など、[廃線|はいせん]になればすべて[処分|しょぶん]される[書類|しょるい]だ。', 'Miyashita-san, you’d better stop talking about unnecessary things. Old records are just paperwork that will all be disposed of once the line closes.'],
  ['saeki', '[初|はじ]めまして、[雑誌|ざっし][記者|きしゃ]の[佐伯|さえき]と[申|もう]します。[処分|しょぶん]される[前|まえ]に、[話|はなし]を[聞|き]かせていただけませんか。', 'Nice to meet you. I’m Saeki, a magazine reporter. Before these are disposed of, couldn’t you let me hear the story?'],
  ['takase', '[取材|しゅざい]はお[断|ことわ]りします。……ただし、[今夜|こんや]の[列車|れっしゃ]には[乗|の]らないほうがいい。それだけは[忠告|ちゅうこく]しておきます。', 'I must decline the interview. ...However, you’d better not board tonight’s train. That much I will advise you.'],
  ['reiko', '[高瀬|たかせ]さん、[待|ま]って！ ……[行|い]ってしまいましたね。[佐伯|さえき]さん、[今夜|こんや]、[本当|ほんとう]に[来|く]るつもりですか。', 'Takase-san, wait! ...He’s gone. Saeki-san, are you really planning to come tonight?'],
]);

const e2Vocab = avocab(E2, 'N2', [
  ['記録', 'きろく', 'kiroku', 'record', '運行記録 = operation records; 記録を消す = to erase the records.'],
  ['形跡', 'けいせき', 'keiseki', 'traces; signs (that something happened)', '形跡がある = there are signs / traces (that someone did something).'],
  ['破り取る', 'やぶりとる', 'yaburitoru', 'to tear off / tear out', '破り取られていて = “have been torn out” (passive).'],
  ['処分', 'しょぶん', 'shobun', 'disposal; getting rid of', '処分される書類 = documents that will be disposed of.'],
  ['忠告', 'ちゅうこく', 'chūkoku', 'advice; warning', '忠告しておきます = “I’ll warn you, just so you know.”'],
  ['余計', 'よけい', 'yokei', 'unnecessary; meddlesome', '余計なこと = unnecessary / meddlesome things.'],
]);

const e2Grammar = agrammar(E2, 'N2', [
  {
    title: 'Even if it means ～',
    pattern: '～てでも',
    meaning: 'even by doing ～; even if it means ～',
    explanation:
      'Verb て-form + でも means “even if it means doing X” — the speaker is willing to go to that length: 歩いてでも行きます = “I’ll go even if I have to walk.” In the episode, 命じられてでもいなければ = “unless I were ordered (even that far).”',
    examples: [
      ['借金してでも留学したい。', 'しゃっきんしてでもりゅうがくしたい。', 'Shakkin shite demo ryūgaku shitai.', 'I want to study abroad even if it means going into debt.'],
      ['歩いてでも行きます。', 'あるいてでもいきます。', 'Aruite demo ikimasu.', 'I’ll go even if I have to walk.'],
    ],
    drills: [
      gFill(
        '歩いて＿＿行きます。',
        'でも',
        ['しか', 'ばかり', 'ながら'],
        'I’ll go even if I have to walk.',
        '～てでも = “even if it means doing ～.” しか needs a negative verb, ばかり = “only,” and ながら = “while.”',
      ),
    ],
  },
  {
    title: 'You’d better not ～',
    pattern: '～たほうがいい / ～ないほうがいい',
    meaning: 'had better ～ / had better not ～',
    explanation:
      'For advice, use the past form + ほうがいい to recommend doing something (早く寝たほうがいい = “You’d better go to bed early”), and the ない-form + ほうがいい to recommend against it (乗らないほうがいい = “You’d better not board”). It is a direct, practical warning.',
    examples: [
      ['早く寝たほうがいいですよ。', 'はやくねたほうがいいですよ。', 'Hayaku neta hō ga ii desu yo.', 'You’d better go to bed early.'],
      ['嘘はつかないほうがいい。', 'うそはつかないほうがいい。', 'Uso wa tsukanai hō ga ii.', 'You’d better not lie.'],
    ],
    drills: [
      gChoice(
        'Which sentence gives advice NOT to board the train tonight?',
        '今夜の列車には乗らないほうがいい。',
        [
          '今夜の列車には乗らなければならない。',
          '今夜の列車には乗ってもかまわない。',
          '今夜の列車には乗るつもりはない。',
        ],
        '～ないほうがいい = “had better not.” 乗らなければならない = “must board,” 乗ってもかまわない = “may board,” and 乗るつもりはない = “I don’t intend to board.”',
      ),
    ],
  },
]);

const e2 = animeEpisode({
  id: E2,
  seriesId: 'an-n2',
  level: 'N2',
  number: 2,
  title: '消された記録',
  titleKana: 'けされたきろく',
  titleEn: 'The Erased Records',
  synopsis:
    'In the station office, Reiko shows Saeki old operating records dated thirty years back — torn pages and an accident report. Then the man from the railway bureau walks in and warns them both: stop asking questions, and do not board tonight’s train.',
  sceneLabel: '霧ヶ谷駅・事務室 · Station office',
  lines: e2Lines,
  vocab: e2Vocab,
  grammar: e2Grammar,
  questions: [
    listeningQ(
      E2, 1, e2Lines[1].audioId,
      [
        'An accident report dated thirty years ago.',
        'A current timetable with a hidden night train.',
        'A letter addressed to Reiko from head office.',
        'A photograph of Takase from last month.',
      ],
      'An accident report dated thirty years ago.',
      e2Lines[1].jp, e2Lines[1].en,
      '三十年前の日付 = “dated thirty years ago”; 事故の報告書 = “an accident report”; 挟まっている = “is tucked inside.”',
    ),
    listeningQ(
      E2, 2, e2Lines[7].audioId,
      [
        'Not to board tonight’s train.',
        'Not to publish the magazine article.',
        'Not to speak to the station staff.',
        'Not to enter the station office.',
      ],
      'Not to board tonight’s train.',
      e2Lines[7].jp, e2Lines[7].en,
      '今夜の列車には乗らないほうがいい = “You’d better not board tonight’s train.” 忠告しておきます = “I’ll warn you.”',
      { srsItemId: `${E2}-g2` },
    ),
    translationQ(
      E2, 3, e2Lines[2].jp,
      [
        'But several important pages have been torn out, and there are signs that someone tried to erase the records.',
        'But several important pages have been torn out, and there are signs that someone tried to rewrite the records.',
        'But most of the important pages are missing, and someone has already erased all of the records.',
        'But a few pages were torn out by accident, and there are signs that someone tried to read the records.',
      ],
      'But several important pages have been torn out, and there are signs that someone tried to erase the records.',
      '破り取られていて = “have been torn out” (passive); 消そうとした形跡 = “signs that someone tried to erase”; ～ようとする = “try to.”',
    ),
    fillQ(
      E2, 4,
      '大事なページが何枚か破り取られていて、誰かが記録を消＿＿とした形跡があります。',
      'Several important pages have been torn out, and there are signs that someone tried to erase the records.',
      ['そう', 'よう', 'たい', 'たが'],
      'よう',
      'Volitional form + とする = “try to / be about to”: 消そうとした = “tried to erase.” 消したい would be “want to erase,” and 消したが / 消そうたい do not fit.',
    ),
    orderQ(
      E2, 5,
      'Old records are just paperwork that will all be disposed of once the line closes.',
      ['古い記録など、', '廃線に', 'なれば', 'すべて', '処分される', '書類だ'],
      ['処分する', '残る'],
      '古い記録など = “old records and the like”; 廃線になれば = “once it becomes a closed line”; 処分される書類だ = “paperwork that will be disposed of.”',
    ),
    shadowQ(
      E2, 6, e2Lines[5],
      'Shadow Takase’s cold warning. Keep 余計なことを話すのは flat and even, then let the sentence drop decisively on 書類だ.',
      '余計なこと = “unnecessary things”; ～たほうがいい = advice; 処分される = passive: “will be disposed of.”',
      { srsItemId: `${E2}-v6` },
    ),
    recallQ(
      E2, 7,
      'Who is Takase?',
      [
        'A man from the railway bureau at head office, visiting the station since last month.',
        'The station’s new attendant from the spring.',
        'A photographer from the magazine Saeki writes for.',
        'An old driver of the night train.',
      ],
      'A man from the railway bureau at head office, visiting the station since last month.',
      'Reiko explains 「本社の鉄道管理局です。……高瀬という男が、先月から何度もこの駅に来ています。」',
      { context: '「高瀬という男が、先月から何度もこの駅に来ています。」' },
    ),
  ],
});

const E3 = 'an-n2-e3';
const e3Lines = alines(E3, [
  ['saeki', '[午前|ごぜん][二時|にじ]。やはり[来|き]ましたよ、[宮下|みやした]さん。[霧|きり]の[中|なか]を、[音|おと]も[立|た]てずに[近|ちか]づいてくる。', '2 a.m. So it did come, Miyashita-san. It’s approaching through the fog without making a sound.'],
  ['reiko', '[三十年|さんじゅうねん][前|まえ]、この[駅|えき]の[近|ちか]くで[貨物|かもつ][列車|れっしゃ]が[脱線|だっせん]したんです。[負傷者|ふしょうしゃ]は[一人|ひとり]だけだったと[記録|きろく]にはありますが、[地元|じもと]の[人々|ひとびと]はもっと[大勢|おおぜい]が[巻|ま]き[込|こ]まれたと[噂|うわさ]しています。', 'Thirty years ago, a freight train derailed near this station. The records say there was only one injured person, but the locals rumor that far more people were involved.'],
  ['saeki', 'その[事故|じこ]の[責任|せきにん]を[隠|かく]すために、[記録|きろく]が[破|やぶ]られ、[列車|れっしゃ]は[存在|そんざい]しなかったことにされた……そういうことですか。', 'To hide responsibility for that accident, the records were torn up, and the train was made never to have existed... is that what this means?'],
  ['reiko', 'おそらくは。[私|わたし]にも[確信|かくしん]があるわけではありません。ただ、[毎晩|まいばん]この[列車|れっしゃ]を[見|み]るたびに、[誰|だれ]かが[真実|しんじつ]を[伝|つた]えたがっているように[思|おも]えてならないんです。', 'Probably. It’s not as though I’m certain either. But every night I see this train, I can’t help feeling that someone wants the truth to be told.'],
  ['takase', 'そこまで[分|わ]かっているなら、[話|はなし]は[早|はや]い。[確|たし]かに、[当時|とうじ]の[上層部|じょうそうぶ]は[事故|じこ]を[隠|かく]した。[私|わたし]はその[後始末|あとしまつ]を[任|まか]された[一人|ひとり]です。', 'If you understand that much, this won’t take long. It’s true that the higher-ups at the time covered up the accident. I was one of those put in charge of cleaning up afterward.'],
  ['saeki', 'では、なぜ[今|いま]になって[記録|きろく]を[処分|しょぶん]しようと？', 'Then why try to dispose of the records now, after all this time?'],
  ['takase', '[来年|らいねん]、[廃線|はいせん]の[記念|きねん]に[沿線|えんせん]の[歴史|れきし]をまとめた[冊子|さっし]を[作|つく]る[計画|けいかく]がある。[事故|じこ]の[記述|きじゅつ]が[載|の]れば、[会社|かいしゃ]の[信用|しんよう]は[失墜|しっつい]する。だから、[私|わたし]が[始末|しまつ]をつけようとしていた。', 'Next year, there’s a plan to publish a booklet on the line’s history for the closure. If an account of the accident were included, the company’s credibility would fall. So I was going to take care of it.'],
  ['reiko', '[高瀬|たかせ]さん、[私|わたし]、[明日|あした]の[朝|あさ]、[本社|ほんしゃ]にこの[記録|きろく]を[持|も]っていきます。[隠|かく]し[続|つづ]けることは、もうできないはずです。', 'Takase-san, tomorrow morning I’m taking these records to head office. Continuing to hide them should no longer be possible.'],
  ['saeki', '[宮下|みやした]さん、[僕|ぼく]も[同行|どうこう]させてください。[読者|どくしゃ]に[伝|つた]えるのは、[記者|きしゃ]の[仕事|しごと]ですから。[霧|きり]の[向|む]こうが、[少|すこ]し[明|あか]るくなってきましたね。', 'Miyashita-san, let me come with you too. Telling the readers is a reporter’s job. The other side of the fog is getting a little brighter, isn’t it.'],
]);

const e3Vocab = avocab(E3, 'N2', [
  ['脱線', 'だっせん', 'dassen', 'derailment', '貨物列車が脱線した = a freight train derailed.'],
  ['負傷者', 'ふしょうしゃ', 'fushōsha', 'injured person', '負傷者一人 = one injured person. 負傷 = injury, 者 = person.'],
  ['上層部', 'じょうそうぶ', 'jōsōbu', 'top management; higher-ups', '当時の上層部 = the higher-ups at the time.'],
  ['後始末', 'あとしまつ', 'atoshimatsu', 'cleaning up; settling matters afterward', '後始末を任された = was put in charge of the clean-up.'],
  ['失墜', 'しっつい', 'shittsui', 'loss; fall (of credibility)', '信用が失墜する = credibility falls / is lost.'],
  ['確信', 'かくしん', 'kakushin', 'conviction; certainty', '確信がある = to be certain. 確信があるわけではない = “it’s not that I’m certain.”'],
]);

const e3Grammar = agrammar(E3, 'N2', [
  {
    title: 'Can’t help but ～',
    pattern: '～てならない',
    meaning: 'can’t help feeling ～; unbearably ～',
    explanation:
      'Verb て-form or adjective + ならない expresses a feeling you cannot suppress: 思えてならない = “I can’t help thinking.” It is stronger and more literary than ～てしょうがない, and is used with emotions, worries and impressions.',
    examples: [
      ['故郷が恋しくてならない。', 'こきょうがこいしくてならない。', 'Kokyō ga koishikute naranai.', 'I can’t help missing my hometown.'],
      ['そのことが気になってならない。', 'そのことがきになってならない。', 'Sono koto ga ki ni natte naranai.', 'I can’t stop worrying about that.'],
    ],
    drills: [
      gFill(
        '誰かが真実を伝えたがっているように思えて＿＿。',
        'ならない',
        ['いけない', 'おく', 'みる'],
        'I can’t help feeling that someone wants the truth to be told.',
        '～てならない = “can’t help but feel….” ～ておく = do in advance and ～てみる = try doing; ～てはいけない = must not.',
      ),
    ],
  },
  {
    title: 'It’s not that ～',
    pattern: '～わけではない',
    meaning: 'it’s not that ～; it doesn’t mean that ～',
    explanation:
      '～わけではない partially denies what someone might assume: 確信があるわけではありません = “It’s not that I’m certain.” Watch out for the double negative: ないわけではない = “it’s not that there is no…” (there is some).',
    examples: [
      ['肉が嫌いなわけではない。', 'にくがきらいなわけではない。', 'Niku ga kirai na wake dewa nai.', 'It’s not that I dislike meat.'],
      ['誰でも簡単にできるわけではない。', 'だれでもかんたんにできるわけではない。', 'Daredemo kantan ni dekiru wake dewa nai.', 'It’s not that anyone can do it easily.'],
    ],
    drills: [
      gChoice(
        'Which sentence means “It’s not that I’m certain”?',
        '私にも確信があるわけではありません。',
        [
          '私にも確信があるに違いありません。',
          '私にも確信がないわけではありません。',
          '私にも確信があるはずがありません。',
        ],
        '～わけではない = “it is not that….” に違いない = “must be,” ないわけではない = “it’s not that there is no…” (there is some), and はずがない = “there can be no….”',
      ),
    ],
  },
]);

const e3 = animeEpisode({
  id: E3,
  seriesId: 'an-n2',
  level: 'N2',
  number: 3,
  title: '夜明けの線路',
  titleKana: 'よあけのせんろ',
  titleEn: 'The Tracks at Dawn',
  synopsis:
    'At two in the morning the train returns, and the truth of the derailment comes with it: a covered-up accident, a torn report, and a history booklet that would have buried it for good. By dawn, Reiko has decided what to do — and Saeki has decided to go with her.',
  sceneLabel: '霧ヶ谷駅・夜明け前 · Kirigatani Station before dawn',
  lines: e3Lines,
  vocab: e3Vocab,
  grammar: e3Grammar,
  questions: [
    listeningQ(
      E3, 1, e3Lines[1].audioId,
      [
        'How many people were involved in the derailment.',
        'When the freight train derailed.',
        'Whether the station ever had a stationmaster.',
        'Where Takase was assigned thirty years ago.',
      ],
      'How many people were involved in the derailment.',
      e3Lines[1].jp, e3Lines[1].en,
      'The records say 負傷者は一人だけ, but the locals whisper もっと大勢が巻き込まれた — they disagree about how many people were involved.',
      { srsItemId: `${E3}-v2` },
    ),
    listeningQ(
      E3, 2, e3Lines[6].audioId,
      [
        'Because a history booklet planned for next year could damage the company’s credibility.',
        'Because the station is closing next month.',
        'Because Reiko asked him to clean the office.',
        'Because the accident report was torn by a local resident.',
      ],
      'Because a history booklet planned for next year could damage the company’s credibility.',
      e3Lines[6].jp, e3Lines[6].en,
      '来年、廃線の記念に…冊子を作る計画がある = “next year, there’s a plan to make a booklet for the closure”; 信用は失墜する = “credibility will fall.”',
      { srsItemId: `${E3}-v5` },
    ),
    translationQ(
      E3, 3, e3Lines[3].jp,
      [
        'Probably. It’s not as though I’m certain either. But every night I see this train, I can’t help feeling that someone wants the truth to be told.',
        'Probably. I’m almost certain about it. Every night I see this train, and I feel someone is trying to tell me the truth.',
        'Perhaps not. I have no certainty at all. But every night this train passes, I keep thinking someone should stop telling the truth.',
        'Probably. It’s not as though I’m certain either. But every night I see this train, I can’t help feeling that someone wants to hide the truth.',
      ],
      'Probably. It’s not as though I’m certain either. But every night I see this train, I can’t help feeling that someone wants the truth to be told.',
      '確信があるわけではない = “it’s not that I’m certain”; 毎晩この列車を見るたびに = “every time I see this train each night”; 思えてならない = “can’t help thinking.”',
      { srsItemId: `${E3}-g2` },
    ),
    fillQ(
      E3, 4,
      '私にも確信がある＿＿ではありません。',
      'It’s not that I’m certain either.',
      ['わけ', 'はず', 'つもり', 'そう'],
      'わけ',
      '～わけではない = “it’s not that…”: あるわけではありません = “it’s not that there is.” はずではありません would mean “it’s not supposed to be,” つもりではありません = “I don’t intend to,” and そうではありません = “it isn’t so.”',
      { srsItemId: `${E3}-g2` },
    ),
    orderQ(
      E3, 5,
      'Continuing to hide them should no longer be possible.',
      ['隠し続ける', 'ことは、', 'もう', 'できない', 'はずです'],
      ['できる', 'いました'],
      '隠し続けることは = “continuing to hide them”; できないはずです = “should be impossible.” はず = expectation based on reasoning.',
      { srsItemId: `${E3}-v6` },
    ),
    shadowQ(
      E3, 6, e3Lines[8],
      'Shadow Saeki’s calm resolve. Keep 僕も同行させてください polite but firm, then brighten slightly on 霧の向こうが、少し明るくなってきましたね.',
      '同行させてください = “please let me come along” (causative + ください). 明るくなってきました = “has been getting brighter.”',
    ),
    recallQ(
      E3, 7,
      'What does Reiko plan to do the next morning?',
      [
        'Take the records to head office.',
        'Leave the station with Saeki and never return.',
        'Confront the locals about the rumors.',
        'Publish the story in the magazine herself.',
      ],
      'Take the records to head office.',
      '「私、明日の朝、本社にこの記録を持っていきます」 — she will take the records to head office the next morning.',
      { context: '「私、明日の朝、本社にこの記録を持っていきます。」' },
    ),
  ],
});

export const N2_SERIES = animeSeries({
  id: 'an-n2',
  level: 'N2',
  order: 4,
  genre: 'Suspense drama',
  title: '霧の駅',
  titleKana: 'きりのえき',
  titleEn: 'The Station in the Fog',
  tagline: 'A station that isn’t in the timetable. A train that shouldn’t exist.',
  synopsis:
    'An original suspense mini-series. A magazine reporter gets off at Kirigatani, a mountain station that is six months from closing, and hears about the old train that arrives every night at eight and leaves at dawn. The closer he looks, the more the fog seems to hide a thirty-year-old derailment that somebody is still trying to bury.',
  palette: 'fog',
  sceneLabel: '霧ヶ谷駅 · Kirigatani Station',
  audioRate: 145,
  characters: [
    { id: 'saeki', name: '佐伯', kana: 'さえき', role: 'Freelance magazine journalist', color: '#3b5b7a' },
    { id: 'reiko', name: '宮下', kana: 'みやした', role: 'Station attendant', color: '#8a4f6a' },
    { id: 'takase', name: '高瀬', kana: 'たかせ', role: 'Railway bureau, head office', color: '#5a5a5a' },
  ],
  episodes: [e1, e2, e3],
});
