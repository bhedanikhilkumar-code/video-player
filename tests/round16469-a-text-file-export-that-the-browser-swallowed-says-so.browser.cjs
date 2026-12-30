// Round 16469 (w19): the playlists text file said it was saved even when the browser wrote nothing.
//
// The export builds a blob, appends an <a download>, clicks it, and then said "1 playlist saved as a text file." - a
// confident claim about a file. A browser can swallow that click with no throw and no file, so the sentence was a claim
// about nothing. Round 14900 fixed exactly this for the backup alone ("Backup download started" plus a fallback naming the
// Copy chip in the same row); this is the same shape for the playlists export.
//
// The swallow is driven for real: HTMLAnchorElement.prototype.click becomes a no-op, so the app's own code runs to the end
// and nothing is downloaded. The guard proves the stub installed before it reads a result, then holds three things: the
// note says the download started, it does not claim the file was saved, and the copy chip the fallback names really is on
// the row the export chip sits in.
const test = require('node:test');
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-16469-seeded')) {
        localStorage.setItem('vp-16469-seeded', '1');
        localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Alpha', items: [{ id: 'aaaaaaaaaaa', title: 'A one' }] }]));
      }
    } catch (e) {}
    window.__anchorClicks = 0;
    try { HTMLAnchorElement.prototype.click = function () { window.__anchorClicks++; }; } catch (e) {}
  });

  await boot();
  await p.waitForTimeout(2500);

  // premise: the swallow is installed
  const stub = await p.evaluate(() => { const a = document.createElement('a'); a.click(); return window.__anchorClicks === 1; });
  assert.equal(stub, true, 'premise: the anchor click is swallowed, so nothing is really downloaded');

  await p.evaluate(() => { window.__anchorClicks = 0; const b = document.getElementById('plAllTxtBtn'); if (b) b.click(); });
  await p.waitForTimeout(1300);

  const out = await p.evaluate(() => ({
    said: ((document.getElementById('plMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    clicks: window.__anchorClicks,
    copyChip: (() => {
      const b = document.getElementById('plAllCopyBtn');
      return b ? { text: (b.textContent || '').trim(), vis: !!b.getClientRects().length } : null;
    })(),
  }));
  console.log('round16469: ' + JSON.stringify(out));

  assert.equal(out.clicks, 1, 'the export did try to download, saw ' + out.clicks + ' anchor click(s)');
  assert.match(out.said, /Started the text file download\./,
    'the export says the download started, saw ' + JSON.stringify(out.said));
  assert.doesNotMatch(out.said, /saved as a text file/i,
    'and it does not claim the file was saved, saw ' + JSON.stringify(out.said));
  assert.ok(out.copyChip && out.copyChip.vis && /copy all playlists/i.test(out.copyChip.text),
    'the fallback names a chip that is really on that row, saw ' + JSON.stringify(out.copyChip));
}).catch((e) => { console.error(e); process.exitCode = 1; });
