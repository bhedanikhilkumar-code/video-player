// The queue carries its own Filter box (round 297) above the queue list. A library search that
// matched only a queue row that Filter box was hiding ended at "Nothing matches. Try another
// word." - the word was right and the queue's filter was the reason - and the way-out chips
// built for the length and row filters (rounds 5556, 5626) stayed hidden, so the only advice
// on screen was to try another word. The way-out chip now covers that box, names it, and its
// tap clears it.
// Round 5634. Round 5665 changed the sentence above the chip: it names the filters now.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [
        { id: 'qqqqqqqqqq1', title: 'Jazz night', dur: 600, ts: now - 100 },
        { id: 'qqqqqqqqqq2', title: 'Piano lesson', dur: 600, ts: now - 200 }
      ],
      later: [],
      favs: [{ id: 'ffffffffff1', title: 'Guitar solo', dur: 600, ts: now - 300 }],
      hist: []
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(500);

  const state = () => p.evaluate(() => {
    const chip = document.getElementById('libSearchLenOffBtn5556');
    const all = document.getElementById('libSearchAllBtn5551');
    const seen = (el) => !!(el && el.checkVisibility());
    return {
      msg: document.getElementById('libSearchMsg').textContent.trim(),
      qf: document.getElementById('qFilterMsg297').textContent.trim(),
      qfBox: document.getElementById('qFilter297').value,
      chip: seen(chip), chipText: chip ? chip.textContent.trim() : '', chipLabel: chip ? chip.getAttribute('aria-label') : '',
      all: seen(all),
      rows: [...document.querySelectorAll('#queueList li')].filter((li) => li.checkVisibility()).map((li) => li.textContent.trim().slice(0, 12))
    };
  });

  // The queue's Filter box hides one of the two queue rows.
  await p.fill('#qFilter297', 'jazz');
  await p.waitForTimeout(600);
  let s = await state();
  assert.equal(s.qf, '1 of 2 shown', 'the queue filter line counts its own rows (' + s.qf + ')');

  // A search whose only match is the row that filter hides.
  await p.fill('#libSearch', 'piano');
  await p.waitForTimeout(700);
  s = await state();
  // Round 5665 changed the sentence: when a filter is what hid the match, the line names the filters
  // instead of blaming a word that does match.
  assert.equal(s.msg, 'Nothing matches while these filters are on.', 'the summary names the filters (' + s.msg + ')');
  assert.equal(s.chip, true, 'the way-out chip appears when the queue filter hid the only match');
  assert.equal(s.chipText, 'Clear the queue filter', 'and it names the queue filter as the reason (' + s.chipText + ')');
  assert.equal(s.chipLabel.endsWith("Clear the queue's Filter box so every match can show"), true, 'the chip says what its tap does (' + s.chipLabel + ')');
  assert.equal(s.all, false, 'no "Search all lists" chip for a match no scope change can reach');

  // The tap clears that box and the match shows.
  await p.click('#libSearchLenOffBtn5556');
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.qfBox, '', 'the tap clears the queue Filter box (' + s.qfBox + ')');
  assert.equal(s.qf, '', 'and its own line goes quiet (' + s.qf + ')');
  assert.equal(s.msg, 'Showing 1 of 3 matching rows. \u00b7 Queue 1', 'the match is shown and counted (' + s.msg + ')');
  assert.equal(s.rows.some((r) => r.indexOf('Piano lesson') === 0), true, 'the matching queue row is back on screen (' + JSON.stringify(s.rows) + ')');
  assert.equal(s.chip, false, 'and the chip goes away with the dead end');

  // A scope picked does not bring back the old "Search all lists" chip, which led to the same
  // empty screen: the queue filter is the reason and the chip for it is the way out.
  await p.fill('#qFilter297', 'jazz');
  await p.waitForTimeout(600);
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="queue"]'); if (b) b.click(); });
  await p.waitForTimeout(600);
  s = await state();
  assert.equal(s.msg, 'Nothing matches while these filters are on.', 'scoped to the queue the line still names the queue filter (' + s.msg + ')');
  assert.equal(s.all, false, 'and offers no chip that leads back to the same screen');
  assert.equal(s.chip, true, 'the queue-filter chip is the way out (' + s.chipText + ')');
  await p.evaluate(() => { const b = document.querySelector('#libScope button[data-scope="all"]'); if (b) b.click(); });
  await p.waitForTimeout(500);

  // A queue filter that hides nothing keeps its text and shows no chip.
  await p.fill('#libSearch', 'jazz');
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.msg, 'Showing 1 of 3 matching rows. \u00b7 Queue 1', 'a match both boxes agree on shows (' + s.msg + ')');
  assert.equal(s.chip, false, 'and no way-out chip appears');
  assert.equal(s.qfBox, 'jazz', 'the queue filter keeps the text the user typed (' + s.qfBox + ')');

  // With that box empty an unmatched word is the word's fault again, and still no chip.
  await p.fill('#qFilter297', '');
  await p.waitForTimeout(500);
  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(600);
  s = await state();
  assert.equal(s.msg, 'Nothing matches. Try another word.', 'an unmatched word still blames the word (' + s.msg + ')');
  assert.equal(s.chip, false, 'with nothing else in the way there is no chip');

  assert.deepEqual(errors, []);
  console.log('PASS a queue filter that hides the only search match says so and offers a way out');
});
