// Round 8849: End and the percentage keys work when the app knows the length and the element does not.
//
// Measured on main before this, on a 35 s headerless webm whose length the app learned offscreen (34.917) while
// the element's own duration stayed Infinity: End left the playhead where it was, and so did 5, while Home jumped
// to the start and a relative arrow moved ten seconds. Both keys asked the element for the length, which cannot
// answer on such a file, and neither said anything about it.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8849-keys-ask-the-one-length.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8849-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    const fixture = readFileSync(file);
    // the load probe is held, so the element never learns its own length: the state a slow device leaves
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.releaseLenProbe8849 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8849 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    const v = p.locator('#lpVideo');
    const snap = () => v.evaluate(el => ({ t:+el.currentTime.toFixed(2), dur:String(el.duration), known:el.dataset.lenKnown8812||null }));
    await pick([{ name: 'Keys.webm', mimeType: 'video/webm', buffer: fixture }]);
    await p.waitForFunction(() => typeof window.lenProbe8849 === 'function');
    // a drag on the bar: the app learns the length offscreen while the element still reports Infinity
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.5, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 30);
    await p.evaluate(() => document.getElementById('lpPlayPauseBtn').focus());
    const known = Number((await snap()).known);
    assert.equal((await snap()).dur, 'Infinity', 'the element still reports no length (' + (await snap()).dur + ')');

    await p.keyboard.press('End');
    await p.waitForTimeout(400);
    const afterEnd = await snap();
    assert.ok(Math.abs(afterEnd.t - (known - 1)) < 0.6, 'End lands one second before the end the app knows (' + afterEnd.t + ' of ' + known + ')');

    await p.keyboard.press('Home');
    await p.waitForTimeout(400);
    assert.ok(Math.abs((await snap()).t) < 0.6, 'Home still goes to the start');

    await p.keyboard.press('5');
    await p.waitForTimeout(400);
    const afterFive = await snap();
    assert.ok(Math.abs(afterFive.t - known / 2) < 0.6, 'and 5 lands at half the length the app knows (' + afterFive.t + ' of ' + known + ')');

    // the same gate fed the T readout: it showed nothing at all on this file, and Infinity if it had been let through
    await p.keyboard.press('t');
    await p.waitForTimeout(300);
    const tToast = await p.evaluate(() => { const el = document.getElementById('vpToast'); return (el && el.classList.contains('show') ? el.textContent : '').replace(/\s+/g, ' ').trim(); });
    assert.ok(/34/.test(tToast) && !/Infinity/.test(tToast), 'T names the length the app knows, not Infinity (' + tToast + ')');

    assert.deepEqual(errors, []);
    console.log('PASS End and the percentage keys land where the app\'s own length says, on a file whose element reports none');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
