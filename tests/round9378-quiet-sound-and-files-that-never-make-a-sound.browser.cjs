// Round 9378: Skip silence judges quiet against the file's own loudness, not a fixed floor.
//
// The detector called a stretch silent when it measured under a fixed 0.008. Two kinds of file broke that in opposite
// directions: at volume 0.05 the tone in the fixture measures 0.0055, so the app hopped through the tone as well as the
// pause - it fast-forwarded sound the person was listening to, quietly; and a file with no audio track, or one silent
// throughout, measures 0 and raced to the end. Silence is now judged against the loudest thing this file has played
// since it loaded, and a file that has never played anything is never skipped.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });

  const play = async (file, vol, from) => {
    await p.setInputFiles('#lpFile', __dirname + '/' + file);
    await p.waitForTimeout(1200);
    await p.evaluate(({ v0, t0 }) => {
      const b = document.getElementById('lpSilBtn');
      if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
      const v = document.getElementById('lpVideo');
      v.muted = false; v.volume = v0; v.currentTime = t0;
      return v.play();
    }, { v0: vol, t0: from }).catch(() => {});
    const s = [];
    for (let i = 0; i < 18; i++) { await p.waitForTimeout(300); s.push(await p.evaluate(() => Math.round(document.getElementById('lpVideo').currentTime * 10) / 10)); }
    await p.evaluate(() => document.getElementById('lpVideo').pause());
    return s;
  };
  const jumps = (s) => s.slice(1).filter((t, i) => t - s[i] > 1.2).length;

  // Quiet sound: the 3 s pause is skipped once, and the tone after it is played rather than hopped through. One hop is
  // the feature working (the detector jumps three seconds at a time); a second hop is it mistaking the tone for silence.
  const quiet = await play('round9377-three-second-silence.mp4', 0.05, 2.0);
  assert.equal(jumps(quiet), 1, 'the quiet file\'s pause is skipped once at volume 0.05: ' + JSON.stringify(quiet));
  const afterHop = quiet.slice(quiet.findIndex((t, i) => i > 0 && t - quiet[i - 1] > 1.2) + 1);
  assert.ok(afterHop.length >= 3 && afterHop.every((t, i) => i === 0 || t - afterHop[i - 1] < 1.2), 'and the tone after it plays on: ' + JSON.stringify(quiet));

  // The 1.5 s claim still holds at that volume: a one-second pause is not skipped.
  const short = await play('round9377-one-second-silence.mp4', 0.05, 2.0);
  assert.equal(jumps(short), 0, 'a one-second pause is still not skipped at volume 0.05: ' + JSON.stringify(short));

  // A file with no audio track has nothing to hear: nothing is skipped and it is not raced to the end.
  const noAudio = await play('round9378-no-audio.mp4', 0.2, 2.0);
  assert.equal(jumps(noAudio), 0, 'a file with no audio track is not skipped through: ' + JSON.stringify(noAudio));
  assert.ok(noAudio[noAudio.length - 1] < 8, 'and it is still playing: ' + JSON.stringify(noAudio.slice(-3)));

  // A file that is silent for its whole length, likewise.
  const allSilent = await play('round9378-silent-audio.mp4', 0.2, 2.0);
  assert.equal(jumps(allSilent), 0, 'a file silent throughout is not raced to the end: ' + JSON.stringify(allSilent));

  // And the ordinary case is untouched: at volume 0.2 the pause is skipped.
  const loud = await play('round9377-three-second-silence.mp4', 0.2, 2.0);
  assert.equal(jumps(loud), 1, 'at full volume the pause is still skipped once: ' + JSON.stringify(loud));

  console.log('Round 9378: quiet ' + JSON.stringify(quiet) + ', no audio ' + JSON.stringify(noAudio) + ', all silent ' + JSON.stringify(allSilent));
  process.exit(0);
});
