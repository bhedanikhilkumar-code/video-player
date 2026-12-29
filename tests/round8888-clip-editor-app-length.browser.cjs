// The clip editor ("Save a clip") on a file whose length only the app knows. Its guards asked the element for the
// length, so on a headerless recording every clip action answered "Choose a local video first." with the video loaded
// and the app already knowing the length. Measured with the element pinned to the Infinity such a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpclip-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relClip && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeClip = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeClip === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.waitForTimeout(400);
    const known = Number(await p.evaluate(() => document.getElementById('lpVideo').dataset.lenKnown8812));
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity });
      v.pause(); v.currentTime = 100;
    });
    await p.waitForTimeout(300);
    const snap = await p.evaluate(() => new Promise((res) => {
      const state = document.getElementById('clipState277');
      if (state) state.textContent = '';
      const a = document.getElementById('clipA277');
      if (!a) { res({ noButton: true }); return; }
      a.click();
      setTimeout(() => {
        const v = document.getElementById('lpVideo');
        res({
          a: document.getElementById('clipAT277') ? document.getElementById('clipAT277').value : null,
          state: state ? (state.textContent || '').trim() : null,
          t: +v.currentTime.toFixed(1),
          dur: String(v.duration)
        });
      }, 350);
    }));
    console.log('clip editor on a file with no element length (app knows ' + known + '): ' + JSON.stringify(snap));
    assert.equal(snap.dur, 'Infinity', 'the element reports no length (' + snap.dur + ')');
    assert.doesNotMatch(String(snap.state || ''), /Choose a local video first/, 'Set A does not claim no video is loaded (' + JSON.stringify(snap.state) + ')');
    assert.ok(String(snap.a || '').length > 0, 'Set A fills the start time (' + JSON.stringify(snap.a) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the clip editor marks a stretch on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
