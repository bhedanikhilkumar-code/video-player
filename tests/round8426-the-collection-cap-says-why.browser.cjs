// At 8 saved collections the "Save as a new collection" button was disabled, which made the form's own
// cap guard unreachable: a person who typed a ninth name met a dead button while the card still read
// "Collection saved." from the last save. The sentence the app already wrote for this - "8 collections are
// saved. Remove one before saving another." - could never be shown. The button stays live now and the guard
// answers, and removing one lets the next save through. Round 8426.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([
      { name: 'A', url: 'https://example.com/a.mp4' },
      { name: 'B', url: 'https://example.com/b.mp3' }
    ]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);

  const msg = () => p.evaluate(() => (document.getElementById('mediaCollectionMsg349') || {}).textContent || '');
  const count = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-media-collections349.v1') || '[]').length);

  await p.evaluate(() => {
    document.getElementById('mediaCollections349').open = true;
    const sel = document.getElementById('mediaCollectionSource349');
    sel.value = 'saved'; sel.dispatchEvent(new Event('change', { bubbles: true }));
  });

  for (let i = 1; i <= 8; i++) {
    await p.evaluate((n) => {
      document.getElementById('mediaCollectionName349').value = n;
      document.getElementById('mediaCollectionSave349').click();
    }, 'C' + i);
    await p.waitForTimeout(120);
  }
  assert.equal(await count(), 8, 'eight collections are saved');
  assert.match(await msg(), /Collection saved/, 'the eighth save is confirmed (' + await msg() + ')');

  // A ninth name: the button is live, and pressing it answers with the cap sentence.
  const live = await p.evaluate(() => !document.getElementById('mediaCollectionSave349').disabled);
  assert.ok(live, 'the save button is not dead at the cap - a dead button cannot say why');
  await p.evaluate(() => {
    document.getElementById('mediaCollectionName349').value = 'C9';
    document.getElementById('mediaCollectionSave349').click();
  });
  await p.waitForTimeout(200);
  assert.match(await msg(), /8 collections are saved\. Remove one before saving another\./, 'pressing save at the cap says the cap and what to do (' + await msg() + ')');
  assert.equal(await count(), 8, 'and nothing was saved past the cap');

  // Removing one makes room again, and the next save lands.
  await p.evaluate(() => {
    const row = document.querySelector('#mediaCollectionRows349 li');
    const rm = row && [...row.querySelectorAll('button')].find((b) => /^Remove$/.test((b.textContent || '').trim()));
    if (rm) rm.click();
  });
  await p.waitForTimeout(300);
  assert.equal(await count(), 7, 'a collection was removed');
  await p.evaluate(() => {
    document.getElementById('mediaCollectionName349').value = 'C9';
    document.getElementById('mediaCollectionSave349').click();
  });
  await p.waitForTimeout(200);
  assert.match(await msg(), /Collection saved/, 'the ninth collection saves once there is room (' + await msg() + ')');
  assert.equal(await count(), 8, 'and the count is back at eight');

  assert.deepEqual(errors, []);
  console.log('PASS the collection cap is explained by the form itself, and lifting it lets the next save land');
}).catch((e) => { console.error(e); process.exitCode = 1; });
