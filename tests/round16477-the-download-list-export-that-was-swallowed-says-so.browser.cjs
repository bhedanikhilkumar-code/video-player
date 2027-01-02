// Round 16477 (w19): the recent-downloads text file said it was saved even when the browser wrote nothing.
//
// Same shape as round 16469 for the playlists export: the chip builds a blob, appends an <a download>, clicks it, and then
// said "Download list saved as a text file". A browser can swallow that click with no throw and no file (round 14900 fixed
// this for the backup), so the sentence was a claim about a file nobody wrote.
//
// The fixture is a seeded vp-dl-hist row (the store this card really reads - not vp-dl-done.v1, which is the finished-queue
// store round 13688 wrote): without it the chip answers "Nothing to copy yet." and never reaches the export.
const test = require('node:test');
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-16477-seeded')) {
        localStorage.setItem('vp-16477-seeded', '1');
        localStorage.setItem('vp-dl-hist', JSON.stringify([{ title: 'Ok one', kind: 'video', url: 'https://example.com/ok.mp4', at: Date.now() - 60000 }]));
      }
    } catch (e) {}
    window.__anchorClicks = 0;
    try { HTMLAnchorElement.prototype.click = function () { window.__anchorClicks++; }; } catch (e) {}
  });

  await boot();
  await p.waitForTimeout(2500);

  const stub = await p.evaluate(() => { const a = document.createElement('a'); a.click(); return window.__anchorClicks === 1; });
  assert.equal(stub, true, 'premise: the anchor click is swallowed, so nothing is really downloaded');

  const vis = await p.evaluate(() => {
    const b = document.getElementById('dlHistTxtBtn');
    return b ? !!b.getClientRects().length : false;
  });
  assert.equal(vis, true, 'premise: the recent-downloads export chip is on the page');

  await p.evaluate(() => { window.__anchorClicks = 0; document.getElementById('dlHistTxtBtn').click(); });
  await p.waitForTimeout(1300);

  const out = await p.evaluate(() => ({
    clicks: window.__anchorClicks,
    said: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    copyChip: (() => {
      const b = [...document.querySelectorAll('button')].find((x) => /Copy the recent downloads list/i.test(x.getAttribute('aria-label') || ''));
      return b ? { text: (b.textContent || '').trim(), vis: !!b.getClientRects().length } : null;
    })(),
  }));
  console.log('round16477: ' + JSON.stringify(out));

  assert.equal(out.clicks, 1, 'the export did try to download, saw ' + out.clicks + ' anchor click(s)');
  assert.match(out.said, /Started the text file download\./,
    'the export says the download started, saw ' + JSON.stringify(out.said));
  assert.doesNotMatch(out.said, /saved as a text file/i,
    'and it does not claim the file was saved, saw ' + JSON.stringify(out.said));
  assert.ok(out.copyChip && out.copyChip.vis && /copy list/i.test(out.copyChip.text),
    'the fallback names a chip that is really on that row, saw ' + JSON.stringify(out.copyChip));
}).catch((e) => { console.error(e); process.exitCode = 1; });
