// Round 8212: round 8211 taught the download store a third kind - "audio", written by the "Audio file
// (no conversion)" button - but the restore count still keyed every row as mp3-or-video. An imported
// audio row was written to the store and then not counted, and because the restore line only names
// downloads when its count is not zero, a restore that brought back audio downloads said nothing at all.
// This test imports a backup whose only download rows are audio, and requires the store to hold them AND
// the restore line to count them; the second half repeats it with one audio and one video row, so the
// count is proven to include both kinds rather than only the new one.
const assert = require('node:assert/strict'), fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  // one row already on the device, so the list is not empty and the import has something to merge with
  await p.evaluate(() => localStorage.setItem('vp-dl-hist', JSON.stringify([{ url: 'https://example.test/here.mp4', title: 'Already here', kind: 'video', t: 5 }])));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(300);
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const base = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));

  const restore = async (rows) => {
    const incoming = Object.assign({}, base, { dlHistory: rows });
    await p.evaluate(() => { window.vpConfirm = null; });
    const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8212-restore-counts-an-audio-download: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.locator('#libImportFile').setInputFiles({ name: 'dl.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
    await p.waitForTimeout(2400);
    const line = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
    await loaded; await p.waitForFunction(() => window.__vpMainOk325);
    const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-dl-hist') || '[]'));
    return { line, stored };
  };

  // 1. audio only: the two rows must reach the store AND be counted
  const a = { url: 'https://example.test/one.m4a', title: 'Audio one', kind: 'audio', t: 30 };
  const b = { url: 'https://example.test/two.m4a', title: 'Audio two', kind: 'audio', t: 31 };
  const first = await restore([a, b]);
  assert.equal(first.stored.filter(r => r.kind === 'audio').length, 2, 'both audio rows reached the store: ' + JSON.stringify(first.stored.map(r => r.kind + ' ' + r.url)));
  assert.match(first.line, /Downloads restored: 2/, 'the restore counts the two audio rows it kept, not zero: ' + JSON.stringify(first.line));

  // 2. one audio and one video: the count includes both kinds
  const c = { url: 'https://example.test/three.m4a', title: 'Audio three', kind: 'audio', t: 40 };
  const d = { url: 'https://example.test/four.mp4', title: 'Video four', kind: 'video', t: 41 };
  const second = await restore([c, d]);
  const kept = second.stored.filter(r => r.url === c.url || r.url === d.url);
  assert.equal(kept.length, 2, 'both rows reached the store: ' + JSON.stringify(second.stored.map(r => r.kind + ' ' + r.url)));
  assert.equal(kept.find(r => r.url === c.url).kind, 'audio', 'the audio row is still an audio row after the restore');
  assert.match(second.line, /Downloads restored: 2/, 'the count includes the audio row and the video row: ' + JSON.stringify(second.line));
  assert.deepEqual(errors, []);
  console.log('PASS the restore counts an audio download it kept, alone and beside a video');
}).catch(e => { console.error(e); process.exitCode = 1; });
