// Shift-dragging a stretch on the seek bar sets a practice loop from that stretch. The three places it needs the
// length asked the element, and Infinity passes the row's "> 0" guard, so on a file whose length only the app knows
// both marks were multiplied by Infinity: the loop landed at the current position and the toast still said it was
// set. Measured with the element pinned to the Infinity a headerless file shows at load, the app knowing 659.5, and
// a shift-drag from 20% to 60%: the playhead lands at 20% of the file, not where it already was.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpdrag-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relDrag && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeDrag = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeDrag === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.waitForTimeout(400);
    const known = Number(await p.evaluate(() => document.getElementById('lpVideo').dataset.lenKnown8812));
    // the seek that carries the playhead into the drag zone teaches the real element its length, so pin the element's
    // report back to the state a headerless file has at load; the app's recorded length stays what it learned.
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity });
      v.pause(); v.currentTime = 10;
    });
    await p.waitForTimeout(400);
    const before = await p.evaluate(() => +document.getElementById('lpVideo').currentTime.toFixed(1));
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const y = r.y + r.height / 2;
      const ev = (t, frac) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: r.x + r.width * frac, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true, shiftKey: true }));
      ev('pointerdown', 0.2); ev('pointermove', 0.6); ev('pointerup', 0.6);
    });
    await p.waitForTimeout(900);
    const after = await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      return { dur: String(v.duration), t: +v.currentTime.toFixed(1), known: v.dataset.lenKnown8812 };
    });
    const want = known * 0.2;
    console.log('shift-drag: known ' + known + ' before ' + before + ' after ' + JSON.stringify(after) + ' want ' + want.toFixed(1));
    assert.equal(after.dur, 'Infinity', 'the element reports no length (' + after.dur + ')');
    assert.ok(Math.abs(after.t - want) < 8, 'the loop starts where the drag started, at 20% of the file (' + after.t + ' against ' + want.toFixed(1) + ')');
    assert.ok(Math.abs(after.t - before) > 30, 'the playhead moved away from where it was (' + before + ' to ' + after.t + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the shift-drag practice loop works on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
