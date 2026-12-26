// Round 10411: the moments count reads "1 moment across 1 video", not "1 moments across 1 video".
//
// The sentence was built as a moment count plus "moments across" plus a video count, and only the video count had a singular
// pair in the translation table - so one moment read "1 moments", while the app takes that care everywhere else ("1 video" /
// "{n} videos", "1 card" / "{n} cards"). Measured at one and at two so neither half can rot, and in Hindi and Gujarati too,
// because a singular added in English alone would leave the other two languages saying the plural.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = (marks, lang) => p.evaluate((arg) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: arg.lang, langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }, { id: 'vid00000002', title: 'vid two' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify(arg.marks));
  }, { marks, lang });
  const total = () => p.evaluate(() => (document.getElementById('marksTotal') || {}).textContent);

  await seed({ vid00000001: [{ t: 5, name: 'intro' }] }, 'en');
  await boot();
  await p.waitForTimeout(1400);
  const one = await total();
  assert.ok(one.indexOf('1 moment across 1 video') >= 0, 'one moment reads as one moment and one video: ' + JSON.stringify(one));
  assert.ok(one.indexOf('1 moments') < 0, 'and never as "1 moments": ' + JSON.stringify(one));

  await seed({ vid00000001: [{ t: 5, name: 'intro' }], vid00000002: [{ t: 10, name: 'other' }] }, 'en');
  await boot();
  await p.waitForTimeout(1400);
  const two = await total();
  assert.ok(two.indexOf('2 moments across 2 videos') >= 0, 'two moments read as two moments and two videos: ' + JSON.stringify(two));

  await seed({ vid00000001: [{ t: 5, name: 'intro' }] }, 'hi');
  await boot();
  await p.waitForTimeout(1600);
  const hi = await total();
  assert.ok(hi.indexOf('1') >= 0 && hi.indexOf('\u092A\u0932') >= 0, 'the Hindi count at one moment uses the word the app already says for a moment: ' + JSON.stringify(hi));

  await seed({ vid00000001: [{ t: 5, name: 'intro' }] }, 'gu');
  await boot();
  await p.waitForTimeout(1600);
  const gu = await total();
  assert.ok(gu.indexOf('1') >= 0 && /[\u0A80-\u0AFF]/.test(gu), 'the Gujarati count at one moment is Gujarati script: ' + JSON.stringify(gu));

  assert.deepEqual(errors, []);
  console.log('PASS the moment count has a singular');
}).catch(e => { console.error(e); process.exitCode = 1; });
