// Round 9563 (w2): the unavailable-video check counts one video as one video.
//
// Both of its counts were always plural, so a single saved video read "1 saved videos to check" and a single
// missing video read "1 look unavailable:". Each count picks the form that fits it now, in the page's language.
const assert = require('node:assert/strict');

const ONE = [{ id: 'dQw4w9WgXcQ', title: 'A video' }];
const TWO = [{ id: 'dQw4w9WgXcQ', title: 'A video' }, { id: 'aaaaaaaaaaa', title: 'Another' }];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  async function read(favs, lang) {
    await p.evaluate(({ favs, lang }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ favs, later: [], queue: [], hist: [] }));
    }, { favs, lang });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const c = document.getElementById('deadCard'); if (c) c.open = true; });
    await p.waitForTimeout(800);
    return p.evaluate(() => ((document.getElementById('dvMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  }

  const one = await read(ONE, 'en');
  assert.equal(one, '1 saved video to check', 'one saved video is singular, got "' + one + '"');

  const two = await read(TWO, 'en');
  assert.equal(two, '2 saved videos to check', 'two are plural, got "' + two + '"');

  const hi = await read(ONE, 'hi');
  assert.ok(/[\u0900-\u097F]/.test(hi), 'the Hindi page counts in Hindi, got "' + hi + '"');

  // A single missing video reads "1 looks unavailable:", not "1 look unavailable:". The thumbnail probe is
  // stubbed here: the sentinel id answers as a real 480px picture and every other id as the 120px grey one.
  await p.evaluate(({ favs }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs, later: [], queue: [], hist: [] }));
  }, { favs: [{ id: 'aaaaaaaaaaa', title: 'Gone video' }] });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    const RealImage = window.Image;
    window.Image = class {
      constructor() { this.naturalWidth = 0; }
      set src(v) {
        const id = String(v).split('/vi/')[1].split('/')[0];
        this.naturalWidth = id === 'dQw4w9WgXcQ' ? 480 : 120;
        setTimeout(() => { if (this.onload) this.onload(); }, 0);
      }
      get src() { return ''; }
    };
    window.__vpRealImage = RealImage;
    const c = document.getElementById('deadCard'); if (c) c.open = true;
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('dvGo').click());
  await p.waitForFunction(() => /unavailable/i.test((document.getElementById('dvMsg') || {}).textContent || ''), null, { timeout: 30000 });
  const dead = await p.evaluate(() => document.getElementById('dvMsg').textContent.replace(/\s+/g, ' ').trim());
  assert.equal(dead, '1 looks unavailable:', 'one missing video is singular, got "' + dead + '"');

  assert.deepEqual(errors, []);
  console.log('PASS one saved video reads as one video, in the page\'s language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
