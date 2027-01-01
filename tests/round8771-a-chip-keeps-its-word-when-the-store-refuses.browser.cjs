// Round 8771 (w6): a chip said "on" over a store that never took the change.
//
// The state chips are honest about what the store holds - until the store refuses the write. savePrefs() caught the
// refusal, warned, and returned false, and every chip handler ignored the answer: it flipped the preference in memory,
// repainted, and announced the new state. The store still held the old one, so a reload put the chip back, and the
// person was told a change had happened that had not. Same shape as round 9434's error log swallowing a refused write:
// the app knew, and the screen said otherwise. Now a refused write puts the in-memory preference back to what the store
// holds, so the chip keeps its true word and the toast that follows reads the state that is actually true.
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
  // Seed only when the key is absent: an addInitScript runs on every navigation, and a seed that rewrites the store on
  // reload makes every setting look non-persistent.
  await ctx.addInitScript(() => { try {
    if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
    // A store that refuses the next N prefs writes, and nothing else. Only the prefs key is touched, so the app still
    // boots and every other write in the page works.
    window.__refusePrefsWrites = 0;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-prefs.v1' && window.__refusePrefsWrites > 0) { window.__refusePrefsWrites--; throw new DOMException('quota', 'QuotaExceededError'); }
      return orig.apply(this, arguments);
    };
  } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });

  const read = () => p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    const chip = document.getElementById('spoilerBtn');
    const t = document.getElementById('vpToast');
    return {
      word: chip ? (chip.textContent || '').replace(/\s+/g, ' ').trim() : null,
      pressed: chip ? chip.getAttribute('aria-pressed') : null,
      stored: prefs.spoiler285 === true,
      toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''
    };
  });
  // A real pointer click, not el.click(): the person's own press is what may clear the refusal warning's limiter, and a
  // programmatic click would not prove anything about that.
  const click = async () => {
    await p.evaluate(() => { const b = document.getElementById('spoilerBtn'); if (b) b.scrollIntoView({ block: 'center' }); });
    await p.click('#spoilerBtn', { timeout: 8000 });
  };

  const before = await read();
  assert.equal(before.stored, false, 'the run starts with the preference off in the store');

  // 1. The store refuses the write that would turn it on.
  await p.evaluate(() => { window.__refusePrefsWrites = 1; });
  await click();
  await p.waitForTimeout(400);
  const refusedOn = await read();
  assert.equal(refusedOn.stored, false, 'the store kept the old value, so the write really was refused');
  assert.equal(refusedOn.pressed, 'false', 'the chip does not claim a state the store refused: ' + JSON.stringify(refusedOn));
  assert.match(refusedOn.word || '', /:\s*off$/i, 'the chip keeps its true word after a refused write: ' + JSON.stringify(refusedOn));
  assert.doesNotMatch(refusedOn.toast || '', /titles hidden/i, 'and nothing announced a change that did not happen: ' + refusedOn.toast);

  // The app's own sentence for a refused write reaches the screen too - it defers 900 ms, so wait for it rather than
  // reading at a fixed moment and calling a working warning silent.
  const warned = await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return /could not save/i.test(txt) ? txt : null;
  }, null, { timeout: 8000 }).then((h) => h.jsonValue());
  assert.match(warned, /could not save/i, 'a refused write is said out loud, not only refused: ' + warned);

  // 1b. A person who tries again gets answered again: the warning is not a one-shot for the session.
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !t || !t.classList.contains('show'); }, null, { timeout: 12000 });
  await p.evaluate(() => { window.__refusePrefsWrites = 1; });
  await click();
  const warnedAgain = await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    const txt = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return /could not save/i.test(txt) ? txt : null;
  }, null, { timeout: 8000 }).then((h) => h.jsonValue());
  assert.match(warnedAgain, /could not save/i, 'a second refused attempt is answered again, not met with silence: ' + warnedAgain);
  const refusedTwice = await read();
  assert.equal(refusedTwice.stored, false, 'and the store still holds the old value: ' + JSON.stringify(refusedTwice));
  assert.equal(refusedTwice.pressed, 'false', 'with the chip still on the true state: ' + JSON.stringify(refusedTwice));

  // 2. A write the store accepts still works.
  await click();
  await p.waitForTimeout(400);
  const saved = await read();
  assert.equal(saved.stored, true, 'an accepted write is still kept: ' + JSON.stringify(saved));
  assert.equal(saved.pressed, 'true', 'and the chip says so: ' + JSON.stringify(saved));

  // 3. The store refuses the write that would turn it back off, from the other direction.
  await p.evaluate(() => { window.__refusePrefsWrites = 1; });
  await click();
  await p.waitForTimeout(400);
  const refusedOff = await read();
  assert.equal(refusedOff.stored, true, 'the store kept the old value again: ' + JSON.stringify(refusedOff));
  assert.equal(refusedOff.pressed, 'true', 'the chip stays on, because the store is still on: ' + JSON.stringify(refusedOff));
  assert.match(refusedOff.word || '', /:\s*on$/i, 'and keeps its word in that direction too: ' + JSON.stringify(refusedOff));

  // 4. And the reload agrees with the chip, because the chip never left the store's truth.
  await p.reload({ waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  const after = await read();
  assert.equal(after.stored, true, 'the store still holds the accepted change: ' + JSON.stringify(after));
  assert.equal(after.pressed, 'true', 'and the chip after a reload says the same thing it said before it: ' + JSON.stringify(after));

  await browser.close(); srv.close();
  console.log('round8771: a chip keeps its word when the store refuses the write -', JSON.stringify({ refusedOn, warning: warned, warnedAgain, refusedTwice, refusedOff, after }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
