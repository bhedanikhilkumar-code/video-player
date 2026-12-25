// The contact sheet on a recording whose header never arrives. Its guard asked the element for the length, so with the
// video open and the app already knowing the length it answered "Choose a local video first." - and its scene spacing
// divided the element's own duration. Measured with the element pinned to the Infinity such a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpsheet-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relSheet && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeSheet = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeSheet === 'function');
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
      const box = document.getElementById('contactSheet276');
      if (box) box.open = true;
    });
    await p.waitForTimeout(300);
    await p.locator('#sheetBuild276').click();
    await p.waitForFunction(() => {
      const s = document.getElementById('sheetStatus276');
      return !!s && s.textContent.trim().length > 0 && !/Building scenes/.test(s.textContent);
    }, null, { timeout: 60000 });
    const out = await p.evaluate(() => {
      const img = document.getElementById('sheetImage276');
      return {
        status: (document.getElementById('sheetStatus276').textContent || '').trim(),
        imgShown: !!img && !img.hidden && /^(blob:|data:image)/.test(img.getAttribute('src') || ''),
        dur: String(document.getElementById('lpVideo').duration)
      };
    });
    console.log('contact sheet on a file with no element length (app knows ' + known + '): ' + JSON.stringify(out));
    assert.equal(out.dur, 'Infinity', 'the element reports no length');
    assert.doesNotMatch(out.status, /Choose a local video first/, 'the sheet does not claim no video is open (' + JSON.stringify(out.status) + ')');
    assert.ok(out.imgShown, 'the sheet is drawn and shown');
    assert.deepEqual(errors, []);
    console.log('PASS the contact sheet builds on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
