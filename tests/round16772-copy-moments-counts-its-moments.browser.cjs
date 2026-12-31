// GUARD-BUDGET: 90 s
// Round 16772: Copy moments says how many moments it copied.
//
// Measured on the tree at 16763 with two moments saved: pressing the moments copy chip answered "Moments copied" and
// nothing else, while the notes copy chip (round 16627) and the lyrics copy chip (round 16740) both count the list
// they take. Pinned because a person pasting the marks of a match into a chat cannot tell from the toast whether the
// whole list made it.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [ID]: [{ t: 5, name: 'first moment' }, { t: 65, name: 'second moment' }] }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);

  const clicked = await p.evaluate(() => {
    const b = document.getElementById('markCopyBtn');
    if (!b) return 'no chip';
    if (b.hidden || b.disabled) return 'hidden/disabled';
    b.click(); return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'premise: the moments copy chip was there and enabled: ' + JSON.stringify(clicked));
  await p.waitForTimeout(900);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(toast, /Moments copied/, 'it still says the moments were copied: ' + JSON.stringify(toast));
  assert.match(toast, /\(2\)/, 'the toast says how many moments it copied: ' + JSON.stringify(toast));
  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS Copy moments counts the moments it copied');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
