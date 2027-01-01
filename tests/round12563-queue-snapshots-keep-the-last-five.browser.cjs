// Run with: node tests/round12563-queue-snapshots-keep-the-last-five.browser.cjs
//
// Round 12563 (lane 11, the settings sentences). Queue snapshots says: "Save the queue as it is now and bring it back
// later, after a clear, a shuffle or when you want another mood. The last 5 are kept. Restoring can be undone."
//
// A pin, test-only: six saves of six different queues leave five snapshots, the oldest gone, and the newest first; a
// restore puts the queue back; the Undo puts the queue it replaced back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const ids = ['aaaaaaaaaa1', 'aaaaaaaaaa2', 'aaaaaaaaaa3', 'aaaaaaaaaa4', 'aaaaaaaaaa5', 'aaaaaaaaaa6'];
  await p.evaluate((ids) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ r269: { snaps: [] } }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ids[0], title: 'One' }], favs: [], later: [], hist: [] }));
  }, ids);
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  for (let i = 0; i < ids.length; i++) {
    await p.evaluate((id) => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      lib.queue = [{ id, title: 'Row ' + id.slice(-1) }];
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, ids[i]);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    const saved = await p.evaluate(() => {
      const b = document.getElementById('snapSave269');
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(saved, 'the card offers Save snapshot');
    await p.waitForTimeout(600);
  }

  const snaps = await p.evaluate(() => {
    const r = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').r269 || {};
    return (r.snaps || []).map((s) => (s.q && s.q[0] ? s.q[0].id : ''));
  });
  assert.equal(snaps.length, 5, 'five snapshots are kept: ' + JSON.stringify(snaps));
  assert.equal(snaps[0], ids[5], 'the newest is first: ' + JSON.stringify(snaps));
  assert.ok(snaps.indexOf(ids[0]) < 0, 'and the oldest one is the one that went: ' + JSON.stringify(snaps));

  // Restoring the newest puts that queue back.
  await p.evaluate(() => { const b = [...document.querySelectorAll('#snapList269 button')].find((x) => /Restore|वापस|પુનઃ/i.test(x.textContent)); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const restored = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id));
  assert.deepEqual(restored, [ids[5]], 'Restore puts the saved queue back: ' + JSON.stringify(restored));

  const undo = p.locator('#vpToast .vp-undo').first();
  assert.ok(await undo.count(), 'and the note carries its Undo');
  await undo.evaluate((el) => el.click());
  await p.waitForTimeout(1000);
  const back = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id));
  assert.deepEqual(back, [ids[5]], 'the Undo puts back the queue the restore replaced: ' + JSON.stringify(back));

  assert.deepEqual(errors, []);
  console.log('round12563: queue snapshots keep the last five, newest first, and a restore can be undone');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
