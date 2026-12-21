/* Round 13186 (w3-storage): GUARD-BUDGET: 120 s - measured, not chosen. Run alone on this box (1 CPU, Asia/Kolkata, 2026-12-21) it passed
   in 36 s, 34 s and 36 s, and 41 s with scripts/ci-static.test.cjs running beside it. It declared no budget before this, so it
   inherited land.py's 30 s default - below every one of those readings - and a landing that sampled it read a budget failure
   and excused it by name. A guard that cannot be sampled protects nothing; 120 s is three times the worst reading. */
// Round 8738: the dock panels' reason lines - the half of the why-line table that never existed.
//
// Measured on the built page in Hindi and Gujarati, with the video mounted (?v=) and on a bare load: the disabled-control
// helper wrote 23 reason lines and fifteen of the sentences behind them had no translation row in any table, so they
// read in English inside otherwise Hindi and Gujarati panels, and a language switch could not fix them because T() had
// nothing to find. The helper's own guard could already name them - __vpWhyMissingRows() returned exactly those fifteen
// on the unpatched tree - but no test ever asked it on the dock, only on the media-import card.
//
// The fifteen: Jump somewhere in the video first / Load a YouTube video first - its channel is not known yet / Start the
// stopwatch first / Start the timer first / Press Start first / Arm the cues first / Add a cue first / Start the circuit
// first / Preview a circuit file first / Type a search or pick a video first / Save a loop for this item first / Add a
// loop first / Add a loop to the circuit first / Save a circuit preset first / Turn quiet hours on first.
//
// Asserted in hi and gu, in both states: the guard reports no sentence without rows, and every reason line that reads
// English on the English page reads in the reader's language here - visible or not, since these lines sit inside the
// dock, which is hidden until a video is mounted.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const STATES = [{ name: 'video mounted', query: '/?v=dQw4w9WgXcQ' }, { name: 'bare load', query: '/' }];

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const READ = () => {
  const lines = {};
  Array.prototype.forEach.call(document.querySelectorAll('.why'), (e) => {
    if (e.id) lines[e.id] = (e.textContent || '').trim();
  });
  return {
    lines,
    missing: window.__vpWhyMissingRows ? window.__vpWhyMissingRows() : ['no hook'],
    used: (window.__vpWhyUsed || []).length,
    dockMounted: (function () { const c = document.getElementById('controls'); return !!c && !c.hidden; })()
  };
};

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
  const read = {};

  for (const lang of ['en', 'hi', 'gu']) {
    for (const state of STATES) {
      const ctx = await browser.newContext({ serviceWorkers: 'block' });
      await ctx.addInitScript((lg) => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg })); } catch (e) {} }, lang);
      const p = await ctx.newPage();
      await p.goto(origin + state.query, { waitUntil: 'commit' });
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      await p.waitForTimeout(1800);
      read[lang + '|' + state.name] = await p.evaluate(READ);
      await ctx.close();
    }
  }
  srv.close();

  const indic = { hi: /[\u0900-\u097F]/, gu: /[\u0A80-\u0AFF]/ };
  const enLines = {};
  for (const state of STATES) Object.assign(enLines, read['en|' + state.name].lines);

  check('the reason lines rendered in both states and the English page shows them in English', () => {
    // The ?v= mount waits on the YouTube frame, which needs the network, so the dock itself is not asserted - the
    // reason lines are in the page either way, and that is what this round is about. Both states are read so the
    // reading covers the lines a mounted video reveals as well as the ones a bare load leaves behind.
    for (const state of STATES) {
      assert.ok(read['en|' + state.name].used >= 10, state.name + ': the helper wrote only ' + read['en|' + state.name].used + ' sentences');
    }
    const english = Object.values(enLines).filter((t) => /[A-Za-z]{3,}/.test(t));
    assert.ok(english.length >= 20, 'only ' + english.length + ' English reason lines were on the page');
  });

  for (const lang of ['hi', 'gu']) {
    for (const state of STATES) {
      const got = read[lang + '|' + state.name];
      check(lang + ' (' + state.name + '): no reason line is left without a translation row', () => {
        assert.deepEqual(got.missing, [], 'sentences with no rows: ' + JSON.stringify(got.missing));
      });
      check(lang + ' (' + state.name + '): every reason line the English page showed reads in ' + (lang === 'hi' ? 'Hindi' : 'Gujarati'), () => {
        const wrong = [];
        for (const [id, en] of Object.entries(enLines)) {
          if (!/[A-Za-z]{3,}/.test(en)) continue;
          const now = got.lines[id];
          if (!now) continue;
          if (!indic[lang].test(now)) wrong.push(id + ' = "' + now + '"');
        }
        assert.deepEqual(wrong, [], 'still English: ' + wrong.slice(0, 6).join(' | '));
      });
    }
  }

  await browser.close();
  if (failed) { console.log('round 8738: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8738: PASS');
})().catch(e => { console.log('round 8738: harness error ' + e.message); process.exit(2); });
