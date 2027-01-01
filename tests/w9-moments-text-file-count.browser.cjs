// GUARD-BUDGET: 90 s
// The moments text-file chip says how many moments went into the file.
//
// Measured on the tree at 17000 with two moments on one video: the chip answered "Started the text file download. If no
// file appears, use Copy list ..." while the copy chip beside it counts ("Moments copied (2)") and the clear chip counts
// ("Moments cleared (2)"). Pinned because a person saving a match's marks cannot tell from the line whether the whole
// list went into the file.
const assert = require('node:assert/strict');
const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((ID) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: ID, title: 'fixture' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [ID]: [{ t: 5, name: 'first' }, { t: 65, name: 'second' }] }));
  }, ID);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(2500);
  assert.equal(await p.evaluate(() => { const b = document.getElementById('markTxtBtn'); if (!b) return 'no chip'; if (b.hidden || b.disabled) return 'hidden/disabled'; b.click(); return 'clicked'; }), 'clicked',
    'premise: the moments text-file chip was there and enabled');
  await p.waitForTimeout(900);
  const toast = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(toast, /Started the text file download/, 'it still says the download started: ' + JSON.stringify(toast));
  assert.match(toast, /\(2\)/, 'the line says how many moments went into the file: ' + JSON.stringify(toast));
  assert.match(toast, /If no file appears/, 'the caveat is still there: ' + JSON.stringify(toast));
  assert.deepEqual(errors, [], 'the page threw nothing: ' + JSON.stringify(errors));
  console.log('PASS the moments text file says how many moments it took');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
