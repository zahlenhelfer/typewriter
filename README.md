# Typewriter — German Typing Game

A single-page browser game for practicing German typing. Words fall from the
top of the screen like Tetris pieces; you type them on the keyboard and each
correct letter fades out. Let a word reach the bottom and you lose a life.

**Zero dependencies, zero build step.** The whole game is one file: `index.html`
(HTML + CSS + JS inline). Just open it in a browser.

**Play online:** https://zahlenhelfer.github.io/typewriter/

## Run it

```sh
open index.html        # macOS — opens in the default browser
```

Or double-click the file, or drag it into a browser window. No server required.

## Tests

A headless smoke test (`test/smoke.js`) loads the game script with a stubbed
DOM and simulates keypresses: menu start rules (Enter/1/2/3 only), hearts per
difficulty, the blinking last heart, game over, restart paths, the highscore
boards (cap, sort, words tie-breaker), the boss-word loop (entrance countdown,
exclusive spawn, destroy sparks, fireworks, "+5" popup, speed boost, 2-heart
floor penalty), and the b-toggle for boss words.
Run it after every change:

```sh
node test/smoke.js
```

Requires Node.js, no dependencies.

## Deploy

The game is published to GitHub Pages at
https://zahlenhelfer.github.io/typewriter/.

Every push to `main` triggers the workflow `.github/workflows/deploy.yml`,
which copies `index.html` to a `_site/` folder and publishes it via the
official GitHub Pages actions. Nothing else (README, tests, LICENSE) is
served. No manual steps: commit, push, and the site updates within about a
minute.

## Contributing

Every change lands through a pull request — never push directly to `main`.
Create a branch, push it, and open a PR on GitHub. Run the smoke test
(`node test/smoke.js`) before pushing.

## How to play

- Press **Enter** to start (default difficulty: **normal**); Shift, Caps Lock
  and other keys don't start the game.
- Press **1**, **2** or **3** on the start or game-over screen to pick
  **leicht**, **normal** or **schwer** — the game starts immediately.
- Words fall slowly; type them **in order, exactly as shown** (matching is
  case-sensitive — Shift is required for capitalized words like *Haus*, which is
  intentional German typing practice).
- Umlauts (ä ö ü ß) are matched exactly; the word list assumes a **German
  keyboard layout**.
- The word you are typing glows gold and is zoomed in (`TARGET_SCALE`); the
  next required letter is underlined.
- Wrong key = the word shakes, no letter is consumed.
- Complete a word → +1 score, ping sound, next word spawns faster.
- **Boss word:** every 15 completed words a boss word appears — a long word
  (≥ 10 letters) from a separate list, shown in red. Before it enters, a
  **"Bosswort erscheint" 3-2-1 countdown** warns you — the moment the
  countdown starts, every word on screen bursts into sparks and the field is
  cleared: while it counts, nothing falls, spawns or can be typed, so no
  hearts are lost. When the countdown ends, the boss word drops in alone
  (with a low alarm sound) and normal spawning stays paused until it is
  beaten or reaches the floor. Beat it → firework finale, a floating "+5"
  popup, and a short "tataaa" fanfare, **+5 score**, and the next 15 words
  fall with a **1.5× speed boost**. Let it reach the floor and you lose
  **two hearts** (`BOSS_LIFE_LOSS`, double the penalty of a normal word);
  the boss cycle then starts over.
- Press **b** on the start or game-over screen to toggle boss words on/off
  for the next round (the menu shows the current state: AN/AUS). Boss words
  are on by default; the setting resets to on with each page load.
- A word reaching the bottom → lose one life (leicht: 5 hearts, normal: 3,
  schwer: 2) with a low thud sound; the lost heart pops and shakes as it
  dims. 0 lives = game over. Hearts render in the theme's danger red
  (`rgb(var(--danger-rgb))` — red in both themes) at twice the header font
  size; the last remaining heart blinks.
- The header shows score and the solved-words counter (left — the counter
  counts every completed word, boss words included, while the score gives a
  boss word 5 points), lives (center), and WPM (right).

## Highscores

After every game over, the game-over screen shows the best 10 rounds for the
difficulty just played (rank, points, solved words, date). Boards are kept
**per difficulty** (leicht/normal/schwer) and persisted in the browser's
`localStorage` under the key `typewriter-highscores` — they survive reloads
but are per-browser, per-device. Clearing that key (or the site data) resets
the boards. Entries recorded before the words column existed show "–" in that
column, and rounds with equal points are ranked by solved words (more words
first).

## Tuning guide

Everything tweakable lives in `index.html`. Search for the names below.

### Difficulty presets

The `PRESETS` object (top of the `<script>` block) holds the three levels;
`PRESET_KEYS` maps keys **1/2/3** to `leicht`/`normal`/`schwer`. Pressing a
number key on the start or game-over screen selects the level and starts a game.

| Setting         | leicht    | normal | schwer    | Meaning                               |
|-----------------|----------:|-------:|----------:|----------------------------------------|
| `lives`         | 5         | 3      | 2         | Hearts at the start of a game          |
| `maxWords`      | 4         | 6      | 8         | Max words on screen at once             |
| `baseSpeed`     | 12        | 20     | 35        | Fall speed in px/s at score 0           |
| `speedPerPoint` | 1.0       | 1.5    | 2.5       | Extra px/s per completed word           |
| `maxSpeed`      | 90        | 150    | 250       | Speed cap (px/s)                        |
| `startSpawnMs`  | 4000      | 3000   | 2000      | Spawn interval at the start (ms)        |
| `minSpawnMs`    | 1800      | 1100   | 700       | Fastest spawn interval (ms)             |
| Word length      | ≤ 5 chars | any    | ≥ 6 chars | `minLen`/`maxLen` filter the word pool |

Effective fall speed: `min(baseSpeed + score × speedPerPoint, maxSpeed)`.
Spawn interval shrinks by 60 ms per completed word down to `minSpawnMs`.
Edit the values or add a fourth preset (plus a `PRESET_KEYS` entry) freely.

### Word list

The `WORDS` array (right above the constants) holds ~130 common basic German
words. Add, remove, or replace freely — one string per word, commas between.
Capitalization matters for matching, so keep German nouns capitalized.

### Boss words

The `BOSS_WORDS` array holds the boss words — keep every entry **≥ 10
letters** (the smoke test enforces this for the word that appears). Tunables
next to it:

- `BOSS_EVERY` — completed words between boss appearances (default 15).
- `BOSS_SPEED_MULT` — fall-speed multiplier for the boosted phase (default 1.5).
- `BOSS_BOOST_WORDS` — how many words fall with the boosted speed after a boss
  (default 15).
- `BOSS_POINTS` — score awarded for beating a boss word (default 5).
- `BOSS_LIFE_LOSS` — hearts lost when a boss word reaches the floor (default
  2, i.e. double the penalty of a normal word).
- `BOSS_COUNTDOWN_MS` — length of the 3-2-1 warning countdown before a boss
  word enters (default 3000, i.e. one second per number).

Boss words can also be switched off at runtime: pressing **b** on the start
or game-over screen toggles `bossEnabled` (the menu shows AN/AUS). The flag
is checked where a boss appearance is triggered, so a disabled setting simply
skips boss appearances; it resets to on with each page load.

Boss words ignore the difficulty's `minLen`/`maxLen` filter — they are their
own pool. The firework finale is `fireworkBurst()` (three staggered bursts of
30 DOM sparks each, widening with every shell; pure CSS keyframe animation, no
canvas needed).

### Sounds

Three functions near the top of the script, synthesized with the Web Audio API
(no audio files):

- `typeSound()` — short square-wave blip on each correct letter (slight random
  pitch variation). Change `freq`, `dur`, `type`, `vol` args in `blip(...)`.
- `pingSound()` — two-tone sine ping when a word is completed.
- `fanfareSound()` — the short "tataaa" victory jingle (four rising
  square-wave notes, top note held) when a boss word is defeated. Uses
  `blipAt(...)`, the delay-aware variant of `blip(...)`.

To use real audio files instead, replace these functions with `Audio` elements.

### Lives

Each preset carries its own heart count in the `lives` field (leicht: 5,
normal: 3, schwer: 2). `startGame()` resets the counter and `renderLives()`
draws `difficulty.lives` hearts — change the preset values to tune.

### Look & feel

All styling is in the `<style>` block in `<head>`: colors, fonts, word size,
the red danger-zone gradient (`#field::after`), shake/vanish animations, the
boss word's red styling, the firework sparks and the "+5" popup.
The word you are typing is zoomed in via the `TARGET_SCALE` constant (JS,
default 1.35) — it applies on every difficulty.

Gotcha: the floating "+5" popup lives in two places that must stay in sync —
the `.points-popup` CSS animation (1.8 s) and the removal timeout in
`pointsPopup()` (JS).

Colors are CSS variables following the Christliche Schule Nordheide palette:
`:root` holds the cream/parchment light theme (the default), `html.dark` the
forest-green dark variant (gold is identical in both, matching the site).
The start and game-over screens show a theme toggle in the top-right corner.
On load the theme is chosen by: saved choice (`localStorage`) first, then the
system setting (`prefers-color-scheme`), light otherwise.

## How it works (for future tweaking)

- **Game loop:** `requestAnimationFrame` (`tick()`), delta-time based, so speed
  is frame-rate independent; dt is clamped to survive tab switches.
- **Words** are absolutely-positioned divs inside `#field`, moved with
  `transform: translateY(...)`. Each letter is its own `<span>`; correct letters
  get a `.hit` class that fades them out.
- **Targeting:** the first letter typed locks onto the *lowest* matching word
  (`.target` class). When it's completed or hits the bottom, targeting clears
  and the next matching letter starts a new word.
- **Boss word:** `completeWord()` counts completed normal words; every
  `BOSS_EVERY` of them it calls `spawnBoss()`, which clears the field and sets
  `bossActive` (normal spawning pauses in `tick()`). Beating it sets
  `bossBoostWords` — while that counter is above 0, `currentSpeed()` applies
  the `BOSS_SPEED_MULT` multiplier and every completed word decrements it.
- **WPM** = (correct letters ÷ 5) ÷ elapsed minutes, the standard typing-test
  formula, refreshed 4×/sec.
- **State machine:** `idle → playing → over`, driven by the overlay.

## Ideas for later

- WPM/accuracy summary on the game-over screen
- Pause key (e.g. Space or Esc)
- Custom word packs (e.g. A1 vocabulary list as a selectable dropdown)
- Streak/combo bonus scoring