// Round 9014: every key that needs a loaded video was unmeasurable - the harness had no media, so the help
// list's claims about K, the arrows and M were code-read only. This generates a five-second file with
// ffmpeg (one documented command, nothing committed as a binary), loads it through the file player and
// drives the keys the help list advertises:
//   sc1  "Space or K: play / pause"
//   sc4  "Up / Down: volume up / down"
//   sc5  "M: mute"
// The file is written to /tmp and removed afterwards, so nothing in the repo depends on it existing.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");

const FIXTURE = "/tmp/vp-fixture-5s.mp4";
// ffmpeg -f lavfi -i testsrc=duration=5:size=320x180:rate=15 -f lavfi -i sine=frequency=440:duration=5
//        -shortest -c:v libx264 -pix_fmt yuv420p -c:a aac /tmp/vp-fixture-5s.mp4
if (!fs.existsSync(FIXTURE)) {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=duration=5:size=320x180:rate=15",
    "-f", "lavfi", "-i", "sine=frequency=440:duration=5", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p",
    "-c:a", "aac", FIXTURE]);
}

require("./round538-harness.cjs")(async ({ p, boot }) => {
  await boot();
  await p.setInputFiles("#lpFile", FIXTURE);
  await p.waitForFunction(() => { const v = document.getElementById("lpVideo"); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 20000 });
  const state = () => p.evaluate(() => {
    const v = document.getElementById("lpVideo");
    return { dur: Math.round(v.duration), paused: v.paused, vol: Math.round(v.volume * 100), muted: v.muted, t: v.currentTime };
  });
  const start = await state();
  assert.equal(start.dur, 5, "the fixture is the five-second file this test generated (" + JSON.stringify(start) + ")");

  await p.evaluate(() => document.body.focus());

  // K plays, and the playhead moves - a paused element would pass a "paused is false" check on its own.
  await p.keyboard.press("k");
  await p.waitForTimeout(700);
  let s = await state();
  assert.equal(s.paused, false, "K starts playback (" + JSON.stringify(s) + ")");
  assert.ok(s.t > 0, "and the playhead moved (" + JSON.stringify(s) + ")");
  await p.keyboard.press("k");
  await p.waitForTimeout(400);
  s = await state();
  assert.equal(s.paused, true, "and K again pauses it (" + JSON.stringify(s) + ")");

  // Down lowers the volume, Up raises it - measured in both directions so a key that does nothing fails.
  await p.keyboard.press("ArrowDown");
  await p.waitForTimeout(300);
  const down = await state();
  assert.ok(down.vol < start.vol, "Down lowers the volume (" + JSON.stringify(down) + ")");
  await p.keyboard.press("ArrowUp");
  await p.waitForTimeout(300);
  const up = await state();
  assert.ok(up.vol > down.vol, "and Up raises it again (" + JSON.stringify(up) + ")");

  // M mutes and unmutes.
  await p.keyboard.press("m");
  await p.waitForTimeout(400);
  assert.equal((await state()).muted, true, "M mutes");
  await p.keyboard.press("m");
  await p.waitForTimeout(400);
  assert.equal((await state()).muted, false, "and M unmutes");

  fs.unlinkSync(FIXTURE);
  console.log("PASS the advertised keys work against a real five-second video: K, Down/Up, M");
}).catch((e) => { console.error(e); process.exitCode = 1; });
