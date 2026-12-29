// Round 3358: the storage card's chip rows are finger-sized on a phone.
// Every chip in a storage head row ("Trim old history", "Clear watched", "Clear", "Archived",
// "Pick many", "Sort", "Queue all", "Shuffle play", "Copy list", "Clear all") was 40px tall on a
// phone while the chips in the same card's item rows and list tools are 44px. They keep their
// compact look and get the full height on phone widths, a real touch on "Archived" still opens
// the shelf, and a real touch on a shelf row's "Unarchive" still brings the row back.
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const seed = () => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  const now = Date.now(), d = 864e5;
  localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [{ id: 'dQw4w9WgXcQ', title: 'One', ts: now - d * 60 }, { id: 'abcdefghijk', title: 'Two', ts: now - d * 3 }, { id: 'zyxwvutsrqp', title: 'Three', ts: now - d }],
    favs: [{ id: 'dQw4w9WgXcQ', title: 'One' }],
    queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'abcdefghijk', title: 'Two' }],
    later: [{ id: 'zyxwvutsrqp', title: 'Three' }]
  }));
  localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'dQw4w9WgXcQ', title: 'Archived one' }, { id: 'abcdefghijk', title: 'Archived two' }]));
};
(async () => {
  const s = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  // Two lanes can run this test at the same time: the server is pinned to IPv4 loopback, it
  // takes the fixed port when that is free and otherwise asks the kernel for one, and the test
  // routes on the port actually bound - a parallel run is then never a false red on EADDRINUSE
  // (vp-free-port).
  const origin = await new Promise((res, rej) => {
    const done = () => res('http://127.0.0.1:' + s.address().port);
    const bad = e => { if (e && e.code === 'EADDRINUSE') { s.removeListener('error', bad); s.listen(0, '127.0.0.1', done); } else rej(e); };
    s.once('error', bad);
    s.listen(8588, '127.0.0.1', () => { s.removeListener('error', bad); done(); });
  });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route('**/*', r => r.request().url().includes('youtube-nocookie.com/embed/')
      ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>frame</title>' })
      : r.continue());
    await p.goto(origin + '/?cb=3358', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(seed);
    await p.goto(origin + '/?cb=3358b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(1000);
    const headChips = () => p.evaluate(() => Array.from(document.querySelectorAll('.lib-head .chip')).map(c => {
      const r = c.getBoundingClientRect();
      return { id: c.id || '', txt: c.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), right: Math.round(r.right) };
    }).filter(c => c.w > 0 && c.h > 0));
    const before = await headChips();
    assert.ok(before.length >= 10, 'the storage head rows are on screen with their chips (' + before.length + ')');
    const small = before.filter(c => c.h < 44);
    assert.deepEqual(small.map(c => (c.id || c.txt) + ' ' + c.h + 'px'), [], 'every storage head chip is at least 44px tall for a finger');
    const over = before.filter(c => c.right > 390);
    assert.deepEqual(over.map(c => c.id || c.txt), [], 'and none of them runs off the side of the phone');

    // The archive shelf: a real touch on the toggle opens it, and its row chips are finger-sized.
    await p.evaluate(() => document.getElementById('laterArchBtn388').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await p.waitForTimeout(400);
    const tapId = async id => {
      const pt = await p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: Math.round(r.height), top: (document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) || {}).id || '' }; }, id);
      assert.equal(pt.top, id, id + ' is the element under the finger before the tap');
      assert.ok(pt.h >= 44, id + ' is at least 44px tall (' + pt.h + ')');
      await p.touchscreen.tap(pt.x, pt.y);
      return pt;
    };
    await tapId('laterArchBtn388');
    await p.waitForTimeout(900);
    const shelf = await p.evaluate(() => {
      const l = document.getElementById('archList388'), r = l.getBoundingClientRect();
      return { shown: r.height > 0, rows: l.children.length, chips: Array.from(l.querySelectorAll('.chip')).map(c => Math.round(c.getBoundingClientRect().height)).filter(h => h > 0) };
    });
    assert.equal(shelf.shown, true, 'a real touch on Archived opens the shelf');
    assert.equal(shelf.rows, 2, 'the shelf shows the two archived rows');
    assert.deepEqual(shelf.chips.filter(h => h < 44), [], 'every chip on a shelf row is at least 44px tall');

    // Bring one back with a real touch on its Unarchive chip.
    const un = await p.evaluate(() => {
      const l = document.getElementById('archList388');
      const chip = Array.from(l.querySelectorAll('.chip')).find(c => c.textContent.trim() === 'Unarchive');
      const r = chip.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await p.touchscreen.tap(un.x, un.y);
    await p.waitForTimeout(600);
    const after = await p.evaluate(() => ({
      arch: JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]').length,
      later: JSON.parse(localStorage.getItem('vp-library.v1')).later.length
    }));
    assert.equal(after.arch, 1, 'a real touch on Unarchive takes the row off the shelf');
    assert.equal(after.later, 2, 'and puts it back in Watch later');
    assert.deepEqual(errors, []);
    console.log('PASS the storage head chips are 44px tall on a phone, and real touches open the archive shelf and unarchive a row');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
