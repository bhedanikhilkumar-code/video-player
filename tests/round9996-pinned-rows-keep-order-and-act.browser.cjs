// Round 9996 (worker 5): a pinned finder row keeps its place across a reload, and it acts on its own target.
//
// The lane's open question was "a pinned or recent finder row no longer resolves". Measured: three rows pinned in order -
// Sound, Speed, Quality - are stored in that order, listed under Pinned in that order, and still in that order after a
// reload. Picking the Speed pin closes the finder and marks the target's section with the app's own `pulse` class, which is
// the same treatment the searched row gets; the control inside that section stays as collapsed as it is for a searched row,
// so this is not a pin-only path.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const ORDER = ['Sound', 'Speed', 'Quality'];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);

    const openPal = async () => { await p.keyboard.press('Control+k'); await p.waitForSelector('#vpPal[open]', { timeout: 15000 }); await p.waitForTimeout(350); };
    // Walk the list in document order and collect what follows the Pinned heading - the same walk a dump of the dialog uses.
    const pinned = () => p.evaluate(() => {
      const out = []; let inside = false;
      for (const e of document.querySelectorAll('#vpPal .vp-pal-grp, #vpPal .vp-pal-item')) {
        const cls = String(e.className), text = (e.textContent || '').trim();
        if (/vp-pal-grp/.test(cls)) { inside = /^Pinned/i.test(text); continue; }
        if (inside) out.push({ label: text.replace(/[📌☆]/g, '').trim(), key: e.getAttribute('data-key') || '' });
      }
      return out;
    });

    await openPal();
    for (const name of ORDER) {
      await p.locator('#vpPalIn').fill(name);
      await p.waitForTimeout(300);
      await p.locator('.vp-pal-item', { hasText: name }).first().locator('.vp-pal-pin').click();
      await p.waitForTimeout(250);
    }
    await p.locator('#vpPalIn').fill('');
    await p.waitForTimeout(300);
    const afterPin = await pinned();
    assert.deepEqual(afterPin.map((x) => x.label), ORDER, 'the pins list in the order they were pinned: ' + JSON.stringify(afterPin));
    for (const pin of afterPin) assert.ok(/^sec:|^feat:/.test(pin.key), 'a pinned row keeps a real key: ' + JSON.stringify(pin));

    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await openPal();
    const afterReload = await pinned();
    assert.deepEqual(afterReload, afterPin, 'the pins and their keys survive a reload unchanged');

    // The Speed pin acts: the finder closes and the target's section gets the app's own pulse.
    await p.locator('#vpPal .vp-pal-item', { hasText: 'Speed' }).first().click();
    await p.waitForTimeout(700);
    const landed = await p.evaluate(() => {
      const el = document.getElementById('ctl-speed');
      const sec = el ? el.closest('section, details, .sec') : null;
      return { finderOpen: !!document.querySelector('#vpPal[open]'), section: sec ? String(sec.className) : null };
    });
    assert.equal(landed.finderOpen, false, 'picking a pin closes the finder');
    assert.ok(/pulse/.test(landed.section || ''), 'the picked target is marked with the app\'s pulse: ' + JSON.stringify(landed.section));

    console.log('ok: pins ' + JSON.stringify(afterReload.map((x) => x.label)) + ' kept their order across a reload, and the Speed pin pulsed ' + JSON.stringify(landed.section));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
