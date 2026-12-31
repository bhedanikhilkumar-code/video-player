// Round 12920 (w3-storage): the restore-point card's action row had three chips at one weight.
//
// "Save a point" is the thing a person does on arriving at this card; "Import a point" and "Save all points as file" are
// rare. The test reads what the browser computes for the primary against the other two, so it fails both when the
// treatment stops applying and when it leaks onto the secondary actions.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-restorepoints.v1', JSON.stringify([{ ts: Date.now(), kind: 'manual', d: { queue: [], favs: [], later: [], playlists: [] } }]));
  });
  await boot();
  await p.evaluate(() => { const d = document.getElementById('restoreCard'); if (d) d.open = true; });
  await p.waitForTimeout(400);
  const out = await p.evaluate(() => {
    const read = (id) => { const b = document.getElementById(id); if (!b) return null; const cs = getComputedStyle(b); const r = b.getBoundingClientRect(); return { color: cs.color, border: cs.borderTopColor, weight: cs.fontWeight, w: Math.round(r.width), h: Math.round(r.height) }; };
    return { primary: read('rpSave'), importBtn: read('rpImport483'), exportBtn: read('rpExportAll484') };
  });
  assert.ok(out.primary && out.importBtn && out.exportBtn, 'the card has all three actions');
  assert.notEqual(out.primary.color, out.importBtn.color, 'the primary does not read like the secondary actions; primary ' + out.primary.color + ' vs ' + out.importBtn.color);
  assert.notEqual(out.primary.border, out.importBtn.border, 'and its edge does not read like theirs; primary ' + out.primary.border + ' vs ' + out.importBtn.border);
  assert.equal(out.importBtn.color, out.exportBtn.color, 'the two secondary actions still read the same as each other');
  assert.equal(out.primary.h, out.importBtn.h, 'and the hierarchy is colour and weight, not size: all three stay ' + out.primary.h + 'px tall');
  assert.deepEqual(errors, []);
  console.log('PASS the restore card has one primary action: primary ' + out.primary.color + ' on ' + out.primary.border + ' vs secondary ' + out.importBtn.color);
}).catch(error => { console.error(error); process.exitCode = 1; });
