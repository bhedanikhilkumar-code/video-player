// Round 9347: the library is written in more than one place, and a person's delete still wins.
//
// The live store is vp-library.v1 and every add and remove writes it. A second copy exists as vp-restorepoints.v1 -
// snapshots the app keeps and falls back on when the live key is missing altogether, which is why removing
// vp-library.v1 and reloading brings the library back. That safety net must never resurrect a single row a person
// deleted, so this test deletes one and reloads: the favourite has to stay gone and the queue has to stay intact.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    const li = document.getElementById('linkInput');
    li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    document.getElementById('loadBtn').click();
  });
  await stubYouTube(p);
  const press = async (k) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(k);
    await p.waitForTimeout(700);
  };
  const state = () => p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { favs: (lib.favs || []).length, queue: (lib.queue || []).length, live: localStorage.getItem('vp-library.v1') !== null };
  });

  await press('h');   // favourite
  await press('e');   // queue
  const added = await state();
  assert.equal(added.favs, 1, 'the favourite is saved in the live store');
  assert.equal(added.queue, 1, 'and the queue entry with it');

  await press('h');   // remove the favourite
  const deleted = await state();
  assert.equal(deleted.favs, 0, 'the delete reaches the live store at once');

  await boot();       // a reload is when a second store would bring it back
  await p.waitForTimeout(900);
  const after = await state();
  assert.equal(after.favs, 0, 'and it stays deleted across a reload (' + after.favs + ')');
  assert.equal(after.queue, 1, 'while the queue entry is untouched (' + after.queue + ')');

  console.log('Round 9347: favourite deleted and still gone after a reload; queue entry still there (' + after.queue + ')');
  process.exit(0);
});
