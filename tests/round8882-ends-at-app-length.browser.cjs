// The "Ends at" row under the seek bar on a file whose length only the app knows. The row needs the length to work out
// when the file will finish; the element answers Infinity forever on a headerless recording, and Infinity passes the
// row's own "> 0" guard, so before round 8882 it printed a time computed from Infinity - "Invalid Date" - instead of
// the real finishing time.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpends-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relEnds && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeEnds = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeEnds === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.evaluate(() => document.getElementById('lpVideo').play());
    await p.waitForTimeout(1200);
    const snap = await p.evaluate(() => {
      const v = document.getElementById('lpVideo'), row = document.getElementById('lpEndsAtRow400'), el = document.getElementById('lpEndsAt400');
      return { dur: String(v.duration), known: v.dataset.lenKnown8812, t: +v.currentTime.toFixed(1), paused: v.paused, hidden: row ? row.hidden : null, text: el ? (el.textContent || '').trim() : null };
    });
    console.log('ends-at row: ' + JSON.stringify(snap));
    assert.equal(snap.dur, 'Infinity', 'the element reports no length (' + snap.dur + ')');
    assert.ok(Number(snap.known) > 600, 'the app knows the length (' + snap.known + ')');
    assert.equal(snap.hidden, false, 'the row is showing (' + snap.hidden + ')');
    assert.match(String(snap.text || ''), /^Ends at\s+\S.*\d/, 'the row names a finishing time (' + JSON.stringify(snap.text) + ')');
    assert.doesNotMatch(String(snap.text || ''), /Invalid|NaN|Infinity/, 'and that time is a real one (' + JSON.stringify(snap.text) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the Ends at row works on a file whose element reports no length: ' + JSON.stringify(snap.text));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
