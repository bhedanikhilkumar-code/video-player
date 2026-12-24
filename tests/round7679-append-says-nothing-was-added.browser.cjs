// Run: node tests/round7679-append-says-nothing-was-added.browser.cjs
// Round 7679: "Append collection to media queue" reported "Collection added to the media queue." even when every
// link in the collection was already queued and nothing was added. The card now reports the append it actually
// made, and names the two reasons it can make none.
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const assert = require('node:assert/strict');
  await boot();
  const msg = () => p.evaluate(() => (document.getElementById('mediaCollectionMsg349') || {}).textContent || '');
  const seed = (name, url) => p.evaluate(([n, u]) => {
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify([{ id: 'media-t7679', name: n, items: [{ url: u, name: 'x' }] }]));
    document.dispatchEvent(new Event('vp-media-collections349-change'));
  }, [name, url]);
  const append = () => p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#mediaCollections349 button')).find(x => /Append collection to media queue/.test(x.textContent || ''));
    if (!b) return 'no append button';
    b.click(); return 'clicked';
  });

  // 1) the collection's only link is already queued: nothing is added, so nothing was added
  await seed('Same link', 'https://a.example/same.mp3');
  await p.evaluate(() => window.__vpMediaQueue349.replace([{ url: 'https://a.example/same.mp3', name: 'same' }]));
  assert.equal(await append(), 'clicked');
  await p.waitForTimeout(250);
  const dup = await msg();
  assert.doesNotMatch(dup, /Collection added/, 'a duplicate append does not claim the collection was added: ' + JSON.stringify(dup));
  assert.match(dup, /already in the queue/, 'it says the link is already queued: ' + JSON.stringify(dup));
  assert.equal(await p.evaluate(() => window.__vpMediaQueue349.read().length), 1, 'and the queue still holds one link');

  // 2) a fresh link still appends, and the card says so
  await seed('Fresh link', 'https://a.example/fresh.mp3');
  assert.equal(await append(), 'clicked');
  await p.waitForTimeout(250);
  const ok = await msg();
  assert.match(ok, /Collection added to the media queue/, 'a real append still says the collection was added: ' + JSON.stringify(ok));
  assert.equal(await p.evaluate(() => window.__vpMediaQueue349.read().length), 2, 'and the queue holds both links');

  // 3) a full queue says it is full, not that the collection was added
  await p.evaluate(() => {
    const many = []; for (let i = 0; i < 50; i++) many.push({ url: 'https://a.example/q' + i + '.mp3', name: 'q' + i });
    window.__vpMediaQueue349.replace(many);
  });
  await seed('Fresh again', 'https://a.example/other.mp3');
  assert.equal(await append(), 'clicked');
  await p.waitForTimeout(250);
  const full = await msg();
  assert.doesNotMatch(full, /Collection added/, 'a full queue does not claim the collection was added: ' + JSON.stringify(full));
  assert.match(full, /full at 50/, 'it says the queue is full: ' + JSON.stringify(full));
  assert.deepEqual(errors, []);
  console.log('PASS the append line reports the append it made, and says why it made none');
}).catch(e => { console.error(e); process.exitCode = 1; });
