// Round 8853: vp-chapters.v1 is keyed by the video the chapters belong to, and the store has exactly two key shapes -
// an 11-character video id for a YouTube video, and name|size|lastModified for a file on this device. The one cleaner
// every reader uses checked the rows inside each key and never the key itself, so a backup could plant chapters under
// "short" or an empty string, where no reader can address them, and the Check backup card counted them as chapter sets
// that would come back. The property this test holds: both real shapes survive one clean, and a key of a third shape is
// dropped because nothing in the app can open it.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const YT = 'aaaaaaaaaaa', LOCAL = 'clip.mp4|1234|1700000000';
  const chapters = {};
  chapters[YT] = [{ t: 10, title: 'one' }];
  chapters[LOCAL] = [{ t: 20, title: 'local file' }];
  chapters['short'] = [{ t: 30, title: 'impossible key' }];
  chapters[''] = [{ t: 40, title: 'no key at all' }];
  const settings = Object.assign({}, base.settings, { 'vp-chapters.v1': chapters });
  const file = Object.assign({}, base, { settings });

  // the one rule, asked directly about all four keys - only where the rule exists, so that a build without it fails on
  // the behaviour below rather than on a missing function
  const verdicts = await p.evaluate((keys) => keys.map((k) => [k, typeof window.__vpChKeyOk3301 === "function" ? window.__vpChKeyOk3301(k) : null]), [YT, LOCAL, 'short', '']);
  if (verdicts.some((row) => row[1] !== null)) {
    assert.deepEqual(verdicts, [[YT, true], [LOCAL, true], ['short', false], ['', false]], 'one function defines both shapes and refuses a third: ' + JSON.stringify(verdicts));
  }

  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8853-chapters-under-an-impossible-id-are-not-restored: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
  await p.waitForTimeout(2500);
  const ledger = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(ledger, /Chapters restored: 2\./, 'both real shapes are restored: ' + JSON.stringify(ledger));
  assert.match(ledger, /Not restored from the file: Chapters 2\./, 'and the two impossible keys are reported as not restored: ' + JSON.stringify(ledger));
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const keys = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('vp-chapters.v1') || '{}') || {}));
  assert.deepEqual(keys.sort(), [YT, LOCAL].sort(), 'a YouTube set and a local-file set both keep their chapters: ' + JSON.stringify(keys));

  assert.deepEqual(errors, []);
  console.log('PASS both chapter key shapes survive one clean and a key no reader can address is dropped');
}).catch(e => { console.error(e); process.exitCode = 1; });
