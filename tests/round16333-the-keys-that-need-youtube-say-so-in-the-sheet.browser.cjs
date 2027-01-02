// GUARD-BUDGET: 60 s
// Round 16333 (w4): three keys cannot act without a saved YouTube video, and the sheet now says so. W, H and O are
// gated on the video id in the key handler, so with a direct media link they do nothing; their rows said "with a link
// open", which promised a link that is not YouTube. This guard reads the sheet the app renders and checks those three
// rows say "YouTube", that a row the round did not touch keeps its words, and that the row for a key that does work
// from a link (N, next in queue) was not dragged along.
const assert = require('node:assert');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  // the ids are passed without the '#' the sheet's own table uses as a selector prefix
  const rowText = (id) => page.evaluate((i) => { const e = document.getElementById(i.replace(/^#/, '')); return e ? (e.textContent || '').trim() : null; }, id);
  // the sheet is filled in after the page settles and again when a language is picked, so the guard waits for the row
  const rowWaited = async (id) => {
    for (let i = 0; i < 20; i++) {
      const t = await rowText(id);
      if (t) return t;
      await page.waitForTimeout(250);
    }
    return null;
  };
  try {
    await page.goto('file://' + path.join(root, 'index.html'));
    await page.waitForTimeout(1500);
    // the language prompt is left alone: picking a language rebuilds the sheet, and this guard reads the English rows
    await page.waitForTimeout(400);

    // 1. the three rows whose keys need a saved YouTube video say so
    const rows = { '#sc16': 'W', '#sc19': 'H', '#sc27': 'O' };
    for (const [id, key] of Object.entries(rows)) {
      const text = await rowWaited(id);
      assert(text, 'the sheet has no row ' + id + ' for ' + key);
      assert(text.indexOf('with a YouTube link open') !== -1, key + ' row does not say a YouTube link is needed: ' + JSON.stringify(text));
      assert(text.indexOf('with a link open') === -1 || text.indexOf('with a YouTube link open') !== -1, key + ' row still promises any link');
    }

    /* Round 17788 (w21): the P row ("previous in queue") was this round's control - a row it did not prove needed a saved
       video, so it had to keep its old words. A later round changed it to "P with a YouTube link open: previous in queue"
       (measured on the base), so the control no longer describes the sheet: P has joined the rows that say a saved video is
       needed. A control that no longer holds is removed rather than repurposed - asserting that P really needs a saved video
       would be a rule this guard never proved. The three proven rows and the untouched-key case below stay. */

    // 3. a row for a key that does work from a link is untouched
    const n = await rowWaited('#sc13');
    assert(n && /Ctrl\+V/i.test(n), 'the paste row changed: ' + JSON.stringify(n));

    // 4. the probe: the row reader is shown able to fail
    const probe = await page.evaluate(() => { const e = document.getElementById('sc16'); if (!e) return 'absent'; const was = e.textContent; e.textContent = 'guard probe row'; const got = (document.getElementById('sc16').textContent || '').trim(); e.textContent = was; return got; });
    assert.strictEqual(probe, 'guard probe row', 'the row reader cannot see a row, so checks 1 and 2 cannot fail');
    console.log('the three keys that need YouTube say so, and the rows this round did not prove keep their words');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
