// Run: node tests/pin-the-saver-wins-over-the-lock-on-a-fresh-boot.browser.cjs
// Round 13101 (lane 13): the one promise in the player-quality seam that matters most to a phone on a budget data
// plan - a boot with the data saver on and the quality lock on must send the saver's quality and must never send the
// locked one. round9724 asserts it in passing among eleven other claims; this guard exists so that the promise has a
// test of its own that goes red by its own name when it breaks, whatever else 9724 is doing that day.
//
// Fresh boot is the point: the prefs are written before the document loads, so nothing here depends on a toggle being
// clicked after boot. Every assertion is about a command the app sent to the player, which is the app's behaviour.
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const link = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Saver over lock', author_name: 'Probe Channel' })
  }));
  await fake.install(p);
  await boot();

  // Premise: the stored prefs really are the scenario before the boot that matters.
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    Object.assign(prefs, { dataSaver: true, qualityLock: true, quality: 'hd720' });
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'));
  assert.equal(stored.dataSaver, true, 'premise: the data saver must be on at this boot');
  assert.equal(stored.qualityLock, true, 'premise: the quality lock must be on at this boot');
  assert.equal(stored.quality, 'hd720', 'premise: the locked quality must be hd720 at this boot');

  await p.evaluate((url) => {
    const i = document.getElementById('linkInput');
    i.value = url;
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  }, link);
  await p.waitForTimeout(3500);

  const cmds = await fake.commands(p);
  const quals = cmds.filter((c) => c.func === 'setPlaybackQuality').map((c) => JSON.stringify(c.args));
  assert.ok(cmds.length > 0, 'premise: the app must reach the player at all, it sent ' + JSON.stringify(cmds.map((c) => c.func)));
  assert.ok(quals.includes('["large"]'), 'the data saver sends its own quality on a fresh boot: it sent ' + JSON.stringify(quals));
  assert.deepEqual(quals.filter((q) => q.includes('hd720')), [],
    'the locked quality must never reach a player the saver is on: it sent ' + JSON.stringify(quals));
});
