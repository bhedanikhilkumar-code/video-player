// Round 9379: Loudness match matches the file's loudness, not the listener's volume.
//
// The match reads the playing file through an analyser that sits after the element's own volume, so a person who
// turned the volume down measured as a quiet file and the match lifted the gain to undo them. Measured on one
// recording at one moment: gain 0.82 with the volume at 1.0, 1.49 at 0.2, 1.78 at 0.05 - the same file, treated as
// three different loudnesses, and the app turning the sound back up as the person turns it down. The measurement is
// divided by the element's volume first now.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9377-three-second-silence.mp4');
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = document.getElementById('lpLoudBtn'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });

  const at = async (vol) => {
    await p.evaluate((v0) => { const v = document.getElementById('lpVideo'); v.muted = false; v.volume = v0; v.currentTime = 1.0; return v.play(); }, vol).catch(() => {});
    await p.waitForTimeout(2500);
    return p.evaluate(() => Math.round((window.__lpNode ? window.__lpNode.gain.value : -1) * 1000) / 1000);
  };

  const loud = await at(1.0);
  const mid = await at(0.2);
  const quiet = await at(0.05);
  const spread = Math.max(loud, mid, quiet) / Math.min(loud, mid, quiet);
  assert.ok(spread <= 1.4, 'the same recording is matched about the same at any volume (gains ' + [loud, mid, quiet].join(', ') + ', spread ' + spread.toFixed(2) + ')');
  assert.ok(quiet <= loud + 0.05, 'and turning the volume down does not make the match turn it back up (1.0 -> ' + loud + ', 0.05 -> ' + quiet + ')');

  // Muted: nothing is boosted into a muted element.
  const muted = await p.evaluate(async () => {
    const v = document.getElementById('lpVideo');
    v.muted = true;
    await new Promise((r) => setTimeout(r, 1200));
    return Math.round((window.__lpNode ? window.__lpNode.gain.value : -1) * 1000) / 1000;
  });
  assert.ok(muted <= 1.05, 'a muted file is left at its base gain (' + muted + ')');

  console.log('Round 9379: gain at volume 1.0 / 0.2 / 0.05 = ' + [loud, mid, quiet].join(' / ') + ', spread ' + spread.toFixed(2) + ', muted ' + muted);
  process.exit(0);
});
