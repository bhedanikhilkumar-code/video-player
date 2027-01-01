// Round 16696 (w11): the typed chapter list kept the lines it could use and dropped the rest without a word, so a paste
// of five lines that landed two chapters said "Added 2 chapters." and never mentioned the three that were dropped.
// Measured on the base with a twelve-minute file: intro text, 1:23 Chorus, 5:00 Verse, 9:99 Far, outro -> the two
// chapters land, the message names nothing. After the fix the unreadable lines are counted and named, and a blank line
// is still not a line.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16696-paste-skips-count.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const LONG = path.resolve(__dirname, 'round16651-twelve-minutes.mp4');

require('./round538-harness.cjs')(async ({ p }) => {
  const st = () => p.evaluate(() => ({
    rows: [...document.querySelectorAll('#lpChList .ch-item, #lpChList li')].map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim()),
    msg: ((document.getElementById('lpChPasteMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
  }));
  const paste = async (txt) => {
    await p.evaluate((t) => {
      const ta = document.getElementById('lpChPasteText');
      ta.value = t;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('lpChPasteAdd').click();
    }, txt);
    await p.waitForTimeout(600);
    return st();
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [LONG]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 300; }, null, { timeout: 25000 });
  await p.waitForTimeout(700);

  const one = await paste('intro text\n1:23 Chorus\n5:00 Verse\n9:99 Far\noutro');
  assert.deepEqual(one.rows, ['1:23 · Chorus', '5:00 · Verse'], 'the two readable lines are chapters - got ' + JSON.stringify(one.rows));
  assert.match(one.msg, /^Added 2 chapters\./, 'the added count is unchanged - got ' + JSON.stringify(one.msg));
  assert.match(one.msg, /3 skipped: no time at the start of the line/,
    'the three lines with no readable time are counted and named - got ' + JSON.stringify(one.msg));

  const two = await paste('nothing here\nnor here');
  assert.equal(two.rows.length, 2, 'a paste with nothing readable adds nothing - got ' + JSON.stringify(two.rows));
  assert.match(two.msg, /2 skipped: no time at the start of the line/,
    'and it says how many lines it could not read - got ' + JSON.stringify(two.msg));

  const three = await paste('1:23 Chorus\n\n\n');
  assert.match(three.msg, /No new chapters were added|Added /, 'a repeat of a chapter still reports itself - got ' + JSON.stringify(three.msg));
  assert.doesNotMatch(three.msg, /no time at the start of the line/,
    'blank lines are not counted as lines - got ' + JSON.stringify(three.msg));
  console.log('round16696: the typed chapter list counts the lines it could not read');
});
