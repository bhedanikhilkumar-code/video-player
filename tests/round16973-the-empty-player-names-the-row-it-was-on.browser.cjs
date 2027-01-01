/* Round 16973 (w19): a reload comes back to the empty player, and the player names the row the app was on. */
require('./round538-harness.cjs')(async ({ p }) => {
  const assert = require('node:assert/strict');
  const A = 'dQw4w9WgXcQ', B = '9bZkp7q19f0';
  const seed = (rows, cur) => p.evaluate(({ rows, cur }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: rows, favs: [], later: [], hist: [], qcur: cur }));
  }, { rows, cur });
  const boot = async () => {
    await p.reload({ waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(2200);
  };
  const label = () => p.evaluate(() => {
    const el = document.getElementById('lpResumeRow9421');
    const say = document.getElementById('lpResumeSay9421');
    return { present: !!el, hidden: el ? el.hidden : null, text: say ? (say.textContent || '').trim() : null };
  });
  // the row the app was on is named after a reload, with its own title
  await seed([{ id: A, title: 'the first one' }, { id: B, title: 'the second one' }], A);
  await boot();
  const on = await label();
  assert.ok(on.present, 'the player carries a line for the row the app was on');
  assert.equal(on.hidden, false, 'the line is shown when the app remembers a row and nothing is playing');
  assert.match(String(on.text), /the first one/, 'the line names that row by its title: ' + JSON.stringify(on.text));
  // a device with no remembered row says nothing at all
  await seed([{ id: A, title: 'the first one' }], null);
  await boot();
  const off = await label();
  assert.equal(off.hidden, true, 'no remembered row means no line: ' + JSON.stringify(off));
  console.log('the empty player names the row the app was on, and says nothing when there is none');
});
