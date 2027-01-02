// GUARD-BUDGET: 90 s
// Stack guard 1: saving a timed note says the time it pinned.
//
// Measured on the tree at 16790: with a video open, "Add a note at this time", a typed line and Save answer "Note
// saved at 0:00" - the second it pinned - and the list row and the count line agree with it. Pinned because that
// sentence is the only place a person learns which second the note landed on.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);
  assert.equal(await p.evaluate(() => { const b = document.getElementById('tnoteAdd306'); if (!b) return 'no chip'; b.click(); return 'clicked'; }), 'clicked', 'premise: the add chip was there');
  await p.waitForTimeout(600);
  await p.evaluate(() => { const t = document.getElementById('tnoteTa306'); t.value = 'a timed thought'; t.dispatchEvent(new Event('input', { bubbles: true })); });
  assert.equal(await p.evaluate(() => { const b = document.getElementById('tnoteSave306'); if (!b) return 'no chip'; if (b.hidden || b.disabled) return 'hidden/disabled'; b.click(); return 'clicked'; }), 'clicked', 'premise: the save chip was there and enabled');
  await p.waitForTimeout(900);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(toast, /Note saved at \d+:\d\d/, 'the save line names the time it pinned: ' + JSON.stringify(toast));
  const list = await p.evaluate(() => { const l = document.getElementById('tnoteList306'); return l ? (l.innerText || '').replace(/\s+/g, ' ').trim() : ''; });
  assert.match(list, /a timed thought/, 'the row is in the list: ' + JSON.stringify(list));
  const cnt = await p.evaluate(() => { const c = document.getElementById('tnoteCnt306'); return c ? c.textContent : ''; });
  assert.match(cnt, /One note/, 'the count line says one: ' + JSON.stringify(cnt));
  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the timed note save names the time it pinned');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
