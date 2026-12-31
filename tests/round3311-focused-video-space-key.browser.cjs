// With the local video itself focused (after a click on it), Space toggled playback twice: once by Chrome's built-in
// controls and once by the app, so it did nothing. Space on the focused video now toggles exactly once.
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  await p.locator("#lpFile").setInputFiles({ name: "a.wav", mimeType: "audio/wav", buffer: wav(120) });
  await p.waitForFunction(() => { const v = document.getElementById("lpVideo"); return v && v.duration > 100; });
  await p.evaluate(() => { const v = document.getElementById("lpVideo"); v.pause(); v.focus(); });
  const paused = () => p.evaluate(() => document.getElementById("lpVideo").paused);
  await p.keyboard.press(" "); await p.waitForTimeout(400);
  assert.strictEqual(await paused(), false, "Space on a paused focused video plays it");
  await p.keyboard.press(" "); await p.waitForTimeout(400);
  assert.strictEqual(await paused(), true, "Space on a playing focused video pauses it");
  console.log("ok round3311");
});
