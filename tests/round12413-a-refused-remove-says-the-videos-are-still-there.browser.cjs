// Round 12413: "Remove these" and "Undo" in Check saved videos said what they had done without reading the write
// back. With the device store refusing the write, the card took the rows off its own list and said "Removed 2 videos."
// right after the app's own warning said the change may be lost, and on the put-back it said "Put back 2 videos." over a
// store that still had them gone - the worse half, since the person had asked for those videos back. Observable: the
// claim is not made, the refusal is named in the card's own words, and the list matches what the store still holds.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaa1', title: 'Row one' }, { id: 'bbbbbbbbbb2', title: 'Row two' }], favs: [], hist: [], later: [] }));
  });
  await boot();
  await p.waitForTimeout(700);
  await p.evaluate(() => { window.fetch = function () { return Promise.resolve({ status: 404, ok: false, json: function () { return Promise.resolve({}); } }); }; });
  await p.evaluate(() => { const b = document.getElementById('chkGo268'); if (b) b.click(); });
  await p.waitForTimeout(1500);
  const listed = await p.evaluate(() => (document.getElementById('chkStatus268') || {}).textContent || '');
  assert.match(listed, /problem/i, 'the check found the saved videos: ' + listed.slice(0, 120));

  const block = () => p.evaluate(() => {
    if (!window.__realSetItem) window.__realSetItem = Storage.prototype.setItem;
    const real = window.__realSetItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-library.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return real.call(this, k, v); };
  });
  const unblock = () => p.evaluate(() => { if (window.__realSetItem) Storage.prototype.setItem = window.__realSetItem; });
  /* Round 17134 (lane w27) repair: this sampled the toast nine times, 300 ms apart - a 2.7 s window - so a loaded box that
     painted the refusal later than that made the guard red on an app that was right. It now keeps sampling until the
     sentence it is waiting for is said (a refusal starts "Could not"), or 8 s have gone, and every assertion below is
     unchanged. */
  const notes = async (want) => {
    const seen = [];
    const until = Date.now() + 8000;
    do {
      await p.waitForTimeout(300);
      const t = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
      if (t && seen.indexOf(t) < 0) seen.push(t);
      if (want && seen.some(function (x) { return want.test(x); })) break;
    } while (Date.now() < until);
    return seen;
  };
  const card = () => p.evaluate(() => ({
    list: Array.from(document.querySelectorAll('#chkList268 li')).map(function (li) { return (li.textContent || '').trim(); }),
    status: (document.getElementById('chkStatus268') || {}).textContent || '',
    queue: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.map(function (x) { return x.id; })
  }));

  await block();
  await p.evaluate(() => { const b = document.getElementById('chkRm268'); if (b) b.click(); });
  const rmNotes = await notes(/Could not remove/);
  let c = await card();
  assert.ok(!rmNotes.some(function (t) { return /Removed \d+ videos/.test(t); }), 'no claim of removal over a store that did not move: ' + JSON.stringify(rmNotes));
  assert.ok(rmNotes.some(function (t) { return /Could not remove the videos/.test(t); }), 'the refusal is named: ' + JSON.stringify(rmNotes));
  assert.deepEqual(c.queue, ['aaaaaaaaaa1', 'bbbbbbbbbb2'], 'the store still holds both: ' + JSON.stringify(c.queue));
  assert.equal(c.list.length, 2, 'the card still lists both, because the store still holds both: ' + JSON.stringify(c.list));

  await unblock();
  await p.evaluate(() => { const b = document.getElementById('chkRm268'); if (b) b.click(); });
  await p.waitForTimeout(900);
  c = await card();
  assert.deepEqual(c.queue, [], 'a removal the device took is gone from the store: ' + JSON.stringify(c.queue));

  await block();
  await p.evaluate(() => { const b = document.getElementById('chkUn268'); if (b) b.click(); });
  const unNotes = await notes(/Could not/);
  c = await card();
  assert.ok(!unNotes.some(function (t) { return /Put back \d+ videos/.test(t); }), 'no claim of a put-back over a store that did not move: ' + JSON.stringify(unNotes));
  assert.ok(unNotes.some(function (t) { return /Could not put the videos back/.test(t); }), 'the refused put-back is named: ' + JSON.stringify(unNotes));
  assert.deepEqual(c.queue, [], 'the store still has them gone, so the list must not show them back: ' + JSON.stringify(c.queue));

  assert.deepEqual(errors, []);
  console.log('PASS a refused remove and a refused put-back are both named, and the card matches the store');
}).catch(error => { console.error(error); process.exitCode = 1; });
