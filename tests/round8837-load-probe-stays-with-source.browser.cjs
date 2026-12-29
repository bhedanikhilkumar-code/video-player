// Round 8837: a delayed load probe may only start on the file that scheduled it.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8837-'));
  try {
    const file = path.join(dir, 'NoLength.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','6','-c:v','libvpx','-f','webm','-live','1',file]);
    const bytes = fs.readFileSync(file);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.loadProbes8837 = [];
      window.setTimeout = function (fn, ms, ...args) {
        if (ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) {
          window.loadProbes8837.push(fn);
          return 0;
        }
        return real.call(this, fn, ms, ...args);
      };
    });
    const choose = name => pick([{ name, mimeType: 'video/webm', buffer: bytes }]);
    await choose('First.webm');
    await p.waitForFunction(() => window.loadProbes8837.length === 1);
    await choose('Second.webm');
    await p.waitForFunction(() => window.loadProbes8837.length === 2);
    const video = p.locator('#lpVideo');
    const duration = () => video.evaluate(v => String(v.duration));
    assert.equal(await duration(), 'Infinity', 'the second file is still waiting on its own probe');
    await p.evaluate(() => window.loadProbes8837[0]());
    // The delayed callback is synchronous, but Chromium only reports the result after the seek.
    await p.waitForTimeout(500);
    const afterOldCallback = await duration();
    const afterSource = await video.getAttribute('data-file-name276');
    await p.evaluate(() => window.loadProbes8837[1]());
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return Number.isFinite(v.duration) && v.duration > 5 && !v.seeking;
    });
    assert.equal(await video.evaluate(v => v.paused), true);
    assert.ok(await video.evaluate(v => v.currentTime < 0.15), 'the valid probe restores the second playback position');
    assert.equal(afterSource, 'Second.webm');
    assert.deepEqual(errors, []);
    assert.equal(afterOldCallback, 'Infinity', 'the old callback must not start a length seek on the second file');
    console.log('PASS round 8837: only the current file’s scheduled probe learns its length');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
