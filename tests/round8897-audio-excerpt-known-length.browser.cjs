// The audio excerpt exporter on a recording whose header never arrives. Its ready() asked the element for the length, so
// every control in the card was disabled and nothing could be exported. Measured with the element pinned to the
// Infinity such a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpex-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=240',
      '-t', '240', '-c:v', 'libvpx', '-b:v', '120k', '-c:a', 'libopus', '-b:a', '32k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relEx && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeEx = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeEx === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 200);
    const known = Number(await p.evaluate(() => document.getElementById('lpVideo').dataset.lenKnown8812));
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity });
      v.pause(); v.currentTime = 0;
      const card = document.getElementById('audioExcerpt549');
      if (card) card.open = true;
    });
    await p.waitForTimeout(400);
    const before = await p.evaluate(() => ({
      start: document.getElementById('exTimestampStart839').disabled,
      build: document.getElementById('exBuild549').disabled,
      dur: String(document.getElementById('lpVideo').duration)
    }));
    console.log('audio excerpt on a file with no element length (app knows ' + known + '): ' + JSON.stringify(before));
    assert.equal(before.dur, 'Infinity', 'the element reports no length');
    assert.equal(before.start, false, 'the start field is offered');
    assert.equal(before.build, false, 'the build button is offered');
    await p.fill('#exTimestampStart839', '10');
    await p.fill('#exTimestampEnd839', '20');
    await p.waitForTimeout(300);
    const preview = await p.evaluate(() => (document.getElementById('exTimestampPreview841').textContent || '').trim());
    await p.locator('#exBuild549').click();
    await p.waitForFunction(() => /Excerpt ready/.test(document.getElementById('exStatus549').textContent || ''), null, { timeout: 60000 });
    const after = await p.evaluate(() => ({
      status: (document.getElementById('exStatus549').textContent || '').trim(),
      href: (document.getElementById('exDownload549').getAttribute('href') || '').slice(0, 5)
    }));
    console.log('preview: ' + JSON.stringify(preview) + ' after: ' + JSON.stringify(after));
    assert.doesNotMatch(preview, /Infinity|NaN/, 'the preview names real times (' + JSON.stringify(preview) + ')');
    assert.equal(after.href, 'blob:', 'the excerpt is ready to download (' + after.href + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the audio excerpt exporter works on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
