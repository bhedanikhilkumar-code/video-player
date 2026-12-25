// Run with: node tests/round9202-a-pinned-row-survives-a-language-switch.browser.cjs
//
// A pin is a promise that outlives a session, and this app cycles English - Hindi - Gujarati in the header (#langBtn)
// without a reload. Round 371 fixed the Recently used group for exactly this fault (it stored a translated label, so a
// pick vanished on the next switch); pins are stored in vp-pal-pins.v1 and the source says they use the same stable keys.
// This measures it rather than trusting the comment: pin a row in English, switch twice, and read the pinned group each
// time - the row must still be there, its key unchanged, its label in the new language.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8556;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(2000);

    const pins = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-pal-pins.v1') || '[]'); } catch (e) { return ['<unreadable>']; } });
    const pinnedGroup = () => p.evaluate(() => {
      const caps = [...document.querySelectorAll('#vpPalList .vp-pal-grpcap')];
      const cap = caps.find((c) => /pin|पिन|પિન/i.test(c.textContent));
      if (!cap) return { found: false, captions: caps.map((c) => c.textContent.trim().slice(0, 20)) };
      // The rows of this group are the .vp-pal-item siblings between this caption and the next caption.
      const rows = [];
      let n = cap.nextElementSibling;
      while (n && !n.classList.contains('vp-pal-grpcap')) {
        if (n.classList && n.classList.contains('vp-pal-item')) rows.push(n.textContent.trim().replace(/\s+/g, ' ').slice(0, 60));
        n = n.nextElementSibling;
      }
      return { found: true, caption: cap.textContent.trim().slice(0, 20), rows };
    });
    const openFinder = async () => {
      await p.keyboard.press('Control+k');
      await p.waitForTimeout(400);
      await p.keyboard.type('subtitle');
      await p.waitForTimeout(500);
    };

    // Pin one row in English.
    await openFinder();
    const english = await p.evaluate(() => {
      const row = document.querySelector('#vpPalList .vp-pal-item');
      const pin = row ? row.querySelector('[class*="pin"], [data-pin], [aria-label*="pin" i]') : null;
      if (!pin) return null;
      const label = row.textContent.trim().replace(/\s+/g, ' ').replace(/☆|★/g, '').trim().slice(0, 50);
      pin.click();
      return label;
    });
    assert.ok(english, 'the row offers a pin control');
    await p.waitForTimeout(400);
    const pinsEn = await pins();
    assert.ok(pinsEn.length >= 1, 'the pin is stored (' + JSON.stringify(pinsEn).slice(0, 80) + ')');
    assert.ok(!new RegExp(english.split(' ').slice(0, 2).join(' '), 'i').test(String(pinsEn.join(' '))),
      'the stored pin is a key, not the English label ("' + pinsEn.join(',') + '" vs "' + english + '")');

    // The empty finder shows it in the pinned group.
    await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(600);
    const groupEn = await pinnedGroup();
    assert.equal(groupEn.found, true, 'the pinned group is there in English (captions: ' + (groupEn.captions || []).join(' | ') + ')');
    assert.equal(groupEn.rows.length, 1, 'with the pinned row in it ("' + (groupEn.rows[0] || '') + '")');
    const labelEn = groupEn.rows[0];
    await p.keyboard.press('Escape');
    await p.waitForTimeout(400);

    // Switch to Hindi through the header control, then read the group again.
    await p.click('#langBtn');
    await p.waitForTimeout(1200);
    const langNow = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').lang; } catch (e) { return null; } });
    assert.equal(langNow, 'hi', 'the header control switched the language to Hindi');
    await openFinder();
    await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    const groupHi = await pinnedGroup();
    assert.equal(groupHi.found, true, 'the pinned group is still there in Hindi (captions: ' + (groupHi.captions || []).join(' | ') + ')');
    assert.equal(groupHi.rows.length, 1, 'with the same single pinned row ("' + (groupHi.rows[0] || '') + '")');
    const pinsHi = await pins();
    assert.deepEqual(pinsHi, pinsEn, 'and the stored key did not change');
    assert.notEqual(groupHi.rows[0], labelEn, 'the row is written in the new language ("' + labelEn + '" -> "' + groupHi.rows[0] + '")');
    assert.ok(/[\u0900-\u097F]/.test(groupHi.rows[0]), 'and that language is Devanagari ("' + groupHi.rows[0] + '")');

    // Once more, into Gujarati.
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    await p.click('#langBtn');
    await p.waitForTimeout(1200);
    await openFinder();
    await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    const groupGu = await pinnedGroup();
    assert.equal(groupGu.found, true, 'the pinned group survives the second switch too');
    assert.equal(groupGu.rows.length, 1, 'with the pinned row still in it ("' + (groupGu.rows[0] || '') + '")');
    assert.ok(/[\u0A80-\u0AFF]/.test(groupGu.rows[0]), 'written in Gujarati ("' + groupGu.rows[0] + '")');
    assert.deepEqual(await pins(), pinsEn, 'and the key is still the same');

    assert.equal(errors.length, 0, 'nothing threw (saw: ' + errors.slice(0, 2).join(' | ') + ')');
    await context.close();
    console.log('PASS a pinned row survives a language switch: pinned "' + labelEn + '" stored as ' + JSON.stringify(pinsEn).slice(0, 40) +
      ', then Hindi "' + groupHi.rows[0] + '" and Gujarati "' + groupGu.rows[0] + '" with the same key each time.');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
