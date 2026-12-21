# Nihongo Quest 日本語クエスト

A calm, local-first Japanese learning adventure (Vite + React + TypeScript). It runs in your browser from a small Python 3 stdlib server on this Mac, with optional local accounts so you can pick up exactly where you left off. Nothing leaves your computer.

Two paths live side by side: the **Foundations path** (54 lessons: hiragana, katakana, first vocabulary, grammar and readings) and the **Levels path** (JLPT-inspired N5 → N1 practice across Reading 読, Writing 書, Listening 聴 and Speaking 話). Alongside them sit the **Anime Lab** (five original, anime-style mini-series with bundled dialogue audio) and **My Subtitle Decks** (import your own Japanese `.srt`/`.vtt` files to build local study drills — everything stays in the browser).

## Play

In Terminal, paste:

```bash
~/Desktop/NihongoQuest/play.command
```

Or double-click `play.command` in Finder. It starts `server.py` on a free `127.0.0.1` port, serving the prebuilt game (`app/dist`), the local accounts/progress API (`/api/*`) and keeps data in `data/nihongo.sqlite3` next to `play.command`. It then opens the game in your default browser. Keep the Terminal window open while you play; press `Ctrl+C` or close the window to stop the server.

Requirements: macOS with Python 3 (already installed on this Mac). Nothing is downloaded or installed when you play.

## What is in this folder

```text
NihongoQuest/
  play.command          Double-click or run in Terminal to start the game + local server
  server.py             Local Python 3 stdlib server: static files, accounts, sessions, progress
  README.md             This file
  app/                  Full game project (source, tests, README, prebuilt dist/)
    dist/               Prebuilt production app that play.command serves
    src/                TypeScript/React source
    tests/              Unit, backend and Playwright browser tests
    README.md           Developer documentation (features, tests, architecture)
  data/                 Created on first run: nihongo.sqlite3 (accounts, sessions, saved progress)
  screenshots/          Desktop screenshots of the game
    learn-desktop.png
    reading-desktop.png
    progress-desktop.png
```

## Accounts, sync and resume

- **Guest mode still works** exactly as before: progress is saved locally in your browser (`nihongo-quest:v1`) with no account needed.
- **Local accounts only.** Use **Log in** / **Create account** on the welcome screen or the account chip in the sidebar/mobile header. Usernames are 3–24 characters (letters, numbers, `.`, `_`, `-`), passwords at least 8 characters. Accounts and saved progress live only in `data/nihongo.sqlite3` on this computer; nothing is uploaded or sent to any third party.
- **Security:** passwords are stored as salted `scrypt` hashes (never plaintext); session tokens are random, stored hashed server-side, sent in an `HttpOnly; SameSite=Lax` cookie with a 30-day expiry; mutating API calls require a same-origin custom header and JSON content type; login errors are generic and rate-limited; SQL is parameterized; bodies are size-limited; the server binds only to loopback (`127.0.0.1`). Passwords and tokens are never logged.
- **Syncing:** signed-in progress saves automatically (debounced) with a visible **Saving… / Saved / Offline** state and flushes on page hide. Guest progress moves into a new account when you register. If you log into an account that already has server progress while this browser has different local progress, the account's saved progress loads and you get a choice: keep account progress (the browser copy stays as a local backup) or explicitly restore the browser copy. Logging out leaves each account separate and returns to the guest profile.
- **Resume where you left off:** the current screen, lesson/review session, question index, answer state, hearts, score and feedback are saved. Reopening, reloading, or logging in from a fresh browser profile restores the exact question (mid-session resumes automatically; an exited session shows a **Continue** card with **Resume**, **Restart** and **Discard**).
- If the local server is unavailable, the app still opens and saves progress locally; signed-in progress syncs when the server is reachable again.

## Levels & skills (JLPT-inspired, N5 → N1)

Open **Levels** in the sidebar or bottom nav. Every level and every lesson is open from the start — follow N5 → N1 for a guided climb (the tab marked **Start here** shows the first unfinished level) or jump straight to what you need. The Foundations path stays separate and is one click away from the Levels header.

- **Five levels, four skill tracks each** — Reading 読, Writing 書, Listening 聴 and Speaking 話. Each level has 2 reading, 2 writing, 2 listening and 2 speaking lessons (8 per level, 40 total), each with 8–12 real questions.
- **Graded content bank** — per level: 40 new vocabulary items, 8 kanji targets, 8 grammar points, 4 reading passages with comprehension questions (main idea, detail, inference, vocabulary in context) and 40 audio-backed items. Totals: 200 vocabulary, 40 kanji, 40 grammar targets, 20 passages, 40 lessons. Difficulty scales from simple everyday N5 text to dense, nuanced N1 passages and idioms.
- **Question types by skill** — Reading: furigana by default, English translation toggle, "Words to know" notes, four comprehension focuses. Writing: typed Japanese answers (kanji or kana accepted, with sensible normalisation and listed variants), kanji/word choice, grammar fill, sentence choice and word-tile sentence building. Listening: audio-first word/phrase/dialogue/short-passage questions with replay, choices, and transcript + translation revealed only after answering; if audio cannot play, the transcript is shown with a clear notice. Speaking: model audio, optional local microphone recording and playback for comparison, then self-rating (**Got it** / **Try again**); if the microphone is denied or unavailable, a no-mic practice and self-check fallback keeps the lesson going.
- **Speaking privacy** — recordings are kept in page memory as a local Blob URL for playback only and are revoked when you move on. Audio is never uploaded; the app makes no upload request.
- **Progress & review** — Levels uses the same mastery/SRS ladder and Smart Review garden as Foundations. Level cards, skill cards and tabs show lessons done, items seen, items mastered and mastery percent; JLPT items join Smart Review once practiced. Per-level progress, the last browsed level and in-progress Level sessions are saved in the existing state, so guest mode, accounts, autosave/sync, reload and login resume all keep working. Existing progress/SRS data is never reset.
- **Not official JLPT** — this is JLPT-inspired practice in our own words. It is not an official JLPT curriculum or exam and passing practice here doesn't guarantee a test result. Speaking is added beyond the official JLPT (which tests language knowledge, reading and listening only). The bank is a curated study set, not the full official JLPT word/kanji lists.

## Anime Lab — original anime-style lessons (N5 → N1)

Open **Anime Lab** in the sidebar or bottom nav. It has two tabs: **Series** (the built-in mini-series) and **My Subtitle Decks** (your local imports, below).

- **Five original mini-series, one per JLPT level, three episodes each** (15 episodes):

| Level | Series | Genre | Episodes | Dialogue lines | Vocab notes | Grammar notes | Practice questions |
| --- | --- | --- | --- | --- | --- | --- | --- |
| N5 | ひだまり坂の留学生 (The Exchange Student of Hidamari Hill) | School slice-of-life | 3 | 24 | 15 | 3 | 21 |
| N4 | 灯籠祭りの謎 (The Lantern Festival Mystery) | Festival mystery | 3 | 24 | 15 | 3 | 21 |
| N3 | 三時十五分のループ (3:15 Again) | Time-loop comedy | 3 | 25 | 15 | 6 | 21 |
| N2 | 霧の駅 (The Station in the Fog) | Suspense drama | 3 | 27 | 18 | 6 | 21 |
| N1 | 紙の月 (Paper Moon) | Literary psychological drama | 3 | 27 | 18 | 6 | 21 |

Totals: **5 series · 15 episodes · 127 dialogue lines · 81 vocabulary notes · 24 grammar notes · 105 practice questions** (7 per episode, every episode includes all question kinds).

- **Original content only.** Every title, character, story, line of dialogue, scene and CSS/SVG illustration was written or drawn for Nihongo Quest as an anime-style lesson. Nothing is adapted from, affiliated with or endorsed by any actual anime, and no third-party dialogue, plots, characters, artwork, clips or subtitles are included. The Anime Lab page states this, and says the subtitle importer is for files you have the right to use locally.
- **Browsing** — five level tabs (keyboard: `←` `→` `↑` `↓`, `Home`, `End`) show each series' title, genre, synopsis, cast badges, episode cards with status (Not started / In progress / Completed, best score, attempts), and a per-level and overall progress summary. The first unfinished episode is marked **Up next**; everything is open, nothing is locked.
- **Episode player** — open an episode to study it line by line: an original CSS/SVG scene, character badges, the focused line with furigana (toggle), English translation (toggle), romanised reading and notes, a script list to jump between lines, **Play line** (bundled audio) and **Replay all**. Progress through the story is saved as you move, so reloading or coming back later restores the exact line and toggles; leaving mid-episode leaves a **Continue** card on the Series tab with Resume and Discard.
- **Practice** — after the story, each episode runs 7 questions drawn from six kinds: **audio-first listening** (play the bundled clip, then choose; the transcript and translation are revealed only after answering), **translation/context choice**, **fill-in-the-blank**, **line recall**, **sentence ordering** with word tiles, and **shadowing** ("I said it aloud" self-check with the model line). Wrong answers show the correct answer, your answer and an explanation; the result screen lists every question to review (correct or not) and the missed ones are marked to revisit. Option and tile order is deterministic and never starts with the authored answer.
- **Rewards, SRS and progress** — +10 XP per first-try correct answer plus a +25 XP bonus the first time an episode is completed. On completion, the episode's vocabulary and grammar items (81 + 24, ids such as `an-n5-e1-v1`) enter the same SRS/review pool as the rest of the app; items linked to a missed question start unmastered. Episode completion, best score, attempts, XP, the last browsed level and the in-progress study/practice snapshot live in the normal game state, so guest mode, accounts, autosave/sync, reload and logout/login resume all work and existing progress is never reset.
- **Audio** — all 127 dialogue lines have bundled AAC clips in `app/public/audio/anime/` (about 6.3 MB, generated locally from the macOS Kyoko voice at each series' pace; `npm run audio:anime` regenerates them, and `npm run audio` runs vocabulary, Levels and Anime audio). Listening questions, Play line and shadowing use these clips, so they play offline and without a system voice. Shadowing does not record your microphone — it is a self-check against the model line.

## My Subtitle Decks — local subtitle importer

In **Anime Lab → My Subtitle Decks**, import Japanese subtitle files to build your own drills:

- **Formats and limits** — `.srt` and `.vtt`, UTF-8 text only, up to **2 MB** and **1,500 cues** per file. Optional second file with the English translation. Files are parsed on this device; nothing is uploaded.
- **One file or two** — a Japanese-only file gives listening (choose the line you heard), typed cloze and shadowing drills. A bilingual single file works either as **Japanese and English lines inside each cue** or as **alternating Japanese / English cues**. A Japanese file plus an English file is **paired by timestamp** (overlapping cues, then closest start within 1.5 s, then by position when both files have the same cue count).
- **Robust parsing** — tolerates a BOM, CRLF/CR line endings, SRT commas and VTT dots, `WEBVTT` headers, `NOTE`/`STYLE` blocks, cue ids and settings, multi-line cues, HTML/`<v>`/`<i>` tags and ASS `{\an8}` overrides (stripped), out-of-order and overlapping cues; empty and duplicate cues are ignored; malformed entries and cues without timings are skipped and counted. If no `-->` timing lines or no Japanese/English lines (in the wrong file) are found, you get a plain-language error instead of a broken deck.
- **Import preview** — before saving you see the cue count, language, detected format, mode, first cues, and skipped/ignored counts. With two files you also get an **alignment check**: how many cues paired, a note for each pair whose start times differ by more than 0.3 s (e.g. "0.8s offset"), which Japanese cues have no English partner (they stay Japanese-only), and how many English cues were skipped. You set the deck title (pre-filled from the file name) and confirm.
- **Drills** — each session mixes up to 10 drills (4–10 for small decks): **listening** → choose the English translation (bilingual) or the heard Japanese line (Japanese-only); **meaning** → read the Japanese line and choose its meaning (bilingual decks with at least two translated cues; skipped for Japanese-only decks); **cloze** → type the missing phrase (answers are 2–10 characters, occur exactly once and leave context around the blank, so the answer is unambiguous; punctuation, spaces, width and case are ignored; "Show answer" counts as a miss and reveals the full line); **shadowing** → play the model line with the browser's Japanese text-to-speech voice and mark "I said it aloud". No duplicate options; the correct option is never the only one.
- **Shadowing** — self-check: listen to the model line, repeat it aloud, then mark "I said it aloud" (no microphone is used).
- **No Japanese voice?** Listening and shadowing show a clear notice that no Japanese voice is available and display the line as readable text, so you can still read it aloud and continue; nothing dead-ends.
- **Progress, resume, delete** — per-deck sessions studied, best score, last studied, and an in-progress session (drill position, answers, same question order) are saved with the resume snapshot. The deck card offers **Start/Resume session**, **Start over** and **Delete**; **Clear all** removes every deck and its progress after confirmation.
- **Privacy guarantee** — decks and deck progress live **only** in this browser's IndexedDB (`nihongo-quest-subtitles`, stores `decks` and `progress`). They are never uploaded, never sent to the local `/api/*` server, never included in account sync or server progress, and never written to `localStorage`; there is no API route for subtitles. Browser tests assert that no subtitle text appears in any network request or in the synced account progress. Clearing site data removes your decks (there is no export/backup); a different browser or profile starts with an empty library.
- **Use your own files** — import only subtitle files you have the right to use locally.

## Notes

- **Pronunciation:** every vocabulary word has a built-in Japanese audio clip (generated locally with the macOS Kyoko voice and stored in `app/public/audio/vocab/`, about 1 MB total), so words play offline and without a system voice. The Levels path adds 370 local clips in `app/public/audio/jlpt/` (about 9.4 MB): new vocabulary words, all listening prompts and all speaking model phrases. The Anime Lab adds 127 clips in `app/public/audio/anime/` (about 6.3 MB), one per dialogue line, used for Play line, replay-all, shadowing and audio-first listening questions. Longer sentences, reading lines and grammar answers use your browser/OS Japanese text-to-speech voice; if none is installed, the app shows a clear notice (subtitle-deck listening falls back to showing the line as text).
- **Speaker buttons and auto-speak:** tap the speaker icon beside a word, reading line, review item or answer to hear it again. Japanese words and answers are also spoken automatically when a word appears or an answer is confirmed (never before you answer), unless you turn off **Speak words automatically** in Settings. The preference is saved with your progress and defaults to on.
- **Auto-play and browser policies:** playback reuses one shared hidden audio element that is primed on your first click/key tap, and playback starts inside click handlers (Start lesson, Continue, Resume, Refill hearts, answer submission). If a strict browser still blocks an automatic attempt on first load, the app shows a one-tap **Enable sound** action (or the listening "Tap the speaker" hint) instead of failing silently. Safari/iOS have the strictest autoplay rules; an automatic cue on a reload with no gesture may need that one tap.
- **Audio source and licensing:** the vocabulary, Levels and Anime clips were synthesized on this Mac from the built-in Kyoko speech voice using `say` + `afconvert` (`cd app && npm run audio` regenerates all three sets; `npm run audio:jlpt` regenerates only the Levels clips and `npm run audio:anime` only the Anime Lab clips). They are for personal local use; check Apple's voice/licensing terms before redistributing the audio.
- **Original anime content:** the Anime Lab's series, characters, dialogue, stories and illustrations are 100% original work made for Nihongo Quest and are not affiliated with, adapted from or endorsed by any anime or rights holder. Subtitle decks come only from files you import yourself; the app ships no third-party subtitles.
- **Offline:** a service worker precaches the app shell and all audio (Foundations + Levels + Anime Lab) so it reopens offline; API calls (`/api/*`) are never served from cache. The cache schema was bumped to `v3` (`nihongo-quest-v3-…`), so browsers that already had an older cache drop it and fetch the new content and clips on the next load. Existing saved progress (localStorage or account) is migrated, not reset. See `app/README.md` for tests and rebuild instructions.
- **Rebuilding after changes:** `app/dist` is prebuilt and served by `play.command`. Run `cd app && npm run build` after changing source or content; tests are described in `app/README.md`.
