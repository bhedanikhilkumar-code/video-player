/* Round 8147 (w2): the confirmation under the bookmarks export chip was assembled from four pieces -
   "Bookmarks file saved: ", the count, " in ", the folder count - and handed to T() as one string. That key
   matches no row, so the four rows written for it could never be reached and a Hindi or Gujarati reader got
   the confirmation in English. The four shapes are the keys now, so the singular and plural of each count
   each land on their own row.
   Driven in the app: a library seeded before boot, the export chip clicked through the app's own handler, and
   the message read in Hindi for one video in one folder, then for several videos in several folders.
   Not covered here: the file the chip downloads, and the empty-library message. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  const item = (id, title) => ({ id, title });
  const one = [item('aaaaaaaaaaa', 'One')];
  const many = [item('aaaaaaaaaaa', 'One'), item('bbbbbbbbbbb', 'Two'), item('ccccccccccc', 'Three')];
  const fav = [item('ddddddddddd', 'Four')];
  await c.addInitScript(([a, b]) => {
    try {
      const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
      v.lang = 'hi'; localStorage.setItem(k, JSON.stringify(v));
      const mode = localStorage.getItem('vp-lib-seed-mode') || 'one';
      const lib = mode === 'many'
        ? { hist: [], queue: b, favs: a, later: [] }
        : { hist: [], queue: a, favs: [], later: [] };
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    } catch (e) {}
  }, [fav, many]);
  await boot();

  const msg = () => p.evaluate(() => (document.getElementById('bmExpMsg') || {}).textContent || '');
  const deva = (s) => /[\u0900-\u097F]/.test(s);
  const exportIt = async () => { await p.evaluate(() => document.getElementById('bmExpBtn').click()); await p.waitForTimeout(400); };

  await exportIt();
  let m = (await msg()).trim();
  assert.equal(m, 'बुकमार्क फ़ाइल सेव हुई: 1 फ़ोल्डर में 1 वीडियो', 'one video in one folder is the Hindi row: ' + JSON.stringify(m));

  // Several videos across several folders: the plural row, with both numbers filled in.
  await p.evaluate(() => localStorage.setItem('vp-lib-seed-mode', 'many'));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443);
  await p.waitForTimeout(600);
  await exportIt();
  m = (await msg()).trim();
  assert.equal(m, 'बुकमार्क फ़ाइल सेव हुई: 2 फ़ोल्डर में 4 वीडियो', 'four videos in two folders is the plural Hindi row: ' + JSON.stringify(m));
  assert.ok(deva(m), 'and it is not English: ' + JSON.stringify(m));
});
