// Round 13181 (w6): the Skip seen chip, measured rather than assumed.
//
// The chip sits in a row under the Watch map strip, and that row only appears when the Watch map is on and a video is
// loaded - the chip reads the seen parts the map records. Its own handler also turns the Watch map on when Skip seen is
// switched on with the map off, and says so, because that state can arrive from a restored backup. Both settings are off
// by default and no test in the tree named them. w19 measured the control clean; this is that measurement.
//
// What is driven: a video is played, the Watch map is switched on so the row appears, the chip is pressed on and off, and
// the state that only a restore can reach - Skip seen on while the map is off - is pressed through the chip's own click.
// Run: NODE_PATH=/tmp/vp6/node_modules node tests/round13181-skip-seen-turns-the-watch-map-on.browser.cjs
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');

  await c.addInitScript(() => {
    if (location.hostname !== 'localhost') return;
    try {
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    } catch (e) {}
  });
  await boot();

  const stored = () => p.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); } catch (e) { return {}; }
  });
  const chip = p.locator('#sskipBtn');
  const row = p.locator('#sskipRow');

  // off by default, and the row stays out of the way until the map is on and a video is loaded
  assert.equal(await chip.getAttribute('aria-pressed'), 'false', 'the chip does not start off');
  assert.equal(await row.isHidden(), true, 'the Skip seen row is on screen before any video is loaded');

  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(500);
  assert.equal(await row.isHidden(), true, 'the Skip seen row is on screen with the Watch map still off');

  await p.locator('#wmapBtn').click();
  await p.waitForTimeout(400);
  assert.equal(await row.isHidden(), false, 'the Skip seen row is hidden with the Watch map on and a video loaded');

  // on: remembered, and the chip reads as on
  await chip.click();
  await p.waitForTimeout(400);
  assert.equal(await chip.getAttribute('aria-pressed'), 'true', 'the chip did not turn on');
  assert.match((await chip.innerText()).replace(/\s+/g, ' '), /Skip seen: on/i, 'the chip does not read as on: ' + await chip.innerText());
  const on = await stored();
  assert.equal(on.skipSeen, true, 'Skip seen was not remembered');

  // off: it turns itself off and leaves the map where it is
  await chip.click();
  await p.waitForTimeout(400);
  const off = await stored();
  assert.notEqual(off.skipSeen, true, 'Skip seen was not turned off');
  assert.equal(off.watchMap, true, 'turning Skip seen off must not turn the Watch map off behind the person');

  // the state a restored backup can reach: Skip seen off and the map off, where the row is hidden by design. Pressing the
  // chip there must bring the map on with it and say so, or the chip would read seen parts it cannot see.
  await p.locator('#wmapBtn').click();
  await p.waitForTimeout(300);
  const cleared = await stored();
  assert.notEqual(cleared.watchMap, true, 'premise: the Watch map is off before the coupling is measured');
  assert.equal(await row.isHidden(), true, 'premise: the row is hidden with the Watch map off');
  // let the toast the map button raised drain first, or the sentence under test is still queued behind it
  await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !t || !t.classList.contains('show'); }, null, { timeout: 15000 });
  await p.evaluate(() => { document.getElementById('sskipBtn').click(); });
  await p.waitForTimeout(400);
  const coupled = await stored();
  assert.equal(coupled.skipSeen, true, 'the chip was pressed and Skip seen is not on');
  assert.equal(coupled.watchMap, true, 'turning Skip seen on did not turn the Watch map on, which is the whole promise');
  // Round 13231: one sentence now says both. Before that fix this handler raised two toasts in the same tick and the person
  // read whichever painted last - measured both ways on 2026-12-22 - so this assertion is the reason the fix exists.
  const said = await p.locator('#vpToast').innerText().catch(() => '');
  assert.match(said, /Skip seen/i, 'the toast does not confirm the chip: ' + JSON.stringify(said));
  assert.match(said, /Watch map/i, 'the toast does not tell the person the Watch map turned on too: ' + JSON.stringify(said));
});
  console.log('Round 13181: Skip seen keeps its row to the watch map, remembers itself, and brings the map on with it');
