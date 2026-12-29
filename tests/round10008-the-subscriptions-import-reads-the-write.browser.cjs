// Run: node tests/round10008-the-subscriptions-import-reads-the-write.browser.cjs
// Round 10008: the subscriptions import pushed its channels, called vpChansSave() and never read the answer, then
// announced "Channels imported: N". With the device store full the write is refused, nothing is kept, and the person
// reads a count of channels they do not have. The two paths beside it - adding and removing a channel by hand - already
// read the verdict and put the row back; the import was the one that claimed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const file = '/tmp/round10008-subs.csv';
  fs.writeFileSync(file, 'Channel ID,Channel URL,Channel Title\n'
    + 'UCaaaaaaaaaaaaaaaaaaaaaa,https://www.youtube.com/channel/UCaaaaaaaaaaaaaaaaaaaaaa,First Channel\n'
    + 'UCbbbbbbbbbbbbbbbbbbbbbb,https://www.youtube.com/channel/UCbbbbbbbbbbbbbbbbbbbbbb,Second Channel\n');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-chans.v1', JSON.stringify([]));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  const fill = () => p.evaluate(() => {
    const sizes = [256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4, 1];
    let n = 0, full = false;
    for (const sz of sizes) {
      for (let i = 0; i < 400; i++) {
        try { localStorage.setItem('filler' + (n++), 'x'.repeat(sz)); } catch (e) { full = sz <= 1; break; }
      }
    }
    try { localStorage.setItem('filler-last', 'x'); localStorage.removeItem('filler-last'); full = false; } catch (e) { full = true; }
    return { full, keys: n };
  });
  const unfill = () => p.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('filler')).forEach(k => localStorage.removeItem(k)); });
  const toastText = () => p.evaluate(() => ((document.querySelector('#vpToast.show .vp-toast-text3391') || {}).textContent || '').trim());
  const stored = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-chans.v1') || '[]') || []).map(c => c.n); } catch (e) { return ['unreadable']; } });
  const importFile = async () => { await p.setInputFiles('#chanImportFile', file); await p.waitForTimeout(900); };

  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));

  await importFile();
  const refused = await toastText();
  assert.doesNotMatch(refused, /Channels imported/, 'a refused write is not claimed as an import: ' + JSON.stringify(refused));
  // The card says the short refusal and vpChansSave raises the storage warning itself; which of the two the toast shows
  // last is a race, so the test pins that a refusal is named rather than which of the app's two refusal sentences won.
  assert.match(refused, /Could not save/, 'the refusal is named in the app\'s own words: ' + JSON.stringify(refused));
  assert.deepEqual(await stored(), [], 'and the device store holds no channel it did not keep');

  await unfill();
  await importFile();
  const done = await toastText();
  assert.match(done, /Channels imported: 2/, 'a write that lands is still announced: ' + JSON.stringify(done));
  assert.deepEqual(await stored(), ['First Channel', 'Second Channel'], 'and the two channels are in the device store');

  assert.deepEqual(errors, []);
  console.log('PASS the subscriptions import names a refused write and keeps the channels the device really has');
}).catch(e => { console.error(e); process.exitCode = 1; });
