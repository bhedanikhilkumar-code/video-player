// The local card's Mute button only updated its pressed state inside its own click handler, so every other way of muting
// left it claiming sound was on: "Mute and go to start", the M key, and loading a new file while muted (the browser keeps
// the element muted, so the next file played silently). It now follows the video's own mute state wherever that changes.
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  const st = () => p.evaluate(() => { const v = document.getElementById("lpVideo"); return { muted: v.muted, pressed: document.getElementById("lpMuteBtn").getAttribute("aria-pressed") }; });
  await p.locator("#lpFile").setInputFiles([{ name: "a.wav", mimeType: "audio/wav", buffer: wav(60) }]);
  await p.waitForFunction(() => document.getElementById("lpVideo").duration > 50);
  await p.waitForTimeout(300);
  assert.deepStrictEqual(await st(), { muted: false, pressed: "false" }, "sound on after loading");
  await p.evaluate(() => document.getElementById("lpMuteStartBtn").click());
  await p.waitForTimeout(250);
  assert.deepStrictEqual(await st(), { muted: true, pressed: "true" }, "Mute and go to start mutes the file and the button says so, got " + JSON.stringify(await st()));
  await p.evaluate(() => document.getElementById("lpVideo").focus());
  await p.keyboard.press("m"); await p.waitForTimeout(250);
  assert.deepStrictEqual(await st(), { muted: false, pressed: "false" }, "the M key unmutes and the button says so, got " + JSON.stringify(await st()));
  await p.evaluate(() => document.getElementById("lpMuteBtn").click()); await p.waitForTimeout(250);
  assert.deepStrictEqual(await st(), { muted: true, pressed: "true" }, "the Mute button itself still works, got " + JSON.stringify(await st()));
  await p.locator("#lpFile").setInputFiles([{ name: "b.wav", mimeType: "audio/wav", buffer: wav(20) }]);
  await p.waitForFunction(() => { const d = document.getElementById("lpVideo").duration; return d > 15 && d < 25; });
  await p.waitForTimeout(400);
  assert.deepStrictEqual(await st(), { muted: true, pressed: "true" }, "a new file stays muted and the button still says so, got " + JSON.stringify(await st()));
  console.log("ok round3323");
});
