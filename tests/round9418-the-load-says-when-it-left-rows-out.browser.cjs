// Round 9418: a row the validator refuses was dropped at load and the list simply showed fewer rows than the device
// held - from the outside that is indistinguishable from data loss. The import has counted these rows since round
// 8223; the load path counts them now and says so once, in the library's own line, in the same words.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const err = () => p.evaluate(() => { const e = document.getElementById('libError'); return e ? { text: e.textContent || '', hidden: !!e.hidden } : { text: '(none)', hidden: true }; });
  await boot();
  // two rows a reader can address, two the validator refuses (ten-character ids are not video ids)
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      hist: [{ id: 'goodrow0001', title: 'Good one', ts: Date.now(), t: 20, dur: 100 }, { id: 'shortid001', title: 'Bad one', ts: Date.now() }],
      favs: [{ id: 'goodrow0002', title: 'Good two' }, { id: 'shortid002', title: 'Bad two' }],
      queue: [], later: [], qcur: null
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const said = await err();
  const shown = await p.evaluate(() => ({
    hist: Array.from(document.querySelectorAll('#histList li')).filter((li) => li.querySelector('.lib-item, button')).length,
    kept: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist.length,
  }));
  assert.equal(shown.kept, 2, 'the store still holds all four rows, so the drop is the app\'s reading of them: ' + shown.kept);
  assert.equal(said.hidden, false, 'the load said something about the rows it left out');
  assert.match(said.text, /^Left out saved rows it could not read: 2\.$/, 'and it names how many: ' + JSON.stringify(said.text));
  // a library every row of which reads is silent
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'goodrow0001', title: 'Good one', ts: Date.now() }], favs: [], queue: [], later: [], qcur: null }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const quiet = await err();
  assert.equal(quiet.hidden, true, 'a library it can read is not accused: ' + JSON.stringify(quiet.text));
  console.log('PASS the load says how many rows it left out (' + said.text + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
