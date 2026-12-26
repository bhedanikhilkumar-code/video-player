// Round 9718 (w2): the Skip silence setting, both halves. It persists across a reload, and it does what its hint
// says - quiet stretches of 1.5 seconds or more in a local file are skipped on their own.
//
// The fixture matters: tests/round9718-silent-middle.mp4 is 8 seconds of black video with a 440 Hz tone, silent
// (-91 dB) from 2 s to 6 s. The two files named "...-silence" that were already in tests/ carry no silence at all
// under silencedetect, so a run against them proves nothing either way - that is what my first attempt used, and it
// read as "the setting does nothing" when the setting was fine.
//
// Measured: play from the start for four seconds and read the playhead. With the setting off it is still inside the
// silent stretch (about 4 s); with it on, the playhead has already passed the silence (over 5 s).
//
// Seen failing, both halves. With the click that turns the setting on removed, the run stops at "the setting is
// stored when it is switched on". The effect assertion has its own failing reading from the first attempt: against
// the non-silent fixture the same measurement gave 3.93 s with the setting on, which fails "the playhead has passed
// the silent stretch" - so the assertion is not one that only ever passes.
const path = require('node:path'); // Round 9453: fixture paths are built from this directory
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const FIXTURE = path.resolve(__dirname, 'round9718-silent-middle.mp4');

  const openAndPlay = async () => {
    await p.evaluate(() => {
      const t = document.getElementById('trTarget261');
      if (t) { t.value = 'local'; t.dispatchEvent(new Event('change')); }
    });
    await p.locator('#lpFile').setInputFiles(FIXTURE);
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && v.currentSrc && v.readyState >= 1;
    }, null, { timeout: 20000 });
    await p.waitForTimeout(500);
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      v.muted = false;
      v.volume = 1;
      v.currentTime = 0;
      v.play();
    });
    await p.waitForTimeout(4000);
    const t = await p.evaluate(() => document.getElementById('lpVideo').currentTime);
    await p.evaluate(() => document.getElementById('lpVideo').pause());
    return t;
  };

  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.sil275 = false;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const off = await openAndPlay();
  assert.ok(off > 2.5 && off < 5.2, 'with skip silence off the playhead is still inside the silence (got ' + off.toFixed(2) + ')');

  await p.evaluate(() => document.getElementById('lpSilBtn').click());
  await p.waitForTimeout(300);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').sil275);
  assert.equal(stored, true, 'the setting is stored when it is switched on');

  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  const label = await p.evaluate(() => document.getElementById('lpSilBtn').textContent.trim());
  assert.match(label, /on/i, 'the chip still says on after a reload');

  const on = await openAndPlay();
  assert.ok(on > 5.2, 'with skip silence on the playhead has passed the silent stretch (got ' + on.toFixed(2) + ')');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
