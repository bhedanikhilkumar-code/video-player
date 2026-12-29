// Round 9990 (worker 5): the car stage's refusal, measured in the two places it actually appears.
//
// Round 9989 reported that the car stage's transport buttons "say nothing" with nothing loaded. That was wrong, and the
// instrument was why: it read #vpToast, and the stage does not use the page toast. The refusal is written to the stage's own
// hint line - the visible one under the buttons - and to #carNow287, a screen-reader-only polite status region, so a driver
// sees it and a screen reader announces it. This guard holds both of those, for every transport control, and checks the hint
// goes back to its own sentence afterwards instead of leaving the refusal up for good.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const REFUSAL = 'Nothing is playing yet - start a video first.';
const BUTTONS = ['.car-next', '.car-prev', '.car-fwd', '.car-play'];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);

    const read = () => p.evaluate(() => {
      const hint = document.querySelector('#vpCar287 .car-hint');
      const sr = document.querySelector('#carNow287');
      const hb = hint ? hint.getBoundingClientRect() : null;
      return { stage: !!document.querySelector('#vpCar287'),
        hint: hint ? (hint.textContent || '').trim() : null,
        hintVisible: !!(hb && hb.height > 1 && hb.width > 1),
        sr: sr ? (sr.textContent || '').trim() : null,
        srLive: sr ? sr.getAttribute('aria-live') : null };
    });

    await p.locator('#carBtn287').scrollIntoViewIfNeeded();
    await p.locator('#carBtn287').click();
    await p.waitForTimeout(700);
    const open = await read();
    assert.equal(open.stage, true, 'the car stage opens');
    assert.ok(open.hint && open.hint !== REFUSAL, 'the hint starts as its own sentence, not a refusal: ' + JSON.stringify(open.hint));

    const seen = [];
    for (const sel of BUTTONS) {
      await p.locator('#vpCar287 ' + sel).click();
      await p.waitForTimeout(400);
      const got = await read();
      assert.equal(got.hintVisible, true, sel + ': the hint line is visible, so the refusal can be read');
      assert.equal(got.hint, REFUSAL, sel + ': the visible hint line carries the refusal (' + JSON.stringify(got.hint) + ')');
      assert.equal(got.sr, REFUSAL, sel + ': the screen-reader status carries the same words');
      assert.equal(got.srLive, 'polite', sel + ': the status is polite');
      seen.push(sel);
    }
    // The refusal is a hint, not a new permanent line: it goes back on its own.
    await p.waitForTimeout(3000);
    const later = await read();
    assert.ok(later.hint && later.hint !== REFUSAL, 'the hint returns to its own sentence after the refusal times out: ' + JSON.stringify(later.hint));

    console.log('ok: refusal shown and announced for ' + seen.join(', ') + ', and the hint returns to ' + JSON.stringify(later.hint));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
