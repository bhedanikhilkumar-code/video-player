// Run: node tests/round14527-the-restore-names-the-channels.browser.cjs
// Round 14527 (w19): a restore that brings back the channels and the settings kept for them says so.
//
// A channel row is a person's own list, and the speed, quality, volume and captions kept for a channel are settings
// they chose by hand. The import counts all five and writes every clause with matters=false, so the card hides them
// behind "4 more kinds of saved data restored." - the shape rounds 13049, 14467, 14480 and 14484 fixed for the bin,
// the downloads, the ratings and the saved searches. The rule this guard holds: each of these lists and settings is
// named on the card, with its count, in the words the app already has.
const assert = require('node:assert/strict');
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const KEYS = ['vp-chans.v1', 'vp-chanspeed.v1', 'vp-chanvol.v1', 'vp-chancc.v1'];
  await p.evaluate((KEYS) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-chans.v1', JSON.stringify([{ n: 'Alpha', u: 'https://www.youtube.com/@alpha' }, { n: 'Beta', u: 'https://www.youtube.com/@beta' }]));
    localStorage.setItem('vp-chanspeed.v1', JSON.stringify({ Alpha: 1.5 }));
    localStorage.setItem('vp-chanvol.v1', JSON.stringify({ Alpha: 70 }));
    localStorage.setItem('vp-chancc.v1', JSON.stringify({ Alpha: true }));
  }, KEYS);
  await boot();
  const said = () => p.evaluate(() => { const m = document.getElementById('libBackupMsg'); return m ? m.textContent.trim() : ''; });
  const held = () => p.evaluate((KEYS) => { const o = {}; KEYS.forEach((k) => { try { o[k] = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { o[k] = 'bad'; } }); return o; }, KEYS);
  const fs = require('fs');
  const [d1] = await Promise.all([p.waitForEvent('download', { timeout: 15000 }), p.evaluate(() => document.getElementById('libExport').click())]);
  const text = fs.readFileSync(await d1.path(), 'utf8');
  assert.ok(text.indexOf('@alpha') !== -1, 'the backup carries the channels it was taken with');

  await p.evaluate((KEYS) => { KEYS.forEach((k) => localStorage.removeItem(k)); }, KEYS);
  await boot();
  const before = await held();
  assert.equal(before['vp-chans.v1'], null, 'the device holds no channels before the import');

  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 15000 }), p.click('#libImport')]);
  await chooser.setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const chip = await p.waitForSelector('#vpAskBg .vp-ask-row .chip', { state: 'visible', timeout: 8000 }).catch(() => null);
  if (chip) await p.evaluate(() => { const c = Array.from(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')); c[c.length - 1].click(); });
  await p.waitForTimeout(2500);

  const after = await held();
  const line = await said();
  const problems = [];
  if (!Array.isArray(after['vp-chans.v1']) || after['vp-chans.v1'].length !== 2) problems.push('the restore did not bring the channels back: ' + JSON.stringify(after['vp-chans.v1']));
  const wanted = [
    [/Channels restored: 2\./, 'the channels'],
    [/Channel speeds restored: 1\./, 'the channel speeds'],
    [/Channel volumes restored: 1\./, 'the channel volumes'],
    [/Channel captions restored: 1\./, 'the channel captions'],
  ];
  wanted.forEach(([re, what]) => { if (!re.test(line)) problems.push('the card did not name ' + what + ': ' + JSON.stringify(line)); });
  if (problems.length) {
    console.error('Round 14527: FAIL - the restore does not name the channels it brought back:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the restore names the channels and the settings kept for them (' + JSON.stringify(line) + ')');
  process.exit(0);
}).catch((e) => { console.error('Round 14527: FAIL - ' + (e && e.message || e)); process.exit(1); });
