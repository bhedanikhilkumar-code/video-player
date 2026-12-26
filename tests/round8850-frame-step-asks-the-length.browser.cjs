// Round 8850: Step back and Step forward work on a file whose length the app knows and the element does not.
//
// Measured on main before this, on a 35 s headerless webm whose length the app learned offscreen (34.917) while
// the element's own duration stayed Infinity: both buttons were enabled, the step size read 0.033 s, and pressing
// Step forward left the playhead at 17.459 - then Step back left it there too. Neither said anything. On a normal
// 6 s file the same button moved the playhead one frame and printed "0.033 s", so the buttons were fine; the gate
// on the element's own duration was the whole of it.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8850-frame-step-asks-the-length.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8850t-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    // the load probe is held, so the element never learns its own length
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.releaseLenProbe8850 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8850 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    const v = p.locator('#lpVideo');
    const snap = () => v.evaluate(el => ({
      t: +el.currentTime.toFixed(3), dur: String(el.duration), known: el.dataset.lenKnown8812 || null,
      step: window.__vpFrameStep7604 ? +window.__vpFrameStep7604().toFixed(4) : null,
      msg: (document.getElementById('lpJumpMsg').textContent || '').trim(),
      nextDisabled: document.getElementById('lpFrameNext').disabled,
      backDisabled: document.getElementById('lpFrameBack').disabled
    }));
    await pick([{ name: 'Frame.webm', mimeType: 'video/webm', buffer: readFileSync(file) }]);
    await p.waitForFunction(() => typeof window.lenProbe8850 === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.5, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 30);
    const before = await snap();
    assert.equal(before.dur, 'Infinity', 'the element still reports no length (' + before.dur + ')');
    assert.equal(before.nextDisabled, false, 'Step forward is offered on this file');

    await p.evaluate(() => document.getElementById('lpFrameNext').click());
    await p.waitForTimeout(300);
    const after = await snap();
    assert.ok(after.t > before.t, 'Step forward moves the playhead on a file whose length only the app knows (' + before.t + ' -> ' + after.t + ')');
    assert.ok(Math.abs((after.t - before.t) - before.step) < 0.006, 'and it moves one frame (' + (after.t - before.t).toFixed(3) + ' of ' + before.step + ')');
    assert.ok(/\d/.test(after.msg), 'and it says where it landed (' + after.msg + ')');

    await p.evaluate(() => document.getElementById('lpFrameBack').click());
    await p.waitForTimeout(300);
    const back = await snap();
    assert.ok(Math.abs(back.t - before.t) < 0.006, 'Step back returns to where it started (' + back.t + ' vs ' + before.t + ')');

    assert.deepEqual(errors, []);
    console.log('PASS Step forward and Step back move one frame on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
