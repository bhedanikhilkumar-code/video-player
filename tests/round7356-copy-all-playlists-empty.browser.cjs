// "Copy all playlists" skips playlists with no videos and still said "All 1 playlists copied", so the
// skipped list was invisible (the text export now names it; this twin did not).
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
    const b = document.getElementById('plAllCopyBtn');
    if (!b) return resolve({ msg: 'button not found' });
    b.click();
    await new Promise(r => setTimeout(r, 700));
    resolve({ msg: (document.getElementById('plMsg') || {}).textContent || '' });
  }));
  assert.match(out.msg, /All 2 playlists copied/, 'the copied count is the lists in the text: ' + out.msg.slice(0, 160));
  assert.match(out.msg, /1 empty playlist was skipped/, 'the skipped list is named: ' + out.msg.slice(0, 160));
  assert.deepEqual(errors, []);
  console.log('PASS copying all playlists names the empty ones it skipped');
}).catch(e => { console.error(e); process.exitCode = 1; });
