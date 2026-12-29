// The app-length sweep: on a recording whose length only the app knows - a headerless file the offscreen learner
// measures, where the element answers Infinity forever - three surfaces that ask the player's length reader instead
// of the element now work: the "most replayed" warm strip learns and jumps, the keyboard's own seek moves the
// the dock's line shows the length beside the name.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpsweep-'));
  try {
    const snap = () => p.evaluate(() => {
      const v = document.getElementById('lpVideo'), row = document.getElementById('lpHotRow288');
      let bins = null;
      try {
        const m = JSON.parse(localStorage.getItem('vp-hot288.v1') || 'null') || {};
        const k = Object.keys(m)[0];
        bins = k && m[k] && m[k].b ? m[k].b.map((n, i) => [i, n]).filter((x) => x[1] > 0) : null;
      } catch (e) {}
      const dock = document.getElementById('phText');
      return { t: +v.currentTime.toFixed(2), dur: String(v.duration), known: v.dataset.lenKnown8812 || null,
        rowHidden: row ? row.hidden : null, bins: bins,
        dock: dock ? (dock.textContent || '').trim() : null };
    });
    const play = async (ms) => {
      await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; const pp = v.play(); if (pp && pp.catch) pp.catch(() => {}); });
      await p.waitForTimeout(ms);
      await p.evaluate(() => document.getElementById('lpVideo').pause());
      await p.waitForTimeout(250);
    };
    const seek = async (t) => { await p.evaluate((x) => { document.getElementById('lpVideo').currentTime = x; }, t); await p.waitForTimeout(350); };

    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=2','-t','660','-c:v','libvpx','-b:v','120k','-f','webm','-live','1',hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relSweep && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeSweep = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Sweep.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeSweep === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.waitForTimeout(400);

    await seek(100); await play(2600);
    await seek(400); await play(2600);
    const listened = await snap();
    const beforeJump = listened.t;
    await p.evaluate(() => { const b = document.getElementById('lpHotBtn288'); if (b) b.click(); });
    await p.waitForTimeout(400);
    const jumped = await snap();

    const known = Number(listened.known);
    const wantBinA = Math.round(100 / known * 60), wantBinB = Math.round(400 / known * 60);
    const jumpWant = (wantBinA + 0.5) / 60 * known;
    console.log('listened ' + JSON.stringify(listened));
    console.log('jumped   from ' + beforeJump + ' to ' + JSON.stringify(jumped) + ' (want about ' + jumpWant.toFixed(1) + ')');

    assert.equal(listened.dur, 'Infinity', 'the element still reports no length (' + listened.dur + ')');
    assert.ok(known > 600, 'the app knows the length (' + listened.known + ')');
    assert.equal(listened.rowHidden, false, 'the warm strip shows itself once the file has been listened to');
    assert.ok(Array.isArray(listened.bins) && listened.bins.length >= 2, 'the strip recorded the parts that were played (' + JSON.stringify(listened.bins) + ')');
    assert.ok(listened.bins.some((b) => Math.abs(b[0] - wantBinA) <= 1), 'a bin sits where 100 s of ' + known + ' is (' + JSON.stringify(listened.bins) + ' want ' + wantBinA + ')');
    assert.ok(listened.bins.some((b) => Math.abs(b[0] - wantBinB) <= 1), 'and one where 400 s is (want ' + wantBinB + ')');
    assert.ok(Math.abs(jumped.t - jumpWant) < 12, 'the jump chip lands on the most replayed part (' + jumped.t + ' against ' + jumpWant.toFixed(1) + ')');
    assert.match(listened.dock || '', /\/\s*\d/, 'the dock line shows the length beside the name (' + JSON.stringify(listened.dock) + ')');

    assert.deepEqual(errors, []);
    console.log('PASS the strip, the keyboard seek and the dock line all work on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
