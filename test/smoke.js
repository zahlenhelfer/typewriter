// Headless smoke test for the Typewriter game (../index.html).
// Stubs just enough DOM to load the game script and simulate keypresses:
// start via 1/2/3, hearts per difficulty, game over, restart paths.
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
    style: {},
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
    appendChild(c) { el.children.push(c); return c; },
    remove() {},
    addEventListener() {},
  };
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
global.performance = { now: () => Date.now() };
const store = new Map();
global.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => { store.set(k, String(v)); },
  removeItem: (k) => { store.delete(k); },
};
// Seed 15 previous leicht scores (unsorted) so the board's cap/sort can be verified.
store.set("typewriter-highscores", JSON.stringify({
  leicht: [5, 4, 3, 2, 1, 9, 8, 7, 6, 15, 14, 13, 12, 11, 10].map((score) => ({ score, date: "01.01.2026" })),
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
  let t = Date.now();
  for (let i = 0; i < n && rafCb; i++) { t += 50; rafCb(t); }
}

// 1. Script must load without throwing.
let loadErr = null;
try { eval(script); } catch (e) { loadErr = e; }
check("script loads without error", !loadErr);
if (loadErr) { console.error(loadErr); process.exit(1); }
check("keydown handler registered", typeof handlers.keydown === "function");

// 2. Main screen: "1" starts leicht with 5 hearts.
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
// The seeded leicht list had 15 entries; the new round (score 0) must not push
// any of the top 10 off except the weakest seeded one, and the board caps at 10.
let hs = JSON.parse(store.get("typewriter-highscores"));
check("leicht board capped at 10", hs.leicht.length === 10);
check("leicht board sorted descending", hs.leicht.every((e, i) => i === 0 || hs.leicht[i - 1].score >= e.score));
check("leicht board keeps the best scores", hs.leicht[0].score === 15 && hs.leicht[9].score === 6);

// 4. Game-over screen: "3" restarts as schwer with 2 hearts.
press("3");
check("key 3 restarts as schwer: 2 hearts", rafCb !== null && els.lives.children.length === 2);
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
check("normal board tracked separately", Array.isArray(hs.normal) && hs.normal.length === 1);
press("Enter");
check("Enter restarts from game-over screen", rafCb !== null && els.lives.children.length === 3);

console.log(failures === 0 ? "\nALL CHECKS PASSED" : "\n" + failures + " CHECK(S) FAILED");
process.exit(failures ? 1 : 0);