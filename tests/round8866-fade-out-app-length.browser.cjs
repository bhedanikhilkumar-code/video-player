// The fade-out on a file whose length only the app knows: the local player's "Fade out at the end" (Song fade)
// computes its window from the file's length, and on a headerless recording the element answers Infinity forever
// while the offscreen learner has already measured the length. This asks the real WebAudio chain - it records the
// output gain's own automation calls - so it proves the app scheduled a ramp toward silence, not that a node exists.
// The seek that carries the playhead into the fade zone teaches the element its length (measured: Infinity before
// the seek, 659.5 after), so the test pins the element's report back to Infinity once the app has its own number.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, c, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpfade-'));
  try {
    await c.addInitScript(() => {
      window.__plog = [];
      const P = window.AudioParam && window.AudioParam.prototype;
      if (P) {
        const st = P.setTargetAtTime;
        P.setTargetAtTime = function (v) { window.__plog.push({ v: v, param: this }); return st.apply(this, arguments); };
      }
    });
    await boot();
    const chip = await p.evaluate(() => {
      const b = document.getElementById('lpFadeBtn285');
      for (let i = 0; i < 3; i++) b.click();
      return b.textContent;
    });
    assert.match(chip || '', /8 s/, 'the Song fade chip cycles to 8 s (' + JSON.stringify(chip) + ')');

    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relFade && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeFade = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeFade === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.waitForTimeout(400);

    await p.evaluate(() => document.getElementById('lpVideo').play());
    await p.waitForTimeout(700);
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = Number(v.dataset.lenKnown8812) - 5; });
    await p.waitForTimeout(1200);
    const pinned = await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity });
      window.__plog.length = 0;
      v.currentTime = Number(v.dataset.lenKnown8812) - 5;
      return String(v.duration);
    });
    await p.waitForTimeout(1500);

    const out = await p.evaluate(() => {
      const g = window.__lpOutput276 ? window.__lpOutput276.gain : null;
      const v = document.getElementById('lpVideo');
      const ramp = window.__plog.filter((e) => e.param === g && e.v < 0.99 && e.v > 0).map((e) => Math.round(e.v * 1000) / 1000);
      return { ramp: ramp, known: v.dataset.lenKnown8812, t: +v.currentTime.toFixed(2), paused: v.paused, chain: !!window.__lpOutput276 };
    });
    assert.equal(pinned, 'Infinity', 'the element reports no length (' + pinned + ')');
    assert.ok(Number(out.known) > 600, 'the app knows the length (' + out.known + ')');
    assert.equal(out.chain, true, 'the WebAudio chain is running');
    assert.equal(out.paused, false, 'the file is playing (' + out.t + ' s)');
    assert.ok(out.ramp.length >= 2, 'the fade-out scheduled a ramp toward silence on a file the element cannot measure (' + JSON.stringify(out.ramp) + ')');
    assert.ok(out.ramp[0] > 0.3 && out.ramp[0] < 0.9, 'the ramp starts at the share of the fade window that is left (' + out.ramp[0] + ')');
    assert.ok(out.ramp[out.ramp.length - 1] < out.ramp[0], 'and sinks as the clock runs (' + JSON.stringify(out.ramp) + ')');

    assert.deepEqual(errors, []);
    console.log('PASS the fade-out arms on a file whose element reports no length: ' + JSON.stringify(out.ramp));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
