// Round 8737: the help panel's first paint in Hindi or Gujarati.
//
// Measured on the Help section, visible text only, with the language set to Hindi and then Gujarati: of 157 Latin
// strings on the English page, 20 stay Latin in hi and gu, and sixteen of those are brand and key names (YouTube,
// TikTok, TED, SoundCloud, Streamable, Return YouTube Dislike, A/B/X/Y, LB/RB, D-pad, Start, PIN, is:short). Four are
// app text that should have been translated: the Easier reading label, the "Player" chip under When the app opens, the
// keyboard practice card's question line and its Next question button, and the shortcut names in the keymap grid.
//
// The cause is ordering, not a missing row. The boot's language pass runs mid-bundle; T() reads the saved language and
// is right from the first line, but the translation table keeps growing afterwards - the row for "Easier reading
// (wider letter and line spacing)" lands later in the bundle, "Player" and "Next question" too - so the painters that
// ran before those rows existed left English on screen, and because they register after the pass nothing repainted
// them until someone switched language. One click on the language button flips all four, which is how the rows were
// proved right and only the first paint wrong.
//
// Asserted: in hi and gu the four labels carry no Latin word, English still shows English, and running the boot-end
// repaint a second time leaves every one of them unchanged (the pass is idempotent).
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

const READ = () => {
  const txt = (id) => { const el = document.getElementById(id); return el ? (el.textContent || '').trim() : ''; };
  const chips = document.getElementById('startViewChips318');
  const player = chips ? Array.prototype.filter.call(chips.querySelectorAll('.chip'), (c) => c.dataset.v === 'player')[0] : null;
  const km = document.getElementById('kmGrid');
  return {
    easy: txt('a11yEasyT'),
    player: player ? (player.textContent || '').trim() : '',
    question: txt('practiceQuestion'),
    next: txt('practiceNext'),
    kmNames: km ? Array.prototype.map.call(km.querySelectorAll('.km-name'), (n) => (n.textContent || '').trim()) : []
  };
};

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
  const read = {};
  const again = {};

  for (const lang of ['en', 'hi', 'gu']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript((lg) => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg })); } catch (e) {} }, lang);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    read[lang] = await p.evaluate(READ);
    if (lang === 'hi') {
      again[lang] = await p.evaluate(() => {
        (window.__vpLateLang8737 || []).forEach((f) => { try { f(); } catch (e) {} });
        (window.__vpLateLang8737 || []).forEach((f) => { try { f(); } catch (e) {} });
        return (function () {
          const txt = (id) => { const el = document.getElementById(id); return el ? (el.textContent || '').trim() : ''; };
          const chips = document.getElementById('startViewChips318');
          const player = chips ? Array.prototype.filter.call(chips.querySelectorAll('.chip'), (c) => c.dataset.v === 'player')[0] : null;
          return { easy: txt('a11yEasyT'), player: player ? (player.textContent || '').trim() : '', next: txt('practiceNext') };
        })();
      });
    }
    await ctx.close();
  }
  srv.close();

  const latin = (t) => (t.replace(/YouTube/g, '').match(/[A-Za-z][A-Za-z'’\-]+/g) || []);

  check('all four labels are on the page and read English in English', () => {
    assert.ok(read.en.easy.length > 5, 'Easier reading label missing: ' + JSON.stringify(read.en.easy));
    assert.ok(read.en.player.length > 2, 'start-view Player chip missing: ' + JSON.stringify(read.en.player));
    assert.ok(read.en.next.length > 2, 'Next question button missing: ' + JSON.stringify(read.en.next));
    assert.ok(read.en.kmNames.length > 3, 'keymap names missing: ' + JSON.stringify(read.en.kmNames.slice(0, 5)));
    assert.ok(latin(read.en.easy).length > 2 && latin(read.en.next).length > 0, 'English page should read English: ' + JSON.stringify(read.en));
  });

  for (const lang of ['hi', 'gu']) {
    check(lang + ': the Easier reading label is in the reader\'s language', () => assert.deepEqual(latin(read[lang].easy), [], 'reads ' + JSON.stringify(read[lang].easy)));
    check(lang + ': the start-view Player chip is in the reader\'s language', () => assert.deepEqual(latin(read[lang].player), [], 'reads ' + JSON.stringify(read[lang].player)));
    check(lang + ': the practice card asks its question in the reader\'s language', () => assert.deepEqual(latin(read[lang].question), [], 'reads ' + JSON.stringify(read[lang].question)));
    check(lang + ': the Next question button is in the reader\'s language', () => assert.deepEqual(latin(read[lang].next), [], 'reads ' + JSON.stringify(read[lang].next)));
    check(lang + ': the keymap grid names the shortcuts in the reader\'s language', () => {
      const left = read[lang].kmNames.filter((n) => latin(n).length > 0);
      assert.deepEqual(left, [], 'still Latin: ' + JSON.stringify(left.slice(0, 5)));
    });
  }

  check('running the boot-end repaint twice leaves the labels exactly as they were', () => {
    assert.equal(again.hi.easy, read.hi.easy);
    assert.equal(again.hi.player, read.hi.player);
    assert.equal(again.hi.next, read.hi.next);
  });

  await browser.close();
  if (failed) { console.log('round 8737: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8737: PASS');
})().catch(e => { console.log('round 8737: harness error ' + e.message); process.exit(2); });
