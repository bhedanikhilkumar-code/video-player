/* Round 15432 (w30): dismissing a note leaves the keyboard where it was.

The app shows a note (the toast at #vpToastClose). A keyboard user who reaches its close
button and presses Enter loses their place: the note and its button are removed and focus
falls to <body>, so the next Tab starts at the top of the page. Measured on the tip at
390x844 - the dialog beside it is fine, it hands focus back to its opener.

This guard drives the real keyboard path and reads where focus actually is. */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

function fail(msg, extra) {
  console.log('GUARD FAILED: ' + msg + (extra ? ': ' + JSON.stringify(extra) : ''));
  process.exit(1);
}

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
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1300);

    const where = () => p.evaluate(() => {
      const a = document.activeElement;
      if (!a) return { none: true };
      return { tag: a.tagName, id: a.id || '', isBody: a === document.body, visible: a.offsetParent !== null || a.getClientRects().length > 0 };
    });
    const noteUp = () => p.evaluate(() => { const x = document.getElementById('vpToastClose'); return !!x && x.offsetParent !== null; });

    // a stable control the keyboard user is standing on when the note appears
    const from = await p.evaluate(() => {
      const b = document.getElementById('themeBtn');
      if (!b) return null;
      b.focus();
      const a = document.activeElement;
      return a === b ? { id: b.id } : null;
    });
    if (!from) fail('no stable control to stand on before the note');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(450);
    if (!(await noteUp())) fail('no note appeared after the action, so the dismiss path was not driven');
    const noteWords = await p.evaluate(() => { const x = document.getElementById('vpToastClose'); return (x.parentElement.textContent || '').trim().slice(0, 60); });

    // keyboard user reaches the close button and presses Enter
    const reachable = await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (!x) return false; x.focus(); return document.activeElement === x; });
    if (!reachable) fail('the note\'s close button cannot take focus, so a keyboard user cannot reach it');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(500);

    const after = await where();
    const wordsAfter = await p.evaluate(() => { const x = document.getElementById('vpToastClose'); return x && x.offsetParent !== null ? (x.parentElement.textContent || '').trim().slice(0, 60) : null; });
    console.log('note said ' + JSON.stringify(noteWords));
    console.log('after Enter on the close button ' + JSON.stringify(after) + ' note now ' + JSON.stringify(wordsAfter));
    /* the app queues notes, so the next one may take the dismissed one's place: what proves the
       dismissal ran is that this note is gone, not that the toast area is empty. */
    if (wordsAfter === noteWords) fail('the same note was still up after its close button was activated, so the dismissal path was not driven', after);
    if (after.none || after.isBody) fail('dismissing the note left focus on the page body, so the keyboard user loses their place', after);
    if (!after.visible) fail('focus went to an element that is not visible after the note was dismissed', after);
    if (after.id !== from.id) fail('focus did not come back to the control the user was on before the note', { before: from, after: after });
    console.log('case 1 ok: the note hands focus back to ' + after.id);

    // case 2: a card that hides itself - the button that dismisses it is the one that vanishes
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1300);
    const from2 = await p.evaluate(() => { const b = document.getElementById('themeBtn'); if (!b) return null; b.focus(); return document.activeElement === b ? b.id : null; });
    if (!from2) fail('no stable control to stand on before the card');
    const onHide = await p.evaluate(() => { const b = document.getElementById('tipHideBtn'); if (!b) return false; b.focus(); return document.activeElement === b; });
    if (!onHide) fail('the card\'s hide button cannot take focus, so a keyboard user cannot reach it');
    await p.keyboard.press('Enter');
    await p.waitForTimeout(600);
    const after2 = await where();
    const cardGone = await p.evaluate(() => { const b = document.getElementById('tipHideBtn'); return !b || b.offsetParent === null; });
    console.log('after Enter on the card\'s hide button ' + JSON.stringify(after2));
    if (!cardGone) fail('the card was still up after its hide button was activated, so that path was not driven', after2);
    if (after2.none || after2.isBody) fail('hiding the card left focus on the page body, so the keyboard user loses their place', after2);
    if (!after2.visible) fail('focus went to an element that is not visible after the card was hidden', after2);
    if (after2.id !== from2) fail('focus did not come back to the control the user was on before the card', { before: from2, after: after2 });
    console.log('PASS dismissing a note or a card leaves the keyboard where it was');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
