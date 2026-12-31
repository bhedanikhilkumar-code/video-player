// Round 16651 (w11): the auto-chapter split cleared the chapter list before writing its own parts, so a person who had
// marked their own chapters lost them to one tap with nothing said and no way back. Measured on the base with a
// twelve-minute file: a chapter at 2:00 became "Part 1/2/3", the toast line stayed empty and no Undo was offered.
// After the fix the split says it replaced them and offers the app's own Undo, which puts them back.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16651-the-split-offers-your-chapters-back.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const LONG = path.resolve(__dirname, 'round16651-twelve-minutes.mp4');

require('./round538-harness.cjs')(async ({ p }) => {
  const st = () => p.evaluate(() => ({
    rows: [...document.querySelectorAll('#lpChList .ch-item, #lpChList li')].map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim()),
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    undo: (() => { const b = document.querySelector('#vpToast .vp-undo'); return b ? (b.getAttribute('aria-label') || b.textContent || '').trim() : null; })(),
  }));
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [LONG]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 300; }, null, { timeout: 25000 });
  await p.waitForTimeout(700);
  // my own chapter at 2:00
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 120; });
  await p.waitForTimeout(350);
  await p.evaluate(() => { const b = document.getElementById('lpChAdd'); if (b && !b.disabled) b.click(); });
  await p.waitForTimeout(450);
  const mine = await st();
  assert.equal(mine.rows.length, 1, 'premise: my own chapter is in the list - ' + JSON.stringify(mine.rows));
  assert.match(mine.rows[0], /^2:00/, 'premise: it is the chapter at 2:00 - ' + JSON.stringify(mine.rows[0]));

  await p.evaluate(() => {
    const row = document.getElementById('lpChAutoRow278');
    const c = row && [...row.querySelectorAll('.chip, button')].find((x) => (x.textContent || '').trim() === 'Every 5 min');
    if (c) c.click();
  });
  await p.waitForTimeout(900);
  const split = await st();
  assert.deepEqual(split.rows, ['0:00 · Part 1', '5:00 · Part 2', '10:00 · Part 3'], 'the split made its own parts: ' + JSON.stringify(split.rows));
  assert.ok(split.undo && /Your own chapters were replaced/.test(split.undo),
    'the split says it replaced my chapters and offers Undo - got ' + JSON.stringify({ undo: split.undo, toast: split.toast }));

  await p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const back = await st();
  assert.equal(back.rows.length, 1, 'Undo puts my own chapter back - got ' + JSON.stringify(back.rows));
  assert.match(back.rows[0], /^2:00/, 'and it is the chapter I marked - ' + JSON.stringify(back.rows[0]));
  console.log('round16651: the auto-chapter split offers your own chapters back');
});
