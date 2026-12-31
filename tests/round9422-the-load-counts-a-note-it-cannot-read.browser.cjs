// Round 9422: a note that is not text has to go - round 457 found one stopped the whole script - but it went without a
// word, so a note the person wrote could vanish from a damaged store and nothing said so. It is a saved row the app could
// not read, so it goes into the same load count rounds 9418-9421 added and is named in the same words.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const err = () => p.evaluate(() => { const e = document.getElementById('libError'); return e ? { text: e.textContent || '', hidden: !!e.hidden } : { text: '(none)', hidden: true }; });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [], qcur: null }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ goodnote001: 'a real note', badnote0001: 42, badnote0002: null }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const said = await err();
  const state = await p.evaluate(() => {
    let stored = {};
    try { stored = JSON.parse(localStorage.getItem('vp-notes.v1') || '{}'); } catch (e) { stored = { err: 1 }; }
    return { keys: Object.keys(stored), count: window.__vpBadRowsLoad9418 || 0, note: stored.goodnote001 };
  });
  assert.equal(state.count, 2, 'the load counted the two notes it could not read: ' + state.count);
  assert.deepEqual(state.keys, ['goodnote001'], 'the readable note is kept and the store is cleaned: ' + JSON.stringify(state.keys));
  assert.equal(state.note, 'a real note', 'and it still says what it said');
  assert.equal(said.hidden, false, 'the load said something about the notes it dropped');
  assert.match(said.text, /^Left out saved rows it could not read: 2\.$/, 'and names how many: ' + JSON.stringify(said.text));
  // a store every note of which reads is silent
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const quiet = await err();
  assert.equal(quiet.hidden, true, 'a clean store is not accused: ' + JSON.stringify(quiet.text));
  console.log('PASS the load counts a note it cannot read (' + said.text + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
