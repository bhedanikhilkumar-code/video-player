// Round 9429: a stored queue holding more rows than the list holds was cut at load with nothing said - 60 rows came back as
// 50, the other ten stayed in the store until the next save deleted them, and no surface named them. History is different:
// its size is a setting, so rows over it are hidden and come back when the setting is raised. The queue and Watch later
// have no such setting, so the cut is named now, in the words their own add paths use.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const err = () => p.evaluate(() => { const e = document.getElementById('libError'); return e ? { text: e.textContent || '', hidden: !!e.hidden } : { text: '(none)', hidden: true }; });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const queue = []; for (let i = 0; i < 60; i++) queue.push({ id: ('qrow' + i).padEnd(11, 'x'), title: 'Q' + i });
    const later = []; for (let i = 0; i < 55; i++) later.push({ id: ('lrow' + i).padEnd(11, 'x'), title: 'L' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: queue, later: later, qcur: null }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const said = await err();
  const shown = await p.evaluate(() => ({ queue: document.querySelectorAll('#queueList li').length, later: document.querySelectorAll('#laterList li').length }));
  assert.equal(shown.queue, 50, 'the queue shows 50 rows: ' + shown.queue);
  assert.equal(said.hidden, false, 'the load said something about the rows it left out');
  assert.match(said.text, /10 left out - the queue holds 50 videos\./, 'and names the queue cut: ' + JSON.stringify(said.text));
  assert.match(said.text, /5 left out - Watch later is full at 50\./, 'and the Watch later cut: ' + JSON.stringify(said.text));
  // a library that fits is silent
  await p.evaluate(() => {
    const queue = []; for (let i = 0; i < 3; i++) queue.push({ id: ('qrow' + i).padEnd(11, 'x'), title: 'Q' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: queue, later: [], qcur: null }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  const quiet = await err();
  assert.equal(quiet.hidden, true, 'a library that fits is not accused: ' + JSON.stringify(quiet.text));
  console.log('PASS the load names the rows a full queue leaves out (' + said.text + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
