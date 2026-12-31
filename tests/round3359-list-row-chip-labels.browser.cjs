// Round 3359: a saved row's action chips no longer squeeze their own labels on a phone.
// The row chips shared the width equally, so on a 390px phone "Unarchive" got 47px for a word
// that needs 71 and its label spilled over the chip beside it, "Remove" got 25px in a ten-chip
// history row, and every chip in that row was 25px wide. Now each chip takes the width its label
// needs with a 44px floor and wraps, and on the Archived shelf the Unarchive chip takes its own
// full-width row with the icon chips spaced below it.
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const seed = () => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  const now = Date.now(), d = 864e5;
  localStorage.setItem('vp-library.v1', JSON.stringify({
    hist: [{ id: 'dQw4w9WgXcQ', title: 'One', ts: now - d * 60 }],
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
  await new Promise(r => s.listen(8589, r));
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage(), errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await c.route('**/*', r => r.request().url().includes('youtube-nocookie.com/embed/')
      ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>frame</title>' })
      : r.continue());
    await p.goto('http://localhost:8589/?cb=3359', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(seed);
    await p.goto('http://localhost:8589/?cb=3359b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(1000);
    // Open the archived shelf with a real touch, so its rows are on screen too.
    await p.evaluate(() => document.getElementById('laterArchBtn388').scrollIntoView({ block: 'center', behavior: 'instant' }));
    await p.waitForTimeout(400);
    const toggle = await p.evaluate(() => { const r = document.getElementById('laterArchBtn388').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await p.touchscreen.tap(toggle.x, toggle.y);
    await p.waitForTimeout(900);
    const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('.lib-item')).map(row => Array.from(row.querySelectorAll(':scope > .chip')).map(c => {
      const r = c.getBoundingClientRect();
      return { txt: c.textContent.trim().slice(0, 14), w: Math.round(r.width), h: Math.round(r.height), cw: c.clientWidth, sw: c.scrollWidth, shelf: !!c.closest('#archList388') };
    })).filter(chips => chips.length));
    const all = await rows();
    assert.ok(all.length >= 4, 'the saved rows are on screen (' + all.length + ')');
    const cut = [];
    all.forEach(chips => chips.forEach(c => { if (c.sw > c.cw + 1) cut.push(c.txt + ' ' + c.cw + '/' + c.sw); }));
    assert.deepEqual(cut, [], 'no row chip cuts its own label');
    const narrow = [];
    all.forEach(chips => chips.forEach(c => { if (c.w < 44) narrow.push(c.txt + ' ' + c.w + 'px'); }));
    assert.deepEqual(narrow, [], 'and every row chip is at least 44px wide for a finger');
    const shelfUn = all.find(chips => chips.some(c => c.txt === 'Unarchive'));
    const un = shelfUn.find(c => c.txt === 'Unarchive');
    assert.ok(un.w >= 200, 'the shelf Unarchive chip takes its own full-width row (' + un.w + 'px)');
    // A real touch on it still brings the row back.
    const tapPt = await p.evaluate(() => {
      const chip = Array.from(document.querySelectorAll('#archList388 .lib-item > .chip')).find(c => c.textContent.trim() === 'Unarchive');
      const r = chip.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: Math.round(r.height) };
    });
    assert.ok(tapPt.h >= 44, 'and it is 44px tall (' + tapPt.h + ')');
    await p.touchscreen.tap(tapPt.x, tapPt.y);
    await p.waitForTimeout(600);
    const after = await p.evaluate(() => ({
      arch: JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]').length,
      later: JSON.parse(localStorage.getItem('vp-library.v1')).later.length
    }));
    assert.equal(after.arch, 1, 'a real touch on Unarchive takes the row off the shelf');
    assert.equal(after.later, 2, 'and puts it back in Watch later');
    assert.deepEqual(errors, []);
    console.log('PASS no saved-row chip cuts its label on a phone, every one is 44px wide or more, and a real touch on the shelf Unarchive still works');
  } finally { await b.close(); await new Promise(r => s.close(r)); }
})();
