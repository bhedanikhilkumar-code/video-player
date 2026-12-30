// Round 9428: the moments store drops a moment whose time cannot be read, and at load it did so without a word. That is the
// same loss the load line counts for library rows, playlist rows, unreadable playlists and notes, so the unusable times are
// counted there too - and only those: a duplicate second or a moment past the per-video 30 is a rule the app keeps, not a
// row it could not read, and counting them would name the wrong reason.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const err = () => p.evaluate(() => { const e = document.getElementById('libError'); return e ? { text: e.textContent || '', hidden: !!e.hidden } : { text: '(none)', hidden: true }; });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({
      goodvideo01: [{ t: 30, name: 'kept' }, { t: 'not a time' }, { t: -5 }],
      goodvideo02: [{ t: 12, name: 'also kept' }, { t: 12 }],
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const said = await err();
  const kept = await p.evaluate(() => window.__vpBadRowsLoad9418 || 0);
  // two unusable times, and the duplicate 12 and the readable ones are not counted as unreadable
  assert.equal(kept, 2, 'only the moments with an unusable time are counted: ' + kept);
  assert.equal(said.hidden, false, 'the load said something about them');
  assert.match(said.text, /^Left out saved rows it could not read: 2\.$/, 'and names how many: ' + JSON.stringify(said.text));
  // the store keeps its bytes at load (the cleaner works in memory), so what the app reads is asserted through the count
  // a store whose moments all read is silent
  await p.evaluate(() => localStorage.setItem('vp-marks.v1', JSON.stringify({ goodvideo01: [{ t: 30, name: 'kept' }] })));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const quiet = await err();
  assert.equal(quiet.hidden, true, 'a store it can read is not accused: ' + JSON.stringify(quiet.text));
  console.log('PASS the load counts a moment it cannot read (' + said.text + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
