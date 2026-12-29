// Round 14775 (w5): the text-file import counted every refused row as one three-way "skipped".
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const importTxt = async (lines, seedIds) => {
    await p.evaluate((ids) => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: ids.map((id) => ({ id, title: 'Seed ' + id })), favs: [], later: [], hist: [], pls: [] })), seedIds || []);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.setInputFiles('#queueTxtFile', { name: 'links.txt', mimeType: 'text/plain', buffer: Buffer.from(lines) });
    await p.waitForTimeout(2200);
    return p.evaluate(() => ({ msg: (document.getElementById('plPasteMsg') || {}).textContent || '', q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id) }));
  };
  const mixed = await importTxt('https://youtu.be/dQw4w9WgXcQ\nhttps://youtu.be/aBcDeFgHiJk\nhttps://youtu.be/dQw4w9WgXcQ\n', []);
  assert.ok(/Added 2 to the queue\./.test(mixed.msg), 'a file of two new links and one repeat adds two (' + JSON.stringify(mixed.msg) + ')');
  assert.ok(/1 was already in the queue\./.test(mixed.msg), 'and says the repeat was already in the queue (' + JSON.stringify(mixed.msg) + ')');
  assert.ok(!/not a YouTube link/i.test(mixed.msg), 'without calling the repeat something that is not a YouTube link (' + JSON.stringify(mixed.msg) + ')');
  assert.deepEqual(mixed.q, ['dQw4w9WgXcQ', 'aBcDeFgHiJk'], 'and the queue holds the two it added');
  const allDup = await importTxt('https://youtu.be/dQw4w9WgXcQ\n', ['dQw4w9WgXcQ']);
  assert.ok(/Nothing was added\./.test(allDup.msg), 'a file whose only link is already queued adds nothing and says so (' + JSON.stringify(allDup.msg) + ')');
  assert.ok(/1 was already in the queue\./.test(allDup.msg), 'and names the reason (' + JSON.stringify(allDup.msg) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the text-file import names the rows it already had, and counts only what it added');
});
