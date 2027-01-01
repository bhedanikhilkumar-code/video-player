// One app-level mute state: whichever chip is pressed mutes what is playing, and both chips show the same state.
// Measured before this round: with a link playing, pressing the dock's #miniMute flipped that chip to muted and the
// player got the mute command, while the local card's #lpMuteBtn still read aria-pressed="false" - two visible controls,
// opposite states, one screen. The dock chip mirrors the player's own mute button, so that button is the shared state;
// the local chip now drives it and follows it, and the local video follows it too.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const read = () => p.evaluate(() => {
    const g = (id) => document.getElementById(id);
    const pr = (id) => (g(id) ? g(id).getAttribute('aria-pressed') : null);
    const v = g('lpVideo');
    return { mini: pr('miniMute'), local: pr('lpMuteBtn'), localTxt: g('lpMuteBtn') ? String(g('lpMuteBtn').textContent || '').trim().slice(0, 12) : null, miniTxt: g('miniMute') ? String(g('miniMute').textContent || '').trim().slice(0, 4) : null, videoMuted: v ? v.muted : null };
  });
  const press = async (id) => { await p.evaluate((i) => document.getElementById(i).click(), id); await p.waitForTimeout(400); };
  const same = (r, what) => assert.equal(r.mini, r.local, 'both mute chips show one state after ' + what + ', got mini=' + r.mini + ' local=' + r.local);

  // A. a link is playing: the dock chip is the one in front of the person
  await fake.install(p);
  await play.playLink(p, { installed: true, url: 'https://www.youtube.com/watch?v=eeeeeeeeeee' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => window.scrollTo(0, 3000));
  await p.waitForTimeout(900);
  const a0 = await read();
  same(a0, 'the page settles');
  await press('miniMute');
  const a1 = await read();
  same(a1, 'the dock mute chip is pressed');
  assert.equal(a1.mini, 'true', 'the dock chip reads muted, got ' + a1.mini);
  assert.equal(a1.local, 'true', 'and the local card chip agrees, got ' + a1.local);
  await press('lpMuteBtn');
  const a2 = await read();
  same(a2, 'the local mute chip is pressed');
  assert.equal(a2.mini, 'false', 'unmuting from the local chip clears the dock chip too, got ' + a2.mini);
  await press('miniMute');
  same(await read(), 'the dock chip is pressed again');
  await press('lpMuteBtn');
  const a3 = await read();
  same(a3, 'the local chip is pressed again');
  assert.equal(a3.mini, 'false', 'and both end unmuted, got ' + a3.mini);

  // B. a local file is playing: the same state, from the other side
  await boot();
  await openSource();
  await p.waitForTimeout(700);
  const b0 = await read();
  same(b0, 'a local file opens');
  await press('lpMuteBtn');
  const b1 = await read();
  same(b1, 'the local chip is pressed with a file open');
  assert.equal(b1.videoMuted, b1.local === 'true', 'the local video follows the chips, got muted=' + b1.videoMuted + ' chips=' + b1.local);
  await press('lpMuteBtn');
  const b2 = await read();
  same(b2, 'the local chip is pressed back');
  assert.equal(b2.local, 'false', 'and both read unmuted again, got ' + b2.local);

  console.log('PASS one mute state: the dock chip and the local chip always read the same, from either side, with a link or a local file');
});
