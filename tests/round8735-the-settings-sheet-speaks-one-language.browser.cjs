// Round 8735: the settings sheet's two pause checkboxes, one above the other.
//
// Measured on the settings block with the language set to Hindi and then Gujarati: "Pause when I leave this tab" reads
// "टैब छोड़ने पर रोकें" / "ટૅબ છોડું ત્યારે રોકો" while the box directly under it read "Pause when another tab plays" in
// both - one line in the reader's language and its twin in English. The cause is that the second goes through T() and
// had no row in any table, while the first is an index.html row that translates.
//
// Asserted in hi and gu: both pause labels carry no Latin word, and the settings hint above them stays translated so a
// fix cannot pass by leaving the sheet half-done.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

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

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
  const read = {};

  for (const lang of ['en', 'hi', 'gu']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript((lg) => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg })); } catch (e) {} }, lang);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    read[lang] = await p.evaluate(() => ({
      auto: (document.getElementById('autoPauseT') || {}).textContent || '',
      cross: (document.getElementById('crossPauseT') || {}).textContent || '',
      hint: (document.getElementById('settingsHint') || {}).textContent || ''
    }));
    await ctx.close();
  }
  srv.close();

  check('the two labels are on the page and say different things in English', () => {
    assert.ok(read.en.auto.length > 5 && read.en.cross.length > 5, 'labels missing: ' + JSON.stringify(read.en));
    assert.notEqual(read.en.auto, read.en.cross);
  });
  const latin = (t) => (t.replace(/YouTube/g, '').match(/[A-Za-z][A-Za-z'’\-]+/g) || []);
  for (const lang of ['hi', 'gu']) {
    check(lang + ': the first pause label is in the reader\'s language', () => assert.deepEqual(latin(read[lang].auto), [], 'reads ' + JSON.stringify(read[lang].auto)));
    check(lang + ': the second pause label is in the reader\'s language too', () => assert.deepEqual(latin(read[lang].cross), [], 'reads ' + JSON.stringify(read[lang].cross)));
    check(lang + ': the settings hint above them is still translated', () => assert.deepEqual(latin(read[lang].hint), [], 'hint reads ' + JSON.stringify(read[lang].hint.slice(0, 80))));
  }

  await browser.close();
  if (failed) { console.log('round 8735: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8735: PASS');
})().catch(e => { console.log('round 8735: harness error ' + e.message); process.exit(2); });
