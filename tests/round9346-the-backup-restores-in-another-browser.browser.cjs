// Round 9346: "Export backup ... and Import backup to load everything on another device or browser" - driven across two
// browsers that share nothing.
//
// The import asks before it changes anything: a glass dialog names what the file would add and says "Nothing changes
// until you confirm". This test answers it, because a person would. (The first run of this test did not, and read as "the
// import does nothing" - the same shape of mistake as the moment dialog in round 9335.)
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise((res) => srv.listen(0, res));
  const origin = 'http://localhost:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const saved = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vp9346-')), 'backup.json');
  const seed = (page) => page.evaluate(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  const press = async (page, k) => {
    await page.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await page.keyboard.press(k);
    await page.waitForTimeout(600);
  };
  let before;
  try {
    // Browser one: the device being left behind.
    const one = await browser.newContext();
    const p1 = await one.newPage();
    await p1.goto(origin + '/index.html', { waitUntil: 'load', timeout: 60000 });
    await p1.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await seed(p1);
    await p1.reload({ waitUntil: 'load', timeout: 60000 });
    await p1.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p1.evaluate(() => { const li = document.getElementById('linkInput'); li.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
    await stubYouTube(p1);
    await press(p1, 'h');
    await press(p1, 'e');
    await press(p1, 'd');
    before = await p1.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { favs: (lib.favs || []).length, queue: (lib.queue || []).length, theme: document.documentElement.getAttribute('data-theme') };
    });
    assert.equal(before.favs, 1, 'browser one has a favourite');
    assert.equal(before.queue, 1, 'and a queue entry');
    const downloadPromise = p1.waitForEvent('download', { timeout: 15000 });
    await p1.evaluate(() => document.getElementById('libExport').click());
    const download = await downloadPromise;
    await download.saveAs(saved);
    await one.close();

    // Browser two: has never seen the app.
    const two = await browser.newContext();
    const p2 = await two.newPage();
    await p2.goto(origin + '/index.html', { waitUntil: 'load', timeout: 60000 });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await seed(p2);
    await p2.reload({ waitUntil: 'load', timeout: 60000 });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const fresh = await p2.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { favs: (lib.favs || []).length, queue: (lib.queue || []).length };
    });
    assert.equal(fresh.favs, 0, 'browser two starts with nothing');

    await p2.setInputFiles('#libImportFile', saved);
    await p2.waitForTimeout(1500);
    const asked = await p2.evaluate(() => {
      const bg = document.getElementById('vpAskBg');
      return bg ? bg.textContent.replace(/\s+/g, ' ').trim().slice(0, 120) : null;
    });
    assert.ok(asked, 'the import asks before it changes anything');
    const answered = await p2.evaluate(() => {
      const btns = [...document.querySelectorAll('#vpAskBg button')];
      const ok = btns[btns.length - 1];
      if (ok) { ok.click(); return ok.textContent.trim(); }
      return null;
    });
    assert.ok(answered, 'and the dialog has a confirm button (' + answered + ')');
    // The import says what it restored, then reloads the page to apply the settings - so the line is read as it appears,
    // not after the reload has wiped it.
    let said = '';
    for (let i = 0; i < 20 && !/Imported/.test(said); i++) {
      await p2.waitForTimeout(250);
      said = await p2.evaluate(() => (document.getElementById('libBackupMsg') || {}).textContent || '');
    }
    assert.match(said, /Imported 1 queued, 1 favourite/, 'the panel names what it restored: "' + said + '"');
    await p2.waitForTimeout(3000);
    const after = await p2.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      return { favs: (lib.favs || []).length, queue: (lib.queue || []).length, theme: document.documentElement.getAttribute('data-theme'),
        note: (document.getElementById('libBackupMsg') || {}).textContent };
    });
    await two.close();
    assert.equal(after.favs, 1, 'the favourite arrived (' + after.favs + ')');
    assert.equal(after.queue, 1, 'the queue entry arrived (' + after.queue + ')');
    assert.equal(after.theme, before.theme, 'and the theme setting arrived (' + after.theme + ' vs ' + before.theme + ')');
    assert.match(said, /Settings restored/, 'and says the settings came back too: "' + said + '"');
    console.log('Round 9346: exported ' + download.suggestedFilename() + ', asked "' + asked.slice(0, 60) + '...", confirmed with "' + answered + '", and browser two ended with favourites ' + after.favs + ', queue ' + after.queue + ', theme ' + after.theme + ' - panel said: "' + said + '"');
  } finally {
    await browser.close();
    await new Promise((res) => srv.close(res));
  }
  process.exit(0);
})();
