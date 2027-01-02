// The backup carries the media shelf, the saved media positions and the media collections. The import result names
// them since round 9460; the export line named none of them, so a person saving a backup could not read whether
// their shelf went into it - the same three stores, one side over.
// Round 9462.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: 'https://media.example.test/a.mp4', name: 'Clip A' }]));
    localStorage.setItem('vp-media-progress347.v1', JSON.stringify([{ url: 'https://media.example.test/a.mp4', time: 42, duration: 300 }]));
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify([{ id: 'c1', name: 'Set one', items: [{ url: 'https://media.example.test/a.mp4', name: 'Clip A' }] }]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const exportLine = async () => {
    await p.evaluate(() => { window.__cap9462 = null; if (!window.__patched9462) { window.__patched9462 = 1; const o = URL.createObjectURL.bind(URL); URL.createObjectURL = function (b) { try { b.text().then(function (t) { window.__cap9462 = t; }); } catch (e) {} return o(b); }; } });
    await p.evaluate(() => document.getElementById('libExport').click());
    await p.waitForFunction(() => window.__cap9462 !== null, null, { timeout: 20000 });
    return p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent.trim());
  };

  // With the three stores holding something, the line names each one.
  await seed();
  await boot();
  const said = await exportLine();
  assert.match(said, /Media shelf included: 1\./, 'the shelf is named (' + said + ')');
  assert.match(said, /Saved media positions included: 1\./, 'the saved positions are named (' + said + ')');
  assert.match(said, /Media collections included: 1\./, 'the collections are named (' + said + ')');

  // With none of them, the line says nothing about them rather than reporting zero.
  await p.evaluate(() => { ['vp-media-shelf346.v1', 'vp-media-progress347.v1', 'vp-media-collections349.v1'].forEach(function (k) { localStorage.removeItem(k); }); });
  await boot();
  const bare = await exportLine();
  assert.equal(/Media shelf included/.test(bare), false, 'no shelf line when there is no shelf (' + bare + ')');
  assert.equal(/Saved media positions included/.test(bare), false, 'no positions line (' + bare + ')');
  assert.equal(/Media collections included/.test(bare), false, 'no collections line (' + bare + ')');
});
