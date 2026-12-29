// The transcript card pointed at the local player, on a file whose length only the app knows. The card asks the element
// for the length to decide whether a cue can be played; Infinity fails that test, so tapping a line answered "Load the
// matching video first." even though the video was loaded and the app had measured it.
// Measured with the element pinned to the Infinity a headerless file shows at load and the app knowing 659.5.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vptr-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relTr && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeTr = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeTr === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.waitForTimeout(400);
    const known = Number(await p.evaluate(() => document.getElementById('lpVideo').dataset.lenKnown8812));
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity });
      v.pause(); v.currentTime = 0;
      const sel = document.getElementById('trTarget261');
      sel.value = 'local'; sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const srt = '1\n00:00:01,000 --> 00:00:03,000\none\n\n2\n00:00:05,000 --> 00:00:07,000\ntwo\n';
    await p.locator('#trFile261').setInputFiles({ name: 'tiny.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(srt) });
    await p.waitForFunction(() => document.querySelectorAll('[data-cue261]').length >= 2);
    await p.waitForTimeout(300);
    const before = await p.evaluate(() => +document.getElementById('lpVideo').currentTime.toFixed(1));
    const said = await p.evaluate(() => new Promise((res) => {
      const t = document.getElementById('vpToast');
      if (t) { t.textContent = ''; t.classList.remove('show'); }
      const rows = document.querySelectorAll('[data-cue261]');
      rows[1].click();
      setTimeout(() => { const el = document.getElementById('vpToast'); res(el ? (el.textContent || '').trim() : ''); }, 400);
    }));
    await p.waitForTimeout(300);
    const after = await p.evaluate(() => ({ t: +document.getElementById('lpVideo').currentTime.toFixed(1), dur: String(document.getElementById('lpVideo').duration), known: document.getElementById('lpVideo').dataset.lenKnown8812 }));
    console.log('transcript local target: known ' + known + ' before ' + before + ' after ' + JSON.stringify(after) + ' said ' + JSON.stringify(said));
    assert.equal(after.dur, 'Infinity', 'the element reports no length (' + after.dur + ')');
    assert.doesNotMatch(said, /Load the matching video first/, 'tapping a line does not claim no video is loaded (' + JSON.stringify(said) + ')');
    assert.ok(Math.abs(after.t - 5) < 2, 'the playhead jumps to the line, 5 s (' + after.t + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a transcript line plays on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
