// Round 11799 (w16): the bin's Restore chips are all called "Restore".
//
// Take two videos out of Favourites and open the bin: two rows, each with a chip whose only name is "Restore". A screen
// reader announces "Restore, button" twice with nothing to tell them apart, and the row's title is beside the chip, not
// in it - an accessible name comes from the control, not from its neighbour. The app names its other per-row controls
// after the row they act on ("Remove: Video A", "Pin: Video A", "More actions: Beta"), so this is the app's own rule.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [],
      favs: [{ id: 'dQw4w9WgXcQ', title: 'Video A' }, { id: '9bZkp7q19f0', title: 'Video B' }],
      queue: [], later: [],
    }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const removed = await p.evaluate(() => {
    if (window.vpExpandSection) window.vpExpandSection('library');
    const out = [];
    ['Video A', 'Video B'].forEach((name) => {
      const rm = [...document.querySelectorAll('#favList button')].find((b) => (b.getAttribute('aria-label') || '') === 'Remove: ' + name);
      if (rm) { rm.click(); out.push(name); }
    });
    return out;
  });
  assert.equal(removed.length, 2, 'both videos can be taken out of Favourites: ' + JSON.stringify(removed));
  await p.waitForTimeout(600);

  const rows = await p.evaluate(() => {
    const btn = document.getElementById('binBtn');
    if (btn) btn.click();
    const panel = document.getElementById('binPanel');
    if (!panel) return 'no bin panel';
    return [...panel.querySelectorAll('.bin-row')].map((row) => {
      const chip = [...row.querySelectorAll('button')].find((b) => /restore/i.test(b.textContent || ''));
      return {
        rowText: (row.textContent || '').trim().slice(0, 40),
        chipText: chip ? (chip.textContent || '').trim() : null,
        chipLabel: chip ? chip.getAttribute('aria-label') : null,
      };
    });
  });
  assert.equal(Array.isArray(rows), true, 'the bin shows its rows: ' + JSON.stringify(rows));
  assert.equal(rows.length, 2, 'two rows wait in the bin: ' + JSON.stringify(rows));

  const names = rows.map((r) => r.chipLabel || r.chipText || '');
  rows.forEach((r, i) => {
    const title = /Video A/.test(r.rowText) ? 'Video A' : /Video B/.test(r.rowText) ? 'Video B' : null;
    assert.ok(title, 'the row names its video: ' + JSON.stringify(r));
    assert.ok(names[i].includes(title), 'the Restore chip names the video its row names: ' + JSON.stringify({ row: r, name: names[i] }));
  });
  assert.notEqual(names[0], names[1], 'the two Restore chips do not share one name: ' + JSON.stringify(names));
  console.log('PASS each bin row names its video in its Restore chip: ' + JSON.stringify(names));
});
