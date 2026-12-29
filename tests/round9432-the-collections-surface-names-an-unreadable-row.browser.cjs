// Round 9432: the media collections surface cleans its store on every paint and never rewrites it, so a saved collection the
// app cannot read was hidden at every draw with nothing said, and only actually lost when the next save rewrote the store.
// The surface now names it, and says what the next save does to it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const unread = () => p.evaluate(() => { const e = document.getElementById('mediaCollectionsUnread349'); return e ? e.textContent || '' : '(none)'; });
  const msg = () => p.evaluate(() => { const e = document.getElementById('mediaCollectionMsg349'); return e ? e.textContent || '' : '(none)'; });
  const raw = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-media-collections349.v1') || '[]') || []).length);
  const seed = (rows, lang) => p.evaluate(({ r, l }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify(r));
  }, { r: rows, l: lang });
  const good = { id: 'media-good0001', name: 'Readable', items: [{ name: 'One', url: 'https://example.com/one.mp4' }] };
  // a row the cleaner refuses: its id is not the shape a saved collection has
  const bad = { id: 'not a saved id!', name: 'Hidden', items: [{ name: 'Two', url: 'https://example.com/two.mp4' }] };
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(900); };
  await boot();
  await seed([good, bad]);
  await boot2();
  assert.equal(await raw(), 2, 'the unreadable row is still in the store - the paint does not rewrite it');
  const said = await unread();
  assert.equal(said, '1 saved collection on this device cannot be read - the next save drops it.', 'the surface names it: ' + JSON.stringify(said));
  const m = await msg();
  assert.ok(!/No media link collections yet/.test(m), 'the surface does not claim there are none while it holds one it cannot read: ' + JSON.stringify(m));
  // nothing unreadable: silent
  await seed([good]);
  await boot2();
  assert.equal(await unread(), '', 'a store it can read fully says nothing');
  // more than one, and translated
  for (const lang of ['en', 'hi', 'gu']) {
    await seed([good, bad, { id: 'also bad!', name: 'Hidden too', items: [{ name: 'Three', url: 'https://example.com/three.mp4' }] }], lang);
    await boot2();
    const line = await unread();
    if (lang === 'en') assert.equal(line, '2 saved collections on this device cannot be read - the next save drops them.', 'two read as two: ' + JSON.stringify(line));
    else assert.ok(line && !/[a-z]{4,} saved collections/.test(line), lang + ': the line is translated, not left in English: ' + JSON.stringify(line));
  }
  console.log('PASS the collections surface names an unreadable row (' + said + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
