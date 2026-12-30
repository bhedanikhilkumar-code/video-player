// GUARD-BUDGET: 60 s - one boot, one reload, one link load.
// Round 13650 (lane 13): a held sleep timer stops promising a clock time.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: '9bZkp7q19f0', title: 'Two' }] }));
  });
  await p.reload();
  await p.waitForTimeout(1400);
  await p.locator('#linkInput').fill('https://youtu.be/dQw4w9WgXcQ');
  await p.locator('#loadBtn').click();
  await p.waitForTimeout(4000);
  const on = await p.evaluate(() => {
    const b = document.getElementById('sleepPlayOnly');
    if (!b) return 'missing';
    if (b.getAttribute('aria-pressed') !== 'true' && !b.checked) b.click();
    return b.getAttribute('aria-pressed') + '|' + !!b.checked;
  });
  assert.ok(/true/.test(on), 'Count down only while playing is on, saw ' + on);
  await p.evaluate(() => document.querySelector('#sleepChips button[data-value="10"]').click());
  await p.waitForTimeout(1200);
  const playing = await p.evaluate(() => document.getElementById('sleepLabel').textContent.trim());
  await p.evaluate(() => { const f = document.querySelector('iframe'); window.dispatchEvent(new MessageEvent('message', { data: { event: 'onStateChange', info: 2 }, origin: 'https://www.youtube.com', source: f.contentWindow })); });
  await p.waitForTimeout(2500);
  const held = await p.evaluate(() => document.getElementById('sleepLabel').textContent.trim());
  // Round 13687 (lane 13): the pill on the video mirrors this label, including the held state, and nothing asserted it.
  const pill = await p.evaluate(() => {
    const card = document.getElementById('ctl-sleep');
    const el = Array.from(document.querySelectorAll('body *')).find((e) => e.children.length === 0 && /Pauses in/.test(e.textContent || '') && !(card && card.contains(e)));
    return el ? el.textContent.trim() : null;
  });
  assert.equal(pill, held, 'the pill on the video says the same as the card, saw ' + JSON.stringify(pill) + ' against ' + JSON.stringify(held));
  const left1 = await p.evaluate(() => document.getElementById('sleepLabel').textContent.trim());
  await p.waitForTimeout(2500);
  const left2 = await p.evaluate(() => document.getElementById('sleepLabel').textContent.trim());
  console.log('playing', JSON.stringify(playing), 'held', JSON.stringify(held), 'after', JSON.stringify(left2));
  assert.ok(/^Pauses in/.test(held), 'a running timer still reads as a countdown while held, saw ' + JSON.stringify(held));
  assert.equal(held, left2, 'the countdown is held while the video is paused, saw ' + JSON.stringify(held) + ' then ' + JSON.stringify(left2));
  assert.ok(!/\(/.test(held), 'a held timer does not promise a clock time it cannot keep, saw ' + JSON.stringify(held));
  console.log('held sleep timer: countdown only, no clock promise');
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
