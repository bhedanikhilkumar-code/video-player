// The clip preview player's aria-label must follow a live language switch like
// the rest of the card; it was set once at creation and never repainted.
require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  await pick();
  await p.evaluate(() => { document.getElementById('clipCut277').open = true; });
  const setT = async (id, val) => p.evaluate(([i, v]) => { const el = document.getElementById(i); el.value = v; el.dispatchEvent(new Event('change')); }, [id, val]);
  await setT('clipAT277', '0:01'); await setT('clipBT277', '0:03');
  await p.click('#clipGo277');
  await p.waitForFunction(() => !document.getElementById('clipSave277').hidden, null, { timeout: 30000 });
  await p.click('#clipWatchGo588');
  await p.waitForFunction(() => !!document.querySelector('#clipWatchBox588 video'), null, { timeout: 10000 });
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.querySelector('#clipWatchBox588 video').getAttribute('aria-label') === 'क्लिप देखें', null, { timeout: 10000 })
    .catch(() => { throw new Error('preview aria-label never followed the switch to Hindi'); });
  await p.evaluate(() => window.__vpSetLangOnce('en'));
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS clip preview aria-label follows the language switch');
});
