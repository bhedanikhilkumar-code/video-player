// With "Remember speed per file" on, returning to a file restored its speed and coloured the right speed chip, but the
// chip's aria-pressed stayed on the previous file's speed, so the row gave a screen reader two different answers.
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  const row = () => p.evaluate(() => ({
    rate: document.getElementById("lpVideo").playbackRate,
    active: [...document.querySelectorAll("#lpSpeeds .chip")].filter(c => c.classList.contains("active")).map(c => c.textContent.trim()),
    pressed: [...document.querySelectorAll("#lpSpeeds .chip")].filter(c => c.getAttribute("aria-pressed") === "true").map(c => c.textContent.trim())
  }));
  const pick = (t) => p.evaluate(t => [...document.querySelectorAll("#lpSpeeds .chip")].find(c => c.textContent.trim() === t).click(), t);
  await p.locator("#lpFile").setInputFiles([{ name: "a.wav", mimeType: "audio/wav", buffer: wav(30) }, { name: "b.wav", mimeType: "audio/wav", buffer: wav(20) }]);
  await p.waitForFunction(() => document.getElementById("lpVideo").duration > 25);
  await p.evaluate(() => document.getElementById("lpSpdMemBtn299").click());
  await pick("2x"); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll("#lpQueue button")[1].click()); await p.waitForTimeout(800);
  await pick("0.5x"); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelectorAll("#lpQueue button")[0].click()); await p.waitForTimeout(900);
  const a = await row();
  assert.strictEqual(a.rate, 2, "the file's own speed is restored, got " + a.rate);
  assert.deepStrictEqual(a.active, ["2x"], "the restored chip is the coloured one, got " + JSON.stringify(a));
  assert.deepStrictEqual(a.pressed, ["2x"], "the restored chip is also the pressed one, got " + JSON.stringify(a));
  console.log("ok round3324");
});
