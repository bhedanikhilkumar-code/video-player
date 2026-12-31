// Round 8852: the seek bar's preview bubble works on a file whose length only the app knows.
//
// Measured on main before this, on a 35 s headerless webm whose length the app learned offscreen (34.917) while the
// element's own duration stayed Infinity: hovering the bar at 60 percent and at 30 percent left the bubble hidden,
// and a press at 40 percent moved the playhead to 13.97 while the bubble still never appeared - no thumbnail and no
// time under the cursor on the one file where the bar is the only way to find a place. The same hover on a normal
// 6 s file showed the bubble at 474 px of a 790 px bar, labelled 0:03.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8852-preview-bubble-asks-the-length.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8852t-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__rel8852 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8852 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    const snap = () => p.evaluate(() => {
      const v = document.getElementById('lpVideo'), th = document.getElementById('lpThumb'), bar = document.getElementById('lpSeekBar');
      return { t: +v.currentTime.toFixed(2), dur: String(v.duration), known: v.dataset.lenKnown8812 || null,
        hidden: th ? th.hidden : null, left: th ? parseFloat(th.style.left || 'NaN') : null,
        label: (document.getElementById('lpThumbT') || {}).textContent || '', barW: Math.round(bar.getBoundingClientRect().width) };
    });
    const hover = (frac, down) => p.evaluate(({ f, d }) => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * f, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 5, pointerType: 'mouse', isPrimary: true }));
      if (d) ev('pointerdown');
      ev('pointermove');
      if (d) ev('pointerup');
    }, { f: frac, d: down });

    await pick([{ name: 'Preview.webm', mimeType: 'video/webm', buffer: readFileSync(file) }]);
    await p.waitForFunction(() => typeof window.lenProbe8852 === 'function');
    await hover(0.5, true);                                        // a drag teaches the app the length
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 30);
    await p.evaluate(() => { document.getElementById('lpThumb').hidden = true; });
    const before = await snap();
    assert.equal(before.dur, 'Infinity', 'the element still reports no length (' + before.dur + ')');

    await hover(0.6, false);
    await p.waitForTimeout(250);
    const at60 = await snap();
    assert.equal(at60.hidden, false, 'the preview bubble appears when the bar is hovered on this file');
    assert.ok(Math.abs(at60.left - at60.barW * 0.6) < 30, 'and it sits under the pointer (' + at60.left + ' px of ' + at60.barW + ')');
    assert.ok(/0:2\d|0:1\d/.test(at60.label), 'and it names the time there (' + at60.label + ')');

    await hover(0.3, false);
    await p.waitForTimeout(250);
    const at30 = await snap();
    assert.ok(Math.abs(at30.left - at30.barW * 0.3) < 30, 'and it follows the pointer to another place (' + at30.left + ' px of ' + at30.barW + ')');

    await hover(0.4, true);
    await p.waitForTimeout(250);
    const press = await snap();
    assert.ok(Math.abs(press.t - Number(press.known) * 0.4) < 0.5, 'and a press still lands where the app knows the file is (' + press.t + ')');

    assert.deepEqual(errors, []);
    console.log('PASS the preview bubble appears under the pointer on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
