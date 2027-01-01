// Run: node tests/round7649-export-summary-names-the-same-stores.browser.cjs
// Round 7649: the export summary named the lists, notes, moments and the rest, but the per-video memory, chapters,
// per-file settings, tags, saved searches, the scratch pad, palette picks, restore points and the offline inbox
// went into the file without a word - the same half-promise the restore side closed in 7642 to 7648. The summary
// now names them, counted from the file itself, so both sides read the same.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { speed: 1.5, vol: 40, ts: 1700000000000 } }));
    localStorage.setItem('vp-chapters.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 0, name: 'intro' }] }));
    localStorage.setItem('vp-lpspeeds.v1', JSON.stringify({ dQw4w9WgXcQ: 1.25, '9bZkp7q19f0': 1.5 }));
    localStorage.setItem('vp-lpvols.v1', JSON.stringify({ dQw4w9WgXcQ: 60 }));
    localStorage.setItem('vp-lpeqs.v1', JSON.stringify({ dQw4w9WgXcQ: { bass: 3 } }));
    localStorage.setItem('vp-tags.v1', JSON.stringify({ dQw4w9WgXcQ: ['music'], '9bZkp7q19f0': ['dance'] }));
    localStorage.setItem('vp-saved-searches.v1', JSON.stringify(['live set', 'guitar lesson']));
    localStorage.setItem('vp-scratch.v1', JSON.stringify('a free note about the day'));
    localStorage.setItem('vp-pal-recent.v1', JSON.stringify(['sec:library', 'act:theme']));
    localStorage.setItem('vp-pal-pins.v1', JSON.stringify(['act:theme']));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: 1700000000000, kind: 'manual', d: { queue: [{ id: 'aaa00000001', title: 'one' }], favs: [], later: [], playlists: [] } }]));
    localStorage.setItem('vp-offline-links.v1', JSON.stringify([{ id: 'bbb00000002', at: Date.now() }]));
  });
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const said = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
  assert.match(said, /Per-file memories included: 1/, 'the summary names the per-video memory; it said ' + JSON.stringify(said));
  assert.match(said, /Chapters included: 1/, 'and the chapters; it said ' + JSON.stringify(said));
  assert.match(said, /Speed per file included: 2/, 'and the per-file speeds; it said ' + JSON.stringify(said));
  assert.match(said, /Volume per file included: 1/, 'and the per-file volume; it said ' + JSON.stringify(said));
  assert.match(said, /Equalizer per file included: 1/, 'and the per-file equalizer; it said ' + JSON.stringify(said));
  assert.match(said, /Video tags included: 2/, 'and the tags; it said ' + JSON.stringify(said));
  assert.match(said, /Saved searches included: 2/, 'and the saved searches; it said ' + JSON.stringify(said));
  assert.match(said, /Scratch pad included\./, 'and the scratch pad; it said ' + JSON.stringify(said));
  assert.match(said, /Palette picks included: 3/, 'and the palette picks; it said ' + JSON.stringify(said));
  assert.match(said, /Restore points included: 1/, 'and the restore point; it said ' + JSON.stringify(said));
  assert.match(said, /Links saved while offline included: 1/, 'and the offline link; it said ' + JSON.stringify(said));
  assert.deepEqual(errors, []);
  console.log('PASS the export summary names the same stores the restore line does');
}).catch(e => { console.error(e); process.exitCode = 1; });
