// Round 8842: skip controls must honor the viewer’s latest position while duration is unknown.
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
        if (!window.releaseLoadProbe8842 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) {
          window.loadProbe8842 = fn;
          return 0;
        }
        return real.call(this, fn, ms, ...args);
      };
      window.addEventListener('change', e => {
        const f = e.target.id === 'lpFile' && e.target.files[0];
        if (f) localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [window.__vpFileKey8857(f)]: 8 }));
      }, { capture: true });
    });
    const fixture = readFileSync(file);
    const v = p.locator('#lpVideo');
    const snapshot = () => v.evaluate(el => ({time:el.currentTime, duration:String(el.duration), pending:el.dataset.pendingRestore8812||null, paused:el.paused}));
    const cases = [
      ['button', '#lpFwd30Btn', 30], ['button', '#lpBack30Btn', 0],
      ['key', 'l', 10], ['key', 'j', 0], ['key', 'Home', 0],
      ['key', 'ArrowRight', 10], ['key', 'ArrowLeft', 0], ['key', ']', 30], ['key', '[', 0],
      ['key', 'PageUp', 0],
      ['slider', 'ArrowRight', 10], ['slider', 'ArrowLeft', 0],
    ];
    const failures = [];
    for (const [kind, control, expected] of cases) {
      await p.evaluate(() => { window.loadProbe8842 = null; window.releaseLoadProbe8842 = false; });
      await pick([{ name: `${kind}-${control}.webm`, mimeType:'video/webm', buffer:fixture }]);
      await p.waitForFunction(() => typeof window.loadProbe8842 === 'function');
      const before=await snapshot();
      assert.deepEqual(before, { time:0, duration:'Infinity', pending:'auto:8', paused:true });
      if(kind==='button') {
        const button=p.locator(control);
        await button.evaluate(el => { for (let x=el.parentElement;x;x=x.parentElement) if(x.tagName==='DETAILS') x.open=true; });
        await button.click();
      } else if(kind==='slider') await p.locator('#lpSeekBar').press(control);
      else {
        await v.focus();
        await p.keyboard.press(control);
      }
      const pressed=await snapshot();
      await p.evaluate(() => { window.releaseLoadProbe8842=true; window.loadProbe8842(); });
      await p.waitForFunction(() => { const el=document.getElementById('lpVideo'); return (Number.isFinite(el.duration) || Number(el.dataset.lenKnown8812)>30) && !el.seeking && !el.dataset.pendingRestore8812; });
      const settled = await snapshot();
      assert.equal(settled.paused, true, `${kind} ${control} leaves playback paused`);
      if (Math.abs(settled.time - expected) >= 0.15) failures.push({ kind, control, pressed: pressed.time, settled: settled.time, expected });
    }
    assert.deepEqual(failures, [], 'explicit skips and Home must beat the delayed 8s resume');
    // A percentage key has no target yet. Leave the pending resume alone and do not replay the key later.
    await p.evaluate(() => { window.loadProbe8842 = null; window.releaseLoadProbe8842 = false; });
    await pick([{ name: 'Percent.webm', mimeType: 'video/webm', buffer: fixture }]);
    await p.waitForFunction(() => typeof window.loadProbe8842 === 'function');
    await p.locator('#lpSeekBar').press('5');
    assert.equal((await snapshot()).pending, 'auto:8');
    await p.evaluate(() => { window.releaseLoadProbe8842 = true; window.loadProbe8842(); });
    await p.waitForFunction(() => { const el=document.getElementById('lpVideo'); return Number(el.dataset.lenKnown8812)>30 && !el.seeking && !el.dataset.pendingRestore8812; });
    assert.ok(Math.abs((await snapshot()).time - 8) < 0.15, 'a percentage key without duration is not applied later');
    console.log('PASS round 8842: button and keyboard seeks beat delayed resume');
    assert.deepEqual(errors,[]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
