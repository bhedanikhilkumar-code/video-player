// Run with: node tests/round8554-the-toast-close-is-not-between-the-text-and-the-action.browser.cjs
//
// Round 8554 (worker 4, from main). On a phone an action toast read as text, then the dismiss mark, then the button you are
// meant to press - so the dismiss target sat between the two things a person is choosing between. Main saw it in a picture of
// the deployed site; the measurement at 390 wide agreed: the note was 359 wide, the text ended at 236, #vpToastClose ran
// 243-287 and the action chip 295-357.
//
// The mark is at the corner now, and the action gets its own row under the text. This guard holds the geometry at 390, not the
// pixels: it measures by id, in the state a person meets the toast in (shown, with an action on it), which are rules 31 and 32
// from the same night.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8462;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream';
    res.setHeader('content-type', type);
    res.end(body);
  } catch { res.statusCode = 404; res.end(); }
});

const rect = (page, sel) => page.evaluate((s) => {
  const e = document.querySelector(s);
  if (!e) return null;
  const b = e.getBoundingClientRect();
  return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height),
           right: Math.round(b.right), bottom: Math.round(b.bottom) };
}, sel);

(async () => {
  await new Promise((r) => server.listen(PORT, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    // 1. An action toast at 390 wide, with the tour and the language chooser already answered.
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const page = await context.newPage();
    await page.goto('http://localhost:' + PORT, { waitUntil: 'load' });
    await page.waitForTimeout(2500);
    await page.evaluate(() => window.toast('This phone may run smoother in Low-end mode (lighter effects).', 9000));
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const t = document.getElementById('vpToast');
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip vp-offer'; b.textContent = 'Turn on'; b.id = 'guardAction';
      t.appendChild(b);
    });
    await page.waitForTimeout(400);

    const toast = await rect(page, '#vpToast');
    const text = await rect(page, '#vpToast .vp-toast-text3391');
    const close = await rect(page, '#vpToastClose');
    const action = await rect(page, '#guardAction');
    for (const [name, r] of [['toast', toast], ['text', text], ['close', close], ['action', action]]) {
      assert.ok(r && r.w > 0 && r.h > 0, 'the ' + name + ' is on screen and has a box: ' + JSON.stringify(r));
    }

    // The defect, as a condition: the close sitting on the same row as the text and the action, with the text to its left and
    // the action to its right.
    const sameRowAsText = close.y < text.bottom && text.y < close.bottom;
    const between = sameRowAsText && text.right <= close.x && close.right <= action.x;
    assert.equal(between, false,
      'the close is not between the text and the action: text ends ' + text.right + ', close ' + close.x + '-' + close.right
      + ', action starts ' + action.x + ' at y ' + action.y + ' (close y ' + close.y + ')');

    // The dismiss is a real target, and the action is still one.
    assert.ok(close.w >= 44 && close.h >= 44, 'the close is at least 44x44: ' + close.w + 'x' + close.h);
    assert.ok(action.h >= 44, 'the action is still at least 44 tall: ' + action.h);

    // The action has a row of its own, under the text: that is the shape that took the mark out of the choice.
    assert.ok(action.y >= text.bottom - 2, 'the action sits below the text, not beside it: action y ' + action.y + ', text bottom ' + text.bottom);
    assert.ok(close.x > text.x, 'and the mark is at the far end of the first row: close x ' + close.x + ', text x ' + text.x);
    await context.close();

    // 2. The toast must not cover the tour card's Skip row. A first visit, the tour up, and a note on screen at the same time.
    const fresh = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await fresh.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await fresh.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const page2 = await fresh.newPage();
    await page2.goto('http://localhost:' + PORT, { waitUntil: 'load' });
    await page2.waitForTimeout(2500);
    await page2.evaluate(() => window.toast && window.toast('Saved for offline use.', 9000));
    await page2.waitForTimeout(400);
    const skip = await page2.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((e) => (e.textContent || '').trim() === 'Skip');
      if (!b) return null;
      const r = b.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) };
    });
    const toast2 = await rect(page2, '#vpToast');
    assert.ok(skip && toast2, 'the tour Skip row and the toast must both exist for this case: ' + JSON.stringify({ skip: skip, toast: toast2 }));
    if (skip && toast2) {
      const overlaps = toast2.y < skip.bottom && skip.y < toast2.y + toast2.h;
      assert.equal(overlaps, false, 'the toast does not cover the tour card\'s Skip row: toast y ' + toast2.y
        + ' h ' + toast2.h + ', skip y ' + skip.y + '-' + skip.bottom);
    }
    await fresh.close();
    console.log('round8554: at 390 wide the toast close is at the corner with the action on its own row, and the toast does not cover the tour card');
  } finally {
    await browser.close();
    server.close();
  }
})();
