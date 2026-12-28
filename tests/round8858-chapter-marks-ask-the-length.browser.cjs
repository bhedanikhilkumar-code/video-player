// Round 8858: the chapter marks on the seek bar, the "now in chapter" outline, the chapter loop chip and the even
// split ask the player how long the file is - so on a file whose length only the app knows they work instead of
// behaving as if the file were empty.
//
// Measured on main before this, on an eleven-minute headerless webm whose length the app learned offscreen (the
// element's own duration stayed Infinity): a chapter added at the start left the seek bar with no .ch-tick at all,
// the row for the part playing now was never outlined, the chapter's loop chip did nothing and said nothing, and
// "Every 5 min" answered "The file is shorter than one chapter." on an eleven-minute file. The same four steps on a
// normal 35 s file all work, which is what makes the headerless run mean something - the file is the only difference.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8858-chapter-marks-ask-the-length.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, bytes, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8858t-'));
  try {
    const snap = () => p.evaluate(() => {
      const v = document.getElementById('lpVideo'), bar = document.getElementById('lpSeekBar');
      const ticks = Array.from(bar.querySelectorAll('.ch-tick')).map((x) => parseFloat(x.style.left));
      const rows = Array.from(document.querySelectorAll('#lpChList li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim());
      const now = Array.from(document.querySelectorAll('#lpChList .ch-go')).filter((b) => b.classList.contains('ch-now411')).map((b) => b.getAttribute('aria-current'));
      const add = document.getElementById('lpChAdd'), msg = document.getElementById('lpSessionMsg');
      return { t: +v.currentTime.toFixed(2), dur: String(v.duration), known: v.dataset.lenKnown8812 || null,
        ticks, rows, now, loops: document.querySelectorAll('#lpChList .ch-mini.active').length,
        addDisabled: add ? add.disabled : null, msg: msg ? (msg.textContent || '').trim() : '' };
    });
    const addHere = async () => { await p.evaluate(() => document.getElementById('lpChAdd').click()); await p.waitForTimeout(350); };
    const learn = async () => p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });

    // Control: a normal 35 s file. The same steps work here before this round, so a headerless failure is the file.
    await pick([{ name: 'Normal.mp4', mimeType: 'video/mp4', buffer: bytes }]);
    await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 10; });
    await p.waitForTimeout(300);
    await addHere();
    const ctl = await snap();
    console.log('control      ' + JSON.stringify(ctl));

    // A: an eleven-minute headerless webm whose length only the app knows.
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=8','-t','660','-c:v','libvpx','-b:v','120k','-f','webm','-live','1',hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__rel8858 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8858 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Chap.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbe8858 === 'function');
    const before = await snap();
    await addHere();                              // a chapter at the start, before the app knows the length
    const early = await snap();
    await learn();                                // the bar press is what teaches the app the length
    await p.waitForFunction(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812) > 600);
    await p.waitForTimeout(400);
    const learned = await snap();
    await addHere();                              // a second chapter where the drag left the playhead
    const two = await snap();
    const want = two.t / Number(two.known) * 100;
    await p.evaluate(() => {
      const rows = document.querySelectorAll('#lpChList li');
      rows[rows.length - 1].querySelectorAll('.ch-mini')[0].click();   // the chapter loop chip on the last row
    });
    await p.waitForTimeout(400);
    const looped = await snap();
    await p.evaluate(() => { document.querySelectorAll('#lpChAutoRow278 button')[0].click(); });   // Every 5 min
    await p.waitForTimeout(500);
    const split = await snap();
    console.log('headerless   ' + JSON.stringify(before));
    console.log('before known ' + JSON.stringify(early));
    console.log('learned      ' + JSON.stringify(learned));
    console.log('two chapters ' + JSON.stringify(two) + ' (want ' + want.toFixed(1) + '%)');
    console.log('loop chip    ' + JSON.stringify(looped));
    console.log('every 5 min  ' + JSON.stringify(split));
    console.log('pageerrors   ' + JSON.stringify(errors));

    assert.ok(ctl.ticks.length === 1, 'the control file draws one chapter tick (' + JSON.stringify(ctl.ticks) + ')');
    assert.ok(Math.abs(ctl.ticks[0] - 28.6) < 3, 'the control tick sits at ten of thirty-five seconds (' + ctl.ticks[0] + '%)');
    assert.deepEqual(ctl.now, ['true'], 'the control outlines the chapter playing now (' + JSON.stringify(ctl.now) + ')');

    assert.equal(before.dur, 'Infinity', 'the element reports no length for this file (' + before.dur + ')');
    assert.equal(early.ticks.length, 0, 'nothing is drawn before the app knows the length (' + JSON.stringify(early.ticks) + ')');
    assert.ok(learned.ticks.length === 1, 'the chapter mark appears when the app learns the length (' + JSON.stringify(learned.ticks) + ', known ' + learned.known + ')');
    assert.deepEqual(learned.now, ['true'], 'and the chapter playing now is outlined (' + JSON.stringify(learned.now) + ')');
    assert.equal(two.ticks.length, 2, 'the second chapter adds a second mark (' + JSON.stringify(two.ticks) + ')');
    assert.ok(Math.abs(two.ticks[1] - want) < 2, 'the mark sits where the chapter is (' + two.ticks[1] + '% against ' + want.toFixed(1) + '%)');
    assert.deepEqual(two.now, ['true'], 'the chapter holding the playhead is the outlined one (' + JSON.stringify(two.now) + ')');
    assert.equal(looped.loops, 1, 'the chapter loop chip loops the chapter (' + looped.loops + ' chips active, line "' + looped.msg + '")');
    assert.equal(split.rows.length, 3, 'an eleven-minute file splits into three parts (' + JSON.stringify(split.rows) + ', line "' + split.msg + '")');
    assert.match(split.rows[0] || '', /Part 1/, 'the parts are named in order (' + split.rows[0] + ')');
    assert.equal(split.ticks.length, 3, 'and each part gets a mark on the bar (' + JSON.stringify(split.ticks) + ')');

    assert.deepEqual(errors, []);
    console.log('PASS the chapter marks, the now-in-chapter outline, the loop chip and the even split work on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
