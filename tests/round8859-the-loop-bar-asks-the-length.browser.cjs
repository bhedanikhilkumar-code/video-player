// Round 8859: the loop card's A/B bar asks the app how long the file is, so on a file whose length only the app
// knows the band sits where the loop is, the handles sit on their own ends, and a drag lands where you drop it.
//
// Measured on main before this, on an eleven-minute headerless webm whose element reported duration Infinity while
// the app's own reader held 659.875. Set A at 100 s and Set B at 500 s and the bar painted itself against Infinity:
// the band came out 1px wide at the left edge, both handles were put at 0px, the end handle announced aria-valuemax
// "Infinity" to a screen reader, and a drag dropped on handle A at 15% of the bar threw A to 499.5 (the far end of
// the loop) instead of to 99. The same four steps on a normal 35 s file put every mark where it belongs.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8859-the-loop-bar-asks-the-length.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, bytes, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8859t-'));
  try {
    const geom = () => p.evaluate(() => {
      const bar = document.getElementById('lpSeekBar'), wrap = document.getElementById('lpSeekWrap');
      const br = bar.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
      return { left: br.left - wr.left, width: br.width };
    });
    const snap = () => p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      const band = document.getElementById('lpLoopBand7587');
      const hA = document.getElementById('lpLoopAHandle7587'), hB = document.getElementById('lpLoopBHandle7587');
      const msg = document.getElementById('lpLoopMsg');
      const px = (el, p) => (el && el.style[p]) ? parseFloat(el.style[p]) : NaN;
      return { t: +v.currentTime.toFixed(2), dur: String(v.duration), known: v.dataset.lenKnown8812 || null,
        bandHidden: band ? band.hidden : null, bandLeft: px(band, 'left'), bandWidth: px(band, 'width'),
        hAHidden: hA ? hA.hidden : null, hALeft: px(hA, 'left'),
        hBHidden: hB ? hB.hidden : null, hBLeft: px(hB, 'left'),
        ariaBmax: hB ? hB.getAttribute('aria-valuemax') : null,
        msg: msg ? (msg.textContent || '').trim() : '' };
    });
    const click = async (id) => { await p.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id); await p.waitForTimeout(250); };
    const seek = async (t) => { await p.evaluate((x) => { document.getElementById('lpVideo').currentTime = x; }, t); await p.waitForTimeout(350); };
    const setLoop = async (a, b) => { await seek(a); await click('lpSetA'); await seek(b); await click('lpSetB'); };
    const loopA = async () => { await click('lpJumpA7555'); return (await snap()).t; };
    const dragHandleA = async (frac) => p.evaluate((f) => {
      const h = document.getElementById('lpLoopAHandle7587'), b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.left + r.width * f, y = r.top + r.height / 2;
      const ev = (t) => h.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    }, frac);

    await pick([{ name: 'Normal.mp4', mimeType: 'video/mp4', buffer: bytes }]);
    await setLoop(10, 20);
    const ctl = await snap(), cg = await geom();
    console.log('control      ' + JSON.stringify(ctl) + ' bar ' + JSON.stringify(cg));
    const ctlWantA = cg.left + (10 / 35) * cg.width;
    assert.ok(Math.abs(ctl.hALeft - ctlWantA) < 3, 'the control puts handle A where 10 s of 35 s is (' + ctl.hALeft + ' against ' + ctlWantA.toFixed(1) + ')');
    assert.ok(Math.abs(ctl.bandWidth - (10 / 35) * cg.width) < 4, 'and the band spans the loop (' + ctl.bandWidth + ' against ' + ((10 / 35) * cg.width).toFixed(1) + ')');

    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=2','-t','660','-c:v','libvpx','-b:v','120k','-f','webm','-live','1',hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__rel8859 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8859 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Loop.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbe8859 === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.waitForTimeout(400);
    await setLoop(100, 500);
    const hl = await snap(), hg = await geom();
    const known = Number(hl.known);
    const wantA = hg.left + (100 / known) * hg.width, wantB = hg.left + (500 / known) * hg.width;
    await dragHandleA(0.15);
    await p.waitForTimeout(350);
    const afterDrag = await loopA();
    const dropWant = 0.15 * known;
    console.log('headerless   ' + JSON.stringify(hl) + ' bar ' + JSON.stringify(hg));
    console.log('drag to 15%  A=' + afterDrag + ' (want about ' + dropWant.toFixed(1) + ', bug clamps to 499.5)');

    assert.equal(hl.dur, 'Infinity', 'the element still reports no length (' + hl.dur + ')');
    assert.ok(known > 600, 'the app knows the length (' + hl.known + ')');
    assert.ok(Math.abs(hl.hALeft - wantA) < 3, 'handle A sits where 100 s of ' + known + ' is (' + hl.hALeft + ' against ' + wantA.toFixed(1) + ')');
    assert.ok(Math.abs(hl.hBLeft - wantB) < 3, 'handle B sits where 500 s is (' + hl.hBLeft + ' against ' + wantB.toFixed(1) + ')');
    assert.ok(hl.bandWidth > 2 && Math.abs(hl.bandWidth - (wantB - wantA)) < 4, 'the band spans the loop (' + hl.bandWidth + ' against ' + (wantB - wantA).toFixed(1) + ')');
    assert.ok(Number(hl.ariaBmax) > 600 && Number(hl.ariaBmax) < 700, 'the end handle announces a real maximum (' + hl.ariaBmax + ')');
    assert.ok(Math.abs(afterDrag - dropWant) < 5, 'a drop at 15% of the bar puts A at ' + dropWant.toFixed(1) + ' (' + afterDrag + ')');

    assert.deepEqual(errors, []);
    console.log('PASS the loop card bar marks the loop and follows a drag on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
