// Round 9092: a refused search-playlist save must not leave a phantom playlist.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [], hist: [], later: [], favs: [{ id: 'studyitem01', title: 'Algebra lesson' }],
  })));
  await boot();
  const library = p.locator('#library');
  if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) await library.locator('.sec-toggle').click();
  await p.evaluate(() => {
    const set = Storage.prototype.setItem;
    window.block9092 = true;
    window.vpAsk = async () => 'Algebra picks';
    Storage.prototype.setItem = function (key, value) {
      if (key === 'vp-playlists.v1' && window.block9092) throw new DOMException('Full', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
  await p.locator('#libSearch').fill('algebra');
  const save = p.locator('#libPlMatchBtn');
  await save.click();
  const line = p.locator('#plMsg');
  const row = p.locator('#plList .pl-name').filter({ hasText: 'Algebra picks' });
  assert.match(await line.textContent(), /^Could not save/);
  assert.equal(await row.count(), 0, 'no unsaved playlist row is offered');
  await p.evaluate(() => { window.block9092 = false; });
  await save.click();
  assert.match(await line.textContent(), /^Saved/);
  assert.equal(await row.count(), 1);
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1')).map(p => p.name)), ['Algebra picks']);
}).catch(e => { console.error(e); process.exitCode = 1; });
