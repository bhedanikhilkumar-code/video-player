// Round 8841: Restart file wins over a saved position still waiting for duration.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8841-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.releaseLoadProbe8841 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) {
          window.loadProbe8841 = fn;
          return 0;
        }
        return real.call(this, fn, ms, ...args);
      };
      window.addEventListener('change', e => {
        const f = e.target.id === 'lpFile' && e.target.files[0];
        if (f) localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [window.__vpFileKey8857(f)]: 8 }));
      }, { capture: true });
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(file) }]);
    await p.waitForFunction(() => typeof window.loadProbe8841 === 'function');
    const v = p.locator('#lpVideo');
    assert.equal(await v.evaluate(el => String(el.duration)), 'Infinity');
    assert.equal(await v.evaluate(el => el.dataset.pendingRestore8812), 'auto:8');
    const restart = p.locator('#lpRestartBtn');
    await restart.evaluate(el => {
      for (let parent = el.parentElement; parent; parent = parent.parentElement) if (parent.tagName === 'DETAILS') parent.open = true;
    });
    await restart.click();
    await p.evaluate(() => {
      window.releaseLoadProbe8841 = true;
      window.loadProbe8841();
    });
    await p.waitForFunction(() => {
      const el = document.getElementById('lpVideo');
      return (Number.isFinite(el.duration) && el.duration > 30 || Number(el.dataset.lenKnown8812) > 30) && !el.seeking && !el.dataset.pendingRestore8812;
    });
    assert.equal(await v.evaluate(el => el.paused), true);
    assert.deepEqual(errors, []);
    assert.ok(await v.evaluate(el => el.currentTime < 0.15), `Restart must stay at the beginning after duration arrives, not ${await v.evaluate(el => el.currentTime)}s`);
    console.log('PASS round 8841: Restart remains at the beginning after duration arrives');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
