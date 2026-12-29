// Round 8847: opening a file whose length is not in its header never paints the end of the file on the bar.
//
// Measured on main before this, on a plain 35 s headerless webm opened normally: the bar painted 100% and
// "0:34 / 0:34" with the playhead at 34.92 while the load probe ran, then the give-back put it at 0% and
// "0:00 / 0:34". The person saw the bar jump to the end and back for a frame. The probe learns the length on
// the offscreen element now, so the bar goes straight to 0:00 / 0:34 and the playhead never leaves 0.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8847-load-probe-never-paints-the-end.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8847-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    const fixture = readFileSync(file);
    await p.evaluate(() => {
      window.paints8847 = [];
      const read = () => {
        const bar = document.getElementById('lpSeekBar'), fill = document.getElementById('lpSeekFill'), v = document.getElementById('lpVideo');
        return { now: bar.getAttribute('aria-valuenow'), vtext: bar.getAttribute('aria-valuetext'), fill: fill ? fill.style.width : null,
          t: +v.currentTime.toFixed(2), dur: String(v.duration), probe: v.dataset.lenProbe8806 || null };
      };
      new MutationObserver(() => window.paints8847.push(read()))
        .observe(document.getElementById('lpSeekWrap'), { attributes: true, subtree: true, attributeFilter: ['style','aria-valuenow','aria-valuetext'] });
    });
    const v = p.locator('#lpVideo');
    await pick([{ name: 'LoadProbe.webm', mimeType: 'video/webm', buffer: fixture }]);
    // the probe settles on the element: "done" once the length is known
    await p.waitForFunction(() => document.getElementById('lpVideo').dataset.lenProbe8806 === 'done', null, { timeout: 8000 });
    await p.waitForTimeout(400);
    const paints = await p.evaluate(() => window.paints8847);
    const over = paints.filter(x => x.now !== null && Number(x.now) > 60);
    assert.equal(over.length, 0, 'the bar never paints a position the person did not choose (' +
      JSON.stringify(over.map(x => x.now + '% "' + x.vtext + '" at ' + x.t + 's while the probe was ' + x.probe)) + ')');
    const settled = await v.evaluate(el => ({ t: +el.currentTime.toFixed(2), dur: String(el.duration), known: el.dataset.lenKnown8812 || null, mark: el.dataset.lenProbe8806 || null,
      now: document.getElementById('lpSeekBar').getAttribute('aria-valuenow'), vtext: document.getElementById('lpSeekBar').getAttribute('aria-valuetext') }));
    assert.equal(settled.mark, 'done', 'the load probe still records itself on the element (' + settled.mark + ')');
    assert.ok(Math.abs(settled.t) < 0.6, 'and the playhead never left the start (' + settled.t + ')');
    assert.equal(settled.now, '0', 'the bar reports the start (' + settled.now + ')');
    assert.match(settled.vtext || '', /^0:00 \/ 0:3[0-9]$/, 'with the file\'s own length: "' + settled.vtext + '"');
    assert.deepEqual(errors, []);
    console.log('PASS a headerless file opens with the bar at 0:00 / its own length, and nothing ever paints the end of the file');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
