// A palette is a wash, a theme and an accent: picking one sets all three. A reload used to bring back only
// the wash, so the chip could claim a palette whose accent was not on screen - Ocean's chip over a pink
// accent. The palette supplies its accent when the person has not set one by hand, a hand-set accent is
// never overwritten, and the chip is marked only when the screen matches it: wash and accent both. Picking
// a palette clears the hand-set accent, so the click and the next load agree. Round 8982.
const assert = require('node:assert/strict');

const OCEAN = '#3fa9c9';
const HAND = '#c81e5b';
const SUNSET = '#e0684f';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const seed = async (prefs) => {
    await p.evaluate((pr) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign({ lang: 'en', histCap395: 200 }, pr)));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], hist: [], favs: [], later: [] }));
    }, prefs);
    await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
  };
  const state = () => p.evaluate(() => ({
    wash: document.documentElement.getAttribute('data-palette'),
    active: [...document.querySelectorAll('[data-pal]')].filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.pal),
    accent: getComputedStyle(document.documentElement).getPropertyValue('--teal').trim(),
    theme: document.documentElement.getAttribute('data-theme')
  }));

  // A palette and nothing else: it comes back whole, and the chip claims it.
  await seed({ palette534: 'ocean' });
  let s = await state();
  assert.equal(s.wash, 'ocean', 'the wash is on (' + s.wash + ')');
  assert.equal(s.accent, OCEAN, 'the palette supplies its accent (' + s.accent + ')');
  assert.deepEqual(s.active, ['ocean'], 'and its chip is marked, because the screen matches it (' + JSON.stringify(s.active) + ')');

  // A hand-set accent wins and the chip stands down rather than claiming a screen it does not describe.
  await seed({ palette534: 'ocean', accent: 'custom', accentCustom: HAND });
  s = await state();
  assert.equal(s.accent, HAND, 'a hand-set accent is kept (' + s.accent + ')');
  assert.deepEqual(s.active, [], 'and the palette chip does not claim it (' + JSON.stringify(s.active) + ')');
  assert.equal(s.wash, 'ocean', 'while the wash the person picked is still on (' + s.wash + ')');

  // Picking a palette clears the hand-set accent, so the click and the next load agree. (Clicking the palette
  // that is already on turns it off - that is its own behaviour, driven below.)
  await p.evaluate(() => { const b = document.querySelector('[data-pal="sunset"]'); if (b) b.click(); });
  await p.waitForTimeout(700);
  s = await state();
  assert.equal(s.accent, SUNSET, 'picking a palette replaces the hand-set accent with its own (' + s.accent + ')');
  assert.deepEqual(s.active, ['sunset'], 'and marks that palette\'s chip (' + JSON.stringify(s.active) + ')');
  assert.equal(s.wash, 'sunset', 'with its wash (' + s.wash + ')');
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  s = await state();
  assert.equal(s.accent, SUNSET, 'and a reload comes back matching (' + s.accent + ')');
  assert.deepEqual(s.active, ['sunset'], 'with the chip still claiming it (' + JSON.stringify(s.active) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a palette comes back with its accent, a hand-set accent stands its chip down, and picking one clears the hand-set accent');
}).catch((e) => { console.error(e); process.exitCode = 1; });
