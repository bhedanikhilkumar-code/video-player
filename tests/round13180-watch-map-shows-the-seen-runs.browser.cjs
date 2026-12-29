// Round 13180 (w6): the Watch map strip, measured rather than assumed.
//
// The strip under the player is meant to stay out of the way unless the setting is on and a video is loaded, and then to
// show the parts of the video already seen as a gradient. The setting is off by default and no test in the tree named it.
// w19 measured it clean; this is that measurement, so a later change to the paint path cannot break it silently.
//
// What is driven: this video arrives with a seen map on the device - the first third marked seen - and the strip is read
// while the setting is off, after it is switched on, and after it is switched off again.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13180-watch-map-shows-the-seen-runs.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  const ID = 'aaaaaaaaaaa';
  const SEEN = '1'.repeat(30) + '0'.repeat(70);

  await c.addInitScript(([id, seen]) => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (!localStorage.getItem('vp-vmem.v1')) localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { seen } }));
    } catch (e) {}
  }, [ID, SEEN]);

  await boot();
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(500);

  const strip = p.locator('#wmapStrip');
  const chip = p.locator('#wmapBtn');
  await chip.waitFor({ timeout: 10000 });
  const gradient = () => strip.evaluate((el) => el.style.background || '');

  // off: no strip, whatever has been seen
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the setting does not start off');
  assert.equal(await strip.isHidden(), true, 'the strip is on screen while the setting is off');
  assert.equal(await gradient(), '', 'the strip was painted while the setting was off');

  // on: the strip appears and the seen third is drawn as a run
  await chip.click();
  await p.waitForTimeout(500);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the setting did not turn on');
  assert.equal(await strip.isHidden(), false, 'the strip is still hidden with the setting on and a video loaded');
  const g = await gradient();
  assert.match(g, /linear-gradient/, 'the strip has no gradient: ' + JSON.stringify(g));
  const stops = g.replace(/^linear-gradient\(90deg,\s*/, '').replace(/\)$/, '').split(',');
  assert.match(stops[0], /var\(--teal\)/, 'the first stop is not a seen run: ' + JSON.stringify(stops.slice(0, 3)));
  assert.doesNotMatch(g, /var\(--teal\) 0%,\s*var\(--teal\) 100%/, 'the whole strip reads as seen for a video with a third seen');

  // off again: back out of the way
  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await strip.isHidden(), true, 'the strip stays on screen after the setting is turned off');
});
  console.log('Round 13180: Watch map stays out of the way while off and draws the seen third once on');
