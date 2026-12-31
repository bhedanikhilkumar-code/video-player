// Round 14764 (w5): the paste box named three reasons when it knew one.
// A link that was already in the queue was reported as "1 skipped (not a YouTube link, already queued, or queue full)" -
// so a person who pasted a YouTube link this app already held was told it might not be a YouTube link at all. The reason
// is known at the moment the row is refused; each one is counted and said now, and the three-way sentence is left only
// for rows that fit none of the three.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = (ids) => p.evaluate((ids) => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: ids.map((id) => ({ id, title: 'Seed ' + id })), favs: [], later: [], hist: [], pls: [] }));
  }, ids);
  const boot = async (ids) => {
    await seed(ids);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const b = document.getElementById('plPasteBtn'); if (b) b.click(); });
    await p.waitForTimeout(500);
  };
  const paste = async (text) => {
    await p.evaluate((t) => { const box = document.getElementById('plPasteBox'); box.value = t; box.dispatchEvent(new Event('input', { bubbles: true })); }, text);
    await p.evaluate(() => { document.getElementById('plPasteAdd').click(); });
    await p.waitForTimeout(1200);
    return p.evaluate(() => (document.getElementById('plPasteMsg') || {}).textContent || '');
  };
  await boot(['dQw4w9WgXcQ']);
  const dup = await paste('https://youtu.be/dQw4w9WgXcQ');
  assert.ok(/already in the queue/i.test(dup), 'a link the queue already holds is said to be already there (' + JSON.stringify(dup) + ')');
  assert.ok(!/not a YouTube link/i.test(dup), 'and it is not called something that is not a YouTube link (' + JSON.stringify(dup) + ')');

  await boot([]);
  const bad = await paste('https://youtu.be/short');
  assert.ok(/not a YouTube link/i.test(bad), 'a link that holds no video id is named as one (' + JSON.stringify(bad) + ')');
  assert.ok(!/already in the queue/i.test(bad), 'and it is not said to be already queued (' + JSON.stringify(bad) + ')');

  const full = Array.from({ length: 50 }, (_, i) => ('Q' + i + 'xxxxxxxxxxx').slice(0, 11));
  await boot(full);
  const over = await paste('https://youtu.be/aBcDeFgHiJk');
  assert.ok(/queue is full/i.test(over), 'a link that did not fit says the queue is full (' + JSON.stringify(over) + ')');
  assert.ok(!/already in the queue/i.test(over), 'and it is not said to be already queued (' + JSON.stringify(over) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the paste box names the reason it refused a link: already queued, not a link, or full');
});
