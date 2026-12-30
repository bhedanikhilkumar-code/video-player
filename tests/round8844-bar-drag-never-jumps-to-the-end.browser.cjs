// Round 8844: a drag on the seek bar of a file whose length is not yet known never moves the playhead
// to the end first, and the bar never paints a position the person did not choose.
//
// Measured on main before this, on a 35 s headerless webm whose length the element cannot report until
// something makes it work the length out: a drag to the middle painted 100% and "0:34 / 0:34" with the
// playhead at 34.92 for a frame, then the drag's own 50% and "0:17 / 0:34" at 17.46. The bar was telling
// the truth about a playhead the app itself had just shoved to the end. The app has a detached probe that
// works the same length out without touching the element a person is watching, and the bar asks it now.
// If no length arrives the bar says so and the playhead stays where it was.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8844-bar-drag-never-jumps-to-the-end.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8844-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    const fixture = readFileSync(file);
    // The load-time probe is held at the moment it would clear its own mark, so the file stays in the
    // state this pin is about: a source, no length, and a bar that can be dragged.
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.releaseLenProbe8844 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8844 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
      // Every value the bar paints, with the playhead at that moment, so a value that exists for one
      // frame is still caught.
      window.barPaints8844 = [];
      const read = () => {
        const bar = document.getElementById('lpSeekBar'), fill = document.getElementById('lpSeekFill'), v = document.getElementById('lpVideo');
        return { now: bar.getAttribute('aria-valuenow'), vtext: bar.getAttribute('aria-valuetext'), fill: fill ? fill.style.width : null, t: +v.currentTime.toFixed(2), dur: String(v.duration) };
      };
      new MutationObserver(() => window.barPaints8844.push(read()))
        .observe(document.getElementById('lpSeekWrap'), { attributes: true, subtree: true, attributeFilter: ['style','aria-valuenow','aria-valuetext'] });
    });
    const v = p.locator('#lpVideo');
    // The visible element's own duration stays Infinity on this file even after the length is known:
    // the length the app works out lives in lenKnown8812, which is what the bar reads. So the landing
    // is judged against that, and the visible element is never the one asked to resolve it.
    const snap = () => v.evaluate(el => ({ t:+el.currentTime.toFixed(2), dur:String(el.duration), known:el.dataset.lenKnown8812||null, pending:el.dataset.pendingRestore8812||null }));
    const lenOf = (x) => (Number.isFinite(Number(x.dur)) && Number(x.dur) > 0) ? Number(x.dur) : Number(x.known);

    await pick([{ name:'Bar.webm', mimeType:'video/webm', buffer:fixture }]);
    await p.waitForFunction(() => typeof window.lenProbe8844 === 'function');
    const before = await snap();
    assert.equal(before.dur, 'Infinity', 'the file opens with no length ('+before.dur+')');
    await p.evaluate(() => { window.barPaints8844 = []; });
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.5, y = r.y + r.height / 2;
      const ev = (type) => b.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => {
      const el = document.getElementById('lpVideo');
      const len = (Number.isFinite(el.duration) && el.duration > 0) ? el.duration : Number(el.dataset.lenKnown8812);
      return len > 0 && Math.abs(el.currentTime - len * 0.5) < 0.6;
    });
    await p.waitForTimeout(400);
    const paints = await p.evaluate(() => window.barPaints8844);
    const over = paints.filter(x => x.now !== null && Number(x.now) > 60);
    assert.equal(over.length, 0, 'the bar never paints a position the person did not choose (' +
      JSON.stringify(over.map(x => x.now + '% "' + x.vtext + '" at ' + x.t + 's')) + ')');
    const settled = await snap();
    assert.ok(lenOf(settled) > 30, 'the length the bar reports is the file\'s own ('+settled.dur+' element, '+settled.known+' known)');
    assert.ok(Math.abs(settled.t - lenOf(settled) * 0.5) < 0.6, 'the playhead is where the drag let go ('+settled.t+' of '+lenOf(settled)+')');
    const last = paints[paints.length - 1];
    assert.ok(last && Number(last.now) >= 45 && Number(last.now) <= 55, 'and the bar says so ('+(last && last.now)+'%)');
    assert.ok(last && /^0:1[0-9] \/ 0:3[0-9]$/.test(last.vtext || ''), 'with the time and the length it really has ("'+(last && last.vtext)+'")');

    assert.deepEqual(errors, []);
    console.log('PASS a drag on a late-length file never moves the playhead to the end and never paints a position nobody chose');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
