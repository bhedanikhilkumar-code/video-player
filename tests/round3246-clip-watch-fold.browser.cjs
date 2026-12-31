// Folding the Save a clip card while a recording preview plays must stop it:
// a hidden player whose sound goes on has no visible control.
require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  await pick();
  await p.evaluate(() => { document.getElementById('clipCut277').open = true; });
  const setT = async (id, val) => p.evaluate(([i, v]) => { const el = document.getElementById(i); el.value = v; el.dispatchEvent(new Event('change')); }, [id, val]);
  await setT('clipAT277', '0:01'); await setT('clipBT277', '0:04');
  await p.click('#clipGo277');
  await p.waitForFunction(() => !document.getElementById('clipSave277').hidden, null, { timeout: 30000 });
  await p.click('#clipWatchGo588');
  await p.waitForFunction(() => document.querySelector('#clipWatchBox588 video').currentTime > 0.3, null, { timeout: 15000 });
  await p.evaluate(() => { document.getElementById('clipCut277').open = false; });
  await p.waitForTimeout(400);
  const st = await p.evaluate(() => {
    const pv = document.querySelector('#clipWatchBox588 video');
    return { paused: pv.paused, hasSrc: !!pv.getAttribute('src') };
  });
  if (!st.paused) throw new Error('preview kept playing after the card was folded');
  if (st.hasSrc) throw new Error('preview still holds the recording URL after the card was folded');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS folding the clip card stops and clears the preview');
});
