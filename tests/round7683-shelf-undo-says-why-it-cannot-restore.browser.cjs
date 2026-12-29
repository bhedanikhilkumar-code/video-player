// Run: node tests/round7683-shelf-undo-says-why-it-cannot-restore.browser.cjs
// Round 7683: the Undo after removing a saved media link did nothing at all when the shelf had filled up again in the
// meantime - the button promised the link back and the card stayed silent. It now says why it could not restore it.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('mediaShelfMsg346') || {}).textContent || '');
  const count = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-media-shelf346.v1') || '[]').length);
  const seed = (n) => p.evaluate((n) => {
    const a = []; for (let i = 0; i < n; i++) a.push({ url: 'https://a.example/s' + i + '.mp3', name: 's' + i });
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify(a));
    document.dispatchEvent(new Event('vp-media-shelf346-change'));
  }, n);
  const removeFirst = () => p.evaluate(() => {
    const li = document.querySelectorAll('#mediaShelfList346 li')[0];
    const b = Array.from(li.querySelectorAll('button')).find(x => /Remove/.test(x.textContent || ''));
    b.click();
  });
  const addOne = (url) => p.evaluate((url) => {
    document.getElementById('mediaShelfName346').value = 'filler';
    document.getElementById('mediaShelfUrl346').value = url;
    document.getElementById('mediaShelfForm346').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }, url);
  const undo = () => p.evaluate(() => { const b = document.querySelector('#vpToast .vp-undo'); if (!b) return 'no undo'; b.click(); return 'clicked'; });

  // 1) the shelf fills up again before the undo: the undo cannot restore, so it must say so
  await seed(20);
  await removeFirst();
  await p.waitForTimeout(200);
  assert.equal(await count(), 19, 'the link was removed');
  await addOne('https://a.example/filler.mp3');
  await p.waitForTimeout(200);
  assert.equal(await count(), 20, 'the shelf is full again');
  assert.equal(await undo(), 'clicked');
  await p.waitForTimeout(300);
  assert.equal(await count(), 20, 'the undo did not silently overfill the shelf');
  const why = await msg();
  assert.match(why, /Could not undo/, 'the card says the undo could not restore the link: ' + JSON.stringify(why));
  assert.match(why, /20 media links are saved/, 'and names the reason: ' + JSON.stringify(why));

  // 2) with room, the same undo restores the link and says nothing of the kind
  await seed(5);
  await removeFirst();
  await p.waitForTimeout(200);
  assert.equal(await undo(), 'clicked');
  await p.waitForTimeout(300);
  assert.equal(await count(), 5, 'the undo put the link back');
  assert.doesNotMatch(await msg(), /Could not undo/, 'a successful undo does not claim a failure: ' + JSON.stringify(await msg()));
  assert.deepEqual(errors, []);
  console.log('PASS the shelf undo restores the link when it can, and says why when it cannot');
}).catch(e => { console.error(e); process.exitCode = 1; });
