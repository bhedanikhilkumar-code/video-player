// Round 10130: the toast a removal raises advertises "Undo (Alt+Z)", and an advertised shortcut is a promise the app makes
// to the person. Measured before pinning it: removing a Watch later row left the toast up with that text, Alt+Z put the row
// back, and the same held for a queue row. This guard holds the promise on both lists so a later change to the toast or the
// key handler cannot quietly leave the words without the behaviour.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const lib = () => p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { later: (l.later || []).map(x => x.title), queue: (l.queue || []).map(x => x.title) };
  });
  const undoText = () => p.evaluate(() => ((document.querySelector('.vp-undo') || {}).textContent || '').trim());
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaa9', title: 'Queue row' }], favs: [], hist: [], later: [{ id: 'aaaaaaaaaa3', title: 'Later one' }],
    }));
  });
  await boot();
  await p.waitForTimeout(600);
  const start = await lib();
  assert.deepEqual(start, { later: ['Later one'], queue: ['Queue row'] }, 'the two rows are there to remove');

  // Watch later
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#laterList .lib-item button')).find(x => /^Remove/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(800);
  assert.deepEqual((await lib()).later, [], 'the Watch later row is removed');
  assert.match(await undoText(), /Undo \(Alt\+Z\)/, 'and the toast advertises the shortcut: ' + await undoText());
  await p.keyboard.press('Alt+KeyZ');
  await p.waitForTimeout(800);
  assert.deepEqual((await lib()).later, ['Later one'], 'Alt+Z puts the Watch later row back');

  // the queue, same promise
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#queueList .lib-item button')).find(x => /^Remove/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(800);
  assert.deepEqual((await lib()).queue, [], 'the queue row is removed');
  assert.match(await undoText(), /Undo \(Alt\+Z\)/, 'and its toast advertises the shortcut too: ' + await undoText());
  await p.keyboard.press('Alt+KeyZ');
  await p.waitForTimeout(800);
  assert.deepEqual((await lib()).queue, ['Queue row'], 'Alt+Z puts the queue row back');
  assert.deepEqual(errors, []);
  console.log('PASS Alt+Z undoes the last removal on both lists, as the toast says');
}).catch(error => { console.error(error); process.exitCode = 1; });
