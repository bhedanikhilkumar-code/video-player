// Run: node tests/pin-a-cleared-log-starts-where-it-was-cleared.browser.cjs
// Round 13095 (lane 13): 13091 made `fake.clear()` remove the localStorage mirror, and that was not enough - a command
// the document being replaced had already sent could land in the mirror after the removal, so the next run's list still
// began with the previous run's command. round9724's "the data saver wins over the quality lock" was red for exactly
// that, and it took three measurements to tell that from an app ignoring its own guard.
//
// A boundary is a time, not a deletion: `clear()` records the instant, and `commands()` answers only with what came
// after it. This guard proves both halves - the cleared log is empty, and after a reload and a fresh load the list holds
// nothing from the document that came before the clear.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Clear boundary', author_name: 'Probe Channel' })
  }));
  await boot();
  await fake.install(p);
  await play.playLink(p);
  await p.waitForTimeout(800);

  const first = await fake.commands(p);
  assert.ok(first.length > 0, 'premise: the first document must send the player something to clear');
  const lastOfFirst = Math.max(...first.map((c) => (typeof c.at === 'number' ? c.at : 0)));

  await fake.clear(p);
  const cleared = await fake.commands(p);
  assert.deepEqual(cleared, [], 'a cleared log must be empty: it answered with ' + cleared.length + ' command(s)');

  // The case that made 9724 red: a reload, a fresh load, and the previous document's commands must not appear.
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await play.playLink(p);
  await p.waitForTimeout(800);
  const after = await fake.commands(p);
  assert.ok(after.length > 0, 'premise: the second document must send the player something');
  const stale = after.filter((c) => typeof c.at === 'number' && c.at <= lastOfFirst);
  assert.deepEqual(stale, [], 'nothing from before the clear may appear in the log after it: ' + JSON.stringify(stale.map((c) => c.func)));
  assert.ok(after.some((c) => c.func === 'setVolume'), 'premise: the second document\'s own commands must be in the list, it read ' + JSON.stringify(after.map((c) => c.func)));
});
