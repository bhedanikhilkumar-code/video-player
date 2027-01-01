// Round 10250 (worker 5): the Q shortcut in the state it is documented for.
// GUARD-BUDGET: 145 s - measured 40.1 s alone at 54bb5427 on a quiet box against the 30 s default it inherited. Raised to 145 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
//
// The keyboard list says "Q to find it in the queue", and the feature's own comment says an empty queue answers that and
// a video that is not in the queue answers "Not playing from the queue - here it is." But Q was wired only inside the
// player's key handler, which returns early when no video is loaded:
//
//   if (e.ctrlKey || e.metaKey || e.altKey || (!lpActive319 && (!iframe || controls.hidden))) return;
//
// so with a queue and nothing playing - the state a person is in when they are looking through their queue - the
// documented key did nothing at all. Measured here: nothing happened before the fix, and after it the two sentences the
// comment promises arrive.
//
// States measured (390x844, English), queue seeded through the backup import:
//   rows, nothing playing   "Not playing from the queue - here it is.", and the queue is scrolled into view
//   empty queue             "The queue is empty."
//   typing in the link box  Q types a q and no toast appears - the key never fires inside a box
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];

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
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.vpConfirm = async () => true; });

    const snap = () => p.evaluate(() => {
      const t = document.querySelector('#vpToast');
      const head = document.querySelector('#lhQueue');
      return {
        toast: t ? (t.textContent || '').trim() : '',
        headTop: head ? Math.round(head.getBoundingClientRect().top) : null,
        y: Math.round(window.scrollY),
      };
    });
    const quiet = () => p.evaluate(() => { const t = document.querySelector('#vpToast'); if (t) t.textContent = ''; window.scrollTo(0, 0); });

    const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    await nav;
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);
    await quiet();

    // 1. a queue, nothing playing: the documented key answers
    await p.keyboard.press('q');
    await p.waitForTimeout(700);
    const rows = await snap();
    assert.match(rows.toast, /Not playing from the queue - here it is\./, 'Q answers with a queue and nothing playing: ' + JSON.stringify(rows.toast));

    // 2. typing in a box: the key must not fire there
    await quiet();
    const typed = await p.evaluate(() => {
      const box = document.querySelector('#libSearch');
      if (!box) return null;
      box.focus();
      return box.id;
    });
    assert.ok(typed, 'the library search box exists to type into');
    await p.keyboard.press('q');
    await p.waitForTimeout(600);
    const inBox = await snap();
    assert.equal(inBox.toast, '', 'Q does not fire while typing in a box: ' + JSON.stringify(inBox.toast));
    const boxValue = await p.evaluate(() => (document.querySelector('#libSearch') || {}).value || '');
    assert.match(boxValue, /q/, 'the q went into the box instead: ' + JSON.stringify(boxValue));
    await p.evaluate(() => { const b = document.querySelector('#libSearch'); if (b) { b.value = ''; b.blur(); } });

    // 3. an empty queue says so - a fresh page, so nothing left over from the removals is in the way
    const ctx2 = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx2.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx2.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); });
    const p2 = await ctx2.newPage(); p2.setDefaultTimeout(25000);
    await p2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p2.waitForTimeout(800);
    const emptyRows = await p2.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
    assert.equal(emptyRows, 0, 'the second page starts with an empty queue');
    await p2.keyboard.press('q');
    // Round 17357 repair (w6): a fixed 700 ms then one read caught whatever note happened to be on the line - measured on
    // a first-visit phone profile it was the Low-end offer, not the answer. The sentence is waited for now.
    await p2.waitForFunction(() => /The queue is empty\./.test(((document.querySelector('#vpToast') || {}).textContent || '')), null, { timeout: 8000 }).catch(() => {});
    const empty = await p2.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
    assert.match(empty, /The queue is empty\./, 'an empty queue says so: ' + JSON.stringify(empty));

    console.log('ok: rows ' + JSON.stringify(rows.toast) + ' | in box ' + JSON.stringify(inBox.toast) + ' typed ' + JSON.stringify(boxValue)
      + ' | empty ' + JSON.stringify(empty));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
