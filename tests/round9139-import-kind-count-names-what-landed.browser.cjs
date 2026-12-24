// Round 9139: the import result ends with "N more kinds of saved data restored." and that number is a count of
// ledger lines, not of kinds - so it is true only while one kind produces exactly one line. Two directions break
// it silently: a kind producing two lines (the number overstates), and a store landing with no line at all (the
// number understates and the restore goes unnamed). Measured today with ratings, downloads and channels landed
// together: the sentence said "3 more kinds" and exactly those three stores changed, so the number is right, and
// nothing in the app says it has to stay right. This pins the relationship rather than the number: every store
// the import changed is named once in the ledger, and the number equals the kinds the ledger names.
const assert = require('node:assert/strict');
const vid = n => String(n).padStart(11, '0');
const row = (n, title) => ({ id: vid(n), title, ts: 1700000000000 + n });
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // Keys the import itself writes as bookkeeping, not saved data a person built.
  const BOOK = ['vp-activity.v1', 'vp-backup-last.v1', 'vp-lastrestore.v1', 'vp-tour.v1', 'vp-prefs.v1'];
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({lang:'en',langPick360:true,lowFxHinted:true})); });
  await boot();
  const snap = () => p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  const before = await snap();
  const backup = {
    ratings: { [vid(1)]: 5, [vid(2)]: 3 },
    dlHistory: [{ url: 'https://ex.test/a.mp4', kind: 'video', t: 1700000000001 }, { url: 'https://ex.test/b.mp4', kind: 'mp3', t: 1700000000002 }],
    channels: [{ n: 'Chan A', u: 'https://www.youtube.com/@a' }, { n: 'Chan B', u: 'https://www.youtube.com/@b' }],
    queue: [row(20, 'q one')],
    favourites: [row(30, 'f one')],
    later: [row(40, 'l one')],
    history: [row(50, 'h one')],
    playlists: [{ name: 'Fresh', items: [{ id: vid(60), title: 'x' }] }]
  };
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch(() => {});
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForFunction(() => document.getElementById('libBackupMsg').textContent.length > 0, null, { timeout: 15000 });
  await p.waitForTimeout(900);
  const msg = await p.evaluate(() => document.getElementById('libBackupMsg').textContent);
  const ledger = await p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''; } catch (e) { return ''; } });
  const after = await snap();
  const changed = Object.keys(after).filter(k => after[k] !== before[k] && BOOK.indexOf(k) < 0).sort();

  // The three kinds this file lands beyond the named lists, and the store each one writes.
  const kinds = [
    { store: 'vp-chans.v1', words: /Channels restored: 2/ },
    { store: 'vp-rate.v1', words: /Ratings restored: 2/ },
    { store: 'vp-dl-hist', words: /Downloads restored: 2/ }
  ];
  for (const k of kinds) {
    assert.ok(changed.indexOf(k.store) >= 0, k.store + ' changed, so the import landed it');
    assert.match(ledger, k.words, k.store + ' is named once in the ledger: ' + ledger);
  }

  // Every store the import changed is named somewhere in the ledger - nothing came back unnamed.
  const named = changed.filter(k => kinds.some(x => x.store === k) || ['vp-library.v1', 'vp-playlists.v1'].indexOf(k) >= 0);
  assert.deepEqual(changed.filter(k => named.indexOf(k) < 0), [], 'no store changed without a line in the ledger: ' + changed.join(','));

  // And the number the sentence gives equals the kinds the ledger names beyond the ones the sentence itself lists.
  const namedInSentence = ['Watch later restored:', 'History restored:'];
  const lesser = ledger.split(/(?<=\.)\s+/).filter(line => line && !namedInSentence.some(w => line.indexOf(w) >= 0)).length;
  const m = msg.match(/(\d+|One) more kinds? of saved data restored/);
  assert.ok(m, 'the result counts the kinds it did not name: ' + msg);
  assert.equal(m[1] === 'One' ? 1 : Number(m[1]), lesser, 'the number is the kinds the ledger names beyond the lists it spelled out (' + lesser + '): ' + ledger);
  assert.equal(lesser, kinds.length, 'and that is one line per kind this file landed');
  await loaded;
  console.log('PASS the kind count is the kinds the ledger names: ' + JSON.stringify(msg));
}).catch(error => { console.error(error); process.exitCode = 1; });
