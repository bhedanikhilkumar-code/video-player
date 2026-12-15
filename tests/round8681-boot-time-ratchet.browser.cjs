// Round 8681: a boot-time ratchet, so a slower start cannot ship green.
//
// The suite measured everything about the app except how long it takes to become usable. On 2026-12-15 the same
// measurement on two trees, three cold runs each, same machine, same method:
//
//   tag v35.9 (shipped four hours earlier):  2413/2325/2177 ms to the main flag, 3388/3293/3231 ms to the queue flag
//   main that evening:                      4060/3838/3870 ms to the main flag, 5263/4945/5033 ms to the queue flag
//
// That is 1.5-1.7 s more before the app can be used, on an empty library, and 235 green tests said nothing, because no
// test ever asked. Nothing here is a performance fix; this is the question being asked at last.
//
// What is measured: navigation start to the moment the app has both of its own boot flags - __vpMainOk325, set when
// the main script has run, and __vpLocalQueue443, set once the local file queue exists. The second is the point the
// app's own browser tests wait for before touching it, so it is the honest "usable" mark. Each run gets a fresh
// browser context: no cache, no stored settings, a first visitor.
//
// The median of three runs is compared with a committed baseline and a percentage tolerance, so the assertion says
// "slower than we accepted" rather than "slower than this machine happens to be today". The observed spread between
// three runs of one tree is 3-4%, so the tolerance is several times the noise.
//
// This is the only test in the suite that measures a number a person feels rather than a behaviour: the rest
// assert that something is true, this one asserts that it is fast enough, and it is the only one that would have
// caught 2026-12-15. Three readings of this one file against this one number tell the whole story - 5286 ms on the
// main with the regression (red), 3175 ms on the main after round 9140 moved the live region off the parse (green),
// 3293 ms on tag v35.9 where the number came from (green).
//
// Re-baselining is a deliberate act: change tests/boot-time-baseline.json in a commit that says why the number moved.
// Raising it to hide a regression is the thing this guard exists to stop.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const BASELINE = JSON.parse(fs.readFileSync(path.join(__dirname, 'boot-time-baseline.json'), 'utf8'));
const RUNS = 3;

// Round 8721: the guard measured an empty library only, and that is not the boot a returning user has. This is the
// library at its cap - 30 playlists, 210 items - seeded before any page script runs, so both boots are asserted and a
// change that buys empty-library time by costing populated-library time fails here instead of shipping.
const seedPopulated = () => {
  try {
    const pls = [];
    for (let i = 0; i < 30; i++) {
      const items = [];
      for (let j = 0; j < 7; j++) items.push({ id: 'id' + i + '_' + j + '0000000', title: 'Item ' + i + '-' + j });
      pls.push({ id: 'pl' + i, name: 'Playlist ' + i, items });
    }
    localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
  } catch (e) {}
};

const serve = () => new Promise((res, rej) => {
  const s = http.createServer((q, r) => {
    try {
      const rel = new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html';
      const file = path.join(ROOT, rel);
      if (!file.startsWith(ROOT) || !fs.existsSync(file)) { r.statusCode = 404; return r.end('no'); }
      r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.setHeader('Cache-Control', 'no-store');
      r.end(fs.readFileSync(file));
    } catch (e) { r.statusCode = 500; r.end('err'); }
  });
  s.once('error', rej);
  s.listen(0, '127.0.0.1', () => res(s));
});

(async () => {
  const server = await serve();
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const measure = async (seed) => {
    const out = [];
    for (let i = 0; i < RUNS; i++) {
      const ctx = await browser.newContext({ serviceWorkers: 'block' });
      // Record the instant the app sets each flag, not the instant a poller notices it.
      await ctx.addInitScript(() => {
        const hook = (name) => {
          let held;
          Object.defineProperty(window, name, {
            configurable: true,
            get() { return held; },
            set(v) { held = v; if (v && !window['__at' + name]) window['__at' + name] = performance.now(); },
          });
        };
        hook('__vpMainOk325');
        hook('__vpLocalQueue443');
      });
      if (seed) await ctx.addInitScript(seed);
      const page = await ctx.newPage();
      await page.goto(origin + '/', { waitUntil: 'commit' });
      await page.waitForFunction(() => window.__at__vpLocalQueue443 > 0, null, { timeout: 60000 });
      out.push(await page.evaluate(() => ({
        main: Math.round(window.__at__vpMainOk325 || 0),
        queue: Math.round(window.__at__vpLocalQueue443 || 0),
      })));
      await ctx.close();
    }
    return out;
  };
  let runs = [], populated = [];
  try {
    runs = await measure(null);
    populated = await measure(seedPopulated);
  } finally {
    await browser.close();
    server.close();
  }

  const usable = runs.map((r) => r.queue).sort((a, b) => a - b);
  const median = usable[Math.floor(usable.length / 2)];
  const spreadPct = Math.round((usable[usable.length - 1] - usable[0]) / usable[0] * 100);
  const baseline = BASELINE.medianMs;
  const tolerance = BASELINE.tolerancePct;
  const ceiling = Math.round(baseline * (1 + tolerance / 100));
  const detail = `usable runs ${runs.map((r) => r.queue).join('/')} ms, main-flag runs ${runs.map((r) => r.main).join('/')} ms, median ${median} ms, spread ${spreadPct}%, baseline ${baseline} ms recorded on ${BASELINE.recordedOn}, tolerance ${tolerance}% (ceiling ${ceiling} ms)`;

  assert.ok(median <= ceiling, `the app took ${median} ms to become usable, past the ${ceiling} ms this baseline allows - ${detail}`);
  // A spread this wide means the box was busy, and the median is not worth reading as the app's speed either way.
  assert.ok(spreadPct <= 40, `the three runs disagree by ${spreadPct}%, too wide to read the median as the app's speed - ${detail}`);

  console.log(`PASS round 8681: the app becomes usable in ${median} ms on an empty library, cold - ${detail}`);

  // The populated boot, held to its own recorded number. Measured on main at 5deb2cbf before any boot-cost change:
  // 2240/2120/2205 ms usable and 1639/1585/1648 ms to the main flag by this file's own method. A throwaway script
  // timing the same seeded boot with Date.now() around goto and waitForFunction read nearly double that, because it
  // timed the harness too - the instrument that is committed is the one that counts.
  const popUsable = populated.map((r) => r.queue).sort((a, b) => a - b);
  const popMedian = popUsable[Math.floor(popUsable.length / 2)];
  const popMainSorted = populated.map((r) => r.main).sort((a, b) => a - b);
  const popMainMedian = popMainSorted[Math.floor(popMainSorted.length / 2)];
  const popBase = BASELINE.populated;
  const popCeiling = Math.round(popBase.medianMs * (1 + popBase.tolerancePct / 100));
  const popDetail = `populated usable runs ${populated.map((r) => r.queue).join('/')} ms, main-flag runs ${populated.map((r) => r.main).join('/')} ms, median ${popMedian} ms, main-flag median ${popMainMedian} ms, baseline ${popBase.medianMs} ms recorded on ${popBase.recordedOn}, tolerance ${popBase.tolerancePct}% (ceiling ${popCeiling} ms)`;
  assert.ok(popMedian <= popCeiling, `the app took ${popMedian} ms to become usable with 30 playlists and 210 items, past the ${popCeiling} ms this baseline allows - ${popDetail}`);
  console.log(`PASS round 8721: the app becomes usable in ${popMedian} ms with 30 playlists and 210 items, cold - ${popDetail}`);
})().catch((e) => { console.error(e && e.message || e); process.exit(1); });
