// "Drop 30+ min" removed queue rows whose length it learned from the player cache or from a
// history row, but not a row that carries its own length (a video saved with its dur and
// never played). It left the 45-minute video in the queue and, when that was the only long
// one, answered "No upcoming video with a learned length over 30 minutes" over it. The chip
// now uses the same three-source length lookup every other length rule uses. Round 5619.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [
        mk('aaaaaaaaaa1', 'Ten minute clip', 10),
        mk('bbbbbbbbb01', 'Row length long', 20),
        { id: 'cccccccccc1', title: 'Unknown length clip', ts: now - 30000 },
        { id: 'dddddddddd1', title: 'History length long', ts: now - 40000 },
        mk('eeeeeeeeee1', 'Exactly thirty', 50),
        { id: 'ffffffffff1', title: 'Row length short', ts: now - 60000 },
        { id: 'gggggggggg1', title: 'History short', ts: now - 70000 }
      ],
      later: [], favs: [],
      hist: [{ id: 'dddddddddd1', title: 'History length long', ts: now - 50000, dur: 2400 }, { id: 'gggggggggg1', title: 'History short', ts: now - 80000, dur: 45 }]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    // lengths as saved rows carry them
    const lib = JSON.parse(localStorage.getItem('vp-library.v1'));
    lib.queue[0].dur = 600; lib.queue[1].dur = 2700; lib.queue[4].dur = 1800; lib.queue[5].dur = 30;
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const ids = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map(x => x.id));
  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.trim() : ''; });

  assert.deepEqual(await ids(), ['aaaaaaaaaa1', 'bbbbbbbbb01', 'cccccccccc1', 'dddddddddd1', 'eeeeeeeeee1', 'ffffffffff1', 'gggggggggg1'], 'the queue starts with all seven rows');

  await p.click('#qDropLongBtn');
  await p.waitForTimeout(400);

  const left = await ids();
  assert.ok(left.indexOf('bbbbbbbbb01') === -1, 'the 45-minute row that carries its own length is dropped (' + left.join(',') + ')');
  assert.ok(left.indexOf('dddddddddd1') === -1, 'the row whose length only history knows is dropped (' + left.join(',') + ')');
  assert.deepEqual(left, ['aaaaaaaaaa1', 'cccccccccc1', 'eeeeeeeeee1', 'ffffffffff1', 'gggggggggg1'], 'the ten-minute row, the unknown-length row, exactly thirty minutes and the Shorts stay (' + left.join(',') + ')');
  assert.match(await toast(), /Queue trimmed: long videos removed 2/, 'the note counts both dropped rows (' + await toast() + ')');

  // Drop Shorts had the same hole: a Short whose length only its row carries stayed.
  await p.click('#qDropShortsBtn');
  await p.waitForTimeout(400);
  const afterShorts = await ids();
  assert.ok(afterShorts.indexOf('ffffffffff1') === -1, 'the 30-second row that carries its own length is dropped (' + afterShorts.join(',') + ')');
  assert.ok(afterShorts.indexOf('gggggggggg1') === -1, 'the Short whose length only history knows is dropped (' + afterShorts.join(',') + ')');
  assert.deepEqual(afterShorts, ['aaaaaaaaaa1', 'cccccccccc1', 'eeeeeeeeee1'], 'the ten-minute, unknown-length and thirty-minute rows stay (' + afterShorts.join(',') + ')');
  assert.match(await toast(), /Queue trimmed: Shorts removed 2/, 'the note counts both dropped Shorts (' + await toast() + ')');
  if (process.env.VP_TRIM_SHOT) await p.locator('#queueList').screenshot({ path: process.env.VP_TRIM_SHOT });

  assert.deepEqual(errors, []);
  console.log('PASS the queue trim chips use the row length they already have');
});
