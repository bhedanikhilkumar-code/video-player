// The seven copy chips in the local player on a file whose length only the app knows. Each asked the element for the
// length and returned in silence when it was not finite, so copy length, copy time left, copy percent, copy end, copy
// percent left, copy position and copy seconds left did nothing at all - no text, no note, nothing.
// Measured with the element pinned to the Infinity a headerless file shows at load and the app knowing 659.5.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, c, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpcopy-'));
  try {
    try { await c.grantPermissions(['clipboard-read', 'clipboard-write']); } catch (e) {}
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relCopy && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeCopy = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeCopy === 'function');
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
      v.pause(); v.currentTime = 100;
    });
    await p.waitForTimeout(300);
    const chips = ['lpCopyLenBtn', 'lpCopyLeftBtn', 'lpCopyPctBtn', 'lpCopyEndBtn', 'lpCopyLeftPctBtn', 'lpCopyPosBtn', 'lpCopyLeftSecBtn'];
    const out = {};
    for (const id of chips) {
      out[id] = await p.evaluate((chip) => new Promise((res) => {
        const t = document.getElementById('vpToast');
        if (t) { t.textContent = ''; t.classList.remove('show'); }
        const b = document.getElementById(chip);
        if (!b) { res('NO CHIP'); return; }
        b.click();
        setTimeout(() => {
          const el = document.getElementById('vpToast');
          res(el ? (el.textContent || '').trim() : 'NO TOAST ELEMENT');
        }, 350);
      }), id);
    }
    console.log('copy chips on a file with no element length (app knows ' + known + '): ' + JSON.stringify(out));
    const silent = Object.keys(out).filter((k) => !/^(Copied|Could not copy)/.test(out[k]));
    assert.deepEqual(silent, [], 'every copy chip answers with a note; silent ones: ' + JSON.stringify(silent.map((k) => [k, out[k]])));
    const copied = Object.keys(out).filter((k) => /^Copied:/.test(out[k]));
    if (copied.length === chips.length) {
      assert.match(out.lpCopyLenBtn, /10:59/, 'copy length carries the app length (' + out.lpCopyLenBtn + ')');
      assert.match(out.lpCopyPosBtn, /1:40 \/ 10:59/, 'copy position carries position over the app length (' + out.lpCopyPosBtn + ')');
    }
    assert.deepEqual(errors, []);
    console.log('PASS all seven copy chips answer on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
