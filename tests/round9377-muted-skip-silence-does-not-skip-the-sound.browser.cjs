// Round 9377: with the sound muted, Skip silence skips nothing - and says why.
//
// The detector reads the file's loudness through an analyser fed by the video element. A muted element feeds silence,
// so every stretch read as quiet and the app hopped three seconds at a time through the whole file: it skipped the
// quiet parts and then the parts that were not quiet, reaching the end early. Nothing is skipped while the app cannot
// hear the file, and the line under the chip says so.
//
// The two fixtures are generated with ffmpeg: four seconds of tone, a silence, five seconds of tone.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });

  const run = async (file, muted) => {
    await p.setInputFiles('#lpFile', __dirname + '/' + file);
    await p.waitForTimeout(1200);
    await p.evaluate((m) => {
      const b = document.getElementById('lpSilBtn');
      if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
      const v = document.getElementById('lpVideo');
      v.muted = m; v.volume = 0.2; v.currentTime = 3.2;
      return v.play();
    }, muted).catch(() => {});
    const samples = [];
    for (let i = 0; i < 12; i++) { await p.waitForTimeout(300); samples.push(await p.evaluate(() => Math.round(document.getElementById('lpVideo').currentTime * 10) / 10)); }
    const hint = await p.evaluate(() => (document.getElementById('lpSilHint') || {}).textContent || '');
    await p.evaluate(() => document.getElementById('lpVideo').pause());
    return { samples, hint };
  };

  // With the sound on, the 3 s silence is skipped: that is the feature working, and the fix must keep it.
  const loud = await run('round9377-three-second-silence.mp4', false);
  const loudJumps = loud.samples.slice(1).filter((t, i) => t - loud.samples[i] > 1.2).length;
  assert.ok(loudJumps >= 1, 'with the sound on the quiet stretch is still skipped: ' + JSON.stringify(loud.samples));

  // Muted: no hop anywhere, and the line under the chip says why nothing is skipped.
  const mute = await run('round9377-three-second-silence.mp4', true);
  const muteJumps = mute.samples.slice(1).filter((t, i) => t - mute.samples[i] > 1.2).length;
  assert.equal(muteJumps, 0, 'with the sound muted nothing is skipped: ' + JSON.stringify(mute.samples));
  assert.ok(mute.samples[mute.samples.length - 1] < 8, 'and the file is still being played, not raced to the end: ' + JSON.stringify(mute.samples.slice(-3)));
  assert.match(mute.hint, /sound is muted, so quiet parts cannot be heard and nothing is skipped/i, 'the line under the chip says why: ' + mute.hint);

  console.log('Round 9377: sound on ' + JSON.stringify(loud.samples) + ' (skipped), muted ' + JSON.stringify(mute.samples) + ' (not skipped)');
  process.exit(0);
});
