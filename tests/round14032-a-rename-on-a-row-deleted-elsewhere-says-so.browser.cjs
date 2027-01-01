/* Round 14032 (w12): a rename on a row deleted in another tab says so, and saves nothing.

   Two real tabs and the app's own prompt. Measured on the base bundle before the round: the prompt stayed open with the typed
   text while the other tab deleted the row, and pressing OK closed it silently - the person's name simply vanished. */
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const SENT = 'That video was removed in another tab. Your name was not saved.';

(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const errors = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }] }));
    });
    const A = await ctx.newPage(), B = await ctx.newPage();
    for (const [n, p] of [['A', A], ['B', B]]) {
      p.on('pageerror', (e) => errors.push(n + ': ' + String(e).slice(0, 160)));
      p.setDefaultTimeout(20000);
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    }
    await A.waitForTimeout(900); await B.waitForTimeout(900);

    // the second tab opens the rename prompt on Alpha and half-types a name
    await B.locator('#queueList .lib-item[data-vid="aaaaaaaaaaa"] button[aria-label^="Rename video"]').first().click();
    await B.waitForTimeout(400);
    await B.locator('#vpAskBg .vp-ask-in').fill('half-typed');

    // the first tab deletes that row while the prompt is open
    await A.evaluate(() => { const k = 'vp-library.v1'; const st = JSON.parse(localStorage.getItem(k) || '{}'); st.queue = st.queue.filter((x) => x.id !== 'aaaaaaaaaaa'); localStorage.setItem(k, JSON.stringify(st)); });
    await B.waitForTimeout(900);
    assert.equal(await B.locator('#vpAskBg .vp-ask-in').inputValue(), 'half-typed', 'the typed name is still in the prompt after the delete');

    // the person presses OK
    await B.locator('#vpAskBg .vp-ask-row .chip').last().click();
    await B.waitForTimeout(900);

    await B.waitForFunction((s) => { const t = document.getElementById('vpToast'); return !!t && (t.textContent || '').indexOf(s) >= 0; }, SENT, { timeout: 20000 }).catch((e) => { throw new Error('round14032-a-rename-on-a-row-deleted-elsewhere-says-so: the toast never named the rename within its timeout - the sentence this guard reads is that toast, so a timeout here is the finding, not a slow box: ' + e.message); });
    const said = await B.evaluate(() => { const t = document.getElementById('vpToast'); return (t && t.textContent || '').trim(); });
    assert.ok(said.indexOf(SENT) >= 0, 'the prompt says the row was removed in another tab: the prompt closed without saying the row was gone (toast was ' + JSON.stringify(said) + ')');

    const saved = await B.evaluate(() => { try { const p = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); return (p.customNames480 || {})['aaaaaaaaaaa'] || null; } catch (e) { return 'unreadable'; } });
    assert.equal(saved, null, 'no name was saved for a row that is gone: ' + JSON.stringify(saved));
    const queue = await B.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue.map((x) => x.id); } catch (e) { return null; } });
    assert.deepEqual(queue, ['bbbbbbbbbbb'], 'and the deleted row was not put back by the prompt: ' + JSON.stringify(queue));
    assert.deepEqual(errors, [], 'neither tab threw');
    console.log('PASS a rename on a row deleted in another tab says so, saves no name, and does not put the row back');
  } finally { await br.close().catch(() => {}); srv.close(); }
})();
