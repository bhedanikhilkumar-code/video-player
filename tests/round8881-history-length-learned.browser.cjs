// The Recommended shelf's history row for a file whose length only the app knows. The note runs when the metadata
// arrives, which is before the offscreen learner has measured the length, so the row was stored with no length (d 0)
// and the shelf had nothing to show for that file on any later open. Round 8881 writes the learned length onto the
// row that already exists, without counting a second open.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vphist-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relHist && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeHist = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeHist === 'function');
    const atOpen = await p.evaluate(() => {
      const m = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}');
      const k = Object.keys(m)[0];
      return { name: document.getElementById('lpVideo').dataset.fileName276 || null, row: k ? m[k] : null, known: document.getElementById('lpVideo').dataset.lenKnown8812 || null };
    });
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => {
      const m = JSON.parse(localStorage.getItem('vp-lphist.v1') || '{}');
      const k = Object.keys(m)[0];
      return { row: k ? m[k] : null, known: document.getElementById('lpVideo').dataset.lenKnown8812 };
    });
    console.log('history row at open: ' + JSON.stringify(atOpen) + ' after learning: ' + JSON.stringify(after));
    assert.equal(atOpen.name, 'Headerless.webm', 'the open was recorded under the file name (' + atOpen.name + ')');
    assert.ok(atOpen.row && atOpen.row.p === 1, 'one open is counted (' + JSON.stringify(atOpen.row) + ')');
    assert.ok(Number(after.known) > 600, 'the app learned the length (' + after.known + ')');
    assert.ok(after.row && after.row.p === 1, 'learning the length does not count a second open (' + JSON.stringify(after.row) + ')');
    assert.ok(Number.isFinite(after.row.d) && Math.abs(after.row.d - Number(after.known)) <= 1, 'the row carries the learned length (' + after.row.d + ' against ' + after.known + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the history row carries the length the app learned: ' + JSON.stringify(after.row));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
