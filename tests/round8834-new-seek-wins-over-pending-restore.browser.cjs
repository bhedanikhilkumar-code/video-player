// Round 8834: a newer scrub takes priority over the saved position waiting on the same duration.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8834-'));
  try {
    const file = path.join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    await p.evaluate(() => {
      const video = document.getElementById('lpVideo');
      window.addEventListener('change', e => {
        if (e.target.id !== 'lpFile' || !e.target.files[0]) return;
        const f = e.target.files[0];
        localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [window.__vpFileKey8857(f)]: 8 }));
      }, { capture: true });
      const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');
      Object.defineProperty(video, 'currentTime', {
        get: () => d.get.call(video),
        set: t => {
          // Hold the visible length probe; the offscreen probe will learn the real duration.
          if (t > 1e100 && video.duration === Infinity) window.held8834 = true;
          else d.set.call(video, t);
        },
      });
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: fs.readFileSync(file) }]);
    const video = p.locator('#lpVideo');
    assert.equal(await video.evaluate(v => String(v.duration)), 'Infinity');
    assert.equal(await video.evaluate(v => v.dataset.pendingRestore8812), 'auto:8', 'the saved 8s position is waiting for a duration');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      b.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + r.width / 2 }));
      b.dispatchEvent(new PointerEvent('pointerup', { clientX: r.left + r.width / 2 }));
    });
    assert.equal(await p.evaluate(() => window.held8834), true, 'the viewer has issued a newer scrub');
    await video.evaluate(async v => { v.muted = true; await v.play(); });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 30);
    await video.evaluate(v => v.pause());
    await p.waitForFunction(() => !document.getElementById('lpVideo').seeking);
    const current = await video.evaluate(v => ({ time: v.currentTime, duration: Number(v.dataset.lenKnown8812) }));
    assert.deepEqual(errors, []);
    assert.ok(Math.abs(current.time - current.duration / 2) < 0.7, `newer midpoint scrub must win over 8s restore; landed ${current.time}s of ${current.duration}s`);
    console.log('PASS round 8834: the newer scrub wins over the delayed restore');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
