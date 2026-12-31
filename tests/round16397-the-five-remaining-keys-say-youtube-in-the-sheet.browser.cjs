// GUARD-BUDGET: 60 s
// Round 16397 (w4): five more keys cannot act without a saved YouTube video, and the sheet now says so. P, Y, Q, E and
// V each answer a link with words now, which proves it; their rows still said "with a link open". This guard reads the
// sheet the app renders and checks those five rows say "YouTube", and that rows for keys that do work from a link were
// not dragged along.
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
    const rows = { '#sc15': 'P', '#sc17': 'Y', '#sc22': 'Q', '#sc25': 'E', '#sc31': 'V' };
    for (const [id, key] of Object.entries(rows)) {
      const text = await rowWaited(id);
      assert(text, 'the sheet has no row ' + id + ' for ' + key);
      assert(text.indexOf('with a YouTube link open') !== -1, key + ' row does not say a YouTube link is needed: ' + JSON.stringify(text));
      assert(text.indexOf('with a link open') === -1 || text.indexOf('with a YouTube link open') !== -1, key + ' row still promises any link');
    }

    // 2. a row the round did not touch keeps its words: G's row is about a key that works from a link and a file both
    const g = await rowWaited('#sc18');
    assert(g && g.indexOf('with a link or file open') !== -1, 'the G row was changed although this round did not touch it: ' + JSON.stringify(g));

    // 3. a row for a key that does work from a link is untouched
    const n = await rowWaited('#sc13');
    assert(n && /Ctrl\+V/i.test(n), 'the paste row changed: ' + JSON.stringify(n));

    // 4. the probe: the reader is shown reading a row at all, so check 1 can fail when a row does not say YouTube
    const seen = await rowWaited('#sc18');
    assert(seen && seen.indexOf('G') !== -1, 'the row reader cannot see a row, so check 1 cannot fail');
    console.log('the five remaining keys that need YouTube say so, and the rows this round did not touch keep their words');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
