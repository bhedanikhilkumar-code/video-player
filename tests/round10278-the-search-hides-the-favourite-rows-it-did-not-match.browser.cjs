// Round 10278 (worker 5, search box): the search hides the favourite rows it did not match.
//
// The library search filters every list as you type, and the line beside the box counts what it found. The favourites
// list is the one list whose painter draws only the matching rows (round 9882, for speed at 10,000 favourites), and that
// painter only runs when something re-renders the library - typing in the box does not. So the box's own pass met the
// full list, paired row i against the i-th match, and left every favourite row on screen: "Nothing matches. Try another
// word." above two favourite rows, and "Showing 1 of 5 · Favourites 1" above the two it said it had narrowed to one.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test
// opens the panel with the app's own window.vpExpandSection rather than arriving there by loading a video.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];
const FAV = [{ id: 'ddddddddddd', title: 'Kite' }, { id: 'eeeeeeeeeee', title: 'Lamp' }];
const KITE = 'ddddddddddd', LAMP = 'eeeeeeeeeee';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: FAV }), 'utf8') });
    // Round 13501 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);
    // the panel this harness cannot arrive at by loading a video: opened directly, once
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(500);

    const snap = () => p.evaluate((ids) => {
      const row = (vid) => { const li = document.querySelector('#favList .lib-item[data-vid="' + vid + '"]');
        if (!li) return { present: false };
        return { present: true, shown: li.getClientRects().length > 0, display: li.style.display || getComputedStyle(li).display }; };
      const q = [...document.querySelectorAll('#queueList .lib-item')].map((li) => li.getClientRects().length > 0);
      return { msg: document.getElementById('libSearchMsg').textContent.trim(), kite: row(ids[0]), lamp: row(ids[1]), queueShown: q.filter(Boolean).length, queueRows: q.length };
    }, [KITE, LAMP]);

    const box = p.locator('#libSearch');
    await box.click();

    await box.fill('kite'); await p.waitForTimeout(900);
    const kite = await snap();
    assert.equal(kite.kite.shown, true, 'the favourite the word matches stays on screen: ' + JSON.stringify(kite.kite) + ' line "' + kite.msg + '"');
    assert.equal(kite.lamp.shown, false, 'the favourite the word does not match is hidden: ' + JSON.stringify(kite.lamp) + ' line "' + kite.msg + '"');
    assert.equal(kite.queueShown, 0, 'no queue row survives a word none of them contain: ' + kite.queueShown + ' of ' + kite.queueRows);

    await box.fill('zzz'); await p.waitForTimeout(900);
    const zzz = await snap();
    assert.match(zzz.msg, /Nothing matches/i, 'the line says the word matched nothing: "' + zzz.msg + '"');
    assert.equal(zzz.kite.shown, false, 'no favourite row stays under a line that says nothing matches (Kite): ' + JSON.stringify(zzz.kite));
    assert.equal(zzz.lamp.shown, false, 'no favourite row stays under a line that says nothing matches (Lamp): ' + JSON.stringify(zzz.lamp));

    await box.fill(''); await p.waitForTimeout(900);
    const cleared = await snap();
    assert.equal(cleared.kite.shown, true, 'clearing the box brings the first favourite back: ' + JSON.stringify(cleared.kite));
    assert.equal(cleared.lamp.shown, true, 'clearing the box brings the second favourite back: ' + JSON.stringify(cleared.lamp));
    assert.equal(cleared.queueShown, 3, 'clearing the box brings all three queue rows back: ' + cleared.queueShown);

    console.log('ok: "kite" hid Lamp and kept Kite | "zzz" hid both under "Nothing matches" | cleared showed ' + cleared.queueShown + ' queue rows and both favourites');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
