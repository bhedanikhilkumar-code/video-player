// Round 16490 (w19): the moments text file said it was saved even when the browser wrote nothing.
//
// Same shape as rounds 16469 (playlists) and 16477 (recent downloads): the chip builds a blob, appends an <a download>,
// clicks it, and then said "All moments saved as a text file". A browser can swallow that click with no throw and no file
// (round 14900 fixed exactly this for the backup), so the sentence claimed a file nobody wrote.
//
// The fixture is one seeded vp-marks.v1 entry - that is the store the export's own gate reads ("No moments saved yet."
// otherwise) and it needs no video to be open, which is why this path is cheaper to stand up than it looked.
const test = require('node:test');
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-16490-seeded')) {
        localStorage.setItem('vp-16490-seeded', '1');
        localStorage.setItem('vp-marks.v1', JSON.stringify({ r16490momo1: [{ t: 12, name: 'hit' }] }));
      }
    } catch (e) {}
    window.__anchorClicks = 0;
    try { HTMLAnchorElement.prototype.click = function () { window.__anchorClicks++; }; } catch (e) {}
  });

  await boot();
  await p.waitForTimeout(2500);

  const stub = await p.evaluate(() => { const a = document.createElement('a'); a.click(); return window.__anchorClicks === 1; });
  assert.equal(stub, true, 'premise: the anchor click is swallowed, so nothing is really downloaded');

  const chip = await p.evaluate(() => {
    const b = document.getElementById('markTxtBtn');
    return b ? { exists: true, disabled: !!b.disabled } : null;
  });
  assert.ok(chip && chip.disabled === false, 'premise: the moments export chip is there and live, saw ' + JSON.stringify(chip));

  await p.evaluate(() => { window.__anchorClicks = 0; document.getElementById('markTxtBtn').click(); });
  await p.waitForTimeout(1300);

  const out = await p.evaluate(() => ({
    clicks: window.__anchorClicks,
    said: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    copyChip: (() => {
      const b = document.getElementById('markCopyBtn');
      return b ? { text: (b.textContent || '').trim(), vis: !!b.getClientRects().length } : null;
    })(),
  }));
  console.log('round16490: ' + JSON.stringify(out));

  assert.equal(out.clicks, 1, 'the export did try to download, saw ' + out.clicks + ' anchor click(s)');
  assert.match(out.said, /Started the text file download\./,
    'the export says the download started, saw ' + JSON.stringify(out.said));
  assert.doesNotMatch(out.said, /saved as a text file/i,
    'and it does not claim the file was saved, saw ' + JSON.stringify(out.said));
  assert.ok(out.copyChip && /copy list/i.test(out.copyChip.text),
    'the fallback names a chip that is really on that row, saw ' + JSON.stringify(out.copyChip));
}).catch((e) => { console.error(e); process.exitCode = 1; });
