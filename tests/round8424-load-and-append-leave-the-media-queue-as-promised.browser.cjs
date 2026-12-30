// The collections card offers two ways into the media queue, and they are not the same act: Load replaces
// what is queued, Append adds after it. Load asks before replacing, and cancelling must leave the queue
// exactly as it was - that is the case where a wrong answer costs the person links they already had.
// Append is proved twice, into an empty queue and into a queue with rows, because a build where Append and
// Load were the same function would pass a test that only starts empty.
// The assertions are on what the queue holds afterwards, read from the app's own queue, not on the line the
// card prints. Round 8424.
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

  const queue = () => p.evaluate(() => window.__vpMediaQueue349.read().map((i) => i.url.replace('https://example.com/', '')));
  const cardMsg = () => p.evaluate(() => (document.getElementById('mediaCollectionMsg349') || {}).textContent || '');
  const click = (re) => p.evaluate((src) => {
    const b = [...document.querySelectorAll('#mediaCollectionRows349 button')].find((x) => new RegExp(src, 'i').test(x.textContent || ''));
    if (!b) return false;
    b.click();
    return true;
  }, re.source || re);
  const addToQueue = (url) => p.evaluate((u) => {
    document.getElementById('lpLinkIn303').value = u;
    document.getElementById('mediaQueueAdd347').click();
  }, url);

  await p.evaluate(() => {
    document.getElementById('mediaCollections349').open = true;
    document.getElementById('mediaCollectionName349').value = 'Trip';
    const sel = document.getElementById('mediaCollectionSource349');
    sel.value = 'saved'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('mediaCollectionSave349').click();
  });
  await p.waitForTimeout(300);
  assert.match(await p.evaluate(() => (document.getElementById('mediaCollectionMsg349') || {}).textContent || ''), /Collection saved/, 'the collection was saved');

  await addToQueue('https://example.com/x.mp4');
  await addToQueue('https://example.com/y.mp4');
  assert.deepEqual(await queue(), ['x.mp4', 'y.mp4'], 'the queue starts with the two links added by hand');

  // Load, then cancel: the queue keeps what it had.
  assert.ok(await click(/Load collection/i), 'the Load chip is on the card');
  await p.waitForTimeout(300);
  const asked = await p.evaluate(() => (document.querySelector('#vpAskBg .vp-ask-msg') || {}).textContent || '');
  assert.match(asked, /Replace this tab's media queue/, 'Load asks before replacing a queue that holds links (' + JSON.stringify(asked) + ')');
  await p.evaluate(() => { const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /^Cancel$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(300);
  assert.deepEqual(await queue(), ['x.mp4', 'y.mp4'], 'cancelling leaves the queue exactly as it was');

  // Load, then replace: the queue is the collection, and nothing else.
  assert.ok(await click(/Load collection/i));
  await p.waitForTimeout(300);
  await p.evaluate(() => { const b = [...document.querySelectorAll('#vpAskBg button')].find((x) => /^Replace$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(300);
  assert.deepEqual(await queue(), ['a.mp4', 'b.mp3'], 'Replace makes the queue the collection and drops what was there');

  // Append into a queue that holds different links: what is queued stays, the collection follows it.
  await p.evaluate(() => { document.getElementById('mediaQueueClear347').click(); });
  await addToQueue('https://example.com/x.mp4');
  await addToQueue('https://example.com/y.mp4');
  assert.deepEqual(await queue(), ['x.mp4', 'y.mp4'], 'the queue holds two different links again');
  assert.ok(await click(/Append collection/i));
  await p.waitForTimeout(300);
  assert.deepEqual(await queue(), ['x.mp4', 'y.mp4', 'a.mp4', 'b.mp3'], 'Append adds after what is queued and replaces nothing');

  // Append into an empty queue: the collection arrives whole.
  await p.evaluate(() => { document.getElementById('mediaQueueClear347').click(); });
  await p.waitForTimeout(200);
  assert.deepEqual(await queue(), [], 'the queue is empty');
  assert.ok(await click(/Append collection/i));
  await p.waitForTimeout(300);
  assert.deepEqual(await queue(), ['a.mp4', 'b.mp3'], 'Append into an empty queue brings the whole collection');

  // Append again: nothing is added and the card says so.
  assert.ok(await click(/Append collection/i));
  await p.waitForTimeout(300);
  assert.deepEqual(await queue(), ['a.mp4', 'b.mp3'], 'a second Append changes nothing');
  assert.match(await cardMsg(), /Nothing added - every link in this collection is already in the queue/, 'and says why (' + await cardMsg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Load replaces only after Replace is pressed, Cancel keeps the queue, and Append adds after it in both an empty and a filled queue');
}).catch((e) => { console.error(e); process.exitCode = 1; });
