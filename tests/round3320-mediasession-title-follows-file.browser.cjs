// Lock-screen and headset controls show the Media Session title. It was only written when playback started, so after
// choosing another file the old file's name stayed on the lock screen until Play was pressed. The title now follows the
// loaded file as soon as its metadata is ready.
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  const title = () => p.evaluate(() => navigator.mediaSession.metadata && navigator.mediaSession.metadata.title);
  await p.locator("#lpFile").setInputFiles({ name: "First Song.wav", mimeType: "audio/wav", buffer: wav(60) });
  await p.waitForFunction(() => document.getElementById("lpVideo").duration > 50);
  await p.evaluate(() => document.getElementById("lpVideo").play());
  await p.waitForFunction(() => navigator.mediaSession.metadata && navigator.mediaSession.metadata.title === "First Song.wav");
  await p.locator("#lpFile").setInputFiles({ name: "Second Track.wav", mimeType: "audio/wav", buffer: wav(30) });
  await p.waitForFunction(() => { const v = document.getElementById("lpVideo"); return v.duration > 25 && v.duration < 35; });
  await p.waitForTimeout(300);
  const t = await title();
  assert.strictEqual(t, "Second Track.wav", "Media Session title after choosing another file, got " + t);
  console.log("ok round3320");
});
