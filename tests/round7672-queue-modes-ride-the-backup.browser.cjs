// Run: node tests/round7672-queue-modes-ride-the-backup.browser.cjs
// Round 7672: Shuffle, Repeat queue and Auto-next are preferences the user sets, and the export writes them into
// settings.queueModes while the import restores them - but nothing tested that, so a refactor dropping either side
// would reset all three on a restore and no test would notice. This is that guard.
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const A = 'aaaaaaaaaaa', B = 'bbbbbbbbbbb';
(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise(res => srv.listen(0, res));
  const origin = 'http://localhost:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block', acceptDownloads: true });
    await ctx.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    const boot = async q => { await p.goto(origin + '/?cb=' + q, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.__vpMainOk325); };
    await boot('qm1');
    // a non-default mix: shuffle on, repeat off, auto-next off
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'a' }, { id: 'bbbbbbbbbbb', title: 'b' }], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-queue-modes.v1', JSON.stringify({ shuffle: true, repeat: false, auto: false }));
    });
    await boot('qm2');
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed')).catch(() => false)) await p.locator('#library .sec-toggle').click();
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 20000 }), p.locator('#libExport').click()]);
    const file = await dl.path();
    const bk = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual(bk.settings && bk.settings.queueModes, { shuffle: true, repeat: false, auto: false }, 'the export writes the three queue modes: ' + JSON.stringify(bk.settings && bk.settings.queueModes));
    // restore into a clean profile that starts with the default mix (all on except shuffle)
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-queue-modes.v1', JSON.stringify({ shuffle: false, repeat: true, auto: true }));
    });
    await boot('qm3');
    await p.setInputFiles('#libImportFile', file);
    await p.waitForTimeout(900);
    /* Round 17116 (w3): this pressed the confirm in a twenty-try loop and never checked the press landed, so a card
       that had not painted yet left the guard measuring an import that never happened and blaming the app for the
       chips. The press reports whether it found the button, and the guard fails on that instead. */
    const pressed = await p.evaluate(() => {
      const bg = document.getElementById('vpAskBg');
      if (!bg) return false;
      const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Import');
      if (!b) return false;
      b.click();
      return true;
    });
    assert.ok(pressed, 'the import confirm was on screen to press');
    await p.waitForTimeout(2500);
    const out = await p.evaluate(() => {
      const st = k => { const el = document.getElementById(k); return el ? { pressed: el.getAttribute('aria-pressed'), text: (el.textContent || '').trim() } : null; };
      let stored = null; try { stored = JSON.parse(localStorage.getItem('vp-queue-modes.v1') || 'null'); } catch (e) {}
      return { shuffle: st('shuffleQueueBtn'), repeat: st('repeatQueueBtn'), auto: st('autoNextBtn'), stored };
    });
    assert.deepEqual(out.stored, { shuffle: true, repeat: false, auto: false }, 'the restore keeps the saved modes in the store: ' + JSON.stringify(out.stored));
    assert.equal(out.shuffle && out.shuffle.pressed, 'true', 'Shuffle reads on after the restore: ' + JSON.stringify(out.shuffle));
    assert.equal(out.repeat && out.repeat.pressed, 'false', 'Repeat queue reads off after the restore: ' + JSON.stringify(out.repeat));
    assert.equal(out.auto && out.auto.pressed, 'false', 'Auto-next reads off after the restore: ' + JSON.stringify(out.auto));
    assert.deepEqual(errors, []);
    console.log('PASS shuffle, repeat and auto-next ride the backup and come back on a restore');
  } finally { await browser.close(); await new Promise(r => srv.close(r)); }
})().catch(e => { console.error(e); process.exitCode = 1; });
