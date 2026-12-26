// Round 9495 (w2): the caption's arrow always pointed right, including at the strip's right end.
//
// The line under the feature strip says the row continues. Its arrow was a fixed character in the translated
// string, so after a wheel had taken the strip to its last link the caption still said "→" - pointing at nothing,
// in the one place that tells a person where the rest of the row is. The strip already tracks both ends for its
// fade, so the arrow follows the same state: right while there is more to the right, left at that end, both ways
// in the middle, and the caption steps out of the way when the row fits and there is nothing to find.
const assert = require('node:assert/strict');

const cap = () => p.evaluate(() => {
  const e = document.querySelector('.nav-caption span:last-child');
  if (!e) return { text: '', shown: false };
  return { text: e.textContent.replace(/\s+/g, ' ').trim(), shown: getComputedStyle(e).display !== 'none' };
});
let p;

require('./round538-harness.cjs')(async (h) => {
  p = h.p;
  await h.boot();
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.waitForTimeout(600);

  await p.evaluate(() => { document.getElementById('featNav').scrollLeft = 0; });
  await p.waitForTimeout(200);
  const start = await cap();
  assert.ok(/→$/.test(start.text), 'at the left end the arrow points right, where the rest of the row is (' + start.text + ')');

  await p.evaluate(() => { const n = document.getElementById('featNav'); n.scrollLeft = Math.round((n.scrollWidth - n.clientWidth) / 2); });
  await p.waitForTimeout(250);
  const middle = await cap();
  assert.ok(/↔$/.test(middle.text), 'in the middle the arrow points both ways (' + middle.text + ')');

  await p.evaluate(() => { const n = document.getElementById('featNav'); n.scrollLeft = n.scrollWidth; });
  await p.waitForTimeout(250);
  const end = await cap();
  // The disagreement this round is about: at the right end the arrow still pointed right.
  assert.ok(!/→$/.test(end.text), 'at the right end the arrow does not point at nothing (' + end.text + ')');
  assert.ok(/←$/.test(end.text), 'at the right end the arrow points back, where the row continues (' + end.text + ')');

  // A language switch writes the translated line again; the arrow has to come back in the right state.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  const hiStart = await cap();
  assert.ok(/स्क्रॉल/.test(hiStart.text) && /→$/.test(hiStart.text), 'the Hindi line keeps its own words and the right arrow at the left end (' + hiStart.text + ')');
  await p.evaluate(() => { const n = document.getElementById('featNav'); n.scrollLeft = n.scrollWidth; });
  await p.waitForTimeout(250);
  const hiEnd = await cap();
  assert.ok(/←$/.test(hiEnd.text) && !/→$/.test(hiEnd.text), 'and the Hindi arrow turns back at the end (' + hiEnd.text + ')');

  // A window wide enough to fit the whole row has nothing to point at.
  await p.setViewportSize({ width: 2400, height: 800 });
  await p.waitForTimeout(700);
  const wide = await cap();
  const fits = await p.evaluate(() => { const n = document.getElementById('featNav'); return n.scrollWidth <= n.clientWidth + 2; });
  if (fits) assert.equal(wide.shown, false, 'when the whole row fits the caption is not shown (' + wide.text + ')');
  assert.deepEqual(h.errors, []);
  console.log('PASS the caption arrow follows the strip at both ends and in the middle, in both languages');
}).catch((e) => { console.error(e); process.exitCode = 1; });
