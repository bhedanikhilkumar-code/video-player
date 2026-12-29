// Round 9940 (worker 5): the sheet lists "C: subtitles on / off", and with nothing to switch it said nothing.
//
// Measured at 390x900 with an audio file open, pressing every key in the shortcuts sheet and watching the video, the
// volume, the loop flag, fullscreen, the scroll position, the note and the DOM: every key did something except C. With no
// own subtitle file and no text tracks the handler fell through to "not handled", so the key that the sheet documents
// changed nothing and said nothing. The app already has the sentence for that state.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const fixture = require('./round590-opening.test.cjs');
  await p.locator('#lpFile').setInputFiles({ name: 'Owned steps.wav', mimeType: 'audio/wav', buffer: fixture() });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  const subs = await p.evaluate(() => ({ tracks: window.lpVideo.textTracks.length, own: !!document.getElementById('subOff314') && !document.getElementById('subOff314').hidden }));
  assert.equal(subs.tracks, 0, 'premise: this file has no text tracks (' + JSON.stringify(subs) + ')');
  assert.ok(!subs.own, 'premise: no own subtitle file is loaded (' + JSON.stringify(subs) + ')');

  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.classList.remove('show'); document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('KeyC');
  await p.waitForTimeout(400);
  const note = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  assert.ok(note, 'C says something when there is nothing to switch (' + JSON.stringify(note) + ')');
  assert.match(note, /subtitle/i, 'and it names the subtitles the key is about (said: ' + note + ')');
  console.log('ok: C with no captions says "' + note + '"');
});
