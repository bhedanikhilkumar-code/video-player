// Run: node tests/round7659-same-store-same-size-everywhere.browser.cjs
// Round 7659: three places report how much the app keeps - the Storage check, the library's "Saved on this device"
// line and the backup card's "App data on this device" line - and all three charged every character twice. The
// browser's 5 MB is 5 MB of characters (measured at 5,238,886 on this build), so they all read double. With the
// Storage check counting characters, the other two disagreed with it for the same store.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => { localStorage.setItem('vp-quota7659', 'x'.repeat(2600000)); });
  await boot();
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(400);
  const read = await p.evaluate(() => {
    const txt = id => (document.getElementById(id) || {}).textContent || '';
    return { card: txt('storChkPanel'), saved: txt('storInfo'), data: txt('dataSize') };
  });
  const num = (s, label) => {
    const m = s.match(/(\d+(?:\.\d+)?)\s*(MB|KB)/);
    assert.ok(m, label + ' shows a size; it read ' + JSON.stringify(s.slice(0, 160)));
    return m[2] === 'MB' ? Number(m[1]) : Number(m[1]) / 1024;
  };
  const card = num(read.card, 'the Storage check');
  const saved = num(read.saved, 'Saved on this device');
  const data = num(read.data, 'App data on this device');
  // 2.6M characters of 5,242,880 is about 2.5 MB, not 5.1
  for (const [label, v] of [['the Storage check', card], ['Saved on this device', saved], ['App data on this device', data]]) {
    assert.ok(v > 2.2 && v < 2.9, label + ' reports the real size of a 2.6M character store, not double: ' + v.toFixed(2) + ' MB');
  }
  assert.ok(Math.abs(saved - card) < 0.2, 'the library line and the Storage check agree on the same store: ' + saved.toFixed(2) + ' vs ' + card.toFixed(2));
  assert.ok(Math.abs(data - card) < 0.2, 'the backup card line and the Storage check agree on the same store: ' + data.toFixed(2) + ' vs ' + card.toFixed(2));
  assert.deepEqual(errors, []);
  console.log('PASS every size line reports the same real size for the same store');
}).catch(e => { console.error(e); process.exitCode = 1; });
