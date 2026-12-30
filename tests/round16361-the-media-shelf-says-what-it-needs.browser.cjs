// GUARD-BUDGET: 60 s
// Round 16361 (w4): the media shelf's Save button did nothing at all with an empty link field - the browser blocked the
// submit on a required field before the app's own handler could answer. This guard opens the shelf the way a person
// does, presses Save with the field empty, and checks the shelf says what a link must look like; then it types a link
// and checks the save still works.
const assert = require('node:assert');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 1400 } })).newPage();
  const shelf = () => page.evaluate(() => {
    const m = document.getElementById('mediaShelfMsg346');
    const l = document.getElementById('mediaShelfList346');
    const u = document.getElementById('mediaShelfUrl346');
    return { msg: m ? (m.textContent || '').trim() : null, rows: l ? l.children.length : null,
      focus: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
      url: u ? u.value : null };
  });
  try {
    await page.goto('file://' + path.join(root, 'index.html'));
    await page.waitForTimeout(1800);
    // the shelf lives in a card a person opens; the guard opens it the same way
    await page.evaluate(() => { const d = document.getElementById('mediaShelf346'); if (d) { d.open = true; d.scrollIntoView(); } });
    await page.waitForTimeout(400);
    const before = await shelf();
    assert(before.msg !== null, 'the media shelf is not on the page, so this guard cannot drive it');

    // 1. Save with an empty link field says what a link must look like, and saves nothing
    await page.click('#mediaShelfSave346');
    await page.waitForTimeout(600);
    const empty = await shelf();
    assert(empty.msg && /http/i.test(empty.msg), 'Save with an empty field said nothing about the link: ' + JSON.stringify(empty.msg));
    assert.strictEqual(empty.rows, before.rows, 'Save with an empty field added a row: ' + JSON.stringify([before.rows, empty.rows]));

    // 2. the case where it must keep working: a real link saves, and the shelf says so
    await page.fill('#mediaShelfUrl346', 'https://example.com/clip.webm');
    await page.click('#mediaShelfSave346');
    await page.waitForTimeout(700);
    const saved = await shelf();
    assert(saved.rows === before.rows + 1, 'a real link did not save: ' + JSON.stringify([before.rows, saved.rows]));
    assert(/saved/i.test(saved.msg || ''), 'the shelf did not say it saved: ' + JSON.stringify(saved.msg));

    // 3. the probe: the message reader is shown able to fail
    const probe = await page.evaluate(() => { const m = document.getElementById('mediaShelfMsg346'); if (!m) return 'absent'; const was = m.textContent; m.textContent = 'guard probe'; const got = (document.getElementById('mediaShelfMsg346').textContent || '').trim(); m.textContent = was; return got; });
    assert.strictEqual(probe, 'guard probe', 'the message reader cannot see the shelf line, so checks 1 and 2 cannot fail');
    console.log('the shelf says what it needs with an empty field, and a real link still saves');
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
