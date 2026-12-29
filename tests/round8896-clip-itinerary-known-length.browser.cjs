// The clip itinerary on a recording whose header never arrives. Its ready() asked the element for the length, so with
// the video open and the app already knowing the length it answered "Open a local file first." and would not hold a
// clip. Measured with the element pinned to the Infinity such a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpclipit-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relClipIt && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeClipIt = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeClipIt === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    const known = Number(await p.evaluate(() => document.getElementById('lpVideo').dataset.lenKnown8812));
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity });
      v.pause(); v.currentTime = 0;
      const card = document.getElementById('clipItinerary500');
      if (card) card.open = true;
    });
    await p.waitForTimeout(300);
    const before = await p.evaluate(() => ({
      add: document.getElementById('ciAdd500').disabled,
      dur: String(document.getElementById('lpVideo').duration)
    }));
    console.log('clip itinerary on a file with no element length (app knows ' + known + '): ' + JSON.stringify(before));
    assert.equal(before.dur, 'Infinity', 'the element reports no length');
    assert.equal(before.add, false, 'the Add button is offered');
    await p.fill('#ciName500', 'First');
    await p.fill('#ciStart500', '10');
    await p.fill('#ciEnd500', '20');
    await p.locator('#ciAdd500').click();
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => ({
      rows: document.querySelectorAll('#ciList500 li').length,
      edit: (document.getElementById('ciEditStatus500').textContent || '').trim(),
      status: (document.getElementById('ciStatus500').textContent || '').trim()
    }));
    console.log('after: ' + JSON.stringify(after));
    assert.doesNotMatch(after.edit + ' ' + after.status, /Open a local file first/, 'adding a clip inside the known length is not refused');
    assert.equal(after.rows, 1, 'the clip is in the list (' + after.rows + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the clip itinerary holds a clip on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
