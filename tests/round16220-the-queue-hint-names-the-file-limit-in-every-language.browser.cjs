// GUARD-BUDGET: 90 s - one boot, the queue hint read in English, Hindi and Gujarati.
// Round 16220 (downloader): the queue hint names the server's file limit in every language it is written in.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(900);
  const hint = () => p.evaluate(() => (document.getElementById('dlQHintP') || {}).textContent || '');
  const lang = () => p.evaluate(() => (document.documentElement.lang || '') + '|' + ((document.getElementById('langBtn') || {}).textContent || ''));

  const en = await hint();
  console.log('en ' + JSON.stringify(en.slice(0, 80)));
  assert.match(en, /last 8 files/, 'English names the limit: ' + JSON.stringify(en));

  // the language chip cycles English -> Hindi -> Gujarati
  for (const want of ['hi', 'gu']) {
    for (let i = 0; i < 4; i++) {
      const now = await lang();
      if (now.startsWith(want)) break;
      await p.locator('#langBtn').click();
      await p.waitForTimeout(500);
    }
    const seen = await hint();
    console.log(want + ' ' + JSON.stringify(seen.slice(0, 90)) + ' lang=' + JSON.stringify(await lang()));
    assert.match(seen, /8/, want + ' names the file limit: ' + JSON.stringify(seen));
    assert.match(seen, /15/, want + ' still names the 15-minute window: ' + JSON.stringify(seen));
  }
  console.log('PASS the queue hint names the file limit in every language');
}).catch(error => { console.error(error); process.exitCode = 1; });
