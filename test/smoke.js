// Headless smoke test for the Typewriter game (../index.html).
// Stubs just enough DOM to load the game script and simulate keypresses:
// menu start rules (Enter/1/2/3 only), hearts per difficulty, the blinking
// last heart, game over, restart paths, the highscore boards, and the
// boss-word loop (entrance countdown, exclusive spawn, destroy sparks,
// fireworks, "+5" popup, post-boss speed boost).
// Usage: node test/smoke.js [path/to/index.html]
// Requires Node.js, no dependencies.
const fs = require("fs");
const path = require("path");

const file = process.argv[2] || path.join(__dirname, "..", "index.html");
const html = fs.readFileSync(file, "utf8");
const m = html.match(/<script>([\s\S]*?)<\/script>/);
if (!m) { console.error("FAIL  no <script> block found"); process.exit(1); }
const script = m[1];

function makeEl() {
  const el = {
    children: [],
    parent: null,
    style: { setProperty(k, v) { el.style[k] = v; } },
    textContent: "",
    clientHeight: 600,
    offsetWidth: 100,
    classList: {
      _s: new Set(),
      add(c) { this._s.add(c); },
      remove(c) { this._s.delete(c); },
      toggle(c, force) { if (force) this._s.add(c); else this._s.delete(c); },
      contains(c) { return this._s.has(c); },
    },
    appendChild(c) { c.parent = el; el.children.push(c); return c; },
    remove() {
      if (el.parent) {
        const i = el.parent.children.indexOf(el);
        if (i >= 0) el.parent.children.splice(i, 1);
        el.parent = null;
      }
    },
    addEventListener() {},
  };
  // className writes must stay visible through classList.contains()
  Object.defineProperty(el, "className", {
    get() { return Array.from(el.classList._s).join(" "); },
    set(v) {
      el.classList._s.clear();
      String(v).split(/\s+/).filter(Boolean).forEach((c) => el.classList._s.add(c));
    },
  });
  let _html = "";
  Object.defineProperty(el, "innerHTML", {
    get() { return _html; },
    set(v) { _html = String(v); el.children.length = 0; },
  });
  return el;
}

const els = {};
global.document = {
  getElementById(id) { return els[id] || (els[id] = makeEl()); },
  createElement() { return makeEl(); },
  documentElement: makeEl(),
};
const handlers = {};
global.window = { addEventListener(type, fn) { handlers[type] = fn; } };
let simTime = 0;
global.performance = { now: () => simTime };
const store = new Map();
global.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};
// Seed 15 previous leicht scores (unsorted) so the board's cap/sort can be verified,
// plus two more score-10 rounds with word counts to verify the tie-breaker.
store.set("typewriter-highscores", JSON.stringify({
  leicht: [
    ...[5, 4, 3, 2, 1, 9, 8, 7, 6, 15, 14, 13, 12, 11, 10].map((score) => ({ score, date: "01.01.2026" })),
    { score: 10, words: 25, date: "01.01.2026" },
    { score: 10, words: 7, date: "01.01.2026" },
  ],
}));
let rafCb = null;
global.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
global.cancelAnimationFrame = () => { rafCb = null; };

let failures = 0;
function check(name, cond) {
  console.log((cond ? "PASS  " : "FAIL  ") + name);
  if (!cond) failures++;
}
const press = (key) => handlers.keydown({ key, ctrlKey: false, metaKey: false, altKey: false });
function runFrames(n) {
  // Monotonic simulated clock: 50 ms per frame, never rewinds between calls.
  for (let i = 0; i < n && rafCb; i++) { simTime += 50; rafCb(simTime); }
}
const liveWords = () => els.field.children.filter(
  (el) => el.classList.contains("word") && !el.classList.contains("done")
);
const transformY = (t) => {
  const m = /translateY\(([-\d.]+)px\)/.exec(String(t));
  return m ? parseFloat(m[1]) : NaN;
};

// 1. Script must load without throwing.
let loadErr = null;
try { eval(script); } catch (e) { loadErr = e; }
check("script loads without error", !loadErr);
if (loadErr) { console.error(loadErr); process.exit(1); }
check("keydown handler registered", typeof handlers.keydown === "function");

// 2. Main screen: only Enter or 1/2/3 start the game — Shift, Caps Lock and
//    stray letters must not. Enter starts with the default difficulty.
press("Shift");
press("CapsLock");
press("q");
check("Shift/CapsLock/stray letters don't start the game", rafCb === null);
press("Enter");
check("Enter starts the game from the menu (normal: 3 hearts)", rafCb !== null && els.lives.children.length === 3);
runFrames(2500); // let the unattended normal game run out
check("menu-started game reaches game over", els.overlay.innerHTML.includes("SPIEL VORBEI"));

// 2b. "1" starts leicht with 5 hearts.
press("1");
check("key 1 starts the game", rafCb !== null);
check("leicht: 5 hearts", els.lives.children.length === 5);
check("overlay hidden while playing", els.overlay.classList.contains("hidden"));
runFrames(5);
let typeErr = null;
try { press("a"); press("s"); press("d"); press("u"); } catch (e) { typeErr = e; }
check("stray letters during play don't crash", !typeErr);
if (typeErr) console.error(typeErr);

// 3. Let leicht run until game over (5 lives lost at the bottom).
runFrames(4000); // 4000 x 50 ms = 200 s of game time
check("leicht reaches game over", els.overlay.innerHTML.includes("SPIEL VORBEI"));
check("game-over screen shows the highscore board", els.overlay.innerHTML.includes("highscores"));

// 3b. Highscore board: best 10 per difficulty, sorted descending, kept separate.
// The seeded leicht list had 17 entries (incl. two tied score-10 rounds); the
// new round (score 0) must not push any of the top 10 off except the weakest
// seeded one, and the board caps at 10.
let hs = JSON.parse(store.get("typewriter-highscores"));
check("leicht board capped at 10", hs.leicht.length === 10);
check("leicht board sorted descending", hs.leicht.every((e, i) => i === 0 || hs.leicht[i - 1].score >= e.score));
check("leicht board keeps the best scores", hs.leicht[0].score === 15 && hs.leicht[9].score === 8);
check("tied scores are ordered by words descending",
  hs.leicht[5].score === 10 && hs.leicht[5].words === 25 &&
  hs.leicht[6].words === 7 && hs.leicht[7].words === undefined);

// 3c. Boss word: after every 15 completed words one appears alone, in red.
// Type the oldest (lowest) live word every frame batch until the score hits 15.
press("1");
check("boss game starts with 5 hearts", els.lives.children.length === 5);
let guard = 0;
while (parseInt(els.score.textContent || "0", 10) < 15 && guard++ < 3000) {
  const ws = liveWords();
  if (ws.length) for (const s of ws[0].children) press(s.textContent);
  runFrames(6);
}
check("15 completed words trigger the boss", parseInt(els.score.textContent || "0", 10) === 15);
check("solved counter tracks completed words", String(els.solved.textContent) === "15");
check("boss countdown banner shows after the 15th word", els["boss-countdown"].classList.contains("show"));
check("countdown starts at 3", els["boss-countdown-num"].textContent === "3");
check("field is cleared when the countdown starts", liveWords().length === 0);
runFrames(40); // 2 s of game time — the countdown is still running
check("no words spawn or fall during the countdown", liveWords().length === 0);
runFrames(30); // the countdown elapses (3 s total), the boss enters
check("countdown banner hides when the boss enters", !els["boss-countdown"].classList.contains("show"));
check("boss word is the only word on screen", liveWords().length === 1);
const bossEl = liveWords()[0];
check("boss word carries the boss class (red)", bossEl && bossEl.classList.contains("boss"));
const bossText = bossEl ? bossEl.children.map((s) => s.textContent).join("") : "";
check("boss word has at least 10 letters", bossText.length >= 10);
runFrames(200); // 10 s of game time
check("no normal words spawn while the boss is on screen", liveWords().length === 1);

// Beat the boss: it scores BOSS_POINTS (5), fireworks burst, and the next 15
// words fall faster.
for (const s of bossEl.children) press(s.textContent);
check("boss completion scores 5 points", parseInt(els.score.textContent, 10) === 20);
check("solved counter counts the boss word too", String(els.solved.textContent) === "16");
const popups = els.field.children.filter((el) => el.classList.contains("points-popup"));
check("'+5' popup appears when the boss word is cleared", popups.length === 1 && popups[0].textContent === "+5");
check("boss word marked done", bossEl.classList.contains("done"));
const sparks = els.field.children.filter((el) => el.classList.contains("spark"));
check("fireworks appear when the boss word disappears", sparks.length >= 30);

// Speed boost: measure the fall speed of the first post-boss word over 5 s of
// game time. With the x1.5 boost it must be ~48 px/s (leicht, score 20),
// without it 32 px/s — clearly separated.
runFrames(100);
const wsAfterBoss = liveWords();
check("words spawn again after the boss", wsAfterBoss.length >= 1);
const y1 = transformY(wsAfterBoss[0].style.transform);
runFrames(100);
const wsAfterBoss2 = liveWords();
const y2 = transformY(wsAfterBoss2[0].style.transform);
const fallSpeed = (y2 - y1) / 5; // 200 frames x 50 ms = 5 s
check("fall speed is boosted after the boss (~48 px/s)", fallSpeed > 44 && fallSpeed < 52);

// Let the boosted game run until game over so the following sections can
// restart from the game-over screen.
runFrames(3000);
check("post-boss game reaches game over", els.overlay.innerHTML.includes("SPIEL VORBEI"));
hs = JSON.parse(store.get("typewriter-highscores"));
check("highscore entry records the solved-words count", hs.leicht[0].score === 20 && hs.leicht[0].words === 16);
check("game-over table has a Wörter column", els.overlay.innerHTML.includes("Wörter"));

// 4. Game-over screen: "3" restarts as schwer with 2 hearts.
press("3");
check("key 3 restarts as schwer: 2 hearts", rafCb !== null && els.lives.children.length === 2);
check("solved counter resets on restart", String(els.solved.textContent) === "0");
runFrames(2500);
check("schwer reaches game over", els.overlay.innerHTML.includes("SPIEL VORBEI"));
hs = JSON.parse(store.get("typewriter-highscores"));
check("schwer board tracked separately", Array.isArray(hs.schwer) && hs.schwer.length === 1);
check("leicht board untouched by schwer game", hs.leicht.length === 10);

// 5. Game-over screen: "2" restarts as normal with 3 hearts; Enter replays too.
press("2");
check("key 2 restarts as normal: 3 hearts", rafCb !== null && els.lives.children.length === 3);
runFrames(2500);
check("normal reaches game over", els.overlay.innerHTML.includes("SPIEL VORBEI"));
hs = JSON.parse(store.get("typewriter-highscores"));
// Two normal rounds by now: the menu-start test in section 2 plus this one.
check("normal board tracked separately", Array.isArray(hs.normal) && hs.normal.length === 2);
press("Enter");
check("Enter restarts from game-over screen", rafCb !== null && els.lives.children.length === 3);

// 6. A boss word that reaches the floor costs BOSS_LIFE_LOSS (2) hearts —
//    double the penalty of a normal word. Spawn a boss, then let it fall
//    untyped and count the hearts lost.
runFrames(2500); // end the running normal game from section 5
check("boss-floor game reaches game over", els.overlay.innerHTML.includes("SPIEL VORBEI"));
press("1"); // fresh leicht game
check("boss-floor game starts with 5 hearts", els.lives.children.length === 5);
guard = 0;
while (parseInt(els.score.textContent || "0", 10) < 15 && guard++ < 3000) {
  const ws = liveWords();
  if (ws.length) for (const s of ws[0].children) press(s.textContent);
  runFrames(6);
}
runFrames(70); // let the 3-2-1 countdown elapse
check("boss-floor game spawns the boss", liveWords().some((el) => el.classList.contains("boss")));
const lostHearts = () => els.lives.children.filter((el) => el.classList.contains("lost")).length;
const lostBefore = lostHearts();
guard = 0;
while (lostHearts() - lostBefore < 2 && guard++ < 400) runFrames(5);
check("boss word reaching the floor costs 2 hearts", lostHearts() - lostBefore === 2);
check("the two lost hearts animate (just-lost)", els.lives.children.filter((el) => el.classList.contains("just-lost")).length === 2);
check("game continues after the boss floor penalty", els.overlay.classList.contains("hidden"));

// 7. B toggles boss words on/off in the menu; the setting applies to the
//    next round.
runFrames(4000); // let the leicht game run to game over
check("toggle test reaches game over", els.overlay.innerHTML.includes("SPIEL VORBEI"));
press("b");
check("B toggles boss words off (label AUS)", els["boss-state"].textContent === "AUS");
press("1"); // new leicht round with boss words disabled
let sawBoss = false;
guard = 0;
while (parseInt(els.score.textContent || "0", 10) < 16 && guard++ < 3000) {
  const ws = liveWords();
  if (ws.some((el) => el.classList.contains("boss"))) sawBoss = true;
  if (ws.length) for (const s of ws[0].children) press(s.textContent);
  runFrames(6);
}
check("no boss word appears while boss words are off", !sawBoss);
check("words keep scoring with boss words off", parseInt(els.score.textContent || "0", 10) >= 16);
runFrames(4000); // game over again
press("b");
check("B toggles boss words back on (label AN)", els["boss-state"].textContent === "AN");
press("1");
guard = 0;
while (parseInt(els.score.textContent || "0", 10) < 15 && guard++ < 3000) {
  const ws = liveWords();
  if (ws.length) for (const s of ws[0].children) press(s.textContent);
  runFrames(6);
}
runFrames(70); // let the 3-2-1 countdown elapse
check("boss word appears again after toggling on", liveWords().some((el) => el.classList.contains("boss")));

// 8. Hearts: with exactly one heart left it blinks (the red color itself is
//    CSS and can't be verified headlessly).
runFrames(4000); // end the running game from section 7
check("blink test reaches game over", els.overlay.innerHTML.includes("SPIEL VORBEI"));
press("3"); // schwer: 2 hearts
const aliveHearts = () => els.lives.children.filter((el) => !el.classList.contains("lost")).length;
check("schwer starts with 2 hearts", aliveHearts() === 2);
guard = 0;
while (aliveHearts() > 1 && guard++ < 4000) runFrames(5);
check("exactly one heart left", aliveHearts() === 1);
check("the last heart blinks", els.lives.children[0].classList.contains("blink"));

console.log(failures === 0 ? "\nALL CHECKS PASSED" : "\n" + failures + " CHECK(S) FAILED");
process.exit(failures ? 1 : 0);