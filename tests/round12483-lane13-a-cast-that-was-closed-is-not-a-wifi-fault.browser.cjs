// Run with: node tests/round12483-lane13-a-cast-that-was-closed-is-not-a-wifi-fault.browser.cjs
//
// Round 12483 (lane 13): the Cast chip answers a refusal with the cause the browser gave it.
//
// Every refusal used to be answered with "No cast device took the video. Is the TV on the same wifi?" - including the
// browser's NotAllowedError "the prompt was dismissed", which means the person closed the device picker. Someone who
// simply changed their mind was told to go and check their router. The two causes are different: NotFoundError is
// nothing on the network, NotAllowedError is nobody asking.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const api = await p.evaluate(() => {
    const v = document.getElementById('lpVideo'), b = document.getElementById('lpCastBtn');
    return { hasRemote: !!(v && v.remote && typeof v.remote.prompt === 'function'), hidden: b ? b.hidden : null };
  });
  assert.equal(api.hasRemote, true, 'premise: this browser offers remote playback, so the chip is the app own');
  assert.equal(api.hidden, false, 'premise: and the chip is shown');

  await p.evaluate(() => { window.__said = []; window.toastFail9064 = (m) => { window.__said.push(String(m)); }; });
  const press = async (name) => p.evaluate(async (n) => {
    window.__said = [];
    const v = document.getElementById('lpVideo');
    v.remote.prompt = () => Promise.reject(Object.assign(new Error('stub ' + n), { name: n }));
    document.getElementById('lpCastBtn').click();
    await new Promise((r) => setTimeout(r, 400));
    return window.__said.slice();
  }, name);

  const noFile = await p.evaluate(async () => {
    window.__said = [];
    document.getElementById('lpCastBtn').click();
    await new Promise((r) => setTimeout(r, 300));
    return window.__said.slice();
  });
  assert.deepEqual(noFile, ['Pick a file first, then cast it.'], 'with no file the chip asks for one: ' + JSON.stringify(noFile));

  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });

  const notFound = await press('NotFoundError');
  assert.equal(notFound.length, 1, 'the NotFound refusal is answered once: ' + JSON.stringify(notFound));
  assert.match(notFound[0], /Is the TV on the same wifi\?/, 'and it is the wifi line: ' + notFound[0]);

  const dismissed = await press('NotAllowedError');
  assert.equal(dismissed.length, 1, 'the dismissed prompt is answered once: ' + JSON.stringify(dismissed));
  assert.doesNotMatch(dismissed[0], /wifi/i, 'a closed picker is not a wifi fault: ' + dismissed[0]);
  assert.match(dismissed[0], /Cast closed/i, 'and the chip says the cast was closed: ' + dismissed[0]);

  assert.deepEqual(errors, []);
  console.log('PASS a cast the person closed says so, and a cast with no device still names the wifi.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
