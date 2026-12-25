// Round 14084 (w9-notes): the Search box opens on a first visit, and a real dialog still blocks it.
//
// The palette refuses to open while any element with aria-modal=true is visible. The language card on a first visit
// (#lp360) is an inline div that carries aria-modal, sits below the fold, and never leaves the page until a language is
// picked - so on a first visit the Search chip did nothing at all. Measured at 390x844: #palBtn clicked, focus stayed on
// the button and #vpPal never appeared; unmark the card's aria-modal and the palette opened at once.
//
// The rule this file keeps is the one the line meant: a modal claim on an element that is not a dialog is not a modal.
// Two phases, each with its premise asserted:
//   first visit      #lp360 is on the page with aria-modal=true and is below the fold, and the Search chip opens the palette
//   dialog open      a real open dialog with aria-modal still stops the palette, which is what the check was for
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(root, rel);
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('e'); }
    });
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const problems = [];
  try {
    const boot = async () => {
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      const p = await c.newPage();
      const errs = [];
      p.on('pageerror', e => errs.push(e.message));
      await p.goto(origin + '/?cb=r14084' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325);
      await p.waitForTimeout(1200);
      return { c, p, errs };
    };

    // first visit: the language card is there, below the fold, claiming aria-modal - and Search still opens
    const A = await boot();
    const card = await A.p.evaluate(() => {
      const e = document.getElementById('lp360');
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { ariaModal: e.getAttribute('aria-modal'), belowFold: r.top >= window.innerHeight, rects: e.getClientRects().length, text: (e.textContent || '').trim().slice(0, 40) };
    });
    console.log('language card: ' + JSON.stringify(card));
    if (!card) problems.push('first visit: premise failed - #lp360 is not on the page, so this phase does not reproduce the first visit');
    else {
      if (card.ariaModal !== 'true') problems.push('first visit: premise failed - #lp360 does not carry aria-modal=true (' + JSON.stringify(card.ariaModal) + ')');
      if (!card.belowFold) problems.push('first visit: premise failed - #lp360 is on screen, so a person would have seen what blocked Search');
    }
    await A.p.click('#palBtn');
    await A.p.waitForTimeout(600);
    const opened = await A.p.evaluate(() => {
      const pal = document.getElementById('vpPal');
      const inp = document.getElementById('vpPalIn');
      return { pal: !!pal, open: pal ? pal.open : null, focused: inp ? document.activeElement === inp : false };
    });
    console.log('after the Search chip: ' + JSON.stringify(opened));
    if (!opened.pal || !opened.open) problems.push('first visit: the Search chip did nothing while the language card was on the page (' + JSON.stringify(opened) + ')');
    else if (!opened.focused) problems.push('first visit: the palette opened but the box is not focused (' + JSON.stringify(opened) + ')');
    if (A.errs.length) problems.push('first visit: page errors ' + JSON.stringify(A.errs.slice(0, 2)));
    await A.c.close();

    // a real open dialog still stops it: that is what the check was for
    const B = await boot();
    const made = await B.p.evaluate(() => {
      const d = document.createElement('dialog');
      d.id = 'r14084-dialog'; d.setAttribute('aria-modal', 'true'); d.textContent = 'a real dialog';
      document.body.appendChild(d); d.showModal();
      return { open: d.open, rects: d.getClientRects().length };
    });
    console.log('dialog: ' + JSON.stringify(made));
    if (!made.open || !made.rects) problems.push('dialog open: premise failed - the dialog this phase opens is not open on the page');
    await B.p.click('#palBtn').catch(() => {});
    await B.p.waitForTimeout(600);
    const blocked = await B.p.evaluate(() => !!document.getElementById('vpPal'));
    console.log('palette with a dialog open: ' + JSON.stringify({ palette: blocked }));
    if (blocked) problems.push('dialog open: the palette opened over an open dialog, so the rule it was keeping is gone');
    if (B.errs.length) problems.push('dialog open: page errors ' + JSON.stringify(B.errs.slice(0, 2)));
    await B.c.close();
  } finally {
    await b.close();
    await new Promise(r => srv.close(r));
  }
  if (problems.length) {
    console.error('Round 14084: FAIL - the Search box and the language card:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the Search chip opens the finder on a first visit while the language card is on the page, and a real open dialog still keeps it shut');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
