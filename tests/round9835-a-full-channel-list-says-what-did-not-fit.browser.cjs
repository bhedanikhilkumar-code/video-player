// Round 9835 (worker 11): a full channel list was reported as a file with nothing new in it.
//
// The import reads a Google Takeout subscriptions.csv and saves what it can. With 30 channels already saved (the cap),
// every new row is skipped, `added` stays 0, and the app says "No new channels in that file." - which is false: the file
// did hold new channels, they did not fit. The sentence for that case already exists in the app ("Some did not fit -
// saved channels stop at 30.") but it was only ever appended to the success note, so the one path that needs it most
// never said it.
//
// Mutation check: put the plain "No new channels in that file." back for the added === 0 case and the first assertion
// goes red on the toast text.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const saved = Array.from({ length: 30 }, (_, i) => ({ n: 'Saved channel ' + (i + 1), u: 'https://www.youtube.com/@saved' + (i + 1) }));
  await p.evaluate((chans) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-chans.v1', JSON.stringify(chans));
  }, saved);
  await boot();
  await p.waitForTimeout(400);

  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-chans.v1') || '[]').length);
  assert.equal(before, 30, 'the list starts full: ' + before);

  const csv = 'Channel Id,Channel Url,Channel Title\n'
    + 'UCnewone0001,http://www.youtube.com/channel/UCnewone0001,Brand New One\n'
    + 'UCnewtwo0002,http://www.youtube.com/channel/UCnewtwo0002,Brand New Two\n';
  await p.locator('#chanImportFile').setInputFiles({ name: 'subscriptions.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return t && t.textContent && /channel/i.test(t.textContent);
  }, null, { timeout: 8000 });
  const toast = await p.evaluate(() => document.getElementById('vpToast').textContent.trim());
  console.log('TOAST ' + JSON.stringify(toast));

  assert.doesNotMatch(toast, /No new channels in that file\./, 'a full list is not "no new channels in that file": ' + toast);
  assert.match(toast, /did not fit|stop at 30/i, 'it says the saved list is full at 30: ' + toast);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('vp-chans.v1') || '[]').length), 30, 'and nothing was added past the cap');

  // Control: a file whose rows are all already saved still says there is nothing new - the fix must not swallow that.
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-chans.v1', JSON.stringify([{ n: 'Brand New One', u: '' }]));
  });
  await boot();
  await p.waitForTimeout(300);
  await p.locator('#chanImportFile').setInputFiles({ name: 'subscriptions.csv', mimeType: 'text/csv', buffer: Buffer.from('Channel Id,Channel Url,Channel Title\nUCnewone0001,http://www.youtube.com/channel/UCnewone0001,Brand New One\n', 'utf8') });
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return t && t.textContent && /channel/i.test(t.textContent);
  }, null, { timeout: 8000 });
  const dupToast = await p.evaluate(() => document.getElementById('vpToast').textContent.trim());
  console.log('DUP TOAST ' + JSON.stringify(dupToast));
  assert.match(dupToast, /No new channels in that file\./, 'a file of already-saved channels still says there is nothing new: ' + dupToast);

  assert.deepEqual(errors, []);
  console.log('PASS a full channel list says the new channels did not fit');
}).catch((e) => { console.error(e); process.exitCode = 1; });
