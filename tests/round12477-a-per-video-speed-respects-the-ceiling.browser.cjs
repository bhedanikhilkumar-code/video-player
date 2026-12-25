// Run with: node tests/round12477-a-per-video-speed-respects-the-ceiling.browser.cjs
//
// Round 12477 (lane 11, Settings). The Speed ceiling row promises, in its own words: "chips above the cap turn off, the step
// buttons and custom box refuse faster with a note, and the automatic faster paths (speed ramp, hold-to-rush, channel/per-video/
// start speed, finish-within) are quietly capped too." Every one of those paths calls vpCapSpeed294 - the channel speed, the
// start speed, the rush rate, the ramp, the fit - except the per-video speed memory, which sends the remembered rate straight
// to the player. So a video remembered at 2x plays at 2x over a 1.25x ceiling, while the chips above 1.25 sit disabled.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ speedCap294: 1.25, speed: 1 }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ dQw4w9WgXcQ: { speed: 2 } }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(2500);

  const cmds = await fake.commands(p);
  const rates = cmds.filter((c) => c.func === 'setPlaybackRate').map((c) => Number(c.args[0]));
  assert.ok(rates.length, 'the app sent a playback rate: ' + JSON.stringify(cmds.map((c) => c.func)));
  for (const r of rates) assert.ok(r <= 1.25, 'no rate above the 1.25x ceiling reaches the player: ' + JSON.stringify(rates));
  assert.ok(rates.indexOf(1.25) >= 0, 'and the remembered 2x arrives as the ceiling instead: ' + JSON.stringify(rates));

  const shown = await p.evaluate(() => {
    const chips = [...document.querySelectorAll('#speedChips .chip')].map((c) => ({ v: Number(c.dataset.value), off: c.disabled }));
    return { above: chips.filter((c) => c.v > 1.25).map((c) => c.off) };
  });
  assert.ok(shown.above.every(Boolean), 'the chips above the ceiling are off, as the row says: ' + JSON.stringify(shown));

  assert.deepEqual(errors, []);
  console.log('round12477: a per-video remembered speed arrives at the ceiling instead of over it');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
