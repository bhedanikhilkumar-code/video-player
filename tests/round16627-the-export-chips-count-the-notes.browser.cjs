// GUARD-BUDGET: 90 s
// Round 16627: the copy and save-notes chips say how many notes they took.
//
// Measured on the tree at 16620: with a written note on two different videos, "Copy all written notes" said
// "Written notes copied" and "Save all written notes as text file" said "Written notes saved as a text file",
// while the Clear chip beside them has counted since round 93 - same card, same list, same ids array. A person
// exporting notes from several videos could not tell whether both made it into the clipboard or the file.
const assert = require('node:assert/strict');
const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'fixture one' }, { id: B, title: 'fixture two' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: 'first written note', [B]: 'second written note' }));
  }, [A, B]);
  await boot();
  await p.waitForTimeout(1400);
  const read = () => p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  const click = (id) => p.evaluate((id) => {
    const b = document.getElementById(id);
    if (!b) return 'no chip';
    if (b.hidden || b.disabled) return 'hidden/disabled';
    b.click(); return 'clicked';
  }, id);

  assert.equal(await click('notesCopyAllBtn'), 'clicked', 'premise: the copy chip was there and enabled');
  await p.waitForTimeout(900);
  const copyToast = await read();
  assert.match(copyToast, /Written notes copied/, 'it still says the notes were copied: ' + JSON.stringify(copyToast));
  assert.match(copyToast, /\(2\)/, 'the copy toast says how many notes it took: ' + JSON.stringify(copyToast));

  assert.equal(await click('noteTxtBtn'), 'clicked', 'premise: the save chip was there and enabled');
  await p.waitForTimeout(900);
  const txtToast = await read();
  assert.match(txtToast, /Written notes saved as a text file/, 'it still says the file was saved: ' + JSON.stringify(txtToast));
  assert.match(txtToast, /\(2\)/, 'the save toast says how many notes went in: ' + JSON.stringify(txtToast));

  // One note: the count follows the list, it is not a constant.
  await p.evaluate(([A]) => {
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: 'only this one' }));
  }, [A]);
  await p.reload();
  await p.waitForTimeout(1500);
  assert.equal(await click('notesCopyAllBtn'), 'clicked', 'premise: the copy chip was there after the reload');
  await p.waitForTimeout(900);
  const oneToast = await read();
  assert.match(oneToast, /\(1\)/, 'with one note it says one: ' + JSON.stringify(oneToast));
  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the copy and save chips count the notes they took');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
