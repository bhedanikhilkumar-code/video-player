// Round 14574 (w15): the volume slider never reached a device file. Its input handler saves the preference and sends setVolume to
// the YouTube iframe; with a file from the device there is no iframe, so the element stayed at volume 1 - measured: slider 40,
// 0 and 25 with the element's volume 1 every time, while the one-tap volume chips do reach it. The slider asks the element now.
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
    const el = document.getElementById('vol');
    const set = async (n) => { el.value = n; el.dispatchEvent(new Event('input', { bubbles: true })); await wait(250); return Math.round(v.volume * 100) / 100; };
    const r = { start: Math.round(v.volume * 100) / 100 };
    r.at40 = await set(40);
    r.at0 = await set(0);
    r.at25 = await set(25);
    r.at100 = await set(100);
    return r;
  });
  assert.strictEqual(out.start, 1, 'the file starts at full volume');
  assert.ok(Math.abs(out.at40 - 0.4) < 0.02, 'slider 40 left the file at ' + out.at40 + ' instead of 0.40');
  assert.ok(out.at0 < 0.01, 'slider 0 left the file at ' + out.at0 + ' instead of silence');
  assert.ok(Math.abs(out.at25 - 0.25) < 0.02, 'slider 25 left the file at ' + out.at25 + ' instead of 0.25');
  assert.ok(out.at100 > 0.99, 'slider 100 left the file at ' + out.at100 + ' instead of full');
  console.log('PASS round14574: the volume slider reached the device file - 40% -> ' + out.at40 + ', 0% -> ' + out.at0 + ', 25% -> ' + out.at25 + ', 100% -> ' + out.at100);
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
