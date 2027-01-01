// Round 10152: the voice-note writer keeps its memo across a reload.
//
// Round 10078 drove eight writers through a reload and left this one out, because recording needs a microphone. It is the
// writer that loses the most if a value never reaches the store: a spoken memo cannot be recorded again from memory, and the
// card would offer to record a memo it says is saved. So the recording is made, the page is reloaded, and the row and the
// store are read back.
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
  });
  await boot();
  await p.waitForTimeout(1200);
  // the row has to exist before it is clicked: after a reload the list paints later than the page, and a click that lands on
  // nothing leaves no video open - which reads as "the memo is gone" when the memo was never asked for
  // A control step, not a measurement: the list is repainted during boot, so a click can land on a row that has just been
  // replaced. The video is open when the note box accepts input (it stays disabled until a video is loaded), and the step
  // says so instead of leaving an unopened video to read as a missing memo.
  const openVideo = async () => {
    for (let i = 0; i < 4; i++) {
      await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
      await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
      await p.waitForTimeout(1300);
      if (await p.evaluate(() => { const nb = document.getElementById('noteBox'); return !!nb && !nb.disabled; })) return;
    }
    throw new Error('the queue row would not open a video');
  };
  const rowText = () => p.evaluate(() => { const r = document.getElementById('vnoteRow294'); return r ? r.textContent.replace(/\s+/g, ' ') : 'missing'; });
  await openVideo();
  await p.evaluate(() => {
    window.__seen = [];
    const t = document.getElementById('vpToast');
    if (t) new MutationObserver(() => { const s = t.textContent.trim(); if (s) window.__seen.push(s); }).observe(t, { childList: true, subtree: true, characterData: true });
  });

  // record a memo: start, wait past a second, stop and save
  await p.click('#vnoteRec294');
  await p.waitForTimeout(1600);
  await p.click('#vnoteRec294');
  await p.waitForTimeout(2200);
  const seen = await p.evaluate(() => window.__seen);
  assert.ok(seen.some((s) => s.indexOf('Voice note saved') >= 0), 'the memo is announced as saved: ' + JSON.stringify(seen));
  assert.ok((await rowText()).indexOf('Play the voice note') >= 0, 'the row offers to play the memo that was just recorded: ' + JSON.stringify(await rowText()));
  const storedBefore = await p.evaluate(() => (localStorage.getItem('vp-vnotes.v1') || '').slice(0, 60));
  assert.ok(storedBefore.indexOf('vid00000001') > 0, 'the memo is in the store before the reload: ' + JSON.stringify(storedBefore));

  // the reload is the measurement
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await openVideo();
  // the row's play button is hidden until there is a memo to play, and its label carries the length: an empty store leaves
  // the label in textContent, so the hidden state and the length are the parts that cannot be there unless the memo survived.
  // Measured on a reloaded page: the row paints "Record a voice note" for about two seconds after the video opens, then
  // repaints with the memo. So the read-back waits for the repaint instead of reading the first paint - the memo is there,
  // and the late paint is recorded in the lane note as the next thing to look at rather than hidden by a longer sleep.
  await p.waitForFunction(() => { const b = document.getElementById('vnotePlay294'); return !!b && b.hidden === false; }, null, { timeout: 8000 });
  const after = await p.evaluate(() => {
    const b = document.getElementById('vnotePlay294');
    return { hidden: b ? b.hidden : 'missing', label: b ? b.textContent.trim() : 'missing', row: (document.getElementById('vnoteRow294') || {}).textContent };
  });
  assert.equal(after.hidden, false, 'the play button is shown after a reload, so a memo is there to play: ' + JSON.stringify(after.label));
  assert.ok(/\d+s\)/.test(String(after.label)), 'the reloaded play button carries the memo its length, not an empty one: ' + JSON.stringify(after.label));
  const storedAfter = await p.evaluate(() => (localStorage.getItem('vp-vnotes.v1') || '').slice(0, 60));
  assert.ok(storedAfter.indexOf('vid00000001') > 0, 'the store still holds the memo after a reload: ' + JSON.stringify(storedAfter));

  assert.deepEqual(errors, []);
  console.log('PASS a voice note survives a reload');
}).catch(e => { console.error(e); process.exitCode = 1; });
