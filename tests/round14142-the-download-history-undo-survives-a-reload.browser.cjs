// Round 14142 (w19): the download history's undo survives a reload, like the library's clears do.
// Measured before this round: clearing the download history offers Undo, and after a reload the note and its chip are
// gone with the store empty - the rows are only in the page that cleared them.
const R = __dirname + '/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const ROWS = [
    { url: 'https://youtu.be/aaaaaaaaaaa', kind: 'mp4', t: Date.now() - 3000, title: 'One' },
    { url: 'https://youtu.be/bbbbbbbbbbb', kind: 'mp4', t: Date.now() - 2000, title: 'Two' },
    { url: 'https://youtu.be/ccccccccccc', kind: 'mp3', t: Date.now() - 1000, title: 'Three' }
  ];
  const rows = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-dl-hist') || '[]')).map((r) => r.url); } catch (e) { return null; } });
  const chip = () => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const b = [...document.querySelectorAll('button,a')].filter(vis).find((x) => /undo \(alt\+z\)/i.test(x.textContent || ''));
    return b ? { label: String(b.textContent || '').trim(), aria: String(b.getAttribute('aria-label') || '') } : null;
  });

  await boot();
  await p.evaluate((seed) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-dl-hist', JSON.stringify(seed));
  }, ROWS);
  await boot();
  await p.waitForTimeout(900);
  const before = await rows();
  assert.equal(before.length, 3, 'three download-history rows before the clear: ' + JSON.stringify(before));

  await p.evaluate(() => { window.vpConfirm = async () => true; });
  await p.evaluate(() => { const b = document.getElementById('dlHistClear'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(1000);
  const cleared = await rows();
  assert.equal(cleared.length, 0, 'the clear emptied the history: ' + JSON.stringify(cleared));
  const chipNow = await chip();
  assert.ok(chipNow, 'the clear offers its undo on the page that cleared: ' + JSON.stringify(chipNow));

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(4200);
  const stillEmpty = await rows();
  assert.equal(stillEmpty.length, 0, 'the reload shows the history still cleared: ' + JSON.stringify(stillEmpty));
  const chipReloaded = await chip();
  assert.ok(chipReloaded, 'the undo of the download-history clear is still offered after a reload: ' + JSON.stringify(chipReloaded));

  await Promise.all([
    p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => null),
    p.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
      const b = [...document.querySelectorAll('button,a')].filter(vis).find((x) => /undo \(alt\+z\)/i.test(x.textContent || ''));
      if (b) b.click();
    })
  ]);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
  await p.waitForTimeout(2600);
  const back = await rows();
  assert.equal(back.length, 3, 'the undo puts the three rows back after the reload: ' + JSON.stringify(back));
  console.log('PASS dlhist-undo-reload chipAfterReload=' + JSON.stringify(chipReloaded) + ' rowsBack=' + JSON.stringify(back));
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
