// Run with: node tests/round12686-one-forgotten-video-is-forgot-1-video.browser.cjs
//
// Round 12686 (lane 11, the Remembered videos card). The card-level clear said "Forgot {n} videos." for every count, so one
// remembered video read "Forgot 1 videos." - the same hand-built plural 12517 fixed in the review desk. This drives both
// counts: one video and two.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const clear = () => p.evaluate(() => {
    const b = [...document.querySelectorAll('#vmemCard280 button')].find((x) => /Forget everything|सब भुला|બધું ભૂલી/i.test(x.textContent));
    if (!b) return false;
    b.click();
    return true;
  });
  const toastText = () => p.evaluate(() => (document.getElementById('vpToast') || {}).innerText || '');

  // One remembered video.
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ dQw4w9WgXcQ: 1.15 }));
    localStorage.setItem('vp-zoommem.v1.o', JSON.stringify(['dQw4w9WgXcQ']));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  assert.ok(await clear(), 'the card offers Forget everything');
  await p.waitForTimeout(900);
  const one = await toastText();
  assert.ok(/Forgot 1 video\b|1 वीडियो भुला दिया|1 વીડિયો ભૂલી નાખ્યો/i.test(one), 'one remembered video is "Forgot 1 video.": ' + JSON.stringify(one));
  assert.ok(!/1 videos/.test(one), 'and never "1 videos": ' + JSON.stringify(one));

  // Two remembered videos still read as the plural.
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ dQw4w9WgXcQ: 1.15, aBcDeFgHiJk: 1.3 }));
    localStorage.setItem('vp-zoommem.v1.o', JSON.stringify(['dQw4w9WgXcQ', 'aBcDeFgHiJk']));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  assert.ok(await clear(), 'the card offers Forget everything with two');
  await p.waitForTimeout(900);
  const two = await toastText();
  assert.ok(/Forgot 2 videos|2 वीडियो भुला दिए|2 વીડિયો ભૂલી નાખ્યા/i.test(two), 'two are "Forgot 2 videos.": ' + JSON.stringify(two));

  assert.deepEqual(errors, []);
  console.log('round12686: the clear says "Forgot 1 video." for one and "Forgot 2 videos." for two');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
