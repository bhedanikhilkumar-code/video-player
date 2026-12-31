// Round 9427: the media import's add line counted a duplicate and a full shelf as one number - "Already saved or no room:
// 2" - so a person importing a playlist into a full shelf was told only that something was skipped, never which problem to
// fix. The cap is counted on its own now and named with the sentence the shelf itself uses.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const shelf = [];
    for (let i = 0; i < 19; i++) shelf.push({ name: 'L' + i, url: 'https://example.com/l' + i + '.mp4' });
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify(shelf));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const o = document.getElementById('tourOverlay'); if (o) { try { o.hidePopover(); } catch (e) {} if (o.parentNode) o.remove(); } const c = document.getElementById('mediaImport347'); if (c) c.open = true; });
  // one link fits, two do not: the shelf holds 19 and holds 20 at most
  await p.evaluate(() => {
    document.getElementById('mediaImportText347').value = 'https://example.com/new1.mp4\nhttps://example.com/new2.mp4\nhttps://example.com/new3.mp4';
    document.getElementById('mediaImportPreview347').click();
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById('mediaImportAdd347').click());
  await p.waitForTimeout(400);
  const out = await p.evaluate(() => ({
    msg: (document.getElementById('mediaImportMsg347') || {}).textContent || '',
    shelf: JSON.parse(localStorage.getItem('vp-media-shelf346.v1') || '[]').length,
  }));
  assert.equal(out.shelf, 20, 'one link fitted and two did not: ' + out.shelf);
  assert.match(out.msg, /Links added: 1/, 'the line still says what landed: ' + JSON.stringify(out.msg));
  assert.match(out.msg, /Remove one before adding another/, 'and names the cap as the reason, not just that something was skipped: ' + JSON.stringify(out.msg));
  console.log('PASS the media import names the shelf cap (' + out.msg.slice(0, 160) + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
