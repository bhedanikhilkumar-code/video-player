// Round 12822 (playlists lane): one video has one name. The Compare panel, the Session run sheet and the bookmarks export
// printed the stored title instead of the name the person gave the video. This guard names a video, then reads the name off
// all three and requires each to be the name the app itself reports.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true,
      customNames480: { bbbbbbbbbbb: 'My lecture', ccccccccccc: 'Other lecture' } }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Stored gym title' }] },
      { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Stored hindi title' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [
      { id: 'bbbbbbbbbbb', title: 'Stored gym title', dur: 600 }, { id: 'ccccccccccc', title: 'Stored hindi title', dur: 600 }] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const appName = await p.evaluate(() => ({ custom: window.customName480('bbbbbbbbbbb'), other: window.customName480('ccccccccccc') }));
  console.log('APP NAME: ' + JSON.stringify(appName));
  await p.evaluate(() => { const b = document.querySelector('[aria-label="Compare: gym"]'); b.click(); });
  await p.waitForSelector('#plCompare202', { timeout: 5000 });
  await p.waitForTimeout(400);
  const compare = await p.evaluate(() => {
    const d = document.getElementById('plCompare202');
    return { heads: Array.prototype.slice.call(d.querySelectorAll('h3')).map(h => h.textContent.trim()),
      lists: Array.prototype.slice.call(d.querySelectorAll('ul')).map(u => Array.prototype.slice.call(u.children).map(li => li.textContent.trim())) };
  });
  console.log('COMPARE: ' + JSON.stringify(compare));
  await p.evaluate(() => { document.getElementById('plCompare202').close(); });
  await p.evaluate(() => { document.getElementById('sessionSheet').open = true; });
  await p.waitForTimeout(400);
  await p.evaluate(() => { const s = document.getElementById('sheetSource'); const o = Array.prototype.slice.call(s.options).filter(x => x.textContent.trim() === 'gym')[0]; s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(400);
  const sheet = await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#sheetRows strong')).map(x => x.textContent.trim()));
  console.log('SHEET: ' + JSON.stringify(sheet));
  await p.evaluate(() => { window.__cap = null; const o = URL.createObjectURL; URL.createObjectURL = function (b) { window.__cap = b; return o.call(URL, b); }; });
  await p.evaluate(() => { const c = document.getElementById('bmExpCard'); if (c) c.open = true; });
  await p.waitForTimeout(200);
  await p.click('#bmExpBtn');
  await p.waitForTimeout(400);
  const bm = await p.evaluate(async () => (window.__cap ? await window.__cap.text() : ''));
  console.log('BOOKMARKS has My lecture: ' + bm.indexOf('My lecture') + ' | first titles: ' + JSON.stringify((bm.match(/<DT><A [^>]*>([^<]*)</g) || []).slice(0, 3)));
  const flat = JSON.stringify(compare.lists);
  assert.ok(flat.indexOf('My lecture') >= 0, 'the Compare panel names the video the way the app does everywhere else - the app calls it "My lecture" and the panel printed ' + flat);
  assert.ok(JSON.stringify(sheet).indexOf('My lecture') >= 0, 'the run sheet names the video the way the app does everywhere else - the app calls it "My lecture" and the sheet printed ' + JSON.stringify(sheet));
  assert.ok(bm.indexOf('My lecture') >= 0, 'the bookmarks export names the video the way the app does everywhere else: the file does not hold it');
});
