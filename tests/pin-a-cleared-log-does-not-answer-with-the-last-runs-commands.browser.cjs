// Run: node tests/pin-a-cleared-log-does-not-answer-with-the-last-runs-commands.browser.cjs
// Round 13091 (lane 13): `fake.clear(page)` emptied the current document's command array and left the localStorage
// mirror `__vpFakeCmds` alone, while `fake.commands(page)` prefers that mirror - and the mirror is cumulative across
// reloads. So a guard that cleared the log still read every command the whole test had sent. Absence assertions went
// falsely red (round9724's "the data saver wins over the quality lock" fails on main for exactly this) and presence
// assertions went falsely green, which is worse: "the app sends X" could be satisfied by an X sent two runs earlier.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Cleared log', author_name: 'Probe Channel' })
  }));
  await boot();
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(800);

  // Premise: the log has something in it, so "empty after a clear" means something.
  const before = await fake.commands(p);
  assert.ok(before.length > 0, 'premise: the app must have sent the player something to clear');
  const rateBefore = before.filter((c) => c.func === 'setPlaybackRate').length;

  await fake.clear(p);
  const after = await fake.commands(p);
  assert.deepEqual(after, [], 'a cleared log must be empty: it answered with ' + after.length + ' command(s), including ' + after.filter((c) => c.func === 'setPlaybackRate').length + ' speed command(s) from before the clear (there were ' + rateBefore + ')');

  // And what arrives after the clear is the whole of it - one command in, one command out.
  await p.locator('#playBtn').first().click();
  await p.waitForTimeout(600);
  const fresh = await fake.commands(p);
  assert.ok(fresh.length >= 1, 'a command sent after the clear must be recorded');
  assert.ok(fresh.every((c) => c.func !== 'setPlaybackRate'), 'nothing from before the clear may come back with it: ' + JSON.stringify(fresh.map((c) => c.func)));
});
