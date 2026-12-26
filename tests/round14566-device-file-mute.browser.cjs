// Round 14566 (w15): the Mute chip reaches a device file. muteBtn's handler sends mute/unMute to the YouTube iframe and nothing
// else, so with a file from the device the chip changed nothing - measured: volume 1, muted false before and after a click, and
// the label still said "Mute". The keyboard m already muted a local video, so the chip asks the same element now.
const assert = require('node:assert');
require('./local-fixture.cjs')();  // round 14633: the /tmp fixture this guard names, written if missing
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';
harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  const out = await p.evaluate(async () => {
    const v = window.lpVideo, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const btn = document.getElementById('muteBtn');
    const before = { muted: v.muted, label: btn.textContent.trim() };
    btn.click(); await wait(250);
    const on = { muted: v.muted, label: btn.textContent.trim(), pressed: btn.getAttribute('aria-pressed') };
    btn.click(); await wait(250);
    const off = { muted: v.muted, label: btn.textContent.trim() };
    return { before, on, off };
  });
  assert.strictEqual(out.before.muted, false, 'the file starts unmuted');
  assert.strictEqual(out.on.muted, true, 'the Mute chip did not mute the device file (label "' + out.on.label + '")');
  assert.ok(/Unmute/i.test(out.on.label), 'the chip still says "' + out.on.label + '" after muting');
  assert.strictEqual(out.off.muted, false, 'the second click did not unmute');
  assert.ok(/Mute/i.test(out.off.label), 'the chip still says "' + out.off.label + '" after unmuting');
  console.log('PASS round14566: the Mute chip muted a device file (' + out.on.label + ') and unmuted it again (' + out.off.label + ')');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
