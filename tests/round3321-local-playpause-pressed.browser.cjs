// The local card's "Play or pause" button kept the same accessible name and no pressed state, so a screen reader user
// could not tell whether the file was playing. It is a toggle with a neutral name, so aria-pressed now follows playback
// (true while playing, false when paused, ended or when a new file is loaded), like the mute and repeat buttons beside it.
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  const pressed = () => p.evaluate(() => document.getElementById("lpPlayPauseBtn").getAttribute("aria-pressed"));
  await p.locator("#lpFile").setInputFiles({ name: "a.wav", mimeType: "audio/wav", buffer: wav(3) });
  await p.waitForFunction(() => document.getElementById("lpVideo").duration > 2);
  assert.strictEqual(await pressed(), "false", "paused after load, got " + await pressed());
  await p.evaluate(() => document.getElementById("lpVideo").play());
  await p.waitForFunction(() => !document.getElementById("lpVideo").paused);
  assert.strictEqual(await pressed(), "true", "playing, got " + await pressed());
  await p.evaluate(() => document.getElementById("lpVideo").pause());
  await p.waitForFunction(() => document.getElementById("lpVideo").paused);
  assert.strictEqual(await pressed(), "false", "after pause, got " + await pressed());
  await p.evaluate(() => { const v = document.getElementById("lpVideo"); v.currentTime = v.duration - 0.3; v.play(); });
  await p.waitForFunction(() => document.getElementById("lpVideo").ended, null, { timeout: 8000 });
  assert.strictEqual(await pressed(), "false", "after the file ended, got " + await pressed());
  console.log("ok round3321");
});
