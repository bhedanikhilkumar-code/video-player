// Round 17323 (w11): these history rows used ids 'v1'/'v2', which validItem() drops, so the stats card was checked on an
// empty history. Real 11-character ids now, so the card carries real numbers in one language.
// Round 8732: the whole Watch stats card, not one line of it, in the reader's language.
//
// Round 8731 fixed two lines by reading them; this round read the entire card instead - every visible string in
// #statsBox - and did it seven times per language, because a row registered by a block that runs after the card paints
// fails depending on what ran first. Over seven runs in Hindi and seven in Gujarati, exactly two words were still
// English: "usual day" in the yesterday line ("usual day 18 मि (4 दिवस)") and "Off" on the hours chips. Both were
// registered by blocks far below the card (lines 31711 and 45262/62672) and both already had words in the app.
//
// After the fix the same seven-run reading is empty in both languages. This test does two runs per language, which is
// enough to catch a row that is late every time and cheap enough for the gate; the seven-run reading is in the lane note.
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

const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const back = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const SEED = { total: 96430, plays: 9, videos: { v1: { secs: 3725 }, v2: { secs: 1800 }, v3: { secs: 905 } }, days: {}, hours: {} };
SEED.days[dk(back(0))] = 3725; SEED.days[dk(back(1))] = 1800; SEED.days[dk(back(2))] = 905;
const pm = new Date(); pm.setDate(1); pm.setMonth(pm.getMonth() - 1);
for (const d of [3, 10, 17]) { const x = new Date(pm.getFullYear(), pm.getMonth(), d); SEED.days[dk(x)] = 1200; }
for (let h = 0; h < 24; h++) SEED.hours[h] = (h === 20) ? 5400 : (h === 9 ? 3600 : 0);

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

  for (const lang of ['hi', 'gu']) {
    for (let run = 1; run <= 2; run++) {
      const ctx = await browser.newContext({ serviceWorkers: 'block' });
      await ctx.addInitScript(([st, lg]) => {
        try {
          localStorage.setItem('vp-stats.v1', JSON.stringify(st));
          localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'vvvvvvvvvv1', title: 'A', ts: Date.now() - 3e6, t: 3725, dur: 4000, done: true }, { id: 'vvvvvvvvvv2', title: 'B', ts: Date.now() - 9e6, t: 1800, dur: 1800, done: true }], favs: [], queue: [], later: [] }));
          localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg }));
        } catch (e) {}
      }, [SEED, lang]);
      const p = await ctx.newPage();
      await p.goto(origin + '/', { waitUntil: 'commit' });
      await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
      await p.waitForTimeout(600);
      const opened = await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (!b) return false; b.click(); return true; });
      assert.equal(opened, true, 'no stats button');
      await p.waitForTimeout(500);
      const card = await p.evaluate(() => { const box = document.getElementById('statsBox'); return box ? box.innerText.replace(/\n+/g, ' | ') : ''; });
      const latin = [...new Set((card.replace(/YouTube/g, '').match(/[A-Za-z][A-Za-z'’\-]+/g) || []))];
      check(lang + ' run ' + run + ': the whole card is in the chosen language', () => {
        assert.ok(card.length > 200, 'the card did not render (' + card.length + ' chars)');
        assert.deepEqual(latin, [], 'English left on the card: ' + JSON.stringify(latin));
      });
      await ctx.close();
    }
  }

  await browser.close();
  srv.close();
  if (failed) { console.log('round 8732: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8732: PASS');
})().catch(e => { console.log('round 8732: harness error ' + e.message); process.exit(2); });
