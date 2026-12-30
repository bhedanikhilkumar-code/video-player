// Round 9303: the playlist feed chip says why it cannot turn on.
//
// With no saved playlist the chip's tap could only land back on "off", and it announced "Playlist feed: off" - a control
// that reads as if the tap worked while nothing changed. Its siblings in the same row explain themselves: the two
// notification chips say "Notifications are blocked - allow them in the browser settings to use this." The sentence for
// this case already existed for the queue's own playlist chips, so the chip says it too and leaves the state alone.
//
// Found by comparing the row's toggles against each other: of 46 chips whose label carries ": on" or ": off", 43 flip
// their state on a tap, two explain a blocked permission, and this one said nothing useful.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const before = await p.evaluate(() => {
    const e = document.getElementById('qPlFeedBtn311');
    return { text: (e.textContent || '').trim(), pressed: e.getAttribute('aria-pressed'), playlists: (() => { try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').length; } catch (err) { return -1; } })() };
  });
  assert.equal(before.pressed, 'false', 'the chip starts off (' + JSON.stringify(before) + ')');

  const after = await p.evaluate(async () => {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    document.getElementById('qPlFeedBtn311').click();
    await sleep(400);
    const e = document.getElementById('qPlFeedBtn311');
    const t = document.getElementById('vpToast');
    return { text: (e.textContent || '').trim(), pressed: e.getAttribute('aria-pressed'), note: t && t.classList.contains('show') ? (t.textContent || '').trim() : '' };
  });

  assert.equal(after.pressed, 'false', 'and stays off, because there is no playlist to feed from (' + JSON.stringify(after) + ')');
  assert.match(after.note, /needs a saved playlist/i, 'the tap says why it could not turn on (' + JSON.stringify(after.note) + ')');
  assert.doesNotMatch(after.note, /^Playlist feed: off$/, 'instead of repeating the state it was already in');

  console.log('PASS the playlist feed chip explains that it needs a saved playlist instead of repeating "off"');
});
