// The clip preview must play inline: without playsInline, iPhone Safari pulls
// even a small card preview into its own full-screen player.
require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  await pick();
  await p.evaluate(() => { document.getElementById('clipCut277').open = true; });
  const setT = async (id, val) => p.evaluate(([i, v]) => { const el = document.getElementById(i); el.value = v; el.dispatchEvent(new Event('change')); }, [id, val]);
  await setT('clipAT277', '0:01'); await setT('clipBT277', '0:03');
  await p.click('#clipGo277');
  await p.waitForFunction(() => !document.getElementById('clipSave277').hidden, null, { timeout: 30000 });
  await p.click('#clipWatchGo588');
  await p.waitForFunction(() => !!document.querySelector('#clipWatchBox588 video'), null, { timeout: 10000 });
  const inline = await p.evaluate(() => {
    const pv = document.querySelector('#clipWatchBox588 video');
    return pv.playsInline === true && pv.hasAttribute('playsinline');
  });
  if (!inline) throw new Error('clip preview video is missing playsInline - iPhone Safari would take it full screen');
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS clip preview is marked playsinline');
});
