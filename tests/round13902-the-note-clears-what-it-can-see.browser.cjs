// Round 13902 (w9-notes): the note clears what it can see.
//
// Round 11617 lifted the note above a control standing in its strip, but it measured the strip against
// window.innerHeight - the layout viewport, which does not shrink when the keyboard opens. On 390x844 with a 420px
// keyboard the Load video button sits at y 487, behind the keyboard, and the note was lifted 365px for it: to y -16,
// its top cut off the screen, while a guard that only asked "is it above the keyboard" passed. And --vp-cap-h was
// written only when a note was composed or its show class flipped, so the same note kept that 365px lift after the
// keyboard closed: measured, bottom 461 in an 844px viewport with the button 219px below the note's strip.
//
// Three states, each one measured rather than assumed. Every phase says what it needs to be true for the
// measurement to mean anything, so a state that stopped exercising the lift is a named failure, not a pass.
//   A  keyboard open, a button behind the keyboard - the note is wholly on screen and above the keyboard.
//   B  the keyboard closes with the same note still showing - the note is back at the bottom edge.
//   C  320x568: the note is composed while the keyboard is open (the button behind it, no lift), then the keyboard
//      closes and the button comes into the note's strip - the note must move up and clear it (round 11617's promise,
//      in the direction that needs the measurement recomputed rather than only bounded).
const assert = require('node:assert/strict'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const NOTE = 'Saved to your library';

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(root, rel);
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('Content-Type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('e'); }
    });
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

const read = p => p.evaluate(() => {
  const g = id => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height) }; };
  const t = document.getElementById('vpToast');
  const r = t.getBoundingClientRect(), cs = getComputedStyle(t);
  return {
    innerH: window.innerHeight, vvH: Math.round(window.visualViewport.height), kb: window.__vpKbPx7541 || 0,
    toast: { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), opacity: Number(cs.opacity) },
    capH: cs.getPropertyValue('--vp-cap-h').trim(), noteRoom: cs.getPropertyValue('--vp-note-room').trim(),
    loadBtn: g('loadBtn')
  };
});

const openKeyboard = p => p.evaluate(() => {
  const vv = window.visualViewport;
  Object.defineProperty(vv, 'height', { configurable: true, get: () => 424 });
  Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
  vv.dispatchEvent(new Event('resize'));
});

const closeKeyboard = p => p.evaluate(() => {
  const vv = window.visualViewport;
  Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight });
  Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
  vv.dispatchEvent(new Event('resize'));
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    // ---- A and B: one note, one keyboard, on a 390x844 phone.
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage();
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(origin + '/?cb=13902', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await openKeyboard(p);
    await p.waitForTimeout(200);
    await p.evaluate(n => { window.toast(n, 8000); }, NOTE);
    await p.waitForTimeout(450);
    const a = await read(p);
    assert.ok(a.toast.h > 0 && a.toast.opacity > 0.9, 'the note is showing with the keyboard open (' + JSON.stringify(a.toast) + ')');
    assert.ok(a.loadBtn && a.loadBtn.top >= a.vvH, 'Load video stands behind the keyboard, so the lift it causes is the stale one this guard is about (button top ' + (a.loadBtn && a.loadBtn.top) + ', keyboard top ' + a.vvH + ')');
    assert.ok(a.toast.top >= 0, 'the note is wholly on screen with the keyboard open (top ' + a.toast.top + ', cap-h ' + a.capH + ', kb ' + a.kb + ') - a note lifted for a button the keyboard covers is cut off at the top');
    assert.ok(a.toast.bottom <= a.vvH, 'the note is above the keyboard (bottom ' + a.toast.bottom + ', keyboard top ' + a.vvH + ')');
    console.log('A keyboard open 390x844: note top ' + a.toast.top + ', bottom ' + a.toast.bottom + ' against a keyboard top of ' + a.vvH + ' and Load video at ' + a.loadBtn.top + ' behind it (cap-h ' + a.capH + ')');

    await closeKeyboard(p);
    await p.waitForTimeout(450);
    const bb = await read(p);
    assert.ok(bb.toast.h > 0 && bb.toast.opacity > 0.9, 'the same note is still showing after the keyboard closed (' + JSON.stringify(bb.toast) + ')');
    assert.ok(bb.kb === 0, 'the keyboard is closed as far as the page is concerned (kb ' + bb.kb + ')');
    assert.ok(bb.toast.bottom > bb.innerH - 64, 'without a keyboard the note is back at the bottom edge (bottom ' + bb.toast.bottom + ' in a ' + bb.innerH + ' px viewport, cap-h ' + bb.capH + ', Load video top ' + (bb.loadBtn && bb.loadBtn.top) + ') - the lift for a button that is no longer in its strip was never recomputed');
    console.log('B keyboard closed: note bottom ' + bb.toast.bottom + ' of ' + bb.innerH + ', cap-h ' + bb.capH + ', Load video at ' + bb.loadBtn.top + ' - outside the strip');

    // ---- C: the same promise round 11617 made, on the phone it was measured on.
    const c2 = await b.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p2 = await c2.newPage();
    p2.on('pageerror', e => errors.push(e.message));
    await p2.goto(origin + '/?cb=13902b', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325);
    await p2.evaluate(() => {
      const vv = window.visualViewport;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => 424 });
      Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
      vv.dispatchEvent(new Event('resize'));
    });
    await p2.waitForTimeout(200);
    await p2.evaluate(n => { window.toast(n, 8000); }, NOTE);
    await p2.waitForTimeout(450);
    const c0 = await read(p2);
    assert.ok(c0.toast.h > 0 && c0.toast.opacity > 0.9, 'the note is showing at 320x568 with the keyboard open (' + JSON.stringify(c0.toast) + ')');
    assert.ok(c0.loadBtn && c0.loadBtn.top >= c0.vvH, 'Load video is behind the keyboard while the note is composed, so no lift is owed yet (button top ' + (c0.loadBtn && c0.loadBtn.top) + ', keyboard top ' + c0.vvH + ')');
    await p2.evaluate(() => {
      const vv = window.visualViewport;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight });
      Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => 0 });
      vv.dispatchEvent(new Event('resize'));
    });
    await p2.waitForTimeout(450);
    const d = await read(p2);
    assert.ok(d.toast.h > 0 && d.toast.opacity > 0.9, 'the same note is still showing at 320x568 after the keyboard closed (' + JSON.stringify(d.toast) + ')');
    const strip = d.innerH - 18 - d.kb - d.toast.h;
    assert.ok(d.loadBtn && d.loadBtn.bottom > strip && d.loadBtn.top < d.innerH, 'Load video comes into the note\'s strip when the keyboard closes, so this phase measures the lift (button ' + JSON.stringify(d.loadBtn) + ', strip starts at ' + strip + ')');
    assert.ok(d.toast.bottom <= d.loadBtn.top, 'the note sits on Load video (note bottom ' + d.toast.bottom + ', button top ' + d.loadBtn.top + ') - the button a tap meant for it is the one the note covers, and the lift for it was never computed');
    console.log('C 320x568: composed at bottom ' + c0.toast.bottom + ' with the button behind the keyboard, then bottom ' + d.toast.bottom + ' clears Load video top ' + d.loadBtn.top + ' once the keyboard closes (cap-h ' + d.capH + ')');
    assert.deepEqual(errors, []);
    console.log('PASS a note is lifted only for a control it can see: on screen above the keyboard, back at the bottom edge when the keyboard closes, and clear of Load video where that button really stands');
  } finally { await b.close(); await new Promise(r => srv.close(r)); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
