// The playback stats overlay on a file whose length only the app knows. Buffered and the Time line both need the
// length; on a headerless recording the element answers Infinity forever while the offscreen learner has already
// measured it, so before round 8880 the overlay answered "-" for Buffered and dropped the total from Time.
// Measured: with the element reporting Infinity and the app knowing 659.5, the overlay shows a percentage and a
// position over a total, and the panel keeps the shape it had.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, c, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpstats-'));
  try {
    await c.addInitScript(() => { try { localStorage.setItem('vp-stats-ov.v1', '1'); } catch (e) {} });
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relStats && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeStats = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeStats === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.evaluate(() => document.getElementById('lpVideo').play());
    await p.waitForTimeout(1500);

    const snap = await p.evaluate(() => {
      const v = document.getElementById('lpVideo'), ov = document.getElementById('vpLpStatsOv352');
      const rows = {};
      if (ov) ov.querySelectorAll('.so-r').forEach((r) => { rows[(r.querySelector('.so-l') || {}).textContent] = (r.querySelector('.so-v') || {}).textContent; });
      return { overlay: !!ov, hidden: ov ? ov.hidden : null, dur: String(v.duration), known: v.dataset.lenKnown8812, t: +v.currentTime.toFixed(2), rows: rows };
    });
    console.log('overlay rows: ' + JSON.stringify(snap));
    assert.equal(snap.overlay, true, 'the overlay exists');
    assert.equal(snap.hidden, false, 'the overlay is showing');
    assert.equal(snap.dur, 'Infinity', 'the element reports no length (' + snap.dur + ')');
    assert.ok(Number(snap.known) > 600, 'the app knows the length (' + snap.known + ')');
    assert.match(String(snap.rows.Buffered || ''), /^\d+%$/, 'Buffered shows a percentage (' + JSON.stringify(snap.rows.Buffered) + ')');
    assert.match(String(snap.rows.Time || ''), /\d+:\d\d\s*\/\s*\d+:\d\d/, 'Time shows the position over the total (' + JSON.stringify(snap.rows.Time) + ')');
    assert.equal(Object.keys(snap.rows).length, 5, 'the panel still has its five rows (' + JSON.stringify(Object.keys(snap.rows)) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the stats overlay measures a file whose element reports no length: ' + JSON.stringify(snap.rows));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
