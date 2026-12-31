// The local file player's speed chips showed the chosen speed only with the "active" colour class, so a screen reader
// user got no answer to "which speed is on?" - the YouTube player's chips of the same kind expose aria-pressed, and so
// do the pitch chips beside these. Each chip now reports whether it is the active speed, on every path that changes it.
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  const chips = () => p.evaluate(() => [...document.querySelectorAll("#lpSpeeds .chip")].map(c => [c.textContent.trim(), c.getAttribute("aria-pressed")]));
  const pressed = async () => (await chips()).filter(c => c[1] === "true").map(c => c[0]);
  await p.locator("#lpFile").setInputFiles([{ name: "a.wav", mimeType: "audio/wav", buffer: wav(60) }, { name: "b.wav", mimeType: "audio/wav", buffer: wav(30) }]);
  await p.waitForFunction(() => document.getElementById("lpVideo").duration > 50);
  await p.waitForTimeout(400);
  assert.deepStrictEqual(await pressed(), ["1x"], "one chip reports the active speed after loading, got " + JSON.stringify(await chips()));
  // Round NNNN (w5), from the w2 red list and main's silent-failure class: this looked the chip up and clicked it in one
  // expression, so a card that stopped drawing the 1.5x chip made the guard die with its own TypeError - "Cannot read
  // properties of undefined (reading 'click')" - instead of saying which chip was missing. The click is the same click; the
  // missing chip is now a named failure that prints the chips the card does have.
  const clicked15 = await p.evaluate(() => {
    const c = [...document.querySelectorAll("#lpSpeeds .chip")].find((x) => x.textContent.trim() === "1.5x");
    if (!c) return false;
    c.click();
    return true;
  });
  if (!clicked15) assert.fail("the card draws the 1.5x speed chip, got " + JSON.stringify(await chips()));
  await p.waitForTimeout(200);
  assert.deepStrictEqual(await pressed(), ["1.5x"], "the chip that was clicked reports the active speed, got " + JSON.stringify(await chips()));
  assert.strictEqual(await p.evaluate(() => document.getElementById("lpVideo").playbackRate), 1.5);
  await p.evaluate(() => document.getElementById("lpVideo").dispatchEvent(new KeyboardEvent("keydown", { key: "<" })));
  await p.keyboard.press("<"); await p.waitForTimeout(300);
  const after = await pressed();
  const rate = await p.evaluate(() => document.getElementById("lpVideo").playbackRate);
  assert.deepStrictEqual(after, [rate + "x"], "after a keyboard speed change the pressed chip matches the player, got " + JSON.stringify(await chips()) + " rate " + rate);
  await p.locator("#lpFile").setInputFiles([{ name: "c.wav", mimeType: "audio/wav", buffer: wav(20) }]);
  await p.waitForFunction(() => { const d = document.getElementById("lpVideo").duration; return d > 15 && d < 25; });
  await p.waitForTimeout(400);
  const r2 = await p.evaluate(() => document.getElementById("lpVideo").playbackRate);
  assert.deepStrictEqual(await pressed(), [r2 + "x"], "after a new file the pressed chip matches the kept speed, got " + JSON.stringify(await chips()) + " rate " + r2);
  console.log("ok round3322");
});
