// Run: node tests/pin-a-link-that-plays-tells-the-lock-screen-so.browser.cjs
// Round 13051 (lane 13): the lock screen card was painted for a link - its title, its artist, its artwork and its
// play/pause buttons - and never told what the player was doing, so the card of a playing video read "none" and the
// operating system had nothing to draw as playing. Measured on the base: a link loaded and playing (the app's own
// html.vp-playing), the card titled from the video, navigator.mediaSession.playbackState "none".
//
// The same guard settles the pad's two sentences with the shared driver: "Press and hold for 2x speed" applies the
// rush while a link is playing, and the speed goes back on release.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  await boot();
  await fake.install(p);

  // Premise: the pad exists and carries the sentence this guard measures.
  const padText = await p.evaluate(() => {
    const pad = document.getElementById('gesturePad');
    return pad ? pad.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  assert.match(padText, /Double-tap\s*-10s/, 'premise: the pad must be on the page, its text was "' + padText + '"');

  const played = await play.playLink(p);
  assert.match(played.html, /\bvp-playing\b/, 'premise: the app must be playing the link it loaded, html class was "' + played.html + '"');

  // The pad's hold: the app's own rush stamp, the flash, and the command the player receives.
  const held = await play.holdPad(p, { ms: 700 });
  const during = (await fake.commands(p)).map((c) => c.func + '(' + JSON.stringify(c.args) + ')');
  assert.ok(held.rush > 0, 'a hold on the pad while a link plays must borrow a speed: window.__vpHoldRushT was ' + held.rush + ' and the flash said "' + held.flash + '"');
  assert.match(held.flash, /2\u00d7/, 'the pad must say the speed it borrowed, the flash said "' + held.flash + '"');
  assert.ok(during.includes('setPlaybackRate([2])'), 'the player must be told 2x while held, it was sent ' + JSON.stringify(during));
  await play.releasePad(p);
  await p.waitForTimeout(300);
  const after = (await fake.commands(p)).map((c) => c.func + '(' + JSON.stringify(c.args) + ')');
  assert.ok(after.lastIndexOf('setPlaybackRate([1])') > after.lastIndexOf('setPlaybackRate([2])'),
    'letting go must put the true speed back, the player was sent ' + JSON.stringify(after));

  // The claim this round is about: the card of a playing link says playing.
  const card = await p.evaluate(() => ({
    title: ((navigator.mediaSession && navigator.mediaSession.metadata) || {}).title || '',
    state: navigator.mediaSession ? navigator.mediaSession.playbackState : 'no mediaSession'
  }));
  // Round 13492 (w9): the title the page actually received. The fixture answers every oembed request (fake-player-iframe.cjs
  // line 243, OEMBED_TITLE, page route at 248-249), and a request log during playLink shows the app asking - so this asserts
  // the card was painted from the fetched metadata rather than from the link's id. The guard's own stub never answered, in
  // any registration order, which is why it is gone rather than reordered.
  assert.equal(card.title, fake.OEMBED_TITLE, 'premise: the card must be titled from the fetched metadata, its title was "' + card.title + '"');
  assert.equal(card.state, 'playing', 'a link that is playing must tell the session so: the card read "' + card.state + '"');
});
