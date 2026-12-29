// Round NNNNN (w11): the moments card's reason counts a link video as a video.
//
// The saved-moments card disables its count chips while the video has no moments, and every disabled chip carries one
// reason sentence (round 8407/8410). That sentence is a function of one fact - is a video open - and the function reads
// #lpVideo, the local-file player. A link plays in an iframe, so with a YouTube video open and no moments yet the whole
// row told the person "Load a video first." - the one step they had just taken. Measured on the base: link open, playing,
// moments cleared to zero, and Clear moments, the two shift chips, Random moment, Previous/Next, Copy list, Copy as
// chapters, Copy moments link and Moments to note all said "Load a video first."
//
// This guard drives the two states the sentence has to tell apart: nothing open, and a link open with no moments.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';

test(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await fake.install(p);

  const whyOf = (id) => p.evaluate((id) => {
    const el = document.getElementById(id);
    if (!el) return { missing: true };
    const d = el.getAttribute('aria-describedby');
    const text = d ? d.split(/\s+/).map((x) => { const e = document.getElementById(x); return e ? (e.textContent || '').trim() : ''; }).filter(Boolean).join(' ') : '';
    return { disabled: !!el.disabled, why: text };
  }, id);

  const cold = await whyOf('markClearBtn');
  assert.equal(cold.missing, undefined, 'the moments card carries Clear moments: ' + JSON.stringify(cold));
  assert.equal(cold.disabled, true, 'with nothing open the chip is disabled: ' + JSON.stringify(cold));
  assert.equal(cold.why, 'Load a video first.', 'and the reason names the step that is missing: ' + JSON.stringify(cold));

  await p.evaluate((A) => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + A;
    document.getElementById('loadBtn').click();
  }, A);
  await p.waitForTimeout(2500);
  const frame = await fake.playerFrame(p);
  await frame.evaluate(() => reply({ event: 'onReady' }));
  await p.waitForTimeout(500);
  await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
  await frame.evaluate(() => reply({ event: 'infoDelivery', info: { currentTime: 20, duration: 60 } }));
  await p.waitForTimeout(900);

  const store = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'));
  assert.equal(((store[A] || []).length), 0, 'the link has no moments yet, so the row is disabled by the count: ' + JSON.stringify(store));
  const open = await whyOf('markClearBtn');
  assert.equal(open.disabled, true, 'still disabled, because there is nothing to clear: ' + JSON.stringify(open));
  assert.equal(open.why, 'Save a moment first.', 'but the reason is the moment that is missing, not the video: ' + JSON.stringify(open));

  const add = await p.evaluate(() => { const b = document.getElementById('markAddBtn'); return b ? { disabled: !!b.disabled, text: (b.textContent || '').trim() } : { missing: true }; });
  assert.equal(add.disabled, false, 'the control the reason names is the one that can act: ' + JSON.stringify(add));

  console.log('PASS cold=' + JSON.stringify(cold) + ' open=' + JSON.stringify(open) + ' add=' + JSON.stringify(add));
}).catch((e) => { console.error(e); process.exitCode = 1; });
