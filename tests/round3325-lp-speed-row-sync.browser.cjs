// The Precision speed buttons (Normal speed, Speed up a little, Slow down a little) changed the file's speed without
// repainting the speed chip row, so the row kept showing the old speed as the chosen one, and a speed that is not on the
// ladder left a stale chip marked. The row now follows the real speed on every path that changes it.
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  const row = () => p.evaluate(() => ({
    rate: document.getElementById("lpVideo").playbackRate,
    active: [...document.querySelectorAll("#lpSpeeds .chip")].filter(c => c.classList.contains("active")).map(c => c.textContent.trim()),
    pressed: [...document.querySelectorAll("#lpSpeeds .chip")].filter(c => c.getAttribute("aria-pressed") === "true").map(c => c.textContent.trim())
  }));
  const press = async (id) => { await p.evaluate(i => document.getElementById(i).click(), id); await p.waitForTimeout(250); return row(); };
  await p.locator("#lpFile").setInputFiles([{ name: "a.wav", mimeType: "audio/wav", buffer: wav(30) }]);
  await p.waitForFunction(() => document.getElementById("lpVideo").duration > 25);
  await p.waitForTimeout(300);
  assert.deepStrictEqual(await row(), { rate: 1, active: ["1x"], pressed: ["1x"] }, "row at load");
  let r = await press("lpSpeedUpBtn");
  assert.deepStrictEqual(r, { rate: 1.25, active: ["1.25x"], pressed: ["1.25x"] }, "after Speed up a little, got " + JSON.stringify(r));
  r = await press("lpSpeedUpBtn");
  assert.deepStrictEqual(r, { rate: 1.5, active: ["1.5x"], pressed: ["1.5x"] }, "after a second Speed up, got " + JSON.stringify(r));
  r = await press("lpSpeedDownBtn");
  assert.deepStrictEqual(r, { rate: 1.25, active: ["1.25x"], pressed: ["1.25x"] }, "after Slow down a little, got " + JSON.stringify(r));
  r = await press("lpSpeed1Btn");
  assert.deepStrictEqual(r, { rate: 1, active: ["1x"], pressed: ["1x"] }, "after Normal speed, got " + JSON.stringify(r));
  await p.evaluate(() => { document.getElementById("lpVideo").playbackRate = 3.9; });
  r = await press("lpSpeedUpBtn");
  assert.deepStrictEqual(r, { rate: 4, active: [], pressed: [] }, "a speed off the ladder marks no chip, got " + JSON.stringify(r));
  await p.evaluate(() => [...document.querySelectorAll("#lpSpeeds .chip")].find(c => c.textContent.trim() === "2x").click());
  await p.waitForTimeout(250);
  r = await row();
  assert.deepStrictEqual(r, { rate: 2, active: ["2x"], pressed: ["2x"] }, "a chip click still paints the row, got " + JSON.stringify(r));
  console.log("ok round3325");
});
