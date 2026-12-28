// Run: node tests/round7684-collections-undo-says-why-it-cannot-restore.browser.cjs
// Round 7684: the sibling of round 7683. The Undo after removing a media collection did nothing at all when the eight
// slots had filled up again before the undo was used. It now says why it could not restore the collection.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('mediaCollectionMsg349') || {}).textContent || '');
  const names = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-media-collections349.v1') || '[]').map(x => x.name));
  const seed = (n) => p.evaluate((n) => {
    const a = [];
    for (let i = 0; i < n; i++) a.push({ id: 'media-seed' + i, name: 'set ' + i, items: [{ url: 'https://a.example/' + i + '.mp3', name: 'x' }] });
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify(a));
    document.dispatchEvent(new Event('vp-media-collections349-change'));
  }, n);
  const removeFirst = () => p.evaluate(() => {
    const li = document.querySelectorAll('#mediaCollectionRows349 li')[0];
    const b = Array.from(li.querySelectorAll('button')).find(x => /Remove/.test(x.textContent || ''));
    b.click();
  });
  const saveOne = (name) => p.evaluate((name) => {
    document.getElementById('mediaCollectionName349').value = name;
    document.getElementById('mediaCollectionForm349').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }, name);
  const undo = () => p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (!b) return 'no undo'; b.click(); return 'clicked'; });

  // 1) eight slots fill up again before the undo: it cannot restore, so it says why
  await seed(8);
  await removeFirst();
  await p.waitForTimeout(250);
  assert.equal((await names()).length, 7, 'the collection was removed');
  await p.evaluate(() => window.__vpMediaQueue349.replace([{ url: 'https://a.example/filler.mp3', name: 'filler' }]));
  await saveOne('filler set');
  await p.waitForTimeout(250);
  assert.equal((await names()).length, 8, 'all eight slots are taken again');
  assert.equal(await undo(), 'clicked');
  await p.waitForTimeout(300);
  assert.equal((await names()).length, 8, 'the undo did not silently overfill the list');
  const why = await msg();
  assert.match(why, /Could not undo/, 'the card says the undo could not restore the collection: ' + JSON.stringify(why));
  assert.match(why, /8 collections are saved/, 'and names the reason: ' + JSON.stringify(why));

  // 2) with room, the same undo restores it and says nothing of the kind
  await seed(3);
  await removeFirst();
  await p.waitForTimeout(250);
  assert.equal(await undo(), 'clicked');
  await p.waitForTimeout(300);
  assert.equal((await names()).length, 3, 'the undo put the collection back');
  assert.doesNotMatch(await msg(), /Could not undo/, 'a successful undo does not claim a failure: ' + JSON.stringify(await msg()));
  assert.deepEqual(errors, []);
  console.log('PASS the collections undo restores the collection when it can, and says why when it cannot');
}).catch(e => { console.error(e); process.exitCode = 1; });
