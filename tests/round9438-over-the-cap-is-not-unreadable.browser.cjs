// Round 9438: the collections line counted "rows the store holds minus rows it could read" and called every one of them
// unreadable, so a ninth perfectly good collection - over the cap of 8, dropped by the same cleaner - was reported as a row
// that cannot be read. Over the cap and unreadable are different losses with different remedies.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const line = () => p.evaluate(() => { const e = document.getElementById('mediaCollectionsUnread349'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '(none)'; });
  const summary = () => p.evaluate(() => { const s = document.querySelector('#mediaCollections349 summary'); return s ? s.textContent : '(none)'; });
  const seed = (rows, lang) => p.evaluate(({ r, l }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l || 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify(r));
  }, { r: rows, l: lang });
  const boot2 = async () => { await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800); };
  const good = (i) => ({ id: 'media-good000' + i, name: 'List ' + i, items: [{ name: 'One', url: 'https://example.com/' + i + '.mp4' }] });
  const bad = { id: 'not a saved id!', name: 'Hidden', items: [{ name: 'Two', url: 'https://example.com/two.mp4' }] };
  await boot();
  // nine readable collections: over the cap, and none of them unreadable
  await seed([0, 1, 2, 3, 4, 5, 6, 7, 8].map(good));
  await boot2();
  assert.equal(await summary(), 'Media link collections (8/8)', 'eight are drawn');
  assert.equal(await line(), 'The list holds 8 - 1 saved collection beyond that is not shown, and the next save drops it.', 'the ninth is named as over the cap, not as unreadable: ' + JSON.stringify(await line()));
  assert.ok(!/cannot be read/.test(await line()), 'and it is not called unreadable: ' + JSON.stringify(await line()));
  // ten: two over the cap
  await seed([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(good));
  await boot2();
  assert.equal(await line(), 'The list holds 8 - 2 saved collections beyond that are not shown, and the next save drops them.', 'two over the cap read as two: ' + JSON.stringify(await line()));
  // an unreadable row beside eight good ones: both truths, each in its own words
  await seed([0, 1, 2, 3, 4, 5, 6, 7].map(good).concat([bad]));
  await boot2();
  assert.equal(await line(), '1 saved collection on this device cannot be read - the next save drops it.', 'an unreadable row is still called unreadable: ' + JSON.stringify(await line()));
  // eight readable and one unreadable and one over: both sentences, in that order
  await seed([0, 1, 2, 3, 4, 5, 6, 7].map(good).concat([good(8), bad]));
  await boot2();
  const both = await line();
  assert.match(both, /cannot be read/, 'the unreadable row is named: ' + JSON.stringify(both));
  assert.match(both, /beyond that is not shown/, 'and so is the over-cap row: ' + JSON.stringify(both));
  // a store the cap does not touch says nothing
  await seed([0, 1, 2].map(good));
  await boot2();
  assert.equal(await line(), '', 'a store under the cap and fully readable says nothing: ' + JSON.stringify(await line()));
  // translated
  for (const lang of ['hi', 'gu']) {
    await seed([0, 1, 2, 3, 4, 5, 6, 7, 8].map(good), lang);
    await boot2();
    const t = await line();
    assert.ok(t && !/The list holds 8/.test(t), lang + ': the over-cap line is translated: ' + JSON.stringify(t));
  }
  console.log('PASS over the cap is not unreadable');
}).catch(e => { console.error(e); process.exitCode = 1; });
