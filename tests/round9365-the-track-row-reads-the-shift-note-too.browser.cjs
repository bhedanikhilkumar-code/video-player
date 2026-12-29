// Round 9365: the native <track> row reads the shift note as well, not only the own-subtitle row.
//
// Round 9364 put the shift into the file as a WebVTT NOTE line and taught the own-subtitle row to read it. The <track>
// row - the one a YouTube link uses - shares that reader, and a shared reader with one tested caller is where a
// regression hides. This drives the other caller: with a correction remembered for the video, a file that says
// "NOTE vp-shift=1.5" must come in at the timing it was saved with, and the row must say why it is at zero.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const NOTE_FILE = 'WEBVTT\n\nNOTE vp-shift=1.5\n\n00:00:02.000 --> 00:00:03.000\nhello\n';

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#lpSubFile', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1400);

  const trackText = () => p.evaluate(async () => {
    const tr = document.querySelector('#lpVideo track');
    if (!tr || !tr.src || tr.src.indexOf('blob:') !== 0) return '';
    return (await fetch(tr.src)).text();
  });
  const first = await trackText();
  assert.match(first, /00:00:00\.500 --> 00:00:01\.500/, 'the track row loads the file at its own timing: ' + JSON.stringify(first.slice(0, 80)));

  // A correction the person made for this video, which is what used to land on top of the saved file.
  for (let i = 0; i < 3; i++) { await p.click('#lpSubPlus05'); await p.waitForTimeout(150); }
  const shifted = await trackText();
  assert.match(shifted, /00:00:02\.000 --> 00:00:03\.000/, 'the shift moves the track cues: ' + JSON.stringify(shifted.slice(0, 80)));

  await p.setInputFiles('#lpSubFile', { name: 'subtitles-synced-plus-1.5s.vtt', mimeType: 'text/vtt', buffer: Buffer.from(NOTE_FILE, 'utf8') });
  await p.waitForTimeout(1600);
  const back = await trackText();
  const note = await p.evaluate(() => (document.getElementById('lpSubSyncMsg') || {}).textContent || '');
  assert.match(back, /00:00:02\.000 --> 00:00:03\.000/, 'a file that carries the note comes in unchanged, not shifted again: ' + JSON.stringify(back.slice(0, 90)));
  assert.doesNotMatch(back, /00:00:03\.500/, 'and the remembered correction is not added on top: ' + JSON.stringify(back.slice(0, 90)));
  assert.match(note, /already carries the timing saved in it/i, 'the row says why the shift is at zero: ' + note);
  assert.match(note, /\+1\.5 s/, 'naming the correction the file carries: ' + note);

  console.log('Round 9365: track row loaded the noted file at ' + (back.match(/(\d\d:\d\d:\d\d\.\d\d\d) --> /) || [])[1] + '. Row: "' + note.trim() + '"');
  process.exit(0);
});
