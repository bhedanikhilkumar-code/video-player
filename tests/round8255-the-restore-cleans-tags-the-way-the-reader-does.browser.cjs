// Round 8255: video tags ride the backup, and the restore wrote them raw while every reader cleans them with
// cleanTags472 - 11-character ids, text tags of 20 characters at most, 8 per video. A row the reader refuses landed
// in the store, was dropped on read, and was still counted: the card showed fewer tags than the restore claimed.
// The test imports a backup carrying one usable video's tags, a video whose id the reader refuses, a ninth tag that
// is over the cap and a tag that is not text, and requires the store to hold only what the reader can show, with the
// count following it. Then it imports a file whose only tags are unusable and requires nothing to be claimed.
const assert = require('node:assert/strict'), fs = require('node:fs');
const A = 'aaaaaaaaaaa', B = 'short', C = 'ccccccccccc';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

  const restore = async (tags) => {
    await p.evaluate(() => { localStorage.removeItem('vp-tags.v1'); localStorage.removeItem('vp-lastrestore.v1'); window.vpConfirm = function () { return Promise.resolve(true); }; });
    const incoming = Object.assign({}, base, { queue: [{ id: 'ddddddddddd', title: 'q' }], settings: Object.assign({}, base.settings, { 'vp-tags.v1': tags }) });
    await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2500);
    return p.evaluate(() => ({
      stored: (() => { try { return JSON.parse(localStorage.getItem('vp-tags.v1') || 'null'); } catch (e) { return null; } })(),
      ledger: (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || ''
    }));
  };

  // 1. one usable video, one the reader refuses, a ninth tag, and a tag that is not text
  const nine = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'];
  const first = await restore({ [A]: ['focus', 'work'], [B]: ['bad id'], [C]: nine.concat([42]) });
  assert.deepEqual(Object.keys(first.stored || {}).sort(), [A, C], 'only the videos the reader can key are stored: ' + JSON.stringify(first.stored));
  assert.deepEqual(first.stored[A], ['focus', 'work'], 'the usable tags are kept: ' + JSON.stringify(first.stored[A]));
  assert.equal(first.stored[C].length, 8, 'the ninth tag is dropped by the same cap the reader applies: ' + JSON.stringify(first.stored[C]));
  assert.ok(first.stored[C].every((t) => typeof t === 'string'), 'a tag that is not text is not stored: ' + JSON.stringify(first.stored[C]));
  assert.match(first.ledger, /Video tags restored: 2/, 'the count follows what the store holds: ' + JSON.stringify(first.ledger));

  // 2. a file whose only tags are unusable claims nothing
  await boot();
  const second = await restore({ [B]: ['bad id'] });
  assert.equal(Object.keys(second.stored || {}).length, 0, 'nothing is stored when nothing is usable: ' + JSON.stringify(second.stored));
  assert.doesNotMatch(second.ledger, /Video tags/, 'and the restore does not claim tags: ' + JSON.stringify(second.ledger));
  assert.deepEqual(errors, []);
  console.log('PASS the restore cleans tags with the reader\'s rule, and the count follows what was stored');
}).catch(e => { console.error(e); process.exitCode = 1; });
