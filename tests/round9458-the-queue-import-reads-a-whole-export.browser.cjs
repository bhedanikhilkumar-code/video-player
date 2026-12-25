// A queue of 50 videos with long titles exports to about 9,000 characters of text, and the import read only
// the first 6,000 - so a person re-importing the app's own export got 33 of their 50 rows and a sentence telling
// them to split a file the app had written. The file is fed through the same add button in chunks now, and the
// line reports what the whole file did.
// Round 9458.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  const seed = () => p.evaluate(() => {
    const now = Date.now(), q = [];
    for (let i = 1; i <= 50; i++) q.push({ id: 'qqqqqqqqq' + String(i).padStart(2, '0'), title: 'Row ' + i + ' ' + 'x'.repeat(140), dur: 600, ts: now - i * 10 });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const clearQueue = () => p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1')); l.queue = []; localStorage.setItem('vp-library.v1', JSON.stringify(l)); });
  const queueState = () => p.evaluate(() => { try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return { n: (l.queue || []).length, ids: (l.queue || []).map((x) => x.id) }; } catch (e) { return null; } });

  await seed();
  await boot();
  await p.evaluate(() => {
    window.__cap9458 = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) { try { blob.text().then(function (t) { window.__cap9458 = t; }); } catch (e) {} return orig(blob); };
  });
  await p.evaluate(() => document.getElementById('queueTxtBtn').click());
  await p.waitForFunction(() => window.__cap9458 !== null, null, { timeout: 20000 });
  const file = await p.evaluate(() => window.__cap9458);
  const exported = String(file).split('\n').filter((l) => /^https?:/.test(l));
  assert.equal(exported.length, 50, 'the export holds every row (' + exported.length + ')');
  assert.ok(String(file).length > 6000, 'and it is longer than the box the import used to read (' + String(file).length + ' characters)');

  await clearQueue();
  await boot();
  await p.setInputFiles('#queueTxtFile', { name: 'queue.txt', mimeType: 'text/plain', buffer: Buffer.from(file, 'utf8') });
  await p.waitForFunction(() => {
    const m = (document.getElementById('plPasteMsg') || {}).textContent || '';
    return /Added/.test(m);
  }, null, { timeout: 30000 });
  await p.waitForTimeout(800);

  const back = await queueState();
  assert.equal(back.n, 50, 'every row of the file came back (' + back.n + ')');
  assert.deepEqual(back.ids, exported.map((u) => u.split('/').pop()), 'in the same order the file lists them');
  const said = await p.evaluate(() => (document.getElementById('plPasteMsg') || {}).textContent || '');
  assert.match(said, /Added 50 to the queue\./, 'and the line says what the whole file did (' + said.trim() + ')');
  assert.equal(/Only the first 6000 characters/.test(said), false, 'with no note about a limit that no longer applies (' + said.trim() + ')');
});
