// The playback cue sheet on a recording whose header never arrives. Every control in the card was disabled because its
// ready() asked the element for the length, so a headerless file could not take a single cue even though the app knew
// the length. Measured with the element pinned to the Infinity such a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpcue-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relCue && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeCue = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeCue === 'function');
    await p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    const known = Number(await p.evaluate(() => document.getElementById('lpVideo').dataset.lenKnown8812));
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity });
      v.pause(); v.currentTime = 0;
      const card = document.getElementById('playbackCues509');
      if (card) card.open = true;
    });
    await p.waitForTimeout(300);
    const before = await p.evaluate(() => ({
      add: document.getElementById('pcAdd509').disabled,
      now: document.getElementById('pcNow509').disabled,
      dur: String(document.getElementById('lpVideo').duration)
    }));
    console.log('cue sheet on a file with no element length (app knows ' + known + '): ' + JSON.stringify(before));
    assert.equal(before.dur, 'Infinity', 'the element reports no length');
    assert.equal(before.add, false, 'the Add button is offered');
    if (!before.add) {
      await p.fill('#pcName509', 'Half way');
      await p.fill('#pcTime509', '300');
      await p.selectOption('#pcAction509', 'pause');
      await p.locator('#pcAdd509').click();
    }
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => ({
      cues: document.querySelectorAll('#pcList509 li').length,
      status: (document.getElementById('pcStatus509').textContent || '').trim(),
      arm: document.getElementById('pcArm509').disabled
    }));
    console.log('after: ' + JSON.stringify(after));
    assert.doesNotMatch(after.status, /inside the open video/, 'adding a cue inside the known length is not refused (' + JSON.stringify(after.status) + ')');
    assert.equal(after.cues, 1, 'the cue is in the list (' + after.cues + ')');
    assert.equal(after.arm, false, 'the sheet can be armed once it holds a cue');
    assert.deepEqual(errors, []);
    console.log('PASS the cue sheet takes a cue on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
