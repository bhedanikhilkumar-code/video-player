// Round 8202: the Reset chip announced a shift of nothing.
//
// apply() describes every change to the timing as "Subtitles shifted by +1.0 s.", and the reset
// goes through it, so pressing Reset (or F8) left the row reading "Subtitles shifted by 0.0 s." -
// a shift of zero, on the one press whose whole job is to remove the shift. It says "Subtitle
// timing back to zero." now, on both paths (the <track> row and a local file's own subtitle row).
// Mutation check: drop the sentence the reset sets after apply() and this pin goes red.
const assert = require('node:assert/strict');
const path = require('path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const fx = require('./round799-sqrt-fixture.cjs')();
  const LM = 1797000000000;
  const pick = async () => {
    await p.evaluate(async ({ name, mimeType, b64, lm }) => {
      const bin = atob(b64); const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const f = new File([arr], name, { type: mimeType, lastModified: lm });
      const dt = new DataTransfer(); dt.items.add(f);
      const input = document.getElementById('lpFile'); input.files = dt.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, { name: fx.name, mimeType: fx.mimeType, b64: fx.buffer.toString('base64'), lm: LM });
    await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  };
  const row = () => p.evaluate(() => ({
    val: document.getElementById('lpSubSyncVal').textContent,
    msg: document.getElementById('lpSubSyncMsg').textContent,
  }));

  await boot(); await pick();
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(800);
  await p.keyboard.press('F7'); await p.waitForTimeout(300);
  assert.match((await row()).msg, /shifted by \+0\.5 s/, 'the nudge still says what it did');
  await p.evaluate(() => document.getElementById('lpSubSyncReset').click());
  await p.waitForTimeout(500);
  const track = await row();
  assert.equal(track.val, '0.0 s', 'the readout is back to zero');
  assert.ok(!/shifted by 0\.0 s/.test(track.msg), 'the reset does not announce a shift of nothing: ' + JSON.stringify(track.msg));
  assert.match(track.msg, /Subtitle timing back to zero\./, 'it says the timing is back to zero: ' + JSON.stringify(track.msg));

  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);
  await p.keyboard.press('F7'); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('lpSubSyncReset').click());
  await p.waitForTimeout(500);
  const own = await row();
  assert.equal(own.val, '0.0 s', 'the own-subtitle readout is back to zero');
  assert.ok(!/shifted by 0\.0 s/.test(own.msg), 'and the own path does not announce a shift of nothing: ' + JSON.stringify(own.msg));
  assert.match(own.msg, /Subtitle timing back to zero\./, 'and it says the timing is back to zero: ' + JSON.stringify(own.msg));

  // The English sentence is also what T() falls back to when a row is missing, so an English-only
  // assertion cannot tell a wired row from a missing one. Gujarati can: switch the page and the
  // sentence has to come back in Gujarati.
  for (let i = 0; i < 2; i++) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 8000 });
    await p.waitForTimeout(700);
  }
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'gu', 'the page is in Gujarati');
  await p.keyboard.press('F7'); await p.waitForTimeout(300);
  await p.evaluate(() => document.getElementById('lpSubSyncReset').click());
  await p.waitForTimeout(500);
  const gu = await row();
  assert.equal(gu.msg.trim(), 'સબટાઇટલ ટાઇમિંગ પાછું શૂન્ય.', 'the sentence is the Gujarati row, not the English fallback: ' + JSON.stringify(gu.msg));

  assert.deepEqual(errors, []);
  console.log('PASS the reset says the timing is back to zero on both paths, in Gujarati too');
}).catch((e) => { console.error(e); process.exitCode = 1; });
