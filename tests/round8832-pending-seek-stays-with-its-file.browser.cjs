// Round 8832: a pending seek is for the file where the gesture began, not the next file.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8832-'));
  try {
    const f = path.join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','6','-c:v','libvpx','-f','webm','-live','1',f]);
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      // Hold the first file in the window before its length probe responds. Ordinary seeks and
      // every read of the actual media element still use the browser implementation.
      v.addEventListener('loadstart', () => { v.dataset.lenProbe8806 = 'done'; });
      const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
      Object.defineProperty(v, 'currentTime', {
        get: () => desc.get.call(v),
        set: t => { if(t > 1e100 && v.duration === Infinity) window.heldProbe8832 = true; else desc.set.call(v, t); },
      });
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: fs.readFileSync(f) }]);
    const video = p.locator('#lpVideo'), bar = p.locator('#lpSeekBar');
    assert.equal(await video.evaluate(v => String(v.duration)), 'Infinity', 'first file genuinely has no element duration');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      b.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width / 2 }));
      b.dispatchEvent(new PointerEvent('pointerup', { clientX: r.left + r.width / 2 }));
    });
    assert.equal(await p.evaluate(() => window.heldProbe8832), true, 'the seek is waiting for the first file length');
    await pick([files[1]]);
    await p.waitForFunction(() => !document.getElementById('lpVideo').seeking);
    const start = await video.evaluate(v => ({ name: v.dataset.fileName276, time: v.currentTime }));
    const size = await bar.boundingBox();
    await bar.click({ position: { x: Math.floor(size.width / 2), y: Math.floor(size.height / 2) } });
    await p.waitForFunction(() => !document.getElementById('lpVideo').seeking);
    assert.ok(Math.abs(await video.evaluate(v => v.currentTime) - 17.5) < 1, 'a new seek on the new file still works');
    assert.equal(start.name, 'Middle.mp4', 'the new file opened');
    assert.deepEqual(errors, []);
    assert.ok(start.time < 0.25, `the first file's pending seek must not jump the second file to ${start.time}s`);
    console.log('PASS round 8832: changing files discards an unresolved seek without disabling new seeks');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
