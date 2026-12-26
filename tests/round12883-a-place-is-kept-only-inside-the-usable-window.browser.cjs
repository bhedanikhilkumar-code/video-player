// Run with: node tests/round12883-a-place-is-kept-only-inside-the-usable-window.browser.cjs
//
// Round 12883 (lane 11). A pin, not a repair: it cannot be red-first, because it locks behaviour that is already right.
// The local player remembers a place in a device file. The rule behind it (__vpPosUsable8215) keeps a place only when it
// is more than 5 seconds in and at least 10 seconds before the end, and no guard measured that rule before this one -
// every local-file test in the suite uses a 12-second fixture, where no time can satisfy both halves, so the store was
// always empty for a reason the test could not see. This one generates a 60-second file, so the two edges can be
// measured: 4 and 51 are outside the window, 6 and 49 are inside it, and the app must refuse the first two and keep the
// last two. It asserts the store and the playhead, not the card's words, which belong to the rounds that own that copy.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
function fixture60() {
  const rate = 12000, secs = 60, frames = rate * secs, b = Buffer.alloc(44 + frames * 4);
  b.write('RIFF'); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 4, 28);
  b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) { const t = i / rate, tone = Math.round(4000 * Math.sin(2 * Math.PI * 220 * t)); b.writeInt16LE(tone, 44 + i * 4); b.writeInt16LE(tone, 46 + i * 4); }
  const f = path.join(os.tmpdir(), 'round12883-60.wav'); fs.writeFileSync(f, b); return f;
}
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const file = fixture60(); // written once: the file's key carries its size and modified time
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  const open = async () => {
    await p.locator('#lpFile').setInputFiles(file);
    await p.waitForFunction(() => Number.isFinite(document.querySelector('#lpVideo').duration), null, { timeout: 20000 });
    await p.waitForTimeout(1200);
  };
  const at = () => p.evaluate(() => Math.round(document.getElementById('lpVideo').currentTime * 10) / 10);
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'));
  const place = async (t) => {
    await p.evaluate(() => localStorage.removeItem('vp-lp-pos.v1'));
    await open();
    await p.evaluate((t) => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = t; }, t);
    await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('lpClose').click());
    await p.waitForTimeout(600);
    const box = await stored();
    const saved = Object.keys(box).map((k) => box[k].t);
    await open();
    await p.waitForTimeout(900);
    const landed = await at();
    return { saved, landed };
  };

  await open();
  assert.equal(await p.evaluate(() => Math.round(document.getElementById('lpVideo').duration)), 60, 'the fixture is a minute long');

  const inside = await place(20);
  assert.deepEqual(inside.saved, [20], 'a place 20 seconds in is stored: ' + JSON.stringify(inside.saved));
  assert.ok(Math.abs(inside.landed - 20) < 1, 'and the file comes back to it: ' + inside.landed);

  const early = await place(4);
  assert.deepEqual(early.saved, [], 'a place 4 seconds in is not stored - it is not a place yet: ' + JSON.stringify(early.saved));
  assert.ok(early.landed < 1, 'so the file starts at the beginning: ' + early.landed);

  const justIn = await place(6);
  assert.deepEqual(justIn.saved, [6], 'a place 6 seconds in is stored: ' + JSON.stringify(justIn.saved));
  assert.ok(Math.abs(justIn.landed - 6) < 1, 'and the file comes back to it: ' + justIn.landed);

  const lateIn = await place(49);
  assert.deepEqual(lateIn.saved, [49], 'a place 49 seconds in is stored, 11 before the end: ' + JSON.stringify(lateIn.saved));
  assert.ok(Math.abs(lateIn.landed - 49) < 1, 'and the file comes back to it: ' + lateIn.landed);

  const tooLate = await place(51);
  assert.deepEqual(tooLate.saved, [], 'a place 51 seconds in is not stored - the end is too close: ' + JSON.stringify(tooLate.saved));
  assert.ok(tooLate.landed < 1, 'so the file starts at the beginning: ' + tooLate.landed);

  const again = await place(20);
  assert.deepEqual(again.saved, [20], 'the same place is stored again after a second close: ' + JSON.stringify(again.saved));
  assert.ok(Math.abs(again.landed - 20) < 1, 'and the file comes back to it again: ' + again.landed);

  assert.deepEqual(errors, []);
  console.log('round12883: a place is kept only inside the usable window (4 and 51 refused, 6 and 49 kept)');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
