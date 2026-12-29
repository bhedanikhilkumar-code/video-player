// Round 8833: a late result from an offscreen duration probe cannot describe the next file.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8833-'));
  try {
    const fixture = (name, seconds) => {
      const f = path.join(dir, name);
      execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t',String(seconds),'-c:v','libvpx','-f','webm','-live','1',f]);
      return { name, mimeType: 'video/webm', buffer: fs.readFileSync(f) };
    };
    const first = fixture('First.webm', 6), second = fixture('Second.webm', 19);
    const video = p.locator('#lpVideo');
    await pick([first]);
    await p.evaluate(() => {
      const create = document.createElement;
      document.createElement = function (...args) {
        const el = create.apply(this, args);
        if (String(args[0]).toLowerCase() === 'video' && !window.firstProbe8833) {
          window.firstProbe8833 = el;
          el.addEventListener('durationchange', ev => {
            if (Number.isFinite(el.duration) && el.duration > 0 && !window.release8833) ev.stopImmediatePropagation();
          });
        }
        return el;
      };
    });
    await video.evaluate(async v => { v.muted = true; await v.play(); });
    await p.waitForFunction(() => Number.isFinite(window.firstProbe8833?.duration) && window.firstProbe8833.duration > 0);
    assert.ok(await p.evaluate(() => Math.abs(window.firstProbe8833.duration - 6) < 0.3), 'the probe really learned the first file length');
    await video.evaluate(v => {
      v.addEventListener('loadstart', () => { v.dataset.lenProbe8806 = 'done'; }, { once: true });
    });
    await pick([second]);
    await video.evaluate(v => {
      window.release8833 = true;
      window.firstProbe8833.dispatchEvent(new Event('durationchange'));
      v.currentTime = 2;
    });
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return !v.seeking && Math.abs(v.currentTime - 2) < 0.1;
    });
    const snapshot = await video.evaluate(v => {
      const bar = document.getElementById('lpSeekBar');
      return { name: v.dataset.fileName276, actual: String(v.duration), bar: bar.getAttribute('aria-valuetext'), fraction: bar.getAttribute('aria-valuenow'), fill: document.getElementById('lpSeekFill').style.width };
    });
    assert.equal(snapshot.name, 'Second.webm');
    assert.equal(snapshot.actual, 'Infinity', 'the second file does not yet know its duration');
    assert.deepEqual(errors, []);
    assert.doesNotMatch(snapshot.bar || '', /\s\/\s/, `an unknown-length bar must not paint a total from the old probe (${snapshot.bar})`);
    assert.equal(snapshot.fill, '0%', 'the seek bar paints no progress proportion without a known total');
    assert.equal(snapshot.fraction, null, 'the bar exposes no progress proportion to assistive technology either');
    console.log('PASS round 8833: an offscreen probe for the previous file cannot set the next seek bar length');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
