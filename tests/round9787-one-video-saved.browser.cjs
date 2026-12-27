// Round 9787 (w2): exporting a list holding one video said "1 videos saved - import this file on another device to add
// w31 round NUM: the sentence now reads "1 video download started" instead of "1 video saved" because the app
// cannot see whether the download landed. This guard pins the fact it was written for - one video reads as one, not
// "1 videos" - not the wording.
// them there." The list cannot be empty at that line (the guard above returns), so one is the case that reads wrong.
//
// Second real find from the plural sweep. The sweep is a candidate finder; this one was checked by reading the count's
// source - it is the length of the chosen list, guarded against zero - and then by driving the export.
const assert = require('node:assert/strict');
const mk = (k, t, d) => ({ id: ('f' + String(k).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: d, ts: Date.now() - k * 60000 });

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, { queue: [], hist: [], favs: [mk(1, 'only favourite', 100)], later: [] });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  const clicked = await p.evaluate(() => {
    const b = document.getElementById('libExpOne324');
    if (!b) return false;
    b.click();
    return true;
  });
  assert.equal(clicked, true, 'the export-one-list button exists');
  await p.waitForTimeout(700);

  const msg = await p.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent.replace(/\s+/g, ' ').trim());
  assert.match(msg, /^1 video download started/, 'one video reads as one: ' + msg);
  assert.doesNotMatch(msg, /1 videos/, 'not "1 videos": ' + msg);

  assert.deepEqual(errors, []);
  console.log('PASS one video saved reads as one');
}).catch((e) => { console.error(e); process.exitCode = 1; });
