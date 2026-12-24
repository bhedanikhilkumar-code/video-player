// Round 8835: the visible duration probe must not rewind over an ordinary saved position.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8835-'));
  try {
    const file = path.join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      window.metadata8835 = [];
      v.addEventListener('loadedmetadata', () => window.metadata8835.push(String(v.duration)));
      window.addEventListener('change', e => {
        if (e.target.id !== 'lpFile' || !e.target.files[0]) return;
        localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [window.__vpFileKey8857(e.target.files[0])]: 8 }));
      }, { capture: true });
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: fs.readFileSync(file) }]);
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return (Number.isFinite(v.duration) && v.duration > 30 || Number(v.dataset.lenKnown8812) > 30) && !v.seeking;
    });
    const result = await p.locator('#lpVideo').evaluate(v => ({ time: v.currentTime, duration: v.duration, paused: v.paused, atMetadata: window.metadata8835 }));
    assert.deepEqual(result.atMetadata, ['Infinity'], 'the file genuinely opened without a browser duration');
    assert.equal(result.paused, true, 'the pick leaves playback paused');
    assert.deepEqual(errors, []);
    assert.ok(Math.abs(result.time - 8) < 0.15, `the browser should open at the saved 8s, not ${result.time}s`);
    console.log('PASS round 8835: a paused headerless file opens at its saved place');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
