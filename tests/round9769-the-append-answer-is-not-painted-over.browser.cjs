// Round 9769 (w2): batch three of the toast sweep, and the last card in it. The smart-rule card's Append button had a
// status line and still said nothing in it: the handler answered and then called preview(), which rewrites the same line
// with its match count. Measured with an instrumented run - "QH n=1 okLib=false" then "PREVIEW from $.onclick" - so the
// answer was written and painted over in the same tick, on the same click.
//
// The answer is written after the repaint now. This test makes the library write fail, because that is the branch with no
// Undo chip to carry the sentence, and reads the queue storage beside the sentence: a card that said "1 appended" while
// storing nothing would pass a test that only read the line.
const assert = require('node:assert/strict');
const mk = (k, t, d) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: [mk(2, 'alpha blues', 200), mk(3, 'bravo jazz', 100)], later: [mk(4, 'charlie jazz hour', 900)] });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const msg = () => p.evaluate(() => (document.getElementById('smMsg262') || {}).textContent.replace(/\s+/g, ' ').trim());
  const storedQueue = () => p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}') || {}).queue || []; } catch (e) { return 'unreadable'; }
  });

  const clicked = await p.evaluate(() => {
    document.getElementById('smSource262').value = 'all';
    document.getElementById('smQuery262').value = 'jazz';
    const orig = localStorage.setItem.bind(localStorage);
    try { localStorage.setItem = function () { throw new Error('quota'); }; } catch (e) { return false; }
    document.getElementById('smQueue262').click();
    setTimeout(() => { try { localStorage.setItem = orig; } catch (e) {} }, 0);
    return true;
  });
  assert.equal(clicked, true, 'storage could be made to fail for this check');
  await p.waitForTimeout(700);

  assert.equal(await msg(), '2 appended. 0 did not fit.', 'the append answer survives the repaint that follows it');
  assert.deepEqual(await storedQueue(), [], 'and nothing was stored, which is what the sentence is about');

  // The same query again: both matches are already queued, so this click appends none. That branch answered in a toast
  // before this round, which is the other half of the card saying nothing where it holds the button.
  await p.evaluate(() => { document.getElementById('smQueue262').click(); });
  await p.waitForTimeout(700);
  assert.equal(await msg(), '0 appended. 0 did not fit.', 'the click that appends nothing also answers in the card');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
