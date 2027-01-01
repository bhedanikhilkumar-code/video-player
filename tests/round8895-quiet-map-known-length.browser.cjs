// The quiet-section navigator on a recording whose header never arrives. Its guard, its five-minute cap and its jump
// clamp all asked the element for the length, so with the video open and the app already knowing the length it answered
// "Choose a device file to analyse." Measured with the element pinned to the Infinity such a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpquiet-'));
  try {
    await boot();
    // 240 s with ten seconds of silence and ten of tone, so there are quiet stretches to find, and under the card's
    // five-minute cap so the cap is not what answers.
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2',
      '-f', 'lavfi', '-i', 'aevalsrc=if(lt(mod(t\\,20)\\,10)\\,0\\,0.4*sin(2*PI*440*t)):s=44100:d=240',
      '-t', '240', '-c:v', 'libvpx', '-b:v', '120k', '-c:a', 'libopus', '-b:a', '24k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relQuiet && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeQuiet = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeQuiet === 'function');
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
      const card = document.getElementById('quietMap548');
      if (card) card.open = true;
    });
    await p.waitForTimeout(300);
    await p.locator('#qmScan548').click();
    await p.waitForFunction(() => {
      const s = document.getElementById('qmStatus548');
      return !!s && s.textContent.trim().length > 0 && !/Analysing quiet sections/.test(s.textContent);
    }, null, { timeout: 60000 });
    const out = await p.evaluate(() => ({
      status: (document.getElementById('qmStatus548').textContent || '').trim(),
      marks: document.querySelectorAll('#qmMap548 *').length,
      rows: document.querySelectorAll('#qmList548 li').length,
      dur: String(document.getElementById('lpVideo').duration)
    }));
    console.log('quiet map on a file with no element length (app knows ' + known + '): ' + JSON.stringify(out));
    assert.equal(out.dur, 'Infinity', 'the element reports no length');
    assert.doesNotMatch(out.status, /Choose a device file to analyse/, 'the scan does not claim no device file is open (' + JSON.stringify(out.status) + ')');
    assert.doesNotMatch(out.status, /up to 20 MB and 5 minutes/, 'a four-minute file is not refused as too long (' + JSON.stringify(out.status) + ')');
    assert.ok(out.marks > 0 || out.rows > 0, 'the scan draws its map (' + out.marks + ' marks, ' + out.rows + ' rows)');
    assert.deepEqual(errors, []);
    console.log('PASS the quiet-section navigator scans a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
