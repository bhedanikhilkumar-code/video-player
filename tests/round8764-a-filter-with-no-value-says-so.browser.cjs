// Round 8764 (w6): a filter typed without a value was answered as if a word had been typed.
//
// Typing "channel:" (or "is:", "has:", "tag:") into the library search is a filter with nothing after the colon. The
// line answered "Nothing matches. Try another word." - advice that cannot work, because no word can rescue an operator
// that has no value, and the person's word was never the problem. The app already tells a query of only operators
// ("channel:zzzz") apart from a plain miss ("Nothing matches these rules."); this is the third case and it gets its own
// sentence, naming the one thing that fixes it.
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
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  // A library with rows in it, so "nothing matches" is about the query and not an empty list.
  for (const id of ['M7lc1UVf-VE', 'aqz-KE-bpKQ']) {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + id);
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button')).find((x) => /Add to queue/i.test(x.textContent || '')); if (b) b.click(); });
    await p.waitForTimeout(600);
  }
  const rows = await p.evaluate(() => document.querySelectorAll('#queueList li, #queueList .qrow').length);
  assert.ok(rows > 0, 'the library must hold rows before the search is read');

  const say = async (q) => {
    await p.evaluate((q) => { const e = document.getElementById('libSearch'); e.value = q; e.dispatchEvent(new Event('input', { bubbles: true })); }, q);
    await p.waitForTimeout(700);
    return p.evaluate(() => { const m = document.getElementById('libSearchMsg'); return m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  };

  // 1. A filter with no value: the sentence has to name the missing value, not the word.
  for (const q of ['channel:', 'is:', 'has:', 'tag:']) {
    const said = await say(q);
    assert.doesNotMatch(said, /try another word/i, q + ' must not blame the word when the filter has no value: ' + said);
    assert.match(said, /after the colon/i, q + ' names what is missing: ' + said);
  }

  // 2. The two cases that were already right must stay right.
  const plainMiss = await say('zzzznothing');
  assert.match(plainMiss, /try another word/i, 'a plain word that misses still says so: ' + plainMiss);
  const opMiss = await say('channel:zzzzunknown');
  assert.match(opMiss, /these rules/i, 'a filter with a value that misses still says so: ' + opMiss);

  await browser.close(); srv.close();
  console.log('round8764: a filter with no value names the missing value, and the two older sentences are unchanged');
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
