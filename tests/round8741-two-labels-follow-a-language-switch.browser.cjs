// Round 8741: two labels that are right on a boot and never correct on a language switch.
//
// Measured on a live page with a local file loaded and every details panel open: boot in English, click the language
// button, settle six seconds, and two labels are still English - and still English at eight seconds, so it is not the
// deferred repaint, it is that nothing repaints them.
//
//   #statsBox > #statsSecTotals > #statsTotal - "Nothing counted yet. Watch a video and your stats appear here."
//   #lpLoopBox > #lpLadderRow7554 > button[data-step="0"] - "Off" (the speed-ladder step chip)
//
// Both read in the reader's language on a boot in that language, which is why nothing found them until the switch
// state was read: the rows exist, the painters ran once with the saved language, and neither painter was on the
// language list, so a switch left them behind.
//
// Asserted, for hi and for gu, on a live page with a file loaded: after the switch the stats total reads in the
// reader's language, is not blanked and is not duplicated (a repaint that replaced the element rather than its text
// would trade an English sentence for a missing one); the ladder's off chip reads in the reader's language; and with a
// step chosen - the chip's on state, "+5%" - the chip stays numeric while the off chip beside it still turns, so a
// repaint that only handled one state would fail here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const VIDEO = process.env.VP_VIDEO || '/tmp/fix8737.mp4';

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
  const total = document.getElementById('statsTotal');
  const box = document.getElementById('statsBox');
  const chips = Array.prototype.slice.call(document.querySelectorAll('#lpLadderRow7554 button[data-step]'));
  const off = chips.filter((c) => String(c.dataset.step) === '0')[0];
  const step = chips.filter((c) => String(c.dataset.step) !== '0')[0];
  return {
    total: total ? (total.textContent || '').trim() : null,
    totals: box ? box.querySelectorAll('#statsTotal').length : 0,
    off: off ? (off.textContent || '').trim() : null,
    step: step ? (step.textContent || '').trim() : null,
    stepValue: step ? String(step.dataset.step) : null,
    chips: chips.length
  };
};

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
  const read = {};

  for (const lang of ['hi', 'gu']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    if (fs.existsSync(VIDEO)) await p.setInputFiles('#lpFile', VIDEO);
    await p.waitForTimeout(1500);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(400);
    read[lang + '|en'] = await p.evaluate(READ);
    // the switch under test: the button cycles en -> hi -> gu, so click until the page says it is in the language
    for (let i = 0; i < 3; i++) {
      if ((await p.evaluate(() => document.documentElement.lang)) === lang) break;
      await p.click('#langBtn');
      await p.waitForTimeout(1500);
    }
    await p.waitForTimeout(3000);
    read[lang + '|switched'] = await p.evaluate(READ);
    // the on-state: choose a step, then switch to the next language and read again
    await p.evaluate(() => { const c = Array.prototype.slice.call(document.querySelectorAll('#lpLadderRow7554 button[data-step]')).filter((x) => String(x.dataset.step) !== '0')[0]; if (c) c.click(); });
    await p.waitForTimeout(300);
    // cycle one step away from this language and back, so the chip is repainted by a real switch in each direction
    await p.click('#langBtn');
    await p.waitForTimeout(1500);
    for (let i = 0; i < 3; i++) {
      if ((await p.evaluate(() => document.documentElement.lang)) === lang) break;
      await p.click('#langBtn');
      await p.waitForTimeout(1500);
    }
    await p.waitForTimeout(2000);
    read[lang + '|onstate'] = await p.evaluate(READ);
    await ctx.close();
  }
  srv.close();

  const indic = { hi: /[\u0900-\u097F]/, gu: /[\u0A80-\u0AFF]/, en: /[A-Za-z]/ };
  const latin = (t) => (t || '').replace(/YouTube/g, '').match(/[A-Za-z][A-Za-z'’\-]+/g) || [];

  check('the two labels rendered and read English before the switch', () => {
    for (const lang of ['hi', 'gu']) {
      const r = read[lang + '|en'];
      assert.ok(r.total && /[A-Za-z]{3,}/.test(r.total), lang + ': the stats total should read English before the switch, got ' + JSON.stringify(r.total));
      assert.ok(r.off === 'Off', lang + ': the ladder off chip should read "Off" before the switch, got ' + JSON.stringify(r.off));
      assert.ok(r.chips >= 2, lang + ': the ladder chips should be built, found ' + r.chips);
    }
  });

  for (const lang of ['hi', 'gu']) {
    check(lang + ': the stats total reads in the reader\'s language after a switch', () => {
      const r = read[lang + '|switched'];
      assert.ok(r.total, 'the stats total is gone');
      assert.deepEqual(latin(r.total), [], 'still English: ' + JSON.stringify(r.total));
      assert.ok(indic[lang].test(r.total), 'not in the reader\'s script: ' + JSON.stringify(r.total));
    });
    check(lang + ': the stats total is not blanked or duplicated by the repaint', () => {
      const r = read[lang + '|switched'];
      assert.ok(r.total && r.total.length > 10, 'the total line went blank: ' + JSON.stringify(r.total));
      assert.equal(r.totals, 1, 'there should be exactly one #statsTotal, found ' + r.totals);
    });
    check(lang + ': the ladder off chip reads in the reader\'s language after a switch', () => {
      const r = read[lang + '|switched'];
      assert.ok(indic[lang].test(r.off || ''), 'still English: ' + JSON.stringify(r.off));
    });
    check(lang + ': the chip keeps the reader\'s language with a step chosen (the on state)', () => {
      const r = read[lang + '|onstate'];
      assert.ok(indic[lang].test(r.off || ''), 'the off chip went back to English: ' + JSON.stringify(r.off));
      assert.ok(r.step && latin(r.step).length === 0, 'the chosen step chip should stay numeric, got ' + JSON.stringify(r.step));
    });
  }

  await browser.close();
  if (failed) { console.log('round 8741: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8741: PASS');
})().catch(e => { console.log('round 8741: harness error ' + e.message); process.exit(2); });
