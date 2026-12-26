// Round 12921 (w19): the "Cleared recently" chip never says one as many - "1 hours ago", "1 minutes ago".
//
// The chip under History says how long ago a clear happened so a person can tell a fresh undo from a stale one. It
// builds that from "{n} minutes ago" / "{n} hours ago", which only read right for two or more: a clear 61 minutes old
// said "1 hours ago" and one 45 seconds old said "1 minutes ago", both on screen the moment a person clears history
// and looks at the row that offers the clear back.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-clear-restore.v1', JSON.stringify({
      hist: { at: now - 61 * 60000, total: 3, rows: [{ id: 'ph1' }, { id: 'ph2' }, { id: 'ph3' }] },
      queue: { at: now - 45000, total: 2, rows: [{ id: 'pq1' }, { id: 'pq2' }] }
    }));
  });
  await boot();
  const chips = await p.evaluate(() => [...document.querySelectorAll('#clearRestore9378 [data-restore9378]')]
    .map((b) => b.textContent.replace(/\s+/g, ' ').trim()));
  assert.equal(chips.length, 2, 'two clears are still restorable: ' + JSON.stringify(chips));
  const hour = chips.find((c) => /History/.test(c)), minute = chips.find((c) => /Queue/.test(c));
  assert.ok(hour && minute, 'the History and Queue chips are both there: ' + JSON.stringify(chips));
  assert.match(hour, /1 hour ago/, 'a clear 61 minutes old reads as one hour, not "1 hours": ' + JSON.stringify(hour));
  assert.ok(!/1 hours\b/.test(hour), 'and never "1 hours": ' + JSON.stringify(hour));
  assert.match(minute, /1 minute ago/, 'a clear 45 seconds old reads as one minute, not "1 minutes": ' + JSON.stringify(minute));
  assert.ok(!/1 minutes\b/.test(minute), 'and never "1 minutes": ' + JSON.stringify(minute));
  assert.match(hour, /3 videos/, 'the count it carried is still there: ' + JSON.stringify(hour));
  console.log('PASS the cleared-recently chip says one as one: ' + JSON.stringify(chips));
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
