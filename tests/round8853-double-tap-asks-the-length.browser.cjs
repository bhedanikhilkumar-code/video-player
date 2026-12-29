// Round 8853: the right-hand double tap jumps ten seconds on a file whose length only the app knows - and does not
// claim a jump it did not make.
//
// Measured on main before this, on a 35 s headerless webm whose length the app learned offscreen (34.917) while the
// element's own duration stayed Infinity: a double tap on the right third showed the "+10 seconds" toast and left the
// playhead at 10.48. The left third jumped back to 0.48 and said so, and the same right tap on a normal 30 s file
// moved 5 to 15. So the app told the person it had jumped and had not.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8853-double-tap-asks-the-length.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8853t-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__rel8853 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8853 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    const snap = () => p.evaluate(() => {
      const v = document.getElementById('lpVideo'), t = document.getElementById('vpToast');
      return { t: +v.currentTime.toFixed(2), dur: String(v.duration), known: v.dataset.lenKnown8812 || null,
        toast: (t && t.classList.contains('show')) ? (t.textContent || '').trim() : '' };
    });
    const dtap = (frac) => p.evaluate(async (f) => {
      const v = document.getElementById('lpVideo'), r = v.getBoundingClientRect();
      const x = r.left + r.width * f, y = r.top + r.height / 2;
      const hit = () => v.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 9, pointerType: 'touch', isPrimary: true }));
      hit();
      await new Promise((res) => setTimeout(res, 120));
      hit();
    }, frac);

    await pick([{ name: 'Dtap.webm', mimeType: 'video/webm', buffer: readFileSync(file) }]);
    await p.waitForFunction(() => typeof window.lenProbe8853 === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 30);
    await p.waitForTimeout(400);
    const before = await snap();
    assert.equal(before.dur, 'Infinity', 'the element still reports no length (' + before.dur + ')');

    await dtap(0.8);
    await p.waitForTimeout(500);
    const right = await snap();
    assert.ok(Math.abs(right.t - (before.t + 10)) < 0.6, 'the right double tap jumps ten seconds (' + before.t + ' -> ' + right.t + ')');
    assert.ok(/\+10/.test(right.toast), 'and says so (' + right.toast + ')');

    await p.waitForTimeout(700);
    const mid = await snap();
    await dtap(0.2);
    await p.waitForTimeout(500);
    const left = await snap();
    assert.ok(Math.abs(left.t - (mid.t - 10)) < 0.6, 'and the left double tap still jumps back ten (' + mid.t + ' -> ' + left.t + ')');

    assert.deepEqual(errors, []);
    console.log('PASS the right double tap moves ten seconds on a file whose element reports no length, and the toast is true');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
