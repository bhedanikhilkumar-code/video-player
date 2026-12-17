// Run: node tests/round10091-a-refused-copy-leaves-no-row.browser.cjs
// Round 10091: two chips that make a copy of a playlist - Duplicate, and Make a copy beside it. Duplicate never read the
// verdict; Make a copy read it and only returned. Either way a refused write left the copy on the card, so the card showed
// a playlist the store did not hold and a reload lost it. Taking the copy back out is exact: it is one object.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Seed', items: [{ id: 'aaaaaaaaaaa', title: 'One' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10091) window.__setItem10091 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10091.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10091) Storage.prototype.setItem = window.__setItem10091; });
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  const onCard = () => p.evaluate(() => {
    const b = document.getElementById('plList'); if (!b) return [];
    return Array.prototype.slice.call(b.querySelectorAll('*')).filter(e => e.children.length === 0 && /^Seed copy|^Seed \(2\)/.test(e.textContent || '')).map(e => (e.textContent || '').trim());
  });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const click = label => p.evaluate(l => {
    const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => new RegExp('^' + l + ':').test(x.getAttribute('aria-label') || ''))[0];
    if (!b) return 'no chip'; b.click(); return 'clicked';
  }, label);

  await refuseWrites();
  assert.equal(await click('Duplicate'), 'clicked', 'the Duplicate chip is there');
  await p.waitForTimeout(400);
  assert.equal((await onCard()).length, 0, 'a refused duplicate leaves no row: ' + JSON.stringify(await onCard()));
  assert.deepEqual(await stored(), ['Seed'], 'and the store holds only the original');
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  assert.equal(await click('Make a copy'), 'clicked', 'the Make a copy chip is there');
  await p.waitForTimeout(400);
  assert.equal((await onCard()).length, 0, 'a refused copy leaves no row either: ' + JSON.stringify(await onCard()));
  assert.deepEqual(await stored(), ['Seed'], 'and the store still holds only the original');

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  assert.equal((await onCard()).length, 0, 'the card after both refusals matches what a reload shows');

  await allowWrites();
  assert.equal(await click('Duplicate'), 'clicked', 'Duplicate with room');
  await p.waitForTimeout(400);
  assert.ok((await stored()).length === 2, 'the copy is written: ' + JSON.stringify(await stored()));
  assert.equal(await click('Make a copy'), 'clicked', 'Make a copy with room');
  await p.waitForTimeout(400);
  assert.ok((await stored()).length === 3, 'and the second copy is written: ' + JSON.stringify(await stored()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused duplicate or copy leaves no row, and both still copy with room');
}).catch(e => { console.error(e); process.exitCode = 1; });
