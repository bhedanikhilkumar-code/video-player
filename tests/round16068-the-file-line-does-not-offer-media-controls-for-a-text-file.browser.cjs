// Run with: node tests/round<N>-the-file-line-does-not-offer-media-controls-for-a-text-file.browser.cjs
//
// Round 16068 (w3-storage): the line under the player promised "Media controls available where your browser allows them"
// over a file whose own type says it is not media at all. Measured on a fresh page with notes.txt (text/plain), the line
// read "File 1 of 1: notes.txt. Media controls available where your browser allows them." and the sentence about the file
// never appeared. The type the browser names at pick time decides: text keeps the not-media sentence, media keeps the line
// it always had, and an empty type - which says nothing about the file - keeps the old wording.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const PLAIN = 'This file is not a video or audio file. Choose a media file.';
const MEDIA = '. Media controls available where your browser allows them.';
const NOT_MEDIA = { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('this is not a video\n') };

function wav(seconds, freq) {
  const rate = 8000, ch = 1, bits = 16;
  const data = Buffer.alloc(rate * seconds * 2);
  for (let i = 0; i < rate * seconds; i++) data.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / rate) * 3000), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(ch, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * ch * bits / 8, 28); h.writeUInt16LE(ch * bits / 8, 32); h.writeUInt16LE(bits, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  // No phone viewport here: the line this guard holds is not laid out, and a 390-wide run makes the harness re-run the
  // whole pass at a coarse pointer, which doubles the run for nothing.
  await boot();
  await p.waitForTimeout(1200);

  const line = () => p.evaluate(() => (document.getElementById('lpSessionMsg') || {}).textContent);

  // Which types the app treats as known-not-media: text and application are, video and audio are not, and an empty type
  // is not a fact about the file, so it must not be read as one.
  const cls = await p.evaluate(() => (typeof window.__vpFileLineNotMedia5555 === 'function'
    ? [window.__vpFileLineNotMedia5555({ type: 'text/plain' }),
       window.__vpFileLineNotMedia5555({ type: 'application/pdf' }),
       window.__vpFileLineNotMedia5555({ type: 'audio/wav' }),
       window.__vpFileLineNotMedia5555({ type: 'video/mp4' }),
       window.__vpFileLineNotMedia5555({ type: '' })]
    : null));
  assert.deepEqual(cls, [true, true, false, false, false], 'only a type that names something other than video or audio is known not to be media: ' + JSON.stringify(cls));

  // The case that was measured: a text file on a fresh page.
  await p.locator('#lpFile').setInputFiles(NOT_MEDIA);
  await p.waitForTimeout(2000);
  const fresh = await line();
  assert.equal(fresh, PLAIN, 'a text file gets the sentence that says so: ' + fresh);
  assert.ok(!/Media controls/.test(fresh), 'and it does not promise controls over a file that is not media: ' + fresh);
  await p.waitForTimeout(2500);
  const settled = await line();
  assert.equal(settled, PLAIN, 'and the line stays true while the file sits there: ' + settled);

  // The control: a real audio file keeps the line it always had, and it still plays.
  await p.locator('#lpFile').setInputFiles({ name: 'good-30s.wav', mimeType: 'audio/wav', buffer: wav(30, 440) });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 20000 });
  await p.waitForTimeout(800);
  const media = await line();
  assert.equal(media, 'File 1 of 1: good-30s.wav' + MEDIA, 'a real audio file keeps the media-controls sentence: ' + media);
  const playing = await p.evaluate(() => { lpVideo.muted = true; return lpVideo.play().then(() => true).catch(() => false); });
  assert.equal(playing, true, 'and it plays, so the control case is a file that really is media');

  assert.deepEqual(thrown, [], 'the page throws nothing through any of this: ' + JSON.stringify(thrown));
  console.log('PASS the file line says a text file is not media, and leaves the media-controls sentence to real media.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
