// With "Remember speed per file" on, returning to a file restored its speed and coloured the right speed chip, but the
// chip's aria-pressed stayed on the previous file's speed, so the row gave a screen reader two different answers.
// w31 test-only repair (press asserted): w31SpeedChipPress3324TODAY
const harness = require("./round538-harness.cjs"), assert = require("assert");
function wav(sec, rate = 8000) { const n = sec * rate, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); return b; }
harness(async ({ p }) => {
  const row = () => p.evaluate(() => ({
    rate: document.getElementById("lpVideo").playbackRate,
    active: [...document.querySelectorAll("#lpSpeeds .chip")].filter(c => c.classList.contains("active")).map(c => c.textContent.trim()),
    pressed: [...document.querySelectorAll("#lpSpeeds .chip")].filter(c => c.getAttribute("aria-pressed") === "true").map(c => c.textContent.trim())
  }));
  /* Round 3324 (w31, test-only repair): pick() pressed the chip through .find(...).click() with nothing checking the chip was
     there - a speed row that had not painted threw a TypeError out of the evaluate and the guard died on its own error. It
     says what it found now, and every call asserts the press. */
  const pick = (t) => p.evaluate((label) => {
    const c = [...document.querySelectorAll("#lpSpeeds .chip")].find((x) => x.textContent.trim() === label);
    if (!c) return "no " + label + " chip";
    c.click();
    return "pressed";
  }, t);
  const pickAndAssert = async (t) => {
    const r = await pick(t);
    assert.strictEqual(r, "pressed", "the " + t + " speed chip is on the page and was pressed: " + r);
  };
  /* Round 3324 (w31, test-only repair): the two file switches pressed `#lpQueue button[1]` and `[0]` by raw index, but that
     list holds each row's button AND its Remove chip: [row a, Remove a, row b, Remove b]. Index 1 was the Remove chip of
     the first file, so the guard deleted the file it meant to come back to and then re-pressed b's own row - it never
     returned to a, so the restore it pins was never exercised (measured on the tip 51d779b2: that alone made the guard
     red, "the file's own speed is restored, got 0.5", with no assert added). The row buttons carry data-file-index, so they
     are named here, the press is asserted, and the wait is for the file the player actually holds, not a fixed sleep. */
  const openRow = async (i, want) => {
    const r = await p.evaluate((n) => {
      const b = document.querySelector('#lpQueue button[data-file-index="' + n + '"]');
      if (!b) return "no row button for file " + n;
      b.click();
      return "pressed";
    }, i);
    assert.strictEqual(r, "pressed", "the queue row for file " + i + " is on the page and was pressed: " + r);
    await p.waitForFunction((nm) => document.getElementById("lpVideo").dataset.fileName276 === nm, want, { timeout: 10000 });
  };
  await p.locator("#lpFile").setInputFiles([{ name: "a.wav", mimeType: "audio/wav", buffer: wav(30) }, { name: "b.wav", mimeType: "audio/wav", buffer: wav(20) }]);
  await p.waitForFunction(() => document.getElementById("lpVideo").duration > 25);
  await p.evaluate(() => document.getElementById("lpSpdMemBtn299").click());
  await pickAndAssert("2x"); await p.waitForTimeout(300);
  await openRow(1, "b.wav");
  await pickAndAssert("0.5x"); await p.waitForTimeout(300);
  await openRow(0, "a.wav");
  /* The restore is applied on the file's own metadata, so it lands a moment after the switch - measured 0.5 at 600 ms and
     2 at 900 ms on this box. Poll for the restored speed instead of pinning a sleep to it. */
  await p.waitForFunction(() => document.getElementById("lpVideo").playbackRate === 2, null, { timeout: 10000 });
  const a = await row();
  assert.strictEqual(a.rate, 2, "the file's own speed is restored, got " + a.rate);
  assert.deepStrictEqual(a.active, ["2x"], "the restored chip is the coloured one, got " + JSON.stringify(a));
  assert.deepStrictEqual(a.pressed, ["2x"], "the restored chip is also the pressed one, got " + JSON.stringify(a));
  console.log("ok round3324");
});
