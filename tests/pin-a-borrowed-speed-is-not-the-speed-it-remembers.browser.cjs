// Run: node tests/pin-a-borrowed-speed-is-not-the-speed-it-remembers.browser.cjs
// Round 13088 (lane 13): a rush hold borrows 2x for as long as you press. Round 253 fixed the app so that borrowed speed
// never became the speed it remembers - the global preference, this video's memory, the channel's memory and the lit chip.
// The per-video memory half of that was asserted in a comment and unmeasurable here, because the fake player recorded a
// `setPlaybackRate` command and never answered it: a real player replies with `onPlaybackRateChange`, and that reply is
// what makes the app write the memory at all. The fake answers it now, the same way it answers a seek, so the promise can
// be measured instead of believed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  const SPEED = 1.25;
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Borrowed speed', author_name: 'Probe Channel' })
  }));
  await boot();
  await p.evaluate((speed) => {
    const k = 'vp-prefs.v1';
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    v.speed = speed;
    localStorage.setItem(k, JSON.stringify(v));
  }, SPEED);
  await boot();
  await fake.install(p);

  const memory = () => p.evaluate(() => {
    const raw = localStorage.getItem('vp-vmem.v1');
    if (!raw) return null;
    const all = JSON.parse(raw);
    const ids = Object.keys(all);
    return ids.length === 1 ? all[ids[0]].speed : ids.map((i) => all[i].speed);
  });
  const rates = async () => (await fake.commands(p)).filter((c) => c.func === 'setPlaybackRate').map((c) => c.args[0]);

  await play.playLink(p);
  // Premise: the app has remembered this video's speed before anything is borrowed.
  await p.waitForFunction(() => {
    try { return !!JSON.parse(localStorage.getItem('vp-vmem.v1') || 'null'); } catch (e) { return false; }
  }, null, { timeout: 15000 });
  const before = await memory();
  assert.equal(before, SPEED, 'premise: the video must be remembered at its own speed before a rush, the memory read ' + before);

  // The hold waits for the app's own rush stamp, not for a clock: the pad's 350 ms hold timer was measured landing
  // ~1.5 s after the press on a freshly loaded page, so a fixed 900 ms wait read a rush that had not started yet and
  // called a working app broken.
  const held = await play.holdPad(p, { ms: 900, waitRush: true });
  assert.ok(held.rush > 0, 'premise: the hold must borrow a speed at all, the flash said "' + held.flash + '"');
  const during = await memory();
  assert.equal(during, SPEED, 'a borrowed speed must not become the speed remembered for this video: during the rush the memory read ' + during);

  await play.releasePad(p);
  await p.waitForTimeout(700);
  const after = await memory();
  assert.equal(after, SPEED, 'letting go must leave the remembered speed where it was: after the rush the memory read ' + after);

  // The second witness, kept separate on purpose: the store can be right while the player is wrong, and that has to redden.
  const sent = await rates();
  assert.ok(sent.includes(2), 'the player must be told 2x while the pad is held, it was told ' + JSON.stringify(sent));
  assert.equal(sent[sent.length - 1], SPEED, 'letting go must put the true speed back to the player, the last rate it was told was ' + sent[sent.length - 1]);
});
