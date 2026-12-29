// The single-switch card's Back and Forward seconds on a recording whose header never arrives. Its availability test
// and its jump both asked the element for the length, so on such a file the two actions read as unavailable and the
// scan skipped them, although the app already knew the length. Measured with the element pinned to the Infinity such
// a file reports at load.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, pick, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vpswitch-'));
  try {
    await boot();
    const hf = join(dir, 'Headerless.webm');
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2', '-t', '660', '-c:v', 'libvpx', '-b:v', '120k', '-f', 'webm', '-live', '1', hf]);
    await p.evaluate(() => {
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms, ...args) {
        if (!window.__relSwitch && ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.lenProbeSwitch = fn; return 0; }
        return real.call(this, fn, ms, ...args);
      };
    });
    await pick([{ name: 'Headerless.webm', mimeType: 'video/webm', buffer: readFileSync(hf) }]);
    await p.waitForFunction(() => typeof window.lenProbeSwitch === 'function');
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
      v.pause(); v.currentTime = 100;
    });
    await p.evaluate(() => { const c = document.getElementById('switchCard431'); if (c) c.open = true; });
    await p.waitForFunction(() => document.querySelectorAll('#switchCard431 .switch-cell431').length === 9);
    const cells = await p.evaluate(() => Array.from(document.querySelectorAll('#switchCard431 .switch-cell431')).map((c) => ({ text: (c.textContent || '').trim(), disabled: c.getAttribute('aria-disabled') })));
    console.log('switch cells on a file with no element length (app knows ' + known + '): ' + JSON.stringify(cells.slice(0, 3)));

    await p.selectOption('#switchRate431', '1000');
    await p.locator('#switchStart431').click();
    const reached = await p.waitForFunction(() => {
      const cells = Array.from(document.querySelectorAll('#switchCard431 .switch-cell431'));
      const at = cells.findIndex((c) => c.getAttribute('data-current') === 'true');
      return at === 1 || at === 2 ? at : false;
    }, null, { timeout: 20000 }).then((h) => h.jsonValue()).catch(() => -1);
    let moved = null;
    if (reached >= 0) {
      const before = await p.evaluate(() => +document.getElementById('lpVideo').currentTime.toFixed(1));
      await p.locator('#switchChoose431').click();
      await p.waitForTimeout(600);
      const after = await p.evaluate(() => +document.getElementById('lpVideo').currentTime.toFixed(1));
      moved = { index: reached, before, after };
    }
    console.log('scan reached ' + JSON.stringify(moved));
    assert.equal(await p.evaluate(() => String(document.getElementById('lpVideo').duration)), 'Infinity', 'the element reports no length');
    assert.equal(cells[1].disabled, 'false', 'Back seconds is offered (' + JSON.stringify(cells[1]) + ')');
    assert.equal(cells[2].disabled, 'false', 'Forward seconds is offered (' + JSON.stringify(cells[2]) + ')');
    assert.ok(moved, 'the scan reaches the Back or Forward action');
    const want = moved.index === 2 ? moved.before + 10 : moved.before - 10;
    assert.ok(Math.abs(moved.after - want) <= 1.5, 'choosing it moves the position by ten seconds (' + JSON.stringify(moved) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the single-switch Back and Forward seconds work on a file whose element reports no length');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
