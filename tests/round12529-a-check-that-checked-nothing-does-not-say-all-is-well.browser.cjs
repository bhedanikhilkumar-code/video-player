// Round 12529: a check that could not check anything does not say everything is fine.
//
// "Find dead videos" looks every saved video up by title and sorts them into still there, not found and could not be checked.
// The line under the summary used to read "Every saved video is still there." whenever nothing was reported missing - including
// when every lookup had failed, which is the state a flaky connection or a blocked title lookup leaves. The app knew nothing
// about those videos and told the person their files were fine.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.route('**youtube**', (r) => r.abort());
  await p.route('**youtu.be**', (r) => r.abort());
  await p.route('**oembed**', (r) => r.abort());
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: 'aaaaaaaaaaa', title: 'Saved one' }, { id: 'bbbbbbbbbbb', title: 'Saved two' }], hist: [], later: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(700);
  const run = await p.evaluate(async () => {
    const btn = document.getElementById('deadChkBtn328');
    if (!btn) return { why: 'no chip' };
    btn.click();
    await new Promise((r) => setTimeout(r, 6000));
    const text = document.body.textContent.replace(/\s+/g, ' ');
    const summary = (text.match(/Check done[^.]*\.[^.]*\./) || [''])[0];
    return { summary, every: /Every saved video is still there\./.test(text), nothingChecked: /Nothing could be checked/.test(text), someChecked: /could not be checked, so this says nothing about them/.test(text) };
  });
  assert.ok(run.summary, 'the check ran and reported: ' + JSON.stringify(run));
  assert.ok(/could not be checked/.test(run.summary), 'every lookup failed, so the summary says so: ' + JSON.stringify(run.summary));
  assert.equal(run.every, false, 'the app does not claim every saved video is still there when it checked none: ' + JSON.stringify(run.summary));
  assert.ok(run.nothingChecked || run.someChecked, 'it says what it could not check and that the result means nothing about them: ' + JSON.stringify(run));
  assert.deepEqual(errors, []);
  console.log('Round 12529: a check that could not check anything does not say everything is fine');
}).catch(e => { console.error(e); process.exitCode = 1; });
