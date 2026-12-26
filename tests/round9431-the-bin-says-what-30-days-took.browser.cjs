// Round 9431: the recently removed list lets an entry go 30 days after it was removed, and the load that did it rewrote the
// store without a word - the one loss in this area a person cannot undo, because the row is gone from the device. The load
// names it now, in all three languages.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const err = () => p.evaluate(() => { const e = document.getElementById('libError'); return e ? { text: e.textContent || '', hidden: !!e.hidden } : { text: '(none)', hidden: true }; });
  const seed = (rows) => p.evaluate((r) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-bin.v1', JSON.stringify(r));
  }, rows);
  const day = 86400000;
  const fresh = { list: 'favs', at: Date.now() - day, item: { id: 'freshrow001', title: 'Fresh' } };
  const old1 = { list: 'favs', at: Date.now() - 40 * day, item: { id: 'oldrow00001', title: 'Old one' } };
  const old2 = { list: 'later', at: Date.now() - 31 * day, item: { id: 'oldrow00002', title: 'Old two' } };
  await boot();
  await seed([fresh, old1, old2]);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const said = await err();
  const left = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-bin.v1') || '[]') || []).map((b) => b.item.id));
  assert.deepEqual(left, ['freshrow001'], 'the two older entries are gone from the store: ' + JSON.stringify(left));
  assert.equal(said.hidden, false, 'the load said something about them');
  assert.match(said.text, /The recently removed list keeps 30 days - 2 older items were dropped\./, 'and names how many: ' + JSON.stringify(said.text));
  // one entry gets the singular sentence
  await seed([fresh, old1]);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const one = await err();
  assert.match(one.text, /The recently removed list keeps 30 days - the oldest item was dropped\./, 'one entry reads as one: ' + JSON.stringify(one.text));
  // a bin with nothing old is silent
  await seed([fresh]);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const quiet = await err();
  assert.equal(quiet.hidden, true, 'a bin nothing aged out of is not accused: ' + JSON.stringify(quiet.text));
  // and the sentence is there in Hindi and Gujarati
  const tr = await p.evaluate(() => ['hi', 'gu'].map((l) => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true })); return null; }));
  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true })), lang);
    await p.evaluate((r) => localStorage.setItem('vp-bin.v1', JSON.stringify(r)), [old1, old2]);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(800);
    const line = await err();
    assert.ok(line.text && !/recently removed list keeps 30 days/.test(line.text), lang + ': the sentence is translated, not left in English: ' + JSON.stringify(line.text));
  }
  console.log('PASS the bin says what 30 days took (' + said.text + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
