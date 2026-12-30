// Round 16493 (w19): the continue-watching text file said it was saved even when the browser wrote nothing.
//
// Last of the export family after rounds 16469 (playlists), 16477 (recent downloads) and 16490 (moments). The chip builds a
// blob, appends an <a download>, clicks it, and then said "Continue watching saved as a text file". A browser can swallow
// that click with no throw and no file (round 14900 fixed exactly this for the backup), so the sentence claimed a file
// nobody wrote.
//
// The fixture is one history row that the card's own rule counts as half watched: id, title, t >= 10, dur > 0 and
// t < dur - 5. Without dur the row is stored but never reaches the rotation, and the chip answers "Nothing to continue
// yet." - which is what a first attempt measured.
const test = require('node:test');
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-16493-seeded')) {
        localStorage.setItem('vp-16493-seeded', '1');
        localStorage.setItem('vp-library.v1', JSON.stringify({
          queue: [], favs: [], later: [], pls: [],
          hist: [{ id: 'r16493cont1', title: 'Half watched', t: 30, dur: 300, at: Date.now() - 3600000 }],
        }));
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
    const b = document.getElementById('contTxtBtn');
    return b ? { vis: !!b.getClientRects().length, disabled: !!b.disabled } : null;
  });
  assert.ok(chip && chip.vis && chip.disabled === false,
    'premise: the continue-watching export chip is on the page and live, saw ' + JSON.stringify(chip));

  await p.evaluate(() => { window.__anchorClicks = 0; document.getElementById('contTxtBtn').click(); });
  await p.waitForTimeout(1300);

  const out = await p.evaluate(() => ({
    clicks: window.__anchorClicks,
    said: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    copyChip: (() => {
      const b = document.getElementById('contCopyBtn');
      return b ? { text: (b.textContent || '').trim(), vis: !!b.getClientRects().length } : null;
    })(),
  }));
  console.log('round16493: ' + JSON.stringify(out));

  assert.equal(out.clicks, 1, 'the export did try to download, saw ' + out.clicks + ' anchor click(s)');
  assert.match(out.said, /Started the text file download\./,
    'the export says the download started, saw ' + JSON.stringify(out.said));
  assert.doesNotMatch(out.said, /saved as a text file/i,
    'and it does not claim the file was saved, saw ' + JSON.stringify(out.said));
  assert.ok(out.copyChip && /copy list/i.test(out.copyChip.text),
    'the fallback names a chip that is really on that row, saw ' + JSON.stringify(out.copyChip));
}).catch((e) => { console.error(e); process.exitCode = 1; });
