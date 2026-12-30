// Round 8774 (w6): the Stall watch chip said "on" over a store that never took the change.
//
// The chip flips its own flag, writes vp-stall295.v1 inside a try/catch that swallows the refusal, then paints and
// announces the new state. With the store refusing, the chip read "Stall watch: on" while the store held the old value,
// so the next open put it back - the same shape as round 8771's prefs chip and round 8773's library. The write now
// decides: if the store refuses, the flag does not move, the chip keeps the word that is true, and the app's own storage
// sentence says why.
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
  // Seed only when the key is absent: an addInitScript runs on every navigation.
  await ctx.addInitScript(() => { try {
    if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
    window.__refuseStall = 0;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-stall295.v1' && window.__refuseStall > 0) { window.__refuseStall--; throw new DOMException('quota', 'QuotaExceededError'); }
      return orig.apply(this, arguments);
    };
  } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });

  const read = () => p.evaluate(() => {
    const btn = document.getElementById('wdBtn295');
    const t = document.getElementById('vpToast');
    return {
      word: btn ? (btn.textContent || '').replace(/\s+/g, ' ').trim() : null,
      pressed: btn ? btn.getAttribute('aria-pressed') : null,
      stored: localStorage.getItem('vp-stall295.v1'),
      toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''
    };
  });
  // The chip sits in a card that is on the page but not visible in this viewport, so this presses it in-page with
  // el.click(). That fires the handler but dispatches no pointerdown, which only matters for the warning's rate limit -
  // and the first refusal in a fresh page is never limited.
  const click = async () => { await p.evaluate(() => { const b = document.getElementById('wdBtn295'); if (b) b.click(); }); };

  const before = await read();
  assert.ok(before.word && /stall watch/i.test(before.word), 'the chip is on the page and names the watch: ' + JSON.stringify(before));
  assert.match(before.word, /:\s*on$/i, 'it starts on, because no choice is stored yet: ' + JSON.stringify(before));

  // 1. The store refuses the write that would turn it off: the chip must keep saying on, because that is still the truth.
  await p.evaluate(() => { window.__refuseStall = 1; const t = document.getElementById('vpToast'); if (t) { t.textContent = ''; t.classList.remove('show'); } });
  await click();
  const refused = await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return /could not save/i.test(txt) ? txt : null;
  }, null, { timeout: 12000 }).then((h) => h.jsonValue());
  assert.match(refused, /could not save/i, 'a refused save is said out loud: ' + refused);
  const afterRefused = await read();
  assert.equal(afterRefused.stored, null, 'the store kept no choice, so the write really was refused: ' + JSON.stringify(afterRefused));
  assert.match(afterRefused.word, /:\s*on$/i, 'the chip keeps the word that is true now, not the one that failed to save: ' + JSON.stringify(afterRefused));
  assert.doesNotMatch(afterRefused.toast, /stall watch: off/i, 'and nothing announced a change that did not happen: ' + afterRefused.toast);

  // 2. A write the store accepts still works, and the chip says so.
  await click();
  await p.waitForTimeout(400);
  const saved = await read();
  assert.equal(saved.stored, '0', 'an accepted write is kept: ' + JSON.stringify(saved));
  assert.match(saved.word, /:\s*off$/i, 'and the chip says off: ' + JSON.stringify(saved));

  // 3. The reload agrees, because the chip never left the store's truth.
  await p.reload({ waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  const after = await read();
  assert.match(after.word || '', /:\s*off$/i, 'after a reload the chip still says what the store holds: ' + JSON.stringify(after));

  await browser.close(); srv.close();
  console.log('round8774: the stall-watch chip does not say on over a refused save -', JSON.stringify({ before, afterRefused, saved, after }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
