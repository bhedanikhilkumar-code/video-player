// The "Loudest part" chip on a recording whose header never arrives. Its guard asked the element for the length and
// refused with "The file length is not known yet." even though the app had already learned the length and decoded the
// peaks, so the one chip that finds the loud stretch gave up on the files that need it most. Measured with the element
// pinned to the Infinity such a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vppeak-'));
  try {
    await boot();
    // 660 s, 2 fps, and a track that is quiet for the first 400 s and loud after it, so "the loudest part" has an
    // answer to find: somewhere past 400 s.
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2',
      '-f', 'lavfi', '-i', 'aevalsrc=if(gt(t\\,400)\\,0.9*sin(2*PI*440*t)\\,0.01*sin(2*PI*440*t)):s=44100:d=660',
      '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-c:a', 'libopus', '-b:a', '24k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relPeak && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbePeak = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbePeak === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    const known = Number(await p.evaluate(() => document.getElementById('lpVideo').dataset.lenKnown8812));
    await p.waitForFunction(() => { const k = window.__vpWavePeaks309 && window.__vpWavePeaks309(); return !!(k && k.length); }, null, { timeout: 40000 });
    const peakCount = await p.evaluate(() => (window.__vpWavePeaks309() || []).length);
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity });
      v.pause(); v.currentTime = 5;
    });
    await p.waitForTimeout(300);
    const snap = await p.evaluate(() => new Promise((res) => {
      const toastEl = document.getElementById('vpToast');
      if (toastEl) toastEl.textContent = '';
      const btn = document.getElementById('lpPeakBtn309');
      if (!btn) { res({ noButton: true }); return; }
      btn.click();
      setTimeout(() => {
        const v = document.getElementById('lpVideo');
        const t = document.getElementById('vpToast');
        res({
          toast: t ? (t.textContent || '').trim() : null,
          t: +v.currentTime.toFixed(1),
          dur: String(v.duration)
        });
      }, 500);
    }));
    console.log('loudest part on a file with no element length (app knows ' + known + ', ' + peakCount + ' peaks): ' + JSON.stringify(snap));
    assert.equal(snap.dur, 'Infinity', 'the element reports no length (' + snap.dur + ')');
    assert.doesNotMatch(String(snap.toast || ''), /not known yet/, 'the chip does not refuse a file whose length the app knows (' + JSON.stringify(snap.toast) + ')');
    assert.ok(snap.t > 400, 'the jump lands in the loud stretch past 400 s (' + snap.t + ' s)');
    assert.deepEqual(errors, []);
    console.log('PASS the loudest-part chip jumps on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
