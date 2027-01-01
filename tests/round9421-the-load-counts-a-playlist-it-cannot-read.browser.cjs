// Round 9421: a saved playlist the load cannot read - no string name, or items that are not a list - was skipped without
// a word, so a playlist the person made simply was not there. That is a saved row the app could not read, which is what
// the load line round 9418 added already counts, so it goes into the same count and is named in the same words.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const err = () => p.evaluate(() => { const e = document.getElementById('libError'); return e ? { text: e.textContent || '', hidden: !!e.hidden } : { text: '(none)', hidden: true }; });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Trip', items: [{ id: 'plrow000001', title: 'Kept' }] },
      { name: 'Broken items', items: 'not a list' },
      { items: [{ id: 'plrow000002', title: 'No name' }] },
    ]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const said = await err();
  const state = await p.evaluate(() => ({
    stored: JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').length,
    count: window.__vpBadRowsLoad9418 || 0,
    card: (document.getElementById('plList') || {}).textContent || '',
  }));
  assert.equal(state.stored, 3, 'the store still holds all three playlists: ' + state.stored);
  assert.equal(state.count, 2, 'the load counted the two it could not read: ' + state.count);
  assert.equal(said.hidden, false, 'the load said something about them');
  assert.match(said.text, /^Left out saved rows it could not read: 2\.$/, 'and names how many: ' + JSON.stringify(said.text));
  assert.ok(/Trip/.test(state.card), 'the playlist it could read is still there: ' + JSON.stringify(state.card.slice(0, 120)));
  // a store every playlist of which reads is silent
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Trip', items: [{ id: 'plrow000001', title: 'Kept' }] }]));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const quiet = await err();
  assert.equal(quiet.hidden, true, 'a store it can read is not accused: ' + JSON.stringify(quiet.text));
  console.log('PASS the load counts a playlist it cannot read (' + said.text + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
