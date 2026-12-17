// Round 8843: Forward and Back move the playhead before the length is known, and the place the person
// chose is not taken back when the length arrives.
//
// The shape under test is a file whose length arrives late - a headerless webm, the shape a recording
// still being written has. On it the app opens with no length, and a saved place waits for one.
// Round 8842 sent Forward and Back through one shared seek that refused to run until the element knew
// the file's length, so on that file the press moved nothing at all while the chip said "Forward 30
// seconds". Before 8842 the chips set currentTime directly and the element resolved the length from
// the seek itself, which is the behaviour this pin holds the fixed tree to: the same press has to land
// in the same place it landed on the tree before 8842.
//
// The clamp is not what was removed. A seek is clamped whenever a length is known, and when none is
// known the element clamps the seek to the length it resolves - the second case measures that on a
// 12 s file asked for 30 s, so nothing lands past the end.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8843-forward-moves-before-the-length.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');
const { waitForNote } = require('./toast-reading.cjs');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8843-'));
  try {
    const headerless = (name, sec) => {
      const file = join(dir, name);
      execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t',String(sec),'-c:v','libvpx','-f','webm','-live','1',file]);
      return readFileSync(file);
    };
    const long = headerless('Long.webm', 35), short = headerless('Short.webm', 12);
    // The length probe is held at the moment it would clear its own mark, so the file stays in the
    // state a person meets on a recording still being written: a source, no length, a saved place.
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.releaseLenProbe8843 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) {
          window.lenProbe8843 = fn;
          return 0;
        }
        return real.call(this, fn, ms, ...args);
      };
      window.addEventListener('change', e => {
        const f = e.target.id === 'lpFile' && e.target.files[0];
        if (f) localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ [window.__vpFileKey8857(f)]: 8 }));
      }, { capture: true });
    });
    const v = p.locator('#lpVideo');
    const snapshot = () => v.evaluate(el => ({ t:+el.currentTime.toFixed(2), duration:String(el.duration), pending:el.dataset.pendingRestore8812||null, paused:el.paused }));
    const hold = async (name, buffer) => {
      await p.evaluate(() => { window.releaseLenProbe8843 = false; window.lenProbe8843 = null; });
      await pick([{ name, mimeType:'video/webm', buffer }]);
      await p.waitForFunction(() => typeof window.lenProbe8843 === 'function');
    };
    const release = async () => {
      await p.evaluate(() => { window.releaseLenProbe8843 = true; window.lenProbe8843(); });
      await p.waitForFunction(() => { const el=document.getElementById('lpVideo'); return (Number.isFinite(el.duration)||Number(el.dataset.lenKnown8812)>0)&&!el.seeking; });
      await p.waitForTimeout(400);
    };
    const press = async (id, note) => {
      const button = p.locator(id);
      await button.evaluate(el => { for (let x=el.parentElement;x;x=x.parentElement) if (x.tagName==='DETAILS') x.open=true; });
      await button.click();
      return waitForNote(p, note);
    };

    // 1. a 35 s file, a saved place of 0:08 waiting for the length: Forward 30 lands where the tree
    //    before 8842 landed it, says the distance it moved, and the waiting resume does not take it back.
    await hold('Forward-before-the-length.webm', long);
    const before = await snapshot();
    assert.deepEqual(before, { t:0, duration:'Infinity', pending:'auto:8', paused:true },
      'the file opens with its length unknown and the saved place of 0:08 waiting for it');
    const note = await press('#lpFwd30Btn', /^Forward 30 seconds$/);
    const pressed = await snapshot();
    assert.ok(Math.abs(pressed.t-30)<0.5, 'Forward 30 moves the playhead before the length is known ('+pressed.t+')');
    assert.equal(note, 'Forward 30 seconds', 'and the chip says the distance it moved: "'+note+'"');
    assert.equal(pressed.pending, null, 'and the waiting resume is cancelled by the press ('+pressed.pending+')');
    await release();
    const settled = await snapshot();
    assert.ok(settled.t>25, 'the place the person chose survives the length arriving ('+settled.t+')');
    assert.ok(Math.abs(settled.t-8)>1, 'the automatic resume did not take the playhead back to 0:08 ('+settled.t+')');

    // 2. a 12 s file asked for 30 s with no length yet: the seek still cannot land past the end.
    await hold('Forward-past-the-end.webm', short);
    const shortBefore = await snapshot();
    assert.equal(shortBefore.duration, 'Infinity', 'the second file also opens with no length ('+shortBefore.duration+')');
    await press('#lpFwd30Btn', /^Forward 30 seconds$/);
    await release();
    const clamped = await snapshot();
    assert.ok(Number(clamped.duration)>0, 'the length resolved from the seek ('+clamped.duration+')');
    assert.ok(Math.abs(clamped.t-Number(clamped.duration))<1, 'Forward 30 on a 12 s file lands at the end, not past it ('+clamped.t+' of '+clamped.duration+')');
    assert.ok(clamped.t<13, 'and nowhere near the 30 s it was asked for ('+clamped.t+')');

    assert.deepEqual(errors, []);
    console.log('PASS Forward 30 moves the playhead before the length is known, says the distance it moved, the waiting automatic resume does not take the place back, and a seek past the end still stops at the end');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
