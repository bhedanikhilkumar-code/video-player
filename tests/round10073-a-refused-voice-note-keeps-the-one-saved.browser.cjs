// Round 10073: a refused voice note keeps the memo already saved.
//
// With the voice notes store refusing writes, recording a replacement deleted the entry from memory, so the card offered to
// record a memo that was still in the store - the same shape round 10068 fixed for photo notes, on the writer that loses the
// most, because a spoken memo cannot be recorded again.
//
// This test opts into the harness's fake microphone (VP_TEST_MEDIA=fake) because recording needs a device: without it
// getUserMedia rejects with NotFoundError and the writer cannot be driven at all. The flags stay opt-in in the harness
// because a page that has a microphone behaves differently (round 9573 measured that).
process.env.VP_TEST_MEDIA = 'fake';
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-vnotes.v1', JSON.stringify({ vid00000001: { d: 'data:audio/webm;base64,AAAA', s: 9, t: 1700000000000 } }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  const rowText = () => p.evaluate(() => { const r = document.getElementById('vnoteRow294'); return r ? r.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : 'missing'; });
  const storedBefore = await p.evaluate(() => (localStorage.getItem('vp-vnotes.v1') || '').slice(0, 60));
  assert.ok(storedBefore.indexOf('vid00000001') > 0, 'the memo is in the store before the recording: ' + JSON.stringify(storedBefore));

  await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 120)); }).observe(t, { childList: true, subtree: true, characterData: true });
    window.__origSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-vnotes.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__origSet.call(this, k, v); };
  });
  // record a replacement: start, wait, stop-and-save
  await p.click('#vnoteRec294');
  await p.waitForTimeout(1300);
  await p.click('#vnoteRec294');
  await p.waitForTimeout(1600);

  const after = await rowText();
  const seen = await p.evaluate(() => window.__seen.slice(-3));
  assert.ok(seen.some((s) => s.indexOf('Could not save the voice note') >= 0), 'the refusal is said: ' + JSON.stringify(seen));
  assert.ok(seen.every((s) => s.indexOf('Voice note saved') < 0), 'a refused memo is not announced as saved: ' + JSON.stringify(seen));
  assert.ok(after.indexOf('Play the voice note') >= 0, 'the memo already saved is still there after a refused one: ' + JSON.stringify(after));

  // the other case: no memo saved yet, so a refused recording leaves the card offering to record - and saying nothing it
  // did not do. The recording itself is gone, which is the one thing this writer cannot keep: a blob in memory would be a
  // recording the card shows and the store does not hold.
  await p.evaluate(() => { Storage.prototype.setItem = window.__origSet; localStorage.setItem('vp-vnotes.v1', '{}'); });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s.slice(0, 120)); }).observe(t, { childList: true, subtree: true, characterData: true });
    window.__origSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k) === 'vp-vnotes.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } return window.__origSet.call(this, k, v); };
  });
  await p.click('#vnoteRec294');
  await p.waitForTimeout(1200);
  await p.click('#vnoteRec294');
  await p.waitForTimeout(1600);
  const fresh = await rowText();
  const seen2 = await p.evaluate(() => window.__seen.slice(-3));
  assert.ok(seen2.some((s) => s.indexOf('Could not save the voice note') >= 0), 'the refusal is said with no memo to fall back to: ' + JSON.stringify(seen2));
  assert.ok(seen2.every((s) => s.indexOf('Voice note saved') < 0), 'nothing claims the memo was saved: ' + JSON.stringify(seen2));
  assert.ok(fresh.indexOf('Record a voice note') >= 0, 'with nothing saved the card offers to record again: ' + JSON.stringify(fresh));

  assert.deepEqual(errors, []);
  console.log('PASS a refused voice note keeps the memo already saved');
}).catch(e => { console.error(e); process.exitCode = 1; });
