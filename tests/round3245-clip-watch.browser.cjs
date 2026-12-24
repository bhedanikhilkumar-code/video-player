// Watch clip: a finished recording can be played right under the Save a clip
// card before downloading it, without touching the main player or the queue.
require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  await pick();
  await p.evaluate(() => { document.getElementById('clipCut277').open = true; });
  const setT = async (id, val) => p.evaluate(([id2, v2]) => {
    const el = document.getElementById(id2); el.value = v2; el.dispatchEvent(new Event('change'));
  }, [id, val]);
  await setT('clipAT277', '0:01'); await setT('clipBT277', '0:04');
  const mainSrc = await p.evaluate(() => document.getElementById('lpVideo').currentSrc || document.getElementById('lpVideo').src);
  await p.click('#clipGo277');
  await p.waitForFunction(() => !document.getElementById('clipSave277').hidden, null, { timeout: 30000 });
  const wg = await p.evaluate(() => !document.getElementById('clipWatchGo588').hidden);
  if (!wg) throw new Error('no Watch clip button appeared with the finished recording');
  await p.click('#clipWatchGo588');
  // Recorded WebM carries no duration metadata (video.duration is Infinity),
  // so assert on the picture arriving and playback actually advancing.
  await p.waitForFunction(() => {
    const pv = document.querySelector('#clipWatchBox588 video');
    return pv && pv.readyState >= 2 && pv.videoWidth > 0;
  }, null, { timeout: 15000 });
  await p.waitForFunction(() => document.querySelector('#clipWatchBox588 video').currentTime > 0.4, null, { timeout: 10000 });
  const mainSrcAfter = await p.evaluate(() => document.getElementById('lpVideo').currentSrc || document.getElementById('lpVideo').src);
  if (mainSrcAfter !== mainSrc) throw new Error('watching the clip stole the main player source');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS recorded clip plays in the card preview, main player untouched');
});
