// GUARD-BUDGET: 30 s - one boot and one press; measured 9 s on this box 2026-12-25
// Round w30: the storage check's answer is said out loud.
//
// #storChkBtn opens #storChkPanel and paint() fills it: "Used by this app: 6.8 KB (0%) of about 5 MB", the
// "Plenty of room." line, "Biggest items:" and the five biggest stores. Measured on the base: pressing the chip
// writes those sentences into <p class="hint"> nodes inside the panel - no aria-live, no role=status, nothing
// focused - so a person who cannot see the panel is told "Storage check, expanded" by the button and hears
// nothing about the answer they asked for. The panel is a region (round 12454 named it), which is a place to
// read, not an answer that is spoken.
//
// The fix keeps a live region of its own beside the chip (#storChkSay, role=status, sr-only) and writes the
// summary sentence into it on every paint. This guard drives the chip and requires that sentence to arrive in a
// live region; on the base there is no such region, so it is red.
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
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      const mk = (n, t) => ({ id: ('vid' + n).padStart(11, '0').slice(0, 11), title: t + ' ' + n, ts: Date.now() - n * 1000 });
      const lib = { favs: [], later: [], queue: [], hist: [] };
      for (let i = 0; i < 12; i++) lib.favs.push(mk(i, 'Favourite'));
      for (let i = 0; i < 5; i++) lib.hist.push(mk(4000 + i, 'History'));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1000);

    // every write that lands inside a live region, from the moment the chip is pressed
    await p.evaluate(() => {
      window.__said = [];
      const live = (n) => {
        let e = n && (n.nodeType === 1 ? n : n.parentElement);
        while (e) {
          if (e.getAttribute) {
            const al = e.getAttribute('aria-live'); const ro = e.getAttribute('role');
            if (al === 'off') return null;
            if (al === 'polite' || al === 'assertive' || ro === 'status' || ro === 'alert' || ro === 'log') return e;
          }
          e = e.parentElement;
        }
        return null;
      };
      new MutationObserver((recs) => {
        for (const r of recs) {
          if (r.type === 'characterData') {
            const l = live(r.target); if (l) window.__said.push({ id: l.id || 'live', txt: (l.textContent || '').trim() });
          } else {
            for (const n of r.addedNodes) {
              // a textContent assignment on an empty element inserts a TEXT node, and a region that is spoken
              // that way is as announced as one that gains an element - the first build of this guard skipped
              // nodeType 3 and read a green fix as silence
              if (n.nodeType !== 1 && n.nodeType !== 3) continue;
              const l = live(n.nodeType === 3 ? n.parentElement : n);
              if (l) window.__said.push({ id: l.id || 'live', txt: ((n.nodeType === 3 ? n.data : n.textContent) || '').trim() });
            }
          }
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });

    const btn = p.locator('#storChkBtn');
    assert.equal(await btn.count(), 1, 'the Storage check chip is on the page');
    await btn.scrollIntoViewIfNeeded();
    await btn.click();
    await p.waitForTimeout(900);

    // the panel really did answer - this is the sentence a sighted person reads
    const panelText = await p.evaluate(() => {
      const panel = document.getElementById('storChkPanel');
      return panel && !panel.hidden ? (panel.textContent || '').trim() : '';
    });
    assert.ok(/Used by this app/.test(panelText), 'the panel carries the answer on screen: ' + JSON.stringify(panelText.slice(0, 120)));

    const said = await p.evaluate(() => window.__said);
    console.log('said in a live region: ' + JSON.stringify(said));
    assert.ok(said.some((s) => /Used by this app/i.test(s.txt)),
      'the storage check says its answer in a live region: ' + JSON.stringify(said));
    console.log('PASS the storage check says its answer');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
