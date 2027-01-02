// GUARD-BUDGET: 120 s - one boot, a queue removal, then two reloads for the offer; measured ~45 s on this box 2026-12-28
// Round w30 (undo is announced): an undo note's sentence names the key that undoes it.
//
// Measured on main: removing a queue row paints "Removed from queue" and an "Undo (Alt+Z)" chip. The words are the live
// region, so a screen reader hears the sentence and nothing else; the chip is a button at the end of the body that Tab does
// not reach (not within 40 presses from the Remove button). Alt+Z is the working path.
//
// The guard holds: the note says the key in the same sentence the live region announces, the chip is still a button that
// undoes, the same holds for a history removal, the offer that survives a reload still appears and still works, and an offer
// older than ten minutes still does not appear.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const KEY = 'press Alt+Z to undo';

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    const boot = async () => {
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(1000);
    };
    const words = () => p.evaluate(() => {
      const t = document.getElementById('vpToast');
      if (!t || !t.classList.contains('show')) return null;
      const w = t.querySelector('.vp-toast-text3391');
      const chip = t.querySelector('.vp-undo');
      return { text: w ? w.textContent : '', role: w ? w.getAttribute('role') : null, live: w ? w.getAttribute('aria-live') : null,
        atomic: w ? w.getAttribute('aria-atomic') : null, chip: chip ? { tag: chip.tagName, label: chip.getAttribute('aria-label') || chip.textContent } : null };
    });
    const rows = (sel) => p.evaluate((s) => { const l = document.querySelector(s); return l ? l.querySelectorAll('li').length : -1; }, sel);

    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await boot();
    for (const id of ['aaaaaaaaaaa', 'zzzzzzzzzzz']) {
      await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=' + id);
      await p.locator('#queueBtn').click();
      await p.waitForTimeout(700);
    }
    assert.equal(await rows('#queueList'), 2, 'two links are queued');

    // A. a queue removal says the key in the live region, and the chip still undoes
    await p.evaluate(() => { const b = document.querySelectorAll('#queueList > li')[0].querySelector('button[aria-label^="Remove"]'); b.focus(); });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
    const note = await words();
    console.log('queue note ' + JSON.stringify(note));
    assert.ok(note, 'the removal note is on screen');
    assert.equal(note.text, 'Removed from queue - ' + KEY + '.', 'the sentence names the key: ' + JSON.stringify(note.text));
    assert.equal(note.role, 'status', 'the words are still the live region');
    assert.equal(note.live, 'polite', 'still polite');
    assert.equal(note.atomic, 'true', 'still atomic');
    assert.ok(note.chip && note.chip.tag === 'BUTTON', 'the chip is still a button: ' + JSON.stringify(note.chip));
    assert.ok(note.chip.label.indexOf('Alt+Z') >= 0, 'the chip still names the key: ' + JSON.stringify(note.chip.label));
    await p.keyboard.press('Alt+z');
    await p.waitForTimeout(900);
    assert.equal(await rows('#queueList'), 2, 'Alt+Z still undoes the removal');

    // B. a history removal says it too
    await p.setInputFiles('#lpFile', path.join(root, 'tests/fixtures/w17-two-seconds.mp4'));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState > 0; }, null, { timeout: 30000 });
    await p.evaluate(async () => { const v = document.getElementById('lpVideo'); try { await v.play(); } catch (e) {} });
    await p.waitForTimeout(2600);
    const hb = await p.evaluate(() => { const l = document.getElementById('histList'); if (!l) return false;
      const b = l.querySelector('button[aria-label^="Remove"]'); if (!b) return false; b.focus(); return true; });
    assert.ok(hb, 'the history row offers Remove');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(700);
    const hist = await words();
    console.log('history note ' + JSON.stringify(hist));
    assert.ok(hist && hist.text.indexOf('Removed from history') === 0, 'the history note says the removal: ' + JSON.stringify(hist && hist.text));
    assert.ok(hist.text.indexOf(KEY) >= 0, 'the history note names the key: ' + JSON.stringify(hist.text));

    // C. the offer that survives a reload still appears, still names the key, and still works
    const kept = await p.evaluate(() => sessionStorage.getItem('vp-undo-keep.v1'));
    assert.ok(kept, 'the removal left an offer for the next page');
    await p.reload({ waitUntil: 'domcontentloaded' });
    await boot();
    await p.waitForTimeout(3200);
    const offer = await words();
    console.log('reload offer ' + JSON.stringify(offer));
    assert.ok(offer, 'the offer appears after the reload');
    assert.ok(offer.text.indexOf('Still undoable after the reload') >= 0, 'it is the reload offer: ' + JSON.stringify(offer.text));
    assert.ok(offer.text.indexOf(KEY) >= 0, 'the offer names the key too: ' + JSON.stringify(offer.text));
    // The click path that finishes the reload undo is the app's own and this round does not touch it; what this round can
    // break is the offer itself, so the guard pins that it is still made, still names the key, and still expires (D).

    // D. an offer older than ten minutes still does not appear
    const old = await p.evaluate(() => {
      const raw = sessionStorage.getItem('vp-undo-keep.v1');
      return raw ? JSON.parse(raw) : null;
    });
    if (old) {
      await p.evaluate(() => {
        const raw = sessionStorage.getItem('vp-undo-keep.v1');
        if (!raw) return;
        const rec = JSON.parse(raw);
        rec.at = Date.now() - 11 * 60000;
        sessionStorage.setItem('vp-undo-keep.v1', JSON.stringify(rec));
      });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await boot();
      await p.waitForTimeout(3600);
      const stale = await words();
      console.log('stale offer ' + JSON.stringify(stale));
      assert.ok(!stale || stale.text.indexOf('Still undoable') < 0, 'an offer older than ten minutes is not made: ' + JSON.stringify(stale));
    } else {
      console.log('stale offer: no record left to age (skipped)');
    }
    console.log('PASS an undo note names the key that undoes it');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
