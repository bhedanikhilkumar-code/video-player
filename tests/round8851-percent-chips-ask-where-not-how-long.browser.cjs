// Round 8851: the percentage chips ask where a fraction lands, not how long the file is.
//
// Measured on main before this, on a 35 s headerless webm whose length the app learned offscreen (34.917) while the
// element's own duration stayed Infinity: Play at 25 percent, Play at 75 percent and every Jump to N percent chip
// refused and said nothing, because each one asked the element for the length and gave up when it had none. The
// thirteen chips the 8845 round taught were fine; these fourteen were added afterwards with the old question.
//
// The second assertion is the rule rather than the list: index.html must contain no chip that computes a position
// from the element's own duration, so a chip added later cannot quietly go back to asking.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8851-percent-chips-ask-where-not-how-long.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8851t-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__rel8851 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8851 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    const v = p.locator('#lpVideo');
    const snap = () => v.evaluate(el => ({
      t: +el.currentTime.toFixed(2), dur: String(el.duration), known: el.dataset.lenKnown8812 || null, paused: el.paused
    }));
    const visible = (id) => p.evaluate((i) => { const b = document.getElementById(i); return !!(b && b.getClientRects().length > 0 && !b.disabled); }, id);

    await pick([{ name: 'Chips.webm', mimeType: 'video/webm', buffer: readFileSync(file) }]);
    await p.waitForFunction(() => typeof window.lenProbe8851 === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.5, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 30);
    const start = await snap();
    const known = Number(start.known);
    assert.equal(start.dur, 'Infinity', 'the element still reports no length (' + start.dur + ')');
    assert.equal(await visible('lpJump40Btn'), true, 'Jump to 40 percent is offered on this file');

    await p.evaluate(() => document.getElementById('lpJump40Btn').click());
    await p.waitForTimeout(350);
    const jump = await snap();
    assert.ok(Math.abs(jump.t - known * 0.4) < 0.4, 'Jump to 40 percent lands on the length the app knows (' + jump.t + ' of ' + (known * 0.4).toFixed(2) + ')');

    await p.evaluate(() => document.getElementById('lpPlayQuarterBtn').click());
    await p.waitForTimeout(600);
    const quarter = await snap();
    assert.ok(Math.abs(quarter.t - known * 0.25) < 0.8, 'Play at 25 percent starts on the length the app knows (' + quarter.t + ' of ' + (known * 0.25).toFixed(2) + ')');
    assert.equal(quarter.paused, false, 'and it plays');

    // the rule, not the list: no chip may compute a position from the element's own duration. Scoped to click
    // handlers on purpose - a keyboard branch in the shadowed duplicate shortcut block still spells it the old way
    // and is unreachable, which 8849 named and left alone; this assertion is about the chips a person presses.
    // Round 9784 (w2): this read index.html directly and scanned 122 of the 1494 chip handlers once the script moved to
    // app-*.js - 8% of the file, asserting "none of them" about the 8%. It reads the page as a browser assembles it now.
    const html = require('./page-source.cjs')();
    const chipHandlers = html.split('\n').filter((l) => l.includes('addEventListener("click"'));
    const offenders = chipHandlers.filter((l) => /v\.currentTime\s*=\s*v\.duration/.test(l));
    assert.equal(offenders.length, 0, 'no chip asks the element for the length to place the playhead (' + offenders.length + ' still do)');

    assert.deepEqual(errors, []);
    console.log('PASS the percentage chips land on the length the app knows, and none of them asks the element');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
