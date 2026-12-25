// Run with: node tests/round11802-the-undo-jump-belongs-to-the-file-you-are-watching.browser.cjs
//
// Round 11802 (lane 11, from main). The Keyboard shortcuts list says "U: jump back to where you were before the last seek".
// With a file open, U reads one number kept on the video element (`_vpUndo49`) and the number is written only when a seek key
// is pressed - it is never cleared when another file is opened. So after loading a second file, U jumps to a moment in the
// FIRST file: a place you were never at in the video on screen. The app takes a person's place away from them and puts them
// somewhere they did not ask for, which is the worst thing a seek can do.
//
// The undo belongs to the file it was made in. This guard proves it: seek in one file, open another, press U, and the new file
// stays where it was.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  function wav(name, seconds) {
    const rate = 16000, frames = rate * seconds, data = Buffer.alloc(44 + frames * 4);
    data.write('RIFF'); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8);
    data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22);
    data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 4, 28); data.writeUInt16LE(4, 32);
    data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(frames * 4, 40);
    for (let i = 0; i < frames; i++) {
      data.writeInt16LE(Math.round(3200 * Math.sin(2 * Math.PI * 440 * i / rate)), 44 + i * 4);
      data.writeInt16LE(Math.round(3200 * Math.sin(2 * Math.PI * 880 * i / rate)), 46 + i * 4);
    }
    const file = path.join(os.tmpdir(), name);
    fs.writeFileSync(file, data);
    return file;
  }
  const fileA = wav('vp-undo-a-11802.wav', 40);
  const fileB = wav('vp-undo-b-11802.wav', 30);

  const open = async (file) => {
    await p.locator('#lpFile').setInputFiles(file);
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 2 && Number.isFinite(v.duration) && v.duration > 1;
    }, null, { timeout: 20000 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); try { v.pause(); } catch (e) {} });
    await p.waitForTimeout(250);
    // Keys are ignored while a text box has focus, and the file picker took it.
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.body.tabIndex = -1; document.body.focus(); });
  };
  const now = () => p.evaluate(() => document.getElementById('lpVideo').currentTime);
  const name = () => p.evaluate(() => document.getElementById('lpVideo').dataset.fileName276 || '');

  await open(fileA);
  const nameA = await name();
  assert.ok(/undo-a/.test(nameA), 'the first file is on screen: ' + nameA);

  // A seek made with the keyboard is what records the undo: put the playhead at 25 s first, then one J-style step forward.
  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 25; });
  await p.waitForTimeout(250);
  await p.keyboard.press('l');
  await p.waitForTimeout(400);
  const afterSeek = await now();
  assert.ok(afterSeek > 30, 'the step moved the playhead: ' + afterSeek);

  // A different file. The undo recorded above was never in this video.
  await open(fileB);
  const nameB = await name();
  assert.ok(/undo-b/.test(nameB), 'the second file is on screen: ' + nameB);
  assert.ok((await now()) < 1, 'and it starts at its own beginning: ' + (await now()));

  await p.keyboard.press('u');
  await p.waitForTimeout(500);
  const afterUndo = await now();
  assert.ok(afterUndo < 1,
    'U does not carry a seek from the file before it into this one: ' + afterUndo);

  assert.deepEqual(errors, []);
  console.log('round11802: the file player\'s undo jump belongs to the file it was made in');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
