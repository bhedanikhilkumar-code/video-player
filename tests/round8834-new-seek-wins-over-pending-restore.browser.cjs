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
      // Round 8834's setup held the length probe by watching the visible element's currentTime. Since 8833 the
      // probe is a detached video of its own (learnLenDetached8812 sets probe.currentTime = 1e101), so there is
      // nothing on this element to hold. What the case needs is the probe's answer arriving AFTER the scrub, so
      // the saved place is still waiting when the person moves the playhead; the probe's load is delayed here to
      // put the scrub inside that window instead of holding an element the app no longer probes.
    });
    await p.evaluate(() => {
      const create = document.createElement.bind(document);
      document.createElement = function (tag) {
        const el = create(tag);
        if (String(tag).toLowerCase() === 'video' && !el.id) {
          const load = el.load.bind(el);
          el.load = () => setTimeout(load, 1800); // the length probe answers late, so the restore is still waiting
        }
        return el;
      };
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
    // The scrub itself is what takes the waiting restore's place: it is gone the moment the person moves the
    // playhead, which is the state this round is about. What it must not do is come back when the length lands.
    assert.equal(await p.evaluate(() => document.getElementById('lpVideo').dataset.pendingRestore8812), undefined, 'the scrub takes the place of the waiting restore');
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
