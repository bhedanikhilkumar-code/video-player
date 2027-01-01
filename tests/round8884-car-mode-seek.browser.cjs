// Car mode's back and forward buttons on a file whose length only the app knows. They seek by a step from the current
// playhead, and they asked the element for the length to clamp it; Infinity fails that test, so before round 8884 both
// buttons did nothing at all. Measured with the element pinned to the Infinity a headerless file shows at load and the
// app knowing 659.5: pressing forward moves the playhead by the step.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpcar-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relCar && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeCar = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeCar === 'function');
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
    await p.evaluate(() => document.getElementById('carBtn287').click());
    await p.waitForTimeout(500);
    const opened = await p.evaluate(() => {
      const fwd = document.querySelector('.car-fwd'), back = document.querySelector('.car-back');
      return { fwd: !!fwd, back: !!back, pressed: document.getElementById('carBtn287').getAttribute('aria-pressed') };
    });
    const before = await p.evaluate(() => +document.getElementById('lpVideo').currentTime.toFixed(1));
    await p.evaluate(() => { const f = document.querySelector('.car-fwd'); if (f) f.click(); });
    await p.waitForTimeout(400);
    const after = await p.evaluate(() => ({ t: +document.getElementById('lpVideo').currentTime.toFixed(1), dur: String(document.getElementById('lpVideo').duration), known: document.getElementById('lpVideo').dataset.lenKnown8812 }));
    const step = +(after.t - before).toFixed(1);
    console.log('car seek: opened ' + JSON.stringify(opened) + ' known ' + known + ' before ' + before + ' after ' + JSON.stringify(after) + ' step ' + step);
    assert.equal(opened.fwd, true, 'car mode shows its forward button');
    assert.equal(opened.back, true, 'car mode shows its back button');
    assert.equal(after.dur, 'Infinity', 'the element reports no length (' + after.dur + ')');
    assert.ok(step > 0.5 && step < 120, 'forward moved the playhead by the seek step (' + step + ' s)');
    assert.ok(after.t > before, 'and it moved forward, not backward (' + before + ' to ' + after.t + ')');
    assert.deepEqual(errors, []);
    console.log('PASS car mode seeks on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
