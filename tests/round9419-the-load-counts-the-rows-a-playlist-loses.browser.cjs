// Round 9419: the load dropped a playlist's unreadable rows the same way it dropped the library's - the playlist came
// back with fewer videos than the device held and nothing said so. Those rows are counted into the same load count
// round 9418 added, so the library's own line names them in the same words.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const err = () => p.evaluate(() => { const e = document.getElementById('libError'); return e ? { text: e.textContent || '', hidden: !!e.hidden } : { text: '(none)', hidden: true }; });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Trip', items: [{ id: 'plgoodrow01', title: 'Kept' }, { id: 'plbadrow1', title: 'Bad id' }] },
    ]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const said = await err();
  const kept = await p.evaluate(() => {
    const pl = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return { rows: (pl[0] && pl[0].items || []).length, count: window.__vpBadRowsLoad9418 || 0 };
  });
  assert.equal(kept.rows, 2, 'the store still holds both rows, so the drop is the app\'s reading: ' + kept.rows);
  assert.equal(kept.count, 1, 'the load counted the one row it could not read: ' + kept.count);
  assert.equal(said.hidden, false, 'the load said something about it');
  assert.match(said.text, /^Left out saved rows it could not read: 1\.$/, 'and names how many: ' + JSON.stringify(said.text));
  // a playlist every row of which reads is silent
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Trip', items: [{ id: 'plgoodrow01', title: 'Kept' }] }]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const quiet = await err();
  assert.equal(quiet.hidden, true, 'a playlist it can read is not accused: ' + JSON.stringify(quiet.text));
  console.log('PASS the load counts the rows a playlist loses (' + said.text + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
