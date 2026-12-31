// The scene navigator ("Scan scene changes") on a recording whose header never arrives. Its guard asked the element
// for the length, so with the video open and the app already knowing the length it answered "Choose a device video
// first. Audio and direct links cannot be scanned." - and had it gone on, its sample spacing would have been
// Infinity/120. Measured with the element pinned to the Infinity such a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpscene-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relScene && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeScene = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeScene === 'function');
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
      v.pause();
    });
    const refused = await p.evaluate(() => {
      const s = document.getElementById('snStatus504');
      if (s) s.textContent = '';
      const b = document.getElementById('snScan504');
      if (!b) return { noButton: true };
      b.click();
      return { clicked: true };
    });
    assert.ok(refused.clicked, 'the scene navigator has a scan button');
    await p.waitForFunction(() => {
      const s = document.getElementById('snStatus504');
      return !!s && s.textContent.trim().length > 0 && !/Scanning picture changes/.test(s.textContent);
    }, null, { timeout: 90000 });
    const out = await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      const s = document.getElementById('snStatus504');
      const rows = document.querySelectorAll('#snScenes504 li');
      const btns = document.querySelectorAll('#snScenes504 .sn-scene504');
      const last = btns[btns.length - 1];
      if (last) last.click();
      return new Promise((res) => setTimeout(() => res({
        status: (s ? s.textContent : '').trim(),
        rows: rows.length,
        t: +v.currentTime.toFixed(1),
        dur: String(v.duration)
      }), 400));
    });
    console.log('scene scan on a file with no element length (app knows ' + known + '): ' + JSON.stringify(out));
    assert.equal(out.dur, 'Infinity', 'the element reports no length (' + out.dur + ')');
    assert.doesNotMatch(out.status, /Choose a device video first/, 'the scan does not claim no video is open (' + JSON.stringify(out.status) + ')');
    assert.ok(out.rows > 1, 'the scan lists the scenes it found (' + out.rows + ' rows)');
    assert.ok(out.t > 0 && out.t <= known + 0.1, 'a scene jump lands inside the file (' + out.t + ' s of ' + known + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the scene navigator scans a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
