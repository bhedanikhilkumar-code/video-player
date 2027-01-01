// Round 9080: the remaining queued refusals in the search-match actions.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const answers = [];
  for (const state of ['queue', 'duplicate', 'full']) {
    const before = await p.evaluate((state) => {
      const sample = { id: 'queued00001', title: 'Alpha clip', dur: 120 };
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [sample], favs: [], later: [], hist: [] }));
      const playlists = state === 'full' ? Array.from({ length: 30 }, (_, i) => ({ name: 'Shelf ' + i, items: [sample] })) :
        state === 'duplicate' ? [{ name: 'Already saved', items: [sample] }] : [];
      const json = JSON.stringify(playlists);
      localStorage.setItem('vp-playlists.v1', json);
      return json;
    }, state);
    await boot();
    const library = p.locator('#library');
    if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) await library.locator('.sec-toggle').click();
    if (state === 'queue') await p.locator('#qPickBtn').click();
    else await p.evaluate((state) => { window.vpAsk = async () => state === 'duplicate' ? 'Already saved' : 'New playlist'; }, state);
    await p.locator('#libSearch').fill(state === 'queue' ? 'not in the queue' : 'alpha');
    const btn = p.locator(state === 'queue' ? '#qPickSearchBtn' : '#libPlMatchBtn');
    assert.equal(await btn.isVisible(), true);
    await btn.focus();
    const note = p.locator('#vpToast.show .vp-toast-text3391');
    await p.keyboard.press('d');
    assert.match(await note.textContent(), /^Theme:/);
    await p.keyboard.press('Enter');
    answers.push(await note.textContent());
    assert.equal(await p.evaluate(() => localStorage.getItem('vp-playlists.v1')), before);
  }
  assert.deepEqual(answers, [
    'No queue videos match this search.',
    'A playlist with that name already exists.',
    'You can keep up to 30 playlists. Delete one first.',
  ]);
  console.log('PASS the remaining search-match refusals answer before a previous note');
}).catch(e => { console.error(e); process.exitCode = 1; });
