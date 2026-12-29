// "Save all playlists as a text file" skips playlists with no videos and still said "All 2 playlists saved",
// so the file held fewer lists than the app has with nothing said.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'A', items: [{ id: 'aaa00000001', title: 'one' }, { id: 'aaa00000002', title: 'two' }] },
      { name: 'Empty one', items: [] },
      { name: 'B', items: [{ id: 'bbb00000001', title: 'three' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const out = await p.evaluate(() => new Promise(async resolve => {
    const b = document.getElementById('plAllTxtBtn');
    if (!b) return resolve({ msg: 'button not found' });
    b.click();
    await new Promise(r => setTimeout(r, 400));
    resolve({ msg: (document.getElementById('plMsg') || {}).textContent || '' });
  }));
  assert.match(out.msg, /All 2 playlists saved/, 'the saved count is the lists in the file: ' + out.msg.slice(0, 160));
  assert.match(out.msg, /1 empty playlist was skipped/, 'the skipped list is named: ' + out.msg.slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS saving all playlists as text names the empty ones it skipped');
}).catch(e => { console.error(e); process.exitCode = 1; });
