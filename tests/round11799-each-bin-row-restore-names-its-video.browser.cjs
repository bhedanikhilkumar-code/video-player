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
  // Round 15412 (w3-storage): round 14416 made a Remove chip inert for 900 ms after a removal, so that a second press in
  // the same spot cannot take the row that slid up under the finger. This guard pressed both chips inside one task, 0 ms
  // apart, and then measured the bin as if both removals had happened - the second press was refused by design, and the
  // guard read one row where a person who waited would have two. Each press is its own act now, with the arm given the
  // moment the app's own line asks for, which is the same thing the person is told to do.
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
  const removed = [];
  for (const name of ['Video A', 'Video B']) {
    const pressed = await p.evaluate((n) => {
      const rm = [...document.querySelectorAll('#favList button')].find((b) => (b.getAttribute('aria-label') || '') === 'Remove: ' + n);
      if (!rm) return false;
      rm.click();
      return true;
    }, name);
    if (pressed) removed.push(name);
    await p.waitForTimeout(950);
  }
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
