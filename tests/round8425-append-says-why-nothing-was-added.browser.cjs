// With the media queue at 50 and every link of the collection already in it, Append said "The queue is full
// at 50 links. Clear it before appending." Following that advice loses the fifty queued links and re-adds a
// subset of them, so the person ends with less than they started with - advice that makes them worse off.
// The duplicate sentence is both the precise reason and the one that needs no action, so it wins whenever
// every link is already queued; capacity is only named when there is something to add and no room for it.
// Same shape as the empty-draft sentence in this feature: a true sentence used for the wrong condition.
// Round 8425.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    const shelf = [];
    for (let i = 0; i < 3; i++) shelf.push({ name: 'L' + i, url: 'https://example.com/l' + i + '.mp4' });
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify(shelf));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);

  const queue = () => p.evaluate(() => window.__vpMediaQueue349.read().map((i) => i.url));
  const msg = () => p.evaluate(() => (document.getElementById('mediaCollectionMsg349') || {}).textContent || '');
  const append = () => p.evaluate(() => {
    const b = [...document.querySelectorAll('#mediaCollectionRows349 button')].find((x) => /Append collection/i.test(x.textContent || ''));
    b.click();
  });
  const addLinks = (urls) => p.evaluate((list) => {
    const inp = document.getElementById('lpLinkIn303'), add = document.getElementById('mediaQueueAdd347');
    list.forEach((u) => { inp.value = u; add.click(); });
  }, urls);

  const makeCollection = async (name) => {
    await p.evaluate((n) => {
      document.getElementById('mediaCollections349').open = true;
      document.getElementById('mediaCollectionName349').value = n;
      const sel = document.getElementById('mediaCollectionSource349');
      sel.value = 'saved'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('mediaCollectionSave349').click();
    }, name);
    await p.waitForTimeout(300);
  };

  await makeCollection('Trip');

  // Full queue, and the collection's links are genuinely not in it: capacity is the real reason.
  const others = []; for (let i = 0; i < 50; i++) others.push('https://example.com/f' + i + '.mp4');
  await addLinks(others);
  const full = await queue();
  assert.equal(full.length, 50, 'the queue is full at 50 (' + full.length + ')');
  await append();
  await p.waitForTimeout(300);
  const fullSaid = await msg();
  assert.match(fullSaid, /The queue is full at 50 links. Clear it before appending/, 'a full queue with something new to add says the queue is full: ' + JSON.stringify(fullSaid));
  assert.deepEqual(await queue(), full, 'and nothing was added');

  // Full queue, and every link of the collection is already in it: the duplicate reason wins.
  await p.evaluate(() => { document.getElementById('mediaQueueClear347').click(); });
  await p.waitForTimeout(200);
  await addLinks(['https://example.com/l0.mp4', 'https://example.com/l1.mp4', 'https://example.com/l2.mp4'].concat(others.slice(0, 47)));
  const full2 = await queue();
  assert.equal(full2.length, 50, 'the queue is full again (' + full2.length + ')');
  await append();
  await p.waitForTimeout(300);
  const said = await msg();
  assert.doesNotMatch(said, /queue is full/, 'a full queue whose links are all already queued does not tell the person to clear it: ' + JSON.stringify(said));
  assert.match(said, /Nothing added - every link in this collection is already in the queue/, 'it says every link is already queued: ' + JSON.stringify(said));
  assert.deepEqual(await queue(), full2, 'and the queue is untouched');

  assert.deepEqual(errors, []);
  console.log('PASS Append says the links are already queued when they are, and says the queue is full only when something could be added');
}).catch((e) => { console.error(e); process.exitCode = 1; });
