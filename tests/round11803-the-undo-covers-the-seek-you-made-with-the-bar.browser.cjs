// Run with: node tests/round11803-the-undo-covers-the-seek-you-made-with-the-bar.browser.cjs
//
// Round 11803 (lane 11, from main). The Keyboard shortcuts list says "U: jump back to where you were before the last seek".
// With a file open, the undo number is written only by the page-wide seek keys. The file's own seek bar takes its seeks
// itself - a press or a drag goes through the fraction choke point, and the arrows while the bar has focus call the local
// seek directly and stop the event from reaching the page-wide handler - so the seek a person most often makes, dragging
// the bar, recorded nothing at all. Press U afterwards and either nothing happens or the playhead goes back to a keyboard
// jump from minutes ago: the sentence names "the last seek", and the last seek was not counted.
//
// The bar is a seek. This guard makes one with the bar's own arrow keys (the path that stops the event before the page-wide
// handler can record anything), presses U, and expects to be back where that seek started. The press-and-drag path arms the
// same undo through the same helper, seekToFrac8810, and is not driven here.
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
  const file = wav('vp-bar-undo-11803.wav', 40);

  await p.locator('#lpFile').setInputFiles(file);
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v && v.readyState >= 2 && Number.isFinite(v.duration) && v.duration > 1;
  }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); try { v.pause(); } catch (e) {} });
  await p.waitForTimeout(300);

  const now = () => p.evaluate(() => document.getElementById('lpVideo').currentTime);
  assert.ok((await now()) < 1, 'the file starts at its beginning: ' + (await now()));

  // The seek itself, made with the bar: the bar takes its own arrow keys and stops them reaching the page-wide handler,
  // so this is a seek the sheet's "last seek" has to count.
  await p.locator('#lpSeekBar').focus();
  await p.keyboard.press('ArrowRight');
  await p.waitForTimeout(400);
  const afterBar = await now();
  assert.ok(afterBar > 5, 'the bar moved the playhead one step: ' + afterBar);

  // Keys are ignored while a text box has focus, and the bar keeps it after the arrows.
  await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); document.body.tabIndex = -1; document.body.focus(); });
  await p.keyboard.press('u');
  await p.waitForTimeout(500);
  const afterUndo = await now();
  assert.ok(afterUndo < 2,
    'U goes back to where the bar seek started, because that was the last seek: ' + afterUndo);

  assert.deepEqual(errors, []);
  console.log('round11803: a seek made with the file\'s seek bar is the last seek the undo goes back from');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
