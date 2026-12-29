// Run with: node tests/round9229-the-queue-lock-and-the-favourite-pin-do-not-share-a-glyph.browser.cjs
//
// Round 9228 measured that the queue's 📌 protects a row from the clean-up chips rather than giving it priority, while
// the same 📌 on a favourite or a Watch later row floats it to the top. One emoji, two meanings, and only one of them
// written where a sighted person reads it. The owner's call: the queue keeps its own glyph - a lock - and the pin stays
// for "floats to the top", with the words to match ("Locked in the queue - clean-up chips keep it").
//
// This test is the part a later round could quietly undo: the two chips must not render the same icon again. It reads
// the glyph from the queue row's pin-chip and from a favourite row's pin-chip, and requires them to differ, each to be
// non-empty, and the queue's words to have moved with it.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8649;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
const SEED = { favs: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }], queue: [], hist: [] };
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(({ seed }) => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('vp-library.v1', JSON.stringify(seed)); }
    }, { seed: SEED });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 140)));
    await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    // The queue rows come from the favourites, so both lists are on screen at once.
    await p.evaluate(() => document.getElementById('favQueueBtn').click());
    await p.waitForTimeout(1200);

    const icons = await p.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      const qLen = (lib.queue || []).length;
      const rows = [...document.querySelectorAll('li.lib-item')];
      const queueRows = rows.slice(0, qLen);
      const favRows = rows.slice(qLen);
      // Round 16245 (lane w27): the app draws an emoji chip as an inline SVG (the vp-ic pass replaces the text), so
      // the chip's textContent is empty and this guard's premise failed on a page that still shows two different icons.
      // The icon is the SVG's own shape now; the text stays as the fallback for a page that has not been converted.
      const glyph = (li) => {
        const b = li.querySelector('.pin-chip');
        if (!b) return null;
        const svg = b.querySelector('svg');
        const shape = svg ? (svg.innerHTML || '').replace(/\s+/g, ' ').trim() : '';
        return shape || (b.textContent || '').trim() || null;
      };
      const aria = (li) => { const b = li.querySelector('.pin-chip'); return b ? b.getAttribute('aria-label') : null; };
      return { queueLen: qLen, favLen: favRows.length,
        queueGlyph: queueRows[0] ? glyph(queueRows[0]) : null, queueAria: queueRows[0] ? aria(queueRows[0]) : null,
        favGlyph: favRows[0] ? glyph(favRows[0]) : null, favAria: favRows[0] ? aria(favRows[0]) : null };
    });

    // The premises: there really are rows in both lists, each with a pin chip.
    assert.equal(icons.queueLen > 0 && icons.favLen > 0, true, 'the premise holds: the queue and the favourites both have rows (' + JSON.stringify(icons) + ')');
    assert.ok(icons.queueGlyph && icons.favGlyph, 'the premise holds: both rows carry a pin chip (' + JSON.stringify(icons) + ')');

    assert.notEqual(icons.queueGlyph, icons.favGlyph, 'the queue chip and the favourite chip do not render the same icon (queue "' + icons.queueGlyph + '" vs favourite "' + icons.favGlyph + '")');
    assert.match(icons.queueAria || '', /Lock/i, 'the queue chip says lock in its own words (' + icons.queueAria + ')');
    assert.match(icons.favAria || '', /Pin/i, 'the favourite chip still says pin (' + icons.favAria + ')');

    // And the words moved with the glyph: the toast after a tap is the locked sentence.
    // The tap itself: it toggles the row, and the sentence it says is the locked one. The toast is a queue in this
    // app, so the sentence is read from the page's own source in all three languages rather than racing a toast that
    // may still be showing the queue-add note.
    await p.locator('li.lib-item .pin-chip').first().click({ timeout: 10000 });
    await p.waitForTimeout(900);
    const tapped = await p.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      const row = document.querySelector('li.lib-item .pin-chip');
      return { pinned: !!(lib.queue && lib.queue[0] && lib.queue[0].pin), pressed: row ? row.getAttribute('aria-pressed') : null };
    });
    assert.equal(tapped.pinned, true, 'the tap locks the row (' + JSON.stringify(tapped) + ')');
    assert.equal(tapped.pressed, 'true', 'and the chip reports itself pressed (' + JSON.stringify(tapped) + ')');

    const words = await p.evaluate(async () => {
      // The table lives in the bundle the page names, and the other two languages are stored as \uXXXX escapes, so the
      // entry is found by its English key and each value is decoded before it is judged.
      const srcs = await Promise.all([...document.querySelectorAll('script[src]')].map((el) => fetch(el.getAttribute('src')).then((r) => r.text()).catch(() => '')));
      const src = srcs.join('');
      const m = /"Locked in the queue - clean-up chips keep it\."\s*:\s*\["((?:[^"\\]|\\.)*)",\s*"((?:[^"\\]|\\.)*)"\]/.exec(src);
      const decode = (v) => { try { return JSON.parse('"' + v + '"'); } catch (e) { return ''; } };
      const hi = m ? decode(m[1]) : '';
      const gu = m ? decode(m[2]) : '';
      // The letters of "lock" in each script, built from code points so this file needs no script of its own. The vowel
      // sign in લૉક is easy to get wrong by hand, so the check is the two consonants - what matters is that the
      // sentence is really in that script and really the locked one, not that this file reproduces a matra.
      const HI_L = String.fromCharCode(0x0932), HI_K = String.fromCharCode(0x0915);
      const GU_L = String.fromCharCode(0x0ab2), GU_K = String.fromCharCode(0x0a95);   // લ and ક
      return {
        en: /Locked in the queue - clean-up chips keep it/.test(src),
        entry: !!m, hi, gu,
        hiSaysLock: hi.indexOf(HI_L) >= 0 && hi.indexOf(HI_K) >= 0 && hi !== gu,
        guSaysLock: gu.indexOf(GU_L) >= 0 && gu.indexOf(GU_K) >= 0 && gu !== hi,
        oldPinSentence: /Pinned in the queue - clean-up chips keep it/.test(src)
      };
    });
    assert.equal(words.en, true, 'the sentence in English says locked');
    assert.equal(words.entry, true, 'the table carries the locked sentence with both other languages (' + JSON.stringify(words).slice(0, 200) + ')');
    assert.equal(words.hiSaysLock, true, 'the Hindi sentence carries the lock word (' + words.hi + ')');
    assert.equal(words.guSaysLock, true, 'the Gujarati sentence carries the lock word (' + words.gu + ')');
    assert.equal(words.oldPinSentence, false, 'the old pinned sentence is gone');

    assert.deepEqual(errors, [], 'no page error (' + JSON.stringify(errors) + ')');
    console.log('ok: queue chip "' + icons.queueGlyph + '" (' + icons.queueAria + ') vs favourite chip "' + icons.favGlyph + '" (' + icons.favAria + '); the tap locks the row and the sentence reads locked in all three languages');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });
