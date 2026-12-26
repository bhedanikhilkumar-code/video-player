// Round 9564 (w2): every count on the Unavailable video check card fits its count.
//
// Round 9563 fixed the two counts that go wrong at exactly one. The rest of the card had the same shape: with one
// video it said "1 videos checked. None look unavailable.", and after removing one it said
// "Unavailable videos removed: 1". Each count picks its form now, in the page's language.
const assert = require('node:assert/strict');

const ONE = [{ id: 'aaaaaaaaaaa', title: 'A video' }];
const TWO = [{ id: 'aaaaaaaaaaa', title: 'A video' }, { id: 'bbbbbbbbbbb', title: 'Another video' }];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  // The thumbnail probe is stubbed: the sentinel id always answers as a real 480px picture, and each other id
  // answers as a real picture too ('ok'), as the 120px grey picture a deleted video returns ('dead'), or never
  // answers at all ('unknown').
  const stub = (mode) => {
    window.Image = class {
      constructor() { this.naturalWidth = 0; }
      set src(v) {
        const id = String(v).split('/vi/')[1].split('/')[0];
        const ok = id === 'dQw4w9WgXcQ' || mode === 'ok';
        if (ok) { this.naturalWidth = 480; setTimeout(() => { if (this.onload) this.onload(); }, 0); }
        else if (mode === 'dead') { this.naturalWidth = 120; setTimeout(() => { if (this.onload) this.onload(); }, 0); }
      }
      get src() { return ''; }
    };
  };

  async function open(favs, lang, mode) {
    await p.evaluate(({ favs, lang }) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ favs, later: [], queue: [], hist: [] }));
    }, { favs, lang });
    await boot();
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(stub, mode);
    await p.evaluate(() => { const c = document.getElementById('deadCard'); if (c) c.open = true; });
    await p.waitForTimeout(400);
    await p.evaluate(() => document.getElementById('dvGo').click());
  }
  const msg = () => p.evaluate(() => document.getElementById('dvMsg').textContent.replace(/\s+/g, ' ').trim());
  const settled = () => p.waitForFunction(
    () => { const t = (document.getElementById('dvMsg') || {}).textContent || ''; return t && !/Checking/.test(t); },
    null, { timeout: 40000 });
  const remove = async () => {
    await p.evaluate(() => {
      const b = [...document.querySelectorAll('#dvRows button')].find((x) => /Remove them from my lists/.test(x.textContent));
      b.click();
    });
    await p.waitForTimeout(300);
  };

  // One video, still there: the checked count is singular.
  await open(ONE, 'en', 'ok');
  await settled();
  assert.equal(await msg(), '1 video checked. None looks unavailable.');

  // Two videos, still there: plural.
  await open(TWO, 'en', 'ok');
  await settled();
  assert.equal(await msg(), '2 videos checked. None look unavailable.');

  // One video gone, then removed: the removal count is singular.
  await open(ONE, 'en', 'dead');
  await settled();
  assert.equal(await msg(), '1 looks unavailable:');
  await remove();
  assert.equal(await msg(), 'Unavailable video removed: 1');

  // Two gone, then removed: plural.
  await open(TWO, 'en', 'dead');
  await settled();
  await remove();
  assert.equal(await msg(), 'Unavailable videos removed: 2');

  // One video that could not be checked: the unknown count is singular too.
  await open(ONE, 'en', 'unknown');
  await settled();
  assert.equal(await msg(), '0 videos checked. None look unavailable. 1 video could not be checked - the connection dropped.');

  // The Hindi page says it in Hindi, singular.
  await open(ONE, 'hi', 'ok');
  await settled();
  const hi = await msg();
  assert.ok(/वीडियो जाँचा गया/.test(hi), 'the Hindi page counts one video as one, got "' + hi + '"');

  assert.deepEqual(errors, []);
  console.log('PASS every count on the unavailable video check card fits its count');
}).catch((e) => { console.error(e); process.exitCode = 1; });
