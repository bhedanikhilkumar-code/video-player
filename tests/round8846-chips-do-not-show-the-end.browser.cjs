// Round 8846: a jump chip pressed on a file whose length is not known yet never moves the playhead to the
// end first, and it does not claim the length is unknown while the probe is still working.
//
// Measured on the tree before this, on a 35 s headerless webm whose length arrives late: lpMidBtn painted
// the bar at 100% with "0:34 / 0:34" and the playhead at 34.92 before its own 50% and "0:17", and
// lpTenPctBtn did the same before 10% and "0:03". The press resolves the length on the offscreen probe
// now, so nothing a person sees moves to the end, and the sentence is kept for a probe that gave up.
//
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8846-chips-do-not-show-the-end.browser.cjs
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');
const { waitForNote } = require('./toast-reading.cjs');

require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vp8846-'));
  try {
    const file = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-t','35','-c:v','libvpx','-f','webm','-live','1',file]);
    const fixture = readFileSync(file);
    // The load-time probe is held at the moment it would clear its own mark, so the file stays in the state
    // this pin is about: a source, no length, and a chip that can be pressed.
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.releaseLenProbe8846 && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbe8846 = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
      window.paints8846 = [];
      const read = () => { const bar=document.getElementById('lpSeekBar'), v=document.getElementById('lpVideo');
        return { now: bar.getAttribute('aria-valuenow'), vtext: bar.getAttribute('aria-valuetext'), t:+v.currentTime.toFixed(2), line:(document.getElementById('lpSessionMsg').textContent||'').replace(/\s+/g,' ').trim() }; };
      new MutationObserver(() => window.paints8846.push(read()))
        .observe(document.getElementById('lpSeekWrap'), { attributes:true, subtree:true, attributeFilter:['style','aria-valuenow','aria-valuetext'] });
    });
    const v = p.locator('#lpVideo');
    const snap = () => v.evaluate(el => ({ t:+el.currentTime.toFixed(2), dur:String(el.duration), known:el.dataset.lenKnown8812||null }));
    const lenOf = (x) => (Number.isFinite(Number(x.dur)) && Number(x.dur) > 0) ? Number(x.dur) : Number(x.known);
    const press = async (id, note) => {
      const b = p.locator(id);
      await b.evaluate(el => { for (let x = el.parentElement; x; x = x.parentElement) if (x.tagName === 'DETAILS') x.open = true; });
      await b.click();
      return waitForNote(p, note);
    };
    const cases = [['#lpMidBtn', /^Jump to the middle$/, 0.5, 'middle'], ['#lpTenPctBtn', /^Jump to 10 percent$/, 0.1, 'ten percent']];
    let i = 0;
    for (const [id, note, frac, name] of cases) {
      i++;
      await p.evaluate(() => { window.releaseLenProbe8846 = false; window.lenProbe8846 = null; });
      await pick([{ name: 'Chip' + i + '.webm', mimeType:'video/webm', buffer: fixture }]);
      await p.waitForFunction(() => typeof window.lenProbe8846 === 'function');
      const before = await snap();
      assert.equal(before.dur, 'Infinity', 'the ' + name + ' case opens with no length (' + before.dur + ')');
      await p.evaluate(() => { window.paints8846 = []; });
      const said = await press(id, note);
      await p.waitForFunction(() => {
        const el = document.getElementById('lpVideo');
        const len = (Number.isFinite(el.duration) && el.duration > 0) ? el.duration : Number(el.dataset.lenKnown8812);
        return len > 0 && el.currentTime > 0.5;
      });
      await p.waitForTimeout(300);
      const paints = await p.evaluate(() => window.paints8846);
      const over = paints.filter(x => x.now !== null && Number(x.now) > 60);
      assert.equal(over.length, 0, 'the ' + name + ' chip never paints a position the person did not choose (' +
        JSON.stringify(over.map(x => x.now + '% "' + x.vtext + '" at ' + x.t + 's')) + ')');
      const settled = await snap();
      const len = lenOf(settled);
      assert.ok(len > 30, 'the length the bar reports is the file\'s own (' + settled.dur + ' element, ' + settled.known + ' known)');
      assert.ok(Math.abs(settled.t - len * frac) < 0.6, 'the ' + name + ' chip lands where it says (' + settled.t + ' of ' + len + ')');
      assert.equal(said, name === 'middle' ? 'Jump to the middle' : 'Jump to 10 percent', 'and says so: "' + said + '"');
      const claimed = paints.filter(x => /length is not known yet/.test(x.line));
      assert.equal(claimed.length, 0, 'and never claims the length is unknown while the probe is working (' + claimed.length + ' times)');
    }
    assert.deepEqual(errors, []);
    console.log('PASS a jump chip on a late-length file never shows the end and never claims the length is unknown while the probe is working');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
