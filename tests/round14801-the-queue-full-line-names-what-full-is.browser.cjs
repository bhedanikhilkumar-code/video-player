// Round 14801 (w5): the queue-full line said it was full without saying what full is.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const ids = (n) => Array.from({ length: n }, (_, i) => ('S' + i + 'xxxxxxxxxxx').slice(0, 11));
  const run = async (seedN, links) => {
    await p.evaluate((s) => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: s.map((id) => ({ id, title: 'Seed ' + id })), favs: [], later: [], hist: [], pls: [] })), ids(seedN));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const b = document.getElementById('plPasteBtn'); if (b) b.click(); });
    await p.waitForTimeout(400);
    await p.evaluate((t) => { const box = document.getElementById('plPasteBox'); box.value = t; box.dispatchEvent(new Event('input', { bubbles: true })); }, links);
    await p.evaluate(() => document.getElementById('plPasteAdd').click());
    await p.waitForTimeout(1300);
    return p.evaluate(() => ({ msg: (document.getElementById('plPasteMsg') || {}).textContent || '', n: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length }));
  };
  const three = 'https://youtu.be/aBcDeFgHiJk\nhttps://youtu.be/zzzzzzzzzzz\nhttps://youtu.be/QQQQQQQQQQQ';
  const near = await run(48, three);
  assert.ok(/Added 2 to the queue\./.test(near.msg), 'two rows went in and the line says two (' + JSON.stringify(near.msg) + ')');
  assert.ok(/1 did not fit - the queue is full at 50\./.test(near.msg), 'and the row that did not fit names the size the queue is full at (' + JSON.stringify(near.msg) + ')');
  assert.equal(near.n, 50, 'the queue holds exactly its cap: the two that fit went in');
  const full = await run(50, three);
  assert.ok(/Nothing was added\./.test(full.msg), 'a full queue adds nothing and says so (' + JSON.stringify(full.msg) + ')');
  assert.ok(/3 did not fit - the queue is full at 50\./.test(full.msg), 'and names the size it is full at (' + JSON.stringify(full.msg) + ')');
  assert.equal(full.n, 50, 'and the queue still holds its cap');
  assert.deepEqual(errors, []);
  console.log('PASS the queue-full line names the size the queue is full at, and the counts match what went in');
});
