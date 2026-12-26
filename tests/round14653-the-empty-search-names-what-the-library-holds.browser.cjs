// Round 14653 (w5): the empty search told a local-file user to play a video, which changes nothing.
// The library holds saved links; a local file played in the player fills the history and never becomes a library row.
// Measured: with a local file played and no saved link, the search said "Nothing saved yet to search. Play or save a
// video first." - advice that cannot change the answer. It names what the library does hold now, and says where local
// files stay.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const read = () => p.evaluate(() => ({ m: (document.getElementById('libSearchMsg') || {}).textContent || '', rows: document.querySelectorAll('.lib-item').length }));
  const type = async (t) => {
    await p.evaluate((x) => { const s = document.getElementById('libSearch'); s.value = x; s.dispatchEvent(new Event('input', { bubbles: true })); }, t);
    await p.waitForTimeout(700);
    return read();
  };
  await pick([files[0]]);
  await p.waitForTimeout(1200);
  const local = await type('one');
  assert.equal(local.rows, 0, 'the library holds no row for a local file (' + JSON.stringify(local) + ')');
  assert.ok(!/play/i.test(local.m), 'the search does not tell them to play a video - playing changes nothing (' + JSON.stringify(local.m) + ')');
  assert.ok(/local files|link/i.test(local.m), 'and it names what the library does hold (' + JSON.stringify(local.m) + ')');
  await p.evaluate(() => {
    const lib = { queue: [], favs: [{ id: 'dQw4w9WgXcQ', title: 'one two three' }], later: [], hist: [], pls: [] };
    const s = JSON.stringify(lib);
    if (window.vpSafeSet475) window.vpSafeSet475('vp-library.v1', s); else localStorage.setItem('vp-library.v1', s);
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  const saved = await type('one');
  assert.ok(saved.rows >= 1, 'a saved link is a row the search finds (' + JSON.stringify(saved) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the empty search names what the library holds instead of telling a local-file user to play a video');
});
