// GUARD-BUDGET: 420 s
// Round 15564 (w4): the dead-check summary is read from the elements the app writes it into - #deadChkMsg328 for the
// "Check done: ..." line and #deadChkList328 for the sentence under it - not from document.body.innerText. A whole-page
// read carries every inline script with it, so the summary regex matched across two unrelated sentences.
function classify(msgText, listText) {
  const msg = String(msgText || '').replace(/\s+/g, ' ');
  const list = String(listText || '').replace(/\s+/g, ' ');
  return {
    summary: (msg.match(/Check done[^.]*\./) || [''])[0],
    every: /Every saved video is still there\./.test(msg) || /Every saved video is still there\./.test(list),
    nothingChecked: /Nothing could be checked/.test(list),
    someChecked: /could not be checked/.test(msg),
  };
}
// Round 12529: a check that could not check anything does not say everything is fine.
//
// "Find dead videos" looks every saved video up by title and sorts them into still there, not found and could not be checked.
// The line under the summary used to read "Every saved video is still there." whenever nothing was reported missing - including
// when every lookup had failed, which is the state a flaky connection or a blocked title lookup leaves. The app knew nothing
// about those videos and told the person their files were fine.
const assert = require('node:assert/strict');
// The accept case: a check that really did check everything is read as an all-clear, so the assertions below are not
// satisfied by a reader that never says "every".
{
  const allClear = classify('Check done: 2 still there, 0 not found, 0 could not be checked.', 'Every saved video is still there.');
  assert.equal(allClear.every, true, 'a real all-clear is read as one: ' + JSON.stringify(allClear));
  assert.equal(allClear.nothingChecked, false, 'a real all-clear is not read as nothing checked: ' + JSON.stringify(allClear));
  assert.equal(allClear.summary, 'Check done: 2 still there, 0 not found, 0 could not be checked.', 'the summary is the app own line: ' + JSON.stringify(allClear));
}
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
    const read = (id) => (((document.getElementById(id) || {}).innerText) || '').replace(/\s+/g, ' ');
    const msg = read('deadChkMsg328');
    const list = read('deadChkList328');
    return {
      summary: (msg.match(/Check done[^.]*\./) || [''])[0],
      every: /Every saved video is still there\./.test(msg) || /Every saved video is still there\./.test(list),
      nothingChecked: /Nothing could be checked/.test(list),
      someChecked: /could not be checked/.test(msg),
    };
  });
  assert.ok(run.summary, 'the check ran and reported: ' + JSON.stringify(run));
  assert.ok(/could not be checked/.test(run.summary), 'every lookup failed, so the summary says so: ' + JSON.stringify(run.summary));
  assert.equal(run.every, false, 'the app does not claim every saved video is still there when it checked none: ' + JSON.stringify(run.summary));
  assert.ok(run.nothingChecked || run.someChecked, 'it says what it could not check and that the result means nothing about them: ' + JSON.stringify(run));
  assert.deepEqual(errors, []);
  console.log('Round 12529: a check that could not check anything does not say everything is fine');
}).catch(e => { console.error(e); process.exitCode = 1; });
