// With the local video itself focused (after a click on it), Chrome's built-in media controls handle the arrow keys
// first, then the app handled the same key again: Right/Left moved the seek step plus 1% of the file, Up/Down moved the volume by
// the browser step on top of the app step, and Up after Mute landed on 5-10% instead of the level before muting.
// The app now undoes the built-in change so exactly one step applies.
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  await p.locator("#lpFile").setInputFiles({ name: "a.wav", mimeType: "audio/wav", buffer: wav(120) });
  await p.waitForFunction(() => { const v = document.getElementById("lpVideo"); return v && v.duration > 100; });
  const st = () => p.evaluate(() => { const v = document.getElementById("lpVideo"); return { paused: v.paused, t: v.currentTime, vol: Math.round(v.volume * 100) / 100, muted: v.muted }; });
  await p.evaluate(() => { const v = document.getElementById("lpVideo"); v.pause(); v.currentTime = 50; v.volume = 0.5; v.focus(); });
  await p.waitForTimeout(400);
  await p.keyboard.press("ArrowRight"); let s = await st(); assert.strictEqual(s.t, 60, "Right once = one 10 s step, got " + s.t);
  await p.keyboard.press("ArrowLeft"); s = await st(); assert.strictEqual(s.t, 50, "Left once = one 10 s step, got " + s.t);
  await p.keyboard.press("ArrowUp"); s = await st(); assert.strictEqual(s.vol, 0.55, "Up once = one 5% step, got " + s.vol);
  await p.keyboard.press("ArrowDown"); s = await st(); assert.strictEqual(s.vol, 0.5, "Down once = one 5% step, got " + s.vol);
  await p.keyboard.press("m"); await p.keyboard.press("ArrowUp"); s = await st();
  assert.strictEqual(s.muted, false); assert.strictEqual(s.vol, 0.55, "Up after Mute keeps the earlier level plus one step, got " + s.vol);
  console.log("ok round3310");
});
