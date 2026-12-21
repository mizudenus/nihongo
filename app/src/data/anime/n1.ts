import { gChoice, gFill } from '../jlpt/helpers';
import { agrammar, alines, animeEpisode, animeSeries, avocab, fillQ, listeningQ, orderQ, recallQ, shadowQ, translationQ } from './helpers';

/* ------------------------------------------------------------------ */
/* N1 · 「紙の月」 — literary / psychological drama                     */
/* 100% original story, characters and dialogue.                       */
/* ------------------------------------------------------------------ */

const E1 = 'an-n1-e1';
const e1Lines = alines(E1, [
  ['shizu', '[海|うみ]の[音|おと]が[聞|き]こえなくなった[午後|ごご]、[部屋|へや]の[白|しろ]さだけがやけに[目|め]に[染|し]みる。[翻訳|ほんやく]の[締|し]め[切|き]りが[迫|せま]っているというのに、[私|わたし]の[指|ゆび]は[一行|いっこう]も[先|さき]へ[進|すす]まない。', 'On an afternoon when the sound of the sea had faded, only the whiteness of the room stung my eyes. Even though my translation deadline was closing in, my fingers would not advance a single line.'],
  ['minato', '[失礼|しつれい]します。[菱田|ひしだ][先生|せんせい]のお[部屋|へや]はこちらでしょうか。[私|わたし]は[湊|みなと]と[申|もう]します。[先生|せんせい]の[訳|やく]された[小説|しょうせつ]の[読者|どくしゃ]です。', 'Excuse me. Is this Professor Hishida’s room? My name is Minato. I’m a reader of the novel you translated.'],
  ['shizu', '[読者|どくしゃ]、ですか。[療養所|りょうようじょ]に[読者|どくしゃ]が[訪|おとず]ねてくるとは[思|おも]いませんでした。それで、[何|なん]のご[用|よう]でしょう。', 'A reader, you say. I never expected a reader to visit me at a sanatorium. So, what brings you here?'],
  ['minato', 'この[原稿|げんこう]の[一|いち]ページを、お[返|かえ]しに[来|き]ました。[先生|せんせい]が[訳|やく]しかけたまま、[途中|とちゅう]で[放置|ほうち]された[章|しょう]です。', 'I came to return this page of the manuscript. It’s the chapter you began translating and then abandoned halfway.'],
  ['shizu', '……[私|わたし]はそんな[原稿|げんこう]を[預|あず]かった[覚|おぼ]えはありません。そもそも、[私|わたし]は[今|いま]、[新|あたら]しい[仕事|しごと]など[引|ひ]き[受|う]けられる[状態|じょうたい]ではないのです。', '...I have no memory of receiving such a manuscript. To begin with, I am in no state to take on any new work right now.'],
  ['minato', 'ご[存|ぞん]じないのも[無理|むり]はありません。[先生|せんせい]が[訳|やく]そうとしていたのは、[実在|じつざい]しない[作家|さっか]の、[存在|そんざい]しない[小説|しょうせつ]ですから。', 'It’s no wonder you don’t remember. What you were trying to translate was a novel that doesn’t exist, by an author who never existed.'],
  ['shizu', '[随分|ずいぶん]と[詩的|してき]な[物言|ものい]いですね。その[小説|しょうせつ]の[主人公|しゅじんこう]は、[何|なん]と[名乗|なの]るのですか。', 'That’s quite a poetic way of putting it. What does the protagonist of that novel call himself?'],
  ['minato', '[湊|みなと]と[申|もう]します。[先生|せんせい]が[最後|さいご]の[章|しょう]を[書|か]き[上|あ]げてくださるのを、ずっと[待|ま]っているんです。', 'He calls himself Minato. He has been waiting all this time for you to finish writing the final chapter.'],
  ['shizu', '[冗談|じょうだん]にしては[手|て]が[込|こ]みすぎていますね。……そのページ、[見|み]せていただけますか。', 'For a joke, this is far too elaborate. ...May I see that page?'],
]);

const e1Vocab = avocab(E1, 'N1', [
  ['締め切り', 'しめきり', 'shimekiri', 'deadline', '締め切りが迫る = the deadline is closing in.'],
  ['療養所', 'りょうようじょ', 'ryōyōjo', 'sanatorium; convalescent home', '療養 = recuperation; a quiet place to rest and recover.'],
  ['原稿', 'げんこう', 'genkō', 'manuscript', '原稿の一ページ = one page of the manuscript.'],
  ['放置', 'ほうち', 'hōchi', 'leaving as is; abandonment', '放置される = to be left (abandoned) as is.'],
  ['実在', 'じつざい', 'jitsuzai', 'actual existence', '実在しない作家 = an author who never existed.'],
  ['書き上げる', 'かきあげる', 'kakiageru', 'to finish writing; to complete (a piece)', '書き上げてくださる = (you) finish writing it (for me).'],
]);

const e1Grammar = agrammar(E1, 'N1', [
  {
    title: 'For ～ (and yet)',
    pattern: '～にしては',
    meaning: 'for ～; considering ～ (and yet)',
    explanation:
      '～にしては measures something against a standard or expectation: 冗談にしては手が込みすぎている = “for a joke, this is too elaborate.” The result is usually contrary to what the label would suggest.',
    examples: [
      ['初めてにしては上手だ。', 'はじめてにしてはじょうずだ。', 'Hajimete ni shite wa jōzu da.', 'It’s good for a first attempt.'],
      ['彼は大学生にしては落ち着いている。', 'かれはだいがくせいにしてはおちついている。', 'Kare wa daigakusei ni shite wa ochitsuite iru.', 'He’s composed for a university student.'],
    ],
    drills: [
      gFill(
        '冗談＿＿、手が込みすぎていますね。',
        'にしては',
        ['にとっては', 'によっては', 'に関しては'],
        'For a joke, this is far too elaborate, isn’t it?',
        '～にしては = “for / considering…”: it sets a standard and then goes against it. にとっては = “for (a person),” によっては = “depending on,” に関しては = “regarding.”',
      ),
    ],
  },
  {
    title: 'Leaving it as ～',
    pattern: '～まま',
    meaning: 'leaving ～ as it is; in the state of ～',
    explanation:
      'Verb た/ない form or noun + の + まま describes a state that continues unchanged: 訳しかけたまま放置された = “left abandoned with the translation half-started.” The まま clause sets the background state for the main clause.',
    examples: [
      ['電気をつけたまま眠ってしまった。', 'でんきをつけたままねむってしまった。', 'Denki o tsuketa mama nemutte shimatta.', 'I fell asleep with the lights on.'],
      ['言われるままにサインした。', 'いわれるままにサインした。', 'Iwareru mama ni sain shita.', 'I signed just as I was told.'],
    ],
    drills: [
      gChoice(
        'Which sentence means “left abandoned with the translation half-started”?',
        '訳しかけたまま放置された。',
        ['訳しかけている間に放置された。', '訳しかけたおかげで放置された。', '訳しかけながら放置された。'],
        '訳しかけたまま = “with the translation left half-started.” 間に = “while,” おかげで = “thanks to,” and ながら needs a second action by the same subject.',
      ),
    ],
  },
]);

const e1 = animeEpisode({
  id: E1,
  seriesId: 'an-n1',
  level: 'N1',
  number: 1,
  title: '白い部屋',
  titleKana: 'しろいへや',
  titleEn: 'The White Room',
  synopsis:
    'In a quiet seaside sanatorium, a translator watches the fog swallow the afternoon. A soft-spoken visitor arrives with a page of a manuscript she has no memory of writing — a page from a novel by an author who never existed.',
  sceneLabel: '白渚荘・療養所の一室 · A room at Shirozu-sō sanatorium',
  lines: e1Lines,
  vocab: e1Vocab,
  grammar: e1Grammar,
  questions: [
    listeningQ(
      E1, 1, e1Lines[0].audioId,
      [
        'She cannot make progress on a translation despite a looming deadline.',
        'She has finished translating the novel and is resting by the sea.',
        'She is waiting for a reader to bring her a new manuscript.',
        'She has decided never to translate fiction again.',
      ],
      'She cannot make progress on a translation despite a looming deadline.',
      e1Lines[0].jp, e1Lines[0].en,
      '締め切りが迫っている = “the deadline is closing in”; 一行も先へ進まない = “not advancing even a single line.”',
      { srsItemId: `${E1}-v1` },
    ),
    listeningQ(
      E1, 2, e1Lines[7].audioId,
      [
        'He calls himself Minato and has been waiting for Shizu to finish the final chapter.',
        'He is a translator who abandoned his own novel.',
        'He is the author of a novel that Shizu once published.',
        'He is a reader who wants Shizu to translate a different book.',
      ],
      'He calls himself Minato and has been waiting for Shizu to finish the final chapter.',
      e1Lines[7].jp, e1Lines[7].en,
      '「先生が最後の章を書き上げてくださるのを、ずっと待っているんです」 — he has been waiting for her to finish the final chapter.',
    ),
    translationQ(
      E1, 3, e1Lines[5].jp,
      [
        'It’s no wonder you don’t remember. What you were trying to translate was a novel that doesn’t exist, by an author who never existed.',
        'It’s no wonder you don’t remember. What you were trying to translate was a novel by an author who stopped writing long ago.',
        'It’s a shame you don’t remember. What you were trying to translate was a story about a writer who never existed.',
        'It’s no wonder you don’t remember. What you were about to read was a novel that exists only in this sanatorium.',
      ],
      'It’s no wonder you don’t remember. What you were trying to translate was a novel that doesn’t exist, by an author who never existed.',
      'ご存じない = “don’t know” (polite); 無理はありません = “no wonder”; 実在しない作家 = “an author who never existed.”',
      { srsItemId: `${E1}-v5` },
    ),
    fillQ(
      E1, 4,
      '……私はそんな原稿を預かった覚えはありません。＿＿、私は今、新しい仕事など引き受けられる状態ではないのです。',
      '...I have no memory of receiving such a manuscript. To begin with, I am in no state to take on any new work right now.',
      ['そもそも', 'たとえ', 'まるで', 'いっそ'],
      'そもそも',
      'そもそも = “to begin with; in the first place.” たとえ needs a ～ても clause, まるで = “as if / entirely,” and いっそ = “rather.”',
      { srsItemId: `${E1}-v3` },
    ),
    orderQ(
      E1, 5,
      'What you were trying to translate was a novel that doesn’t exist, by an author who never existed.',
      ['先生が', '訳そうと', 'していたのは、', '実在しない', '作家の、', '存在しない', '小説です'],
      ['訳し終えた', '実在した'],
      '先生が訳そうとしていたのは = “what you were trying to translate was”; 実在しない作家の、存在しない小説 = “a novel by an author who never existed.”',
    ),
    shadowQ(
      E1, 6, e1Lines[3],
      'Shadow Minato’s gentle, formal delivery. Pause slightly after 一ページを, and keep 訳しかけたまま light and flowing.',
      'お返しに来ました = “I came to return (it).” 訳しかけたまま = “with the translation left half-started”; ～かける = “half-done.”',
      { srsItemId: `${E1}-v4` },
    ),
    recallQ(
      E1, 7,
      'What does Shizu ask to see at the end of the scene?',
      ['The page Minato brought.', 'Minato’s identification.', 'The novel by the nonexistent author.', 'Her own translation contract.'],
      'The page Minato brought.',
      '「……そのページ、見せていただけますか」 — she asks to see the page.',
      { context: '「そのページ、見せていただけますか。」' },
    ),
  ],
});

const E2 = 'an-n1-e2';
const e2Lines = alines(E2, [
  ['minato', '[先生|せんせい]は、[妹|いもうと]さんの[澪|みお]さんに[手紙|てがみ]を[書|か]かれるそうですね。この[療養所|りょうようじょ]の[机|つくえ]には、[宛名|あてな]のない[封筒|ふうとう]が[何通|なんつう]も[残|のこ]っていると[聞|き]きました。', 'I hear you write letters to your younger sister Mio. I was told that many envelopes with no address are left in the desk of this sanatorium.'],
  ['shizu', '[妹|いもうと]は[十年前|じゅうねんまえ]に[亡|な]くなりました。[宛名|あてな]のない[手紙|てがみ]など[書|か]いても[届|とど]くはずがない。それでも[書|か]かずにはいられないのが、[残|のこ]された[者|もの]の[性|さが]なのでしょう。', 'My sister died ten years ago. A letter with no address could never reach her. Even so, not being able to stop writing — that is simply how those left behind are.'],
  ['minato', '[澪|みお]さんは、[先生|せんせい]の[訳|やく]す[小説|しょうせつ]の[登場人物|とうじょうじんぶつ]と[同|おな]じ[名前|なまえ]ですね。ふと[思|おも]ったのですが、[先生|せんせい]は[誰|だれ]のために[訳|やく]しているのですか。', 'Mio is the same name as a character in the novels you translate. It occurred to me — for whom are you translating?'],
  ['shizu', '[若|わか]い[頃|ころ]は、[言葉|ことば]を[越|こ]えれば[誰|だれ]かに[届|とど]くと[信|しん]じていました。[今|いま]はどうでしょう。[訳|やく]せば[訳|やく]すほど、[原文|げんぶん]から[遠|とお]ざかっていくような[心地|ここち]がしてなりません。', 'When I was young, I believed that if I crossed languages, my words would reach someone. Now? The more I translate, the more I cannot help feeling that I am moving farther from the original.'],
  ['minato', '[翻訳|ほんやく]は[裏切|うらぎ]りだと[言|い]う[人|ひと]もいます。しかし[私|わたし]は、[裏切|うらぎ]りを[承知|しょうち]のうえで[寄|よ]り[添|そ]おうとする[営|いとな]みこそが[翻訳|ほんやく]だと[思|おも]います。', 'Some say translation is betrayal. But I believe translation is precisely the endeavor to draw close, knowing full well that it is a betrayal.'],
  ['shizu', '[随分|ずいぶん][優|やさ]しい[定義|ていぎ]ですね。あなたは[何|なに]を[読|よ]んできたのですか。', 'That’s a very gentle definition. What have you been reading?'],
  ['minato', '[先生|せんせい]の[訳文|やくぶん]です。そして、[先生|せんせい]が[訳|やく]しそこねた[小説|しょうせつ]の、[残|のこ]りのページです。[水|みず]に[書|か]いた[文字|もじ]のように、[読|よ]むそばから[消|き]えていく[文章|ぶんしょう]ですが。', 'Your translations. And the remaining pages of the novel you failed to finish translating. Though it is a text that vanishes as soon as one reads it, like letters written on water.'],
  ['shizu', '[水|みず]に[書|か]いた[手紙|てがみ]……。[昔|むかし]、[妹|いもうと]が[雨|あめ]の[日|ひ]に[庭|にわ]の[水|みず]たまりへ[指|ゆび]で[字|じ]を[書|か]いていたのを[思|おも]い[出|だ]しました。[すぐ|すぐ]に[流|なが]れてしまうのに、[何度|なんど]も[書|か]いていたっけ。', 'A letter written on water... I remember my sister writing with her finger in a puddle in the garden on rainy days. It would wash away at once, and yet she would write it again and again.'],
  ['minato', '[消|き]えるからこそ、[書|か]くのでしょう。[先生|せんせい]の[最後|さいご]の[章|しょう]も、きっと[誰|だれ]かに[届|とど]いていますよ。', 'It’s precisely because it vanishes that one writes it, isn’t it? Your final chapter, too, surely reaches someone.'],
]);

const e2Vocab = avocab(E2, 'N1', [
  ['宛名', 'あてな', 'atena', 'addressee; name and address', '宛名のない封筒 = an envelope with no addressee.'],
  ['原文', 'げんぶん', 'genbun', 'original text', '訳せば訳すほど原文から遠ざかる = the more you translate, the farther from the original.'],
  ['翻訳', 'ほんやく', 'hon’yaku', 'translation', '翻訳は裏切りだ = “translation is betrayal.”'],
  ['裏切り', 'うらぎり', 'uragiri', 'betrayal', '裏切りを承知のうえで = knowing full well that it is a betrayal.'],
  ['承知', 'しょうち', 'shōchi', 'knowing; acceptance', '承知のうえで = in the full knowledge (that…).'],
  ['心地', 'ここち', 'kokochi', 'feeling; sensation', '～な心地がする = to feel as if ～.'],
]);

const e2Grammar = agrammar(E2, 'N1', [
  {
    title: 'Cannot help but ～',
    pattern: '～ずにはいられない',
    meaning: 'cannot help but ～; can’t stop oneself from ～',
    explanation:
      'Attach ずにはいられない to the ない-stem of a verb (書く → 書かずにはいられない) to say an action is irresistible: 書かずにはいられない = “I can’t help writing.” With する verbs, use せずにはいられない (しない → せず).',
    examples: [
      ['その映画を見ると泣かずにはいられない。', 'そのえいがをみるとなかずにはいられない。', 'Sono eiga o miru to nakazu ni wa irarenai.', 'When I see that film, I can’t help crying.'],
      ['彼の話を聞いて笑わずにはいられなかった。', 'かれのはなしをきいてわらわずにはいられなかった。', 'Kare no hanashi o kiite warawazu ni wa irarenakatta.', 'I couldn’t help laughing at his story.'],
    ],
    drills: [
      gFill(
        '宛名のない手紙など書いても届くはずがない。それでも書か＿＿いられない。',
        'ずには',
        ['ては', 'ずとも', 'ぬまで'],
        'A letter with no address could never arrive. And yet I cannot help writing it.',
        '～ずにはいられない attaches to the ない-stem: 書く → 書かずにはいられない.',
      ),
    ],
  },
  {
    title: 'As soon as ～',
    pattern: '～そばから',
    meaning: 'as soon as ～ (and then it is undone / must be repeated)',
    explanation:
      'Verb plain form + そばから describes something happening immediately and repeatedly, often against expectation: 読むそばから消えていく = “it vanishes as soon as it is read.” It fits repeated cycles, as in 片付けるそばから散らかる (“no sooner do I tidy up than it gets messy again”).',
    examples: [
      ['片付けるそばから子供が散らかす。', 'かたづけるそばからこどもがちらかす。', 'Katazukeru soba kara kodomo ga chirakasu.', 'No sooner do I tidy up than the kids make a mess.'],
      ['覚えるそばから忘れてしまう。', 'おぼえるそばからわすれてしまう。', 'Oboeru soba kara wasurete shimau.', 'I forget things as fast as I learn them.'],
    ],
    drills: [
      gChoice(
        'Which sentence uses ～そばから correctly?',
        '読むそばから文字が消えていく。',
        [
          '読むそばから、ゆっくり読んでください。',
          '読むそばから、まだ読んでいない。',
          '読むそばから、読むつもりだ。',
        ],
        '～そばから describes something happening immediately and repeatedly, often against expectation: 読むそばから文字が消えていく = “the characters vanish as soon as they are read.” The other sentences do not express that pattern.',
      ),
    ],
  },
]);

const e2 = animeEpisode({
  id: E2,
  seriesId: 'an-n1',
  level: 'N1',
  number: 2,
  title: '水に書いた手紙',
  titleKana: 'みずにかいたてがみ',
  titleEn: 'A Letter Written in Water',
  synopsis:
    'Minato asks about the letters Shizu writes to a sister who died ten years ago — and why the sister shares her name with a character in the very novels she translates. Their conversation turns to faithfulness, betrayal, and writing that disappears as soon as it is read.',
  sceneLabel: '白渚荘・机の前 · At the desk',
  lines: e2Lines,
  vocab: e2Vocab,
  grammar: e2Grammar,
  questions: [
    listeningQ(
      E2, 1, e2Lines[1].audioId,
      [
        'Mio died ten years ago, yet Shizu still writes letters to her.',
        'Mio lives by the sea and visits the sanatorium.',
        'Mio is the author of the novel Shizu is translating.',
        'Mio asked Shizu to stop writing to her.',
      ],
      'Mio died ten years ago, yet Shizu still writes letters to her.',
      e2Lines[1].jp, e2Lines[1].en,
      '妹は十年前に亡くなりました = “My younger sister died ten years ago”; 宛名のない手紙など書いても届くはずがない = “a letter with no address could never reach her.”',
      { srsItemId: `${E2}-v1` },
    ),
    listeningQ(
      E2, 2, e2Lines[8].audioId,
      [
        'We write precisely because things vanish.',
        'We should stop writing what cannot be sent.',
        'Writing that vanishes is not worth the effort.',
        'He writes only so that his words will be remembered forever.',
      ],
      'We write precisely because things vanish.',
      e2Lines[8].jp, e2Lines[8].en,
      '消えるからこそ、書くのでしょう = “It’s precisely because it vanishes that one writes it, isn’t it?”',
      { srsItemId: `${E2}-g2` },
    ),
    translationQ(
      E2, 3, e2Lines[3].jp,
      [
        'When I was young, I believed that if I crossed languages, my words would reach someone. Now? The more I translate, the more I cannot help feeling that I am moving farther from the original.',
        'When I was young, I believed that if I crossed languages, my words would reach someone. Now? The more I translate, the closer I feel to the original text.',
        'When I was young, I did not believe that words could reach anyone. Now? The more I translate, the more I feel I am moving farther from the original.',
        'When I was young, I believed that if I crossed languages, my words would reach someone. Now? The more I translate, the less I feel anything at all.',
      ],
      'When I was young, I believed that if I crossed languages, my words would reach someone. Now? The more I translate, the more I cannot help feeling that I am moving farther from the original.',
      '～ば～ほど = “the more ～, the more ～”; 遠ざかっていく = “is moving farther away”; 心地がしてなりません = “I can’t help feeling.”',
      { srsItemId: `${E2}-v2` },
    ),
    fillQ(
      E2, 4,
      '訳せば訳すほど、原文から遠ざかっていくような心地がして＿＿。',
      'The more I translate, the more I cannot help feeling that I am moving farther from the original.',
      ['ならない', 'もらう', 'あげる', 'おく'],
      'ならない',
      '思えてならない / 心地がしてならない = “can’t help feeling.” ～てもらう = have someone do, ～てあげる = do for someone, ～ておく = do in advance; none fits this emotional emphasis.',
      { srsItemId: `${E2}-g1` },
    ),
    orderQ(
      E2, 5,
      'Though it is a text that vanishes as soon as one reads it, like letters written on water.',
      ['水に', '書いた', '文字の', 'ように、', '読む', 'そばから', '消えて', 'いく文章です'],
      ['消さない', '読んだ'],
      '水に書いた文字のように = “like characters written on water”; 読むそばから消えていく = “vanishes as soon as it is read”; 文章です = “it is a text.”',
      { srsItemId: `${E2}-g2` },
    ),
    shadowQ(
      E2, 6, e2Lines[6],
      'Shadow Minato’s quiet explanation. Pause slightly at 先生の訳文です, then let 読むそばから消えていく文章ですが drift off softly.',
      '訳しそこねた = “failed to finish translating” (～そこなう = fail to do). 文章 = “a text / passage.”',
    ),
    recallQ(
      E2, 7,
      'What memory does Shizu recall about her sister?',
      [
        'Mio writing characters with her finger in a puddle on rainy days.',
        'Mio reading novels by the sea every summer.',
        'Mio translating a letter written in water.',
        'Mio hiding envelopes in the sanatorium desk.',
      ],
      'Mio writing characters with her finger in a puddle on rainy days.',
      '「妹が雨の日に庭の水たまりへ指で字を書いていたのを思い出しました」 — Mio writing characters in a puddle with her finger on rainy days.',
      { context: '「昔、妹が雨の日に庭の水たまりへ指で字を書いていたのを思い出しました。」' },
    ),
  ],
});

const E3 = 'an-n1-e3';
const e3Lines = alines(E3, [
  ['shizu', '[今夜|こんや]は[満月|まんげつ]だと[聞|き]きました。あいにくの[曇|くも]り[空|ぞら]ですが、[窓|まど]の[向|む]こうに[月|つき]の[明|あか]かりだけが[滲|にじ]んでいます。', 'I heard tonight is a full moon. Unfortunately the sky is overcast, but beyond the window only the moonlight bleeds through.'],
  ['minato', '[先生|せんせい]、これを。[私|わたし]が[子供|こども]の[頃|ころ]、[母|はは]と[一緒|いっしょ]に[作|つく]った[紙|かみ]の[月|つき]です。[不格好|ぶかっこう]ですが、[今|いま]も[部屋|へや]に[飾|かざ]ってあります。', 'Sensei, here. This is a paper moon I made with my mother when I was a child. It’s clumsy, but I still keep it displayed in my room.'],
  ['shizu', 'まあ……[障子|しょうじ]を[張|は]る[和紙|わし]で[作|つく]ったのですか。[随分|ずいぶん]と[年月|としつき]が[経|た]っているでしょうに、[綺麗|きれい]な[形|かたち]を[保|たも]っていますね。', 'Oh my... is it made of washi paper for sliding doors? Even after so many years, it has kept its lovely shape.'],
  ['minato', '[先生|せんせい]の[小説|しょうせつ]に[出|で]てくる[月|つき]と[同|おな]じ[色|いろ]にしたくて、[何度|なんど]も[貼|は]り[直|なお]したんです。でも[結局|けっきょく]、[本物|ほんもの]の[月|つき]には[到底|とうてい][及|およ]びませんでした。', 'I wanted it to be the same color as the moon in your novel, so I pasted it back together many times. In the end, though, it could never hold a candle to the real moon.'],
  ['shizu', '[本物|ほんもの]でなくても、[誰|だれ]かにとって[月|つき]であればいい。[私|わたし]は[長|なが]い[間|あいだ]、[原文|げんぶん]という[本物|ほんもの]の[月|つき]ばかりを[追|お]いかけていたのかもしれません。', 'Even if it isn’t real, it’s enough if it is the moon to someone. For a long time, I may have been chasing only the real moon — the original text.'],
  ['minato', 'でも、[先生|せんせい]の[訳|やく]した[月|つき]を[見|み]て、[初|はじ]めて[夜空|よぞら]を[思|おも]い[出|だ]した[読者|どくしゃ]もいるんですよ。[私|わたし]のように。', 'But there are readers who, seeing the moon you translated, remembered the night sky for the first time. Readers like me.'],
  ['shizu', '……[湊|みなと]さん。[あなた|あなた]は、[本当|ほんとう]に[私|わたし]の[原稿|げんこう]の[登場人物|とうじょうじんぶつ]なのですか。それとも、[私|わたし]の[記憶|きおく]が[生|う]み[出|だ]した[幻|まぼろし]なのですか。', '...Minato. Are you truly a character from my manuscript? Or a phantom born of my memory?'],
  ['minato', 'どちらでもいいではありませんか。[大事|だいじ]なのは、[先生|せんせい]が[最後|さいご]の[章|しょう]を[書|か]くことです。[あなた|あなた]の[言葉|ことば]で、[あなた|あなた]の[月|つき]を[描|えが]いてください。', 'Does it matter which? What matters is that you write the final chapter. In your own words, please draw your own moon.'],
  ['shizu', 'ええ。[霧|きり]が[晴|は]れるのを[待|ま]つのは、もうやめます。[私|わたし]は[机|つくえ]に[向|む]かい、[白|しろ]い[紙|かみ]に[最初|さいしょ]の[一行|いっこう]を[記|しる]しました。', 'Yes. I’ll stop waiting for the fog to clear. I sat at the desk and wrote the first line on the white paper.'],
]);

const e3Vocab = avocab(E3, 'N1', [
  ['不格好', 'ぶかっこう', 'bukakkō', 'clumsy-looking; unshapely', '不格好ですが = “it’s clumsy, but…”.'],
  ['年月', 'としつき', 'toshitsuki', 'years; time', '年月が経つ = years pass.'],
  ['到底', 'とうてい', 'tōtei', 'by no means; cannot possibly (with a negative)', '到底及びませんでした = “could never match.” Always paired with a negative.'],
  ['及ぶ', 'およぶ', 'oyobu', 'to reach; to match; to rival', '本物の月には及ばない = cannot match the real moon.'],
  ['幻', 'まぼろし', 'maboroshi', 'phantom; illusion', '記憶が生み出した幻 = an illusion born of memory.'],
  ['記す', 'しるす', 'shirusu', 'to write down; to set down', '最初の一行を記す = to write down the first line.'],
]);

const e3Grammar = agrammar(E3, 'N1', [
  {
    title: 'Even though (surely) ～',
    pattern: '～でしょうに',
    meaning: 'even though ～ (surely); and yet ～',
    explanation:
      '～でしょうに expresses mild surprise, puzzlement or gentle reproach — the speaker thinks something should obviously be the case: 年月が経っているでしょうに、綺麗な形を保っていますね = “Even though so many years must have passed, it has kept its lovely shape.”',
    examples: [
      ['もっと早く言えばいいでしょうに。', 'もっとはやくいえばいいでしょうに。', 'Motto hayaku ieba ii deshō ni.', 'You should have said so earlier — you easily could have.'],
      ['知っているでしょうに、なぜ教えてくれないの。', 'しっているでしょうに、なぜおしえてくれないの。', 'Shitte iru deshō ni, naze oshiete kurenai no.', 'You know, don’t you — why won’t you tell me?'],
    ],
    drills: [
      gFill(
        '随分と年月が経っている＿＿、綺麗な形を保っていますね。',
        'でしょうに',
        ['ばかりに', 'とたんに', 'あげくに'],
        'Even though so many years must have passed, it has kept its lovely shape.',
        '～でしょうに = “even though (surely)…,” with a tone of gentle surprise. ばかりに = “just because,” とたんに = “the moment,” あげくに = “in the end (after much trouble).”',
      ),
    ],
  },
  {
    title: 'Cannot possibly ～',
    pattern: '到底 + negative',
    meaning: 'cannot possibly ～; no matter how hard one tries, not ～',
    explanation:
      '到底 (とうてい) is an adverb that must be paired with a negative: 到底及びませんでした = “could never match.” It stresses that something is beyond reach, beyond belief or impossible no matter the effort.',
    examples: [
      ['そんなことは到底信じられない。', 'そんなことはとうていしんじられない。', 'Sonna koto wa tōtei shinjirarenai.', 'I can’t possibly believe that.'],
      ['一人では到底終わらない。', 'ひとりではとうていおわらない。', 'Hitori de wa tōtei owaranai.', 'One person could never possibly finish it.'],
    ],
    drills: [
      gChoice(
        'Which sentence uses 到底 correctly?',
        '不格好な紙の月は、本物の月には到底及びませんでした。',
        [
          '不格好な紙の月は、本物の月には到底及びました。',
          '不格好な紙の月は、到底本物の月と同じです。',
          '不格好な紙の月は、本物の月に到底似ています。',
        ],
        '到底 must be paired with a negative: 到底～ない = “cannot possibly.” The other options use affirmative endings.',
      ),
    ],
  },
]);

const e3 = animeEpisode({
  id: E3,
  seriesId: 'an-n1',
  level: 'N1',
  number: 3,
  title: '紙の月が昇る',
  titleKana: 'かみのつきがのぼる',
  titleEn: 'The Paper Moon Rises',
  synopsis:
    'On the night of a full moon, Minato gives Shizu a paper moon made from washi and old memories. She stops chasing the “real moon” of the original text long enough to ask who he really is — and then, at last, sits down and writes the first line.',
  sceneLabel: '白渚荘・月夜の窓辺 · By the window on a moonlit night',
  lines: e3Lines,
  vocab: e3Vocab,
  grammar: e3Grammar,
  questions: [
    listeningQ(
      E3, 1, e3Lines[1].audioId,
      [
        'A paper moon he made with his mother as a child.',
        'A copy of the novel with the missing pages.',
        'A letter written on washi paper.',
        'A photograph of the full moon over the sea.',
      ],
      'A paper moon he made with his mother as a child.',
      e3Lines[1].jp, e3Lines[1].en,
      '子供の頃、母と一緒に作った紙の月 = “a paper moon I made with my mother when I was a child.”',
      { srsItemId: `${E3}-v1` },
    ),
    listeningQ(
      E3, 2, e3Lines[4].audioId,
      [
        'Chasing only the “real moon” — the original text.',
        'Avoiding her sister’s letters and the sanatorium desk.',
        'Refusing to read any new novels.',
        'Waiting for Minato to finish the final chapter for her.',
      ],
      'Chasing only the “real moon” — the original text.',
      e3Lines[4].jp, e3Lines[4].en,
      '原文という本物の月ばかりを追いかけていた = “chasing only the real moon — the original text.”',
      { srsItemId: `${E3}-v2` },
    ),
    translationQ(
      E3, 3, e3Lines[5].jp,
      [
        'But there are readers who, seeing the moon you translated, remembered the night sky for the first time. Readers like me.',
        'But there are readers who, seeing the moon you translated, forgot the night sky for the first time. Readers like me.',
        'But there are readers who, seeing the moon you drew, remembered the night sky for the first time. Writers like me.',
        'But there are no readers who, seeing the moon you translated, remembered the night sky. Readers like me.',
      ],
      'But there are readers who, seeing the moon you translated, remembered the night sky for the first time. Readers like me.',
      '先生の訳した月 = “the moon you translated”; 初めて夜空を思い出した読者 = “readers who remembered the night sky for the first time”; 私のように = “like me.”',
    ),
    fillQ(
      E3, 4,
      '不格好な紙の月は、本物の月には到底＿＿。',
      'The clumsy paper moon could never match the real moon.',
      ['及びませんでした', '及びました', '及びそうです', '及びがちでした'],
      '及びませんでした',
      '到底 must be paired with a negative: 到底及びませんでした = “could never match.” The other options are affirmative or unnatural with 到底.',
      { srsItemId: `${E3}-g2` },
    ),
    orderQ(
      E3, 5,
      'Even if it isn’t real, it’s enough if it is the moon to someone.',
      ['本物でなくても、', '誰かにとって', '月で', 'あれば', 'いい'],
      ['なくては', 'なければ'],
      '本物でなくても = “even if it isn’t real”; 誰かにとって = “to someone”; 月であればいい = “it’s enough if it is the moon.”',
    ),
    shadowQ(
      E3, 6, e3Lines[7],
      'Shadow Minato’s gentle encouragement. Slow slightly on あなたの言葉で, and let あなたの月を描いてください sound like a request rather than an order.',
      'どちらでもいいではありませんか = “Does it matter which?” 描いてください = “please draw / depict (it).”',
    ),
    recallQ(
      E3, 7,
      'What does Shizu decide to do at the end?',
      [
        'Stop waiting for the fog to clear and write the first line of her final chapter.',
        'Return the manuscript page to Minato and stop translating.',
        'Wait for the moon to appear before she starts writing.',
        'Leave the sanatorium to visit her sister’s garden.',
      ],
      'Stop waiting for the fog to clear and write the first line of her final chapter.',
      '「霧が晴れるのを待つのは、もうやめます。私は机に向かい、白い紙に最初の一行を記しました。」 — she stops waiting and writes the first line.',
      { context: '「霧が晴れるのを待つのは、もうやめます。」' },
    ),
  ],
});

export const N1_SERIES = animeSeries({
  id: 'an-n1',
  level: 'N1',
  order: 5,
  genre: 'Literary psychological drama',
  title: '紙の月',
  titleKana: 'かみのつき',
  titleEn: 'Paper Moon',
  tagline: 'A translator, a visitor who may be a character, and the moon she keeps chasing.',
  synopsis:
    'An original literary mini-series. In a quiet sanatorium by the sea, a translator is visited by a young man who claims to be a character from a manuscript she began and abandoned. Their three conversations move between memory, fiction and faithfulness — toward the moment she chooses to write her own moon.',
  palette: 'ink',
  sceneLabel: '白渚荘・海辺の療養所 · Shirozu-sō sanatorium by the sea',
  audioRate: 142,
  characters: [
    { id: 'shizu', name: '菱田静', kana: 'ひしだしず', role: 'Translator', color: '#5b4a7a' },
    { id: 'minato', name: '湊', kana: 'みなと', role: 'Visitor, reader, character?', color: '#2f6f6f' },
    { id: 'mio', name: '澪', kana: 'みお', role: 'Shizu’s late younger sister', color: '#a25a78' },
  ],
  episodes: [e1, e2, e3],
});
