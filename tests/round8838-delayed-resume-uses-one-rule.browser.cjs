// Round 8838: a delayed automatic resume uses the same bounds as an immediate resume.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8838-'));
  try {
    const file = path.join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    const bytes = fs.readFileSync(file);
    await p.evaluate(() => {
      window.addEventListener('change', e => {
        const f = e.target.id === 'lpFile' && e.target.files[0];
        if (f) localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [window.__vpFileKey8857(f)]: /^Keep/.test(f.name) ? 8 : 30 }));
      }, { capture: true });
    });
    const video = p.locator('#lpVideo');
    const loaded = () => p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return (Number.isFinite(v.duration) && v.duration > 30 || Number(v.dataset.lenKnown8812) > 30) && !v.seeking && !v.dataset.pendingRestore8812;
    });
    const time = () => video.evaluate(v => v.currentTime);
    const pickOne = name => pick([{ name, mimeType: 'video/webm', buffer: bytes }]);
    await pickOne('NearEnd.webm');
    await loaded();
    const bad = await time();
    await pickOne('Keep.webm');
    await loaded();
    assert.ok(Math.abs(await time() - 8) < 0.15, 'a valid saved point is still restored');
    // The explicit playlist position is intentional, so it keeps the playlist's existing clamp behavior.
    await p.evaluate(b64 => {
      const f = new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'Plan.webm', { type: 'video/webm' });
      window.vpRestoreLocalPlan276([f], 0, 30);
    }, bytes.toString('base64'));
    await p.waitForFunction(() => document.getElementById('lpVideo').dataset.fileName276 === 'Plan.webm');
    await loaded();
    assert.ok(Math.abs(await time() - 30) < 0.15, 'an explicit playlist position near the end still opens there');
    assert.deepEqual(errors, []);
    assert.ok(bad < 0.15, `an automatically remembered point near the end must not resume at ${bad}s`);
    console.log('PASS round 8838: delayed automatic resume follows the same rule while playlist positions remain explicit');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
