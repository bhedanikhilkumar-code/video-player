// The local playback recovery card named a position that is not a place in the file playing. Its past-the-end rule
// (round 8619) asked the element how long the file is, so on a recording whose header never arrives - the element
// answers Infinity - the rule never fired, and the card named "Last good position: 0:10" beside the three second file
// a host had just served at the same address. Measured with the element pinned to the Infinity such a file reports.
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { execFileSync } = require('node:child_process');

require('./round445-harness.cjs')(async ({ p, boot, c, origin, errors }) => {
  const dir = mkdtempSync(join(tmpdir(), 'vprec8898-'));
  try {
    const mk = (secs, out) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=2',
      '-f', 'lavfi', '-i', 'sine=frequency=440',
      '-t', String(secs), '-c:v', 'libvpx', '-b:v', '120k', '-c:a', 'libopus', '-b:a', '24k',
      '-f', 'webm', '-live', '1', out]);
    const longFile = join(dir, 'Long.webm'), shortFile = join(dir, 'Short.webm');
    mk(12, longFile); mk(3, shortFile);
    const longBytes = readFileSync(longFile), shortBytes = readFileSync(shortFile);
    // One address, two bodies: the host serves twelve seconds, then three - the state round 8619 was written for.
    // The phase is set by the test, not counted per request: the app's own length probe asks the address a second
    // time, so a request counter would hand the probe the next file's bytes.
    const url = origin + '/hdr-live-8898.webm';
    let phase = 1, gets = 0;
    await c.route('**/hdr-live-8898.webm', r => { gets++; return r.fulfill({ status: 200, contentType: 'video/webm', headers: { 'Cache-Control': 'no-store' }, body: phase === 1 ? longBytes : shortBytes }); });
    const until = async (fn, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await fn()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };

    await boot();
    // A file whose header never arrives has its length measured by the player's own probe; its pending mark is kept
    // alive here, and the seek bar is pressed - the route the app learns that length by.
    await p.evaluate(() => {
      window.__lenCaptures8898 = 0;
      const real = window.setTimeout;
      window.setTimeout = function (fn, ms) {
        if (ms === 300 && String(fn).includes('delete v.dataset.lenPending8808')) { window.__lenCaptures8898++; window.__lenProbe8898 = fn; return 0; }
        return real.apply(this, arguments);
      };
    });
    const pressSeekBar = () => p.evaluate(() => {
      const b = document.getElementById('lpSeekBar'), r = b.getBoundingClientRect();
      const x = r.x + r.width * 0.3, y = r.y + r.height / 2;
      const ev = (t) => b.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, pointerType: 'mouse', isPrimary: true }));
      ev('pointerdown'); ev('pointermove'); ev('pointerup');
    });
    const knownNow = () => p.evaluate(() => Number(document.getElementById('lpVideo').dataset.lenKnown8812));
    const learn = async (captures) => {
      await p.waitForFunction(n => window.__lenCaptures8898 >= n, captures, { timeout: 15000 });
      await pressSeekBar();
      await p.waitForFunction(() => { const n = Number(document.getElementById('lpVideo').dataset.lenKnown8812); return isFinite(n) && n > 0; }, null, { timeout: 15000 });
      return knownNow();
    };
    // The second load may be measured by the app's own probe before the bar is pressed.
    const learnShort = async () => {
      const already = await until(async () => { const n = await knownNow(); return n > 0 && n < 6; }, 5000);
      if (!already) { await p.waitForFunction(() => window.__lenCaptures8898 >= 2, null, { timeout: 15000 }); await pressSeekBar(); }
      await p.waitForFunction(() => { const n = Number(document.getElementById('lpVideo').dataset.lenKnown8812); return n > 0 && n < 6; }, null, { timeout: 15000 });
      return knownNow();
    };
    const openLink = async () => { await p.fill('#lpLinkIn303', url); await p.click('#lpLinkGo303'); };

    await openLink();
    const knownLong = await learn(1);
    assert.ok(knownLong > 5, 'the app measures the twelve second file (' + knownLong + ')');
    // The element is pinned to the Infinity a headerless recording reports, so only the app's own reader knows the length.
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); Object.defineProperty(v, 'duration', { configurable: true, get: () => Infinity }); });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.playbackRate = 8; return v.play().catch(() => {}); });
    await p.waitForFunction(() => document.getElementById('lpVideo').currentTime > 10, null, { timeout: 30000 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); document.getElementById('localRecovery346').open = true; });
    await p.waitForTimeout(200);
    const before = (await p.textContent('#recoveryPosition346')).trim();
    const beforeSec = (m => m ? Number(m[1]) * 60 + Number(m[2]) : 0)(/Last good position: (\d+):(\d\d)/.exec(before));
    assert.ok(beforeSec > 3.5, 'the card names the position this link was played to (' + JSON.stringify(before) + ')');

    // The same address, now three seconds long. The card is repainted through its own hook so the assertion reads the
    // line from the length the app has learned rather than from whichever event last happened to paint it.
    phase = 2;
    const getsBefore = gets;
    await openLink();
    assert.ok(await until(() => gets > getsBefore, 15000), 'the address was asked for again');
    const knownShort = await learnShort();
    await p.waitForTimeout(400);
    await p.evaluate(() => { if (window.__vpRecoveryPaint8622) window.__vpRecoveryPaint8622(); });
    const after = (await p.textContent('#recoveryPosition346')).trim();
    const state = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return { len: Number(v.dataset.lenKnown8812), dur: String(v.duration) }; });
    const afterSec = (m => m ? Number(m[1]) * 60 + Number(m[2]) : 0)(/Last good position: (\d+):(\d\d)/.exec(after));
    console.log('recovery position: long ' + knownLong + ' s played to ' + beforeSec + ' s (' + JSON.stringify(before) + '), then the address served ' + knownShort + ' s and the card reads ' + JSON.stringify(after) + ' ' + JSON.stringify(state));
    assert.equal(state.dur, 'Infinity', 'the element still reports no length');
    assert.ok(state.len > 2 && state.len < 6, 'the app knows the file at this address is now about three seconds (' + state.len + ')');
    assert.ok(afterSec <= state.len + 0.5, 'the card names a position inside the three second file, not one past its end (' + JSON.stringify(after) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the recovery card names no position past the end of a file whose length only the app knows');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
