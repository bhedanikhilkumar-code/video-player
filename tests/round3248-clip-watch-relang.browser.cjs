// Batch-row Watch buttons must follow a live language switch like every other
// chip in the card; without data-i they stayed English.
require('./round445-harness.cjs')(async ({ p, pick, errors }) => {
  await pick();
  await p.evaluate(() => { document.getElementById('clipCut277').open = true; });
  const setT = async (id, val) => p.evaluate(([i, v]) => { const el = document.getElementById(i); el.value = v; el.dispatchEvent(new Event('change')); }, [id, val]);
  await setT('clipAT277', '0:01'); await setT('clipBT277', '0:03');
  await p.click('#clipAddB585');
  await p.click('#clipBatchGo585');
  await p.waitForFunction(() => document.querySelectorAll('#clipBatchOut585 button').length > 0, null, { timeout: 30000 });
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  // applyLang repaints in deferred chunks; wait for this button's turn.
  await p.waitForFunction(() => document.querySelector('#clipBatchOut585 button').textContent === 'क्लिप देखें', null, { timeout: 10000 })
    .catch(() => { throw new Error('batch Watch button never followed the switch to Hindi'); });
  await p.evaluate(() => window.__vpSetLangOnce('en'));
  require('node:assert/strict').deepEqual(errors, []);
  console.log('PASS batch Watch button follows the language switch');
});
