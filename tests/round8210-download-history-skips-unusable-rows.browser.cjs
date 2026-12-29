// Round 8210: the Recent downloads card drew every object that sat in vp-dl-hist, while four other
// readers of the same store each carried their own idea of a usable row. A row with no url drew a chip
// reading "Video - <title>" whose title attribute was "undefined", and clicking it typed "undefined"
// into the downloader box and started a fetch for it. A numeric url typed "5". One cleaner now serves
// all five readers. This test touches every one of them: the card (what it draws and what a click fills
// in), Copy list (the text it builds), Save as text file (the file it writes), the backup export (the
// JSON it carries) and the restore (what it merges in, and how many it says it restored).
const assert = require('node:assert/strict'), fs = require('node:fs');
const LONG_TITLE = 'T'.repeat(300);
const longUrl = 'https://example.test/' + 'x'.repeat(2500);
const good = (name, title, t) => ({ url: 'https://example.test/' + name, title: title, kind: 'video', t: t });
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const junk = [
    { title: 'Ghost entry with no url' },
    { url: 5, kind: 'mp3', title: 'Number url' },
    { url: '', title: 'Empty url' },
    { url: longUrl, title: 'Too long url' }
  ];
  const keep = [good('a.mp4', LONG_TITLE, 9), good('b.mp3', 'Second one', 8)];
  await p.evaluate((rows) => localStorage.setItem('vp-dl-hist', JSON.stringify(rows)),
    [keep[0], junk[0], keep[1], junk[1], junk[2], junk[3]]);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(400);

  // 1. the card: two rows it can play, and no chip standing for a download that never happened
  const card = await p.evaluate(() => ({
    hidden: document.getElementById('dlHistWrap').hidden,
    items: Array.from(document.querySelectorAll('#dlHist li button')).map(b => ({ text: b.textContent, title: b.title }))
  }));
  assert.equal(card.hidden, false, 'the card is shown: it holds two real downloads');
  assert.equal(card.items.length, 2, 'only the two usable rows are drawn, got: ' + JSON.stringify(card.items.map(i => i.text)));
  assert.equal(card.items[0].title, keep[0].url, 'the first chip points at its real link');
  assert.equal(card.items[1].title, keep[1].url, 'the second chip points at its real link');
  assert.ok(card.items.every(i => i.title !== 'undefined' && i.title !== '5' && i.title !== ''), 'no chip stands for a row with no usable link');

  // the chip still does its job: it fills the downloader box with the link it names
  await p.evaluate(() => { document.getElementById('dlUrl').value = ''; document.querySelectorAll('#dlHist li button')[0].click(); });
  await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => document.getElementById('dlUrl').value), keep[0].url, 'clicking a chip fills the box with that download link');

  // 2. Copy list: the same two rows, the long title cut to the 200 characters a backup can carry
  await p.evaluate(() => { window.__copied8210 = ''; window.vpCopySafe = function (t, cb) { window.__copied8210 = t; if (cb) cb(true); }; });
  await p.evaluate(() => document.getElementById('dlHistCopy').click());
  await p.waitForTimeout(200);
  const copied = await p.evaluate(() => window.__copied8210);
  const copiedLines = copied.split('\n');
  assert.equal(copiedLines.length, 2, 'Copy list writes the two usable rows, got: ' + JSON.stringify(copied.slice(0, 200)));
  assert.ok(!copied.includes('xxxxx'), 'a link too long to keep is not copied into the list');
  assert.ok(copied.includes(keep[0].url) && copied.includes(keep[1].url), 'both real links are in the copied list');
  assert.ok(copied.includes('T'.repeat(200)) && !copied.includes('T'.repeat(201)), 'the 300-character title is cut to 200 in the copied list');

  // 3. Save as text file: the file it writes carries the same list
  const [txt] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => document.getElementById('dlHistTxtBtn').click())]);
  const txtBody = fs.readFileSync(await txt.path(), 'utf8');
  assert.equal(txtBody.trim().split('\n').length, 2, 'the text file holds the two usable rows, got: ' + JSON.stringify(txtBody.slice(0, 200)));
  assert.ok(!txtBody.includes('xxxxx'), 'the too-long link is not written to the text file');
  assert.ok(txtBody.includes(keep[1].url), 'the real links are in the text file');

  // 4. the backup export carries the same two rows, not the four rows it cannot restore
  if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  const [download] = await Promise.all([p.waitForEvent('download'), p.locator('#libExport').click()]);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  assert.equal((data.dlHistory || []).length, 2, 'the backup carries the two usable rows, got: ' + JSON.stringify((data.dlHistory || []).map(r => r.url).slice(0, 6)));
  assert.deepEqual(data.dlHistory.map(r => r.url), [keep[0].url, keep[1].url], 'the backup carries the real links, in order');
  assert.equal(data.dlHistory[0].title.length, 200, 'the exported title is cut to 200 characters');

  // 5. the restore: a backup file carrying junk rows brings in only the rows it can play, and counts those
  const c = good('c.mp4', 'Imported one', 30), d = good('d.mp4', 'Imported two', 31);
  const incoming = Object.assign({}, data, { dlHistory: [c, { title: 'No url in the file' }, { url: 7, title: 'Number url' }, d] });
  await p.evaluate(() => { window.vpConfirm = null; });
  const loaded = p.waitForEvent('load').catch((e) => { throw new Error('round8210-download-history-skips-unusable-rows: the page\'s load event never fired within its timeout - the state this guard reads below comes after that load, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.locator('#libImportFile').setInputFiles({ name: 'dl.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(incoming)) });
  await p.waitForTimeout(2500);
  const line = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-lastrestore.v1') || 'null') || {}).text || '');
  assert.match(line, /Downloads restored: 2/, 'the restore counts the two rows it could keep: ' + line);
  await loaded; await p.waitForFunction(() => window.__vpMainOk325);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-dl-hist') || '[]'));
  assert.equal(stored.length, 4, 'two rows were already here and two came back: ' + JSON.stringify(stored.map(r => r.url)));
  assert.ok(stored.every(r => r && typeof r.url === 'string' && r.url), 'no row without a usable link reached the store: ' + JSON.stringify(stored.map(r => r.url)));
  assert.ok(stored.some(r => r.url === c.url) && stored.some(r => r.url === d.url), 'both real imported rows are in the store');
  assert.deepEqual(errors, []);
  console.log('PASS the recent downloads card, copy, text file, backup and restore all skip rows that cannot be downloaded');
}).catch(e => { console.error(e); process.exitCode = 1; });
