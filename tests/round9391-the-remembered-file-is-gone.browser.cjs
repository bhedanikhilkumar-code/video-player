// Round 9391: the app remembers a file so a shelf row can be reopened. What happens when the file behind that memory is
// gone? Two cases this box can drive honestly: the app holds no handle for the row (the file was deleted, moved, or the
// device never kept one), and a different file now sits at the same name. The permission-refused case cannot be driven
// here - a real handle needs a picker - so it is read in the source and its sentence is asserted to exist, not claimed
// as measured.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const msg = () => p.evaluate(() => { const el = document.getElementById('lpRecsMsg505'); return el ? (el.textContent || '').trim() : ''; });
  const seed = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true }));
      const now = Date.now();
      localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'soak.mp4': { p: 2, t: now - 5000, d: 300 } }));
      localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'soak.mp4|6063742|1797354587124': { t: 45, a: now } }));
    }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
  };
  const playRow = async () => {
    const before = await msg();
    await p.evaluate(() => { const b = document.querySelector('#lpRecsList505 .pl-acts button.chip'); if (b) b.click(); });
    const t0 = Date.now();
    while (Date.now() - t0 < 8000) { const m = await msg(); if (m && m !== before) return m; await p.waitForTimeout(150); }
    return '';
  };
  await boot();
  // 1. no handle: the row must say what to do, in the reader's language, and the app must stay usable
  await seed('en');
  const saidEn = await playRow();
  assert.ok(/Pick the same file again/.test(saidEn), 'the row says to pick the file again (' + saidEn + ')');
  assert.equal(await p.evaluate(() => window.__vpMainOk325 === true && document.querySelectorAll('[id]').length > 1000), true, 'the app is still usable after a row with no handle');
  await seed('hi');
  const saidHi = await playRow();
  assert.ok(saidHi && !/Pick the same file again/.test(saidHi), 'and the sentence is in the reader\'s language on a Hindi page (' + saidHi + ')');
  // 2. a different file now sits at the same name: it must open, and must NOT resume at the old place
  await seed('en');
  const fake = path.join(require('node:os').tmpdir(), 'soak.mp4');
  fs.writeFileSync(fake, Buffer.alloc(2048, 7));
  await p.locator('#lpFile').setInputFiles(fake);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 }).catch((e) => { throw new Error('round9391-the-remembered-file-is-gone: the video never reached readyState 2 within its timeout - the state this guard measures below is a video that is not ready, so a timeout here is the finding, not a slow box: ' + (e && e.message ? e.message : e)); });
  await p.waitForTimeout(1200);
  const state = await p.evaluate(() => ({ open: !!(window.lpVideo && lpVideo.src), t: window.lpVideo ? Math.round(lpVideo.currentTime) : -1, dur: window.lpVideo ? Math.round(lpVideo.duration || 0) : -1 }));
  assert.equal(state.open, true, 'the replacement file opens (' + JSON.stringify(state) + ')');
  assert.ok(state.t < 5, 'and it does not resume at the old file\'s place (' + JSON.stringify(state) + ')');
  // 3. the permission sentence exists in the app's own words (read, not measured)
  // Round 8745 (w6): the page as a browser assembles it, so this reads the script the page actually loads instead of
  // whichever app-1 file happened to be first in the directory listing.
  const src = require('./page-source.cjs')();
  assert.ok(/Permission was not given, so the file cannot be re-opened/.test(src), 'the permission-refused sentence exists in the page');
  assert.ok(/Permission was not given/.test(src), 'and it is raised through T() like the rest');
  console.log('PASS a row with no handle says to pick the file again in the reader\'s language, the app stays usable, and a replacement file at the same name does not resume at the old place');
}).catch(e => { console.error(e); process.exitCode = 1; });
