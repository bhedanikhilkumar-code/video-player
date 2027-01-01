// GUARD-BUDGET: 40 s - it boots the page once as a first-time visitor, presses Next and watches the dialog for about 3 s
// Round 13076 (w16): the tour says each step.
//
// The welcome tour draws its three steps into one card: pressing Next rewrites the card's title and body in place, and focus
// stays on the button. Measured on the landed tree, the dialog announced nothing when the step changed - the person who
// cannot see the card pressed Next and heard the same button again, never the step it moved to.
//
// The guard opens the tour as a first-time visitor, presses Next once, and requires the second step's title and body in a
// live region, exactly once.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (!u.startsWith(origin)) return route.fulfill({ status: 404, body: '{}' });
      return route.continue();
    });
    // a first-time visitor: no tour flag, English
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    await p.evaluate(() => {
      window.__said = [];
      // Read each mutation's own text, not the region's current text: two announcements can land in one task.
      new MutationObserver((records) => {
        for (const rec of records) {
          const t = rec.target.nodeType === 1 ? rec.target : rec.target.parentElement;
          const region = t && t.closest && t.closest('[aria-live],[role=status],[role=alert]');
          if (!region) continue;
          const added = [...(rec.addedNodes || [])];
          const text = (added.length ? added.map((n) => n.textContent || '').join('') : (rec.target.textContent || '')).replace(/\s+/g, ' ').trim();
          if (!text) continue;
          const last = window.__said[window.__said.length - 1];
          if (last && last.text === text) continue;
          window.__said.push({ id: region.id || String(region.className), text });
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });

    const before = await p.evaluate(() => {
      const sw = document.getElementById('tourSwap');
      const d = document.getElementById('tourOverlay');
      return { title: (document.getElementById('tourTitle') || {}).textContent || '', focused: document.activeElement ? document.activeElement.id : null,
        live: sw ? sw.getAttribute('aria-live') : null, dialogName: d ? d.getAttribute('aria-labelledby') : null };
    });
    assert.match(before.title, /Welcome to Video Player/i, 'the tour opens on its first step: ' + JSON.stringify(before));
    assert.equal(before.focused, 'tourNext', 'and focus is on Next: ' + JSON.stringify(before));
    assert.equal(before.dialogName, 'tourTitle', 'the dialog is named from the step title: ' + JSON.stringify(before));

    await p.locator('#tourNext').click();
    await p.waitForTimeout(1200);

    const after = await p.evaluate(() => {
      const sw = document.getElementById('tourSwap');
      const ic = document.getElementById('tourIcon');
      return { title: (document.getElementById('tourTitle') || {}).textContent || '', body: (document.getElementById('tourBody') || {}).textContent || '',
        live: sw ? sw.getAttribute('aria-live') : null, atomic: sw ? sw.getAttribute('aria-atomic') : null,
        iconHidden: ic ? ic.getAttribute('aria-hidden') : null, swapText: sw ? (sw.textContent || '').replace(/\s+/g, ' ').trim() : '',
        focused: document.activeElement ? document.activeElement.id : null };
    });
    console.log('after Next: ' + JSON.stringify(after).slice(0, 400));
    assert.match(after.title, /Line up your videos/i, 'the card moved to the second step: ' + after.title);
    assert.equal(after.focused, 'tourNext', 'and focus stays on Next so the person can press it again: ' + after.focused);
    assert.equal(after.live, 'polite', 'the card is a polite live region from the second step: ' + JSON.stringify(after));
    assert.equal(after.atomic, 'true', 'and it is read whole, not in pieces: ' + JSON.stringify(after));
    assert.equal(after.iconHidden, 'true', 'the step icon is decoration and is not read with the step: ' + JSON.stringify(after));
    assert.match(after.swapText, /Line up your videos/, 'the region carries the new title: ' + after.swapText);
    assert.match(after.swapText, /Add videos to the queue/, 'and its own body: ' + after.swapText);
    const said = await p.evaluate(() => window.__said);
    console.log('said after Next: ' + JSON.stringify(said).slice(0, 400));
    assert.ok(said.some((x) => /Line up your videos/.test(x.text)), 'the step reaches a live region: ' + JSON.stringify(said));
    assert.ok(!said.some((x) => /Welcome to Video Player/.test(x.text)), 'and the first step is not said again: ' + JSON.stringify(said));
    console.log('PASS the tour says each step');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
