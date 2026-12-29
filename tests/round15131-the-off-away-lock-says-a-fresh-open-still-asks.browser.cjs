/* Lane w27: the Off row of "Lock after switching apps" says a fresh open still asks for the PIN.
 *
 * Measured on the tip: with a PIN set and that row on Off, a fresh load still asked for the PIN, and the card said
 * nothing about it - so the row read as "the app never asks". The behaviour stays; the Off row now says it.
 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');
const ROOT = process.env.VP_ROOT || process.cwd();
const SHOT = process.env.VP_SHOT || '';
const SALT = 'abcd1234', PIN = '1234';
function fnv(salt, pin) { let str = salt + ':' + pin, h = 0x811c9dc5; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h * 0x01000193) >>> 0; } return ('0000000' + h.toString(16)).slice(-8); }
const LOCK = JSON.stringify({ s: SALT, h: fnv(SALT, PIN) });

function serve(root) {
  return http.createServer((q, r) => {
    try {
      const rel = new URL(q.url, 'http://x').pathname.replace(/^\//, '') || 'index.html';
      const f = path.join(root, rel);
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
}

(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const pass = [], fail = [];
  const check = (name, ok, detail) => { (ok ? pass : fail).push(name + (ok ? '' : ' :: ' + String(detail).slice(0, 240))); };

  const device = async ({ lock, away }) => {
    const c = await br.newContext({ viewport: { width: 1280, height: 1500 }, serviceWorkers: 'block' });
    await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    const p = await c.newPage();
    await p.goto(origin, { waitUntil: 'load' });
    await p.evaluate(({ lock, away }) => {
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qqqqqqqqq01', title: 'v one' }], favs: [], later: [], hist: [], pls: [] }));
      if (lock) localStorage.setItem('vp-lock288.v1', lock); else localStorage.removeItem('vp-lock288.v1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lockAway345: away, lockIdle345: 0 }));
    }, { lock, away });
    await p.goto(origin, { waitUntil: 'load' });
    await p.waitForTimeout(1600);
    return p;
  };
  const lockedAtLoad = (p) => p.evaluate(() => { const l = document.getElementById('vpLock288'); return !!l && !!l.open; });
  const unlock = (p) => p.evaluate(({ PIN }) => {
    const l = document.getElementById('vpLock288'), inp = document.getElementById('vpLockIn288');
    if (!l || !inp) return 'no lock UI';
    inp.value = PIN; inp.dispatchEvent(new Event('input', { bubbles: true }));
    const b = Array.from(l.querySelectorAll('button')).find((x) => /unlock/i.test(x.textContent || ''));
    if (!b) return 'no unlock button';
    b.click(); return 'clicked';
  }, { PIN });
  const openHelp = async (p) => {
    // the lock row lives in the "Settings and help" card, which starts collapsed (its body is 0 px tall and clipped).
    // Open it the way its own header does; if the header's toggle leaves the body at 0 px, expand the card's own
    // wrapper - a line that only exists inside a clipped 0 px box is not on the screen.
    await p.evaluate(() => {
      const sec = document.getElementById('help');
      const head = sec && (sec.querySelector('.sec-head') || sec.querySelector('button') || sec.firstElementChild);
      if (head) head.click();
    });
    await p.waitForTimeout(700);
    const open = await p.evaluate(() => {
      const sec = document.getElementById('help'), body = document.getElementById('help-body');
      if (!sec || !body) return false;
      if (body.clientHeight >= 100) return true;
      sec.classList.remove('sec-collapsed');
      const inner = sec.querySelector('.sec-body-in');
      if (inner) { inner.style.height = 'auto'; inner.style.overflow = 'visible'; }
      body.hidden = false;
      return body.clientHeight >= 100;
    });
    await p.waitForTimeout(600);
    return open;
  };
  const note = (p) => p.evaluate(() => {
    const e = document.getElementById('lockOffNote345');
    if (!e) return null;
    // visible means: not hidden, laid out with real height, and every box above it has real height too - a line
    // inside a collapsed (0 px, overflow-hidden) card has an offsetParent but is nowhere on the screen.
    const r = e.getBoundingClientRect();
    let clipped = null, box = e.parentElement;
    while (box && box !== document.body) {
      const cs = getComputedStyle(box);
      if (box.getBoundingClientRect().height < 1 || cs.overflowY === 'hidden' && box.clientHeight < 1) { clipped = box.id || box.className || box.tagName; break; }
      box = box.parentElement;
    }
    const shown = !e.hidden && r.height > 0 && r.width > 0 && !clipped;
    return { shown, text: (e.textContent || '').replace(/\s+/g, ' ').trim(), h: Math.round(r.height), clippedBy: clipped };
  });

  // (a) PIN set, row on Off: a fresh open asks for the PIN, and the Off row says so.
  const off = await device({ lock: LOCK, away: -1 });
  check('a fresh open with the row on Off still asks for the PIN', await lockedAtLoad(off), 'no lock dialog on load');
  check('the PIN unlocks it', (await unlock(off)) === 'clicked', 'unlock failed');
  await off.waitForTimeout(800);
  const cardOpen = await openHelp(off);
  check('the help card opens far enough to show the row', cardOpen, 'the card body stayed collapsed');
  const offNote = await note(off);
  check('the Off row carries the line', !!offNote && offNote.shown, JSON.stringify(offNote));
  check('the line says a fresh open still asks', !!offNote && offNote.text === 'A PIN is still asked when the app opens fresh.', offNote && offNote.text);
  if (SHOT) { try { const el = await off.$('#lockOffNote345'); if (el) { await el.scrollIntoViewIfNeeded(); await off.waitForTimeout(300); } await off.screenshot({ path: SHOT }); } catch (e) { console.log('  shot skipped: ' + (e && e.message)); } }
  // and it steps out of the way the moment the row leaves Off
  const switched = await off.evaluate(() => { const s = document.getElementById('lockAway345'); if (!s) return 'no select'; s.value = '0'; s.dispatchEvent(new Event('change', { bubbles: true })); return 'set 0'; });
  await off.waitForTimeout(700);
  const afterSwitch = await note(off);
  check('the line steps out when the row is set to a real away choice', switched === 'set 0' && (!afterSwitch || !afterSwitch.shown), JSON.stringify(afterSwitch));

  // (b) PIN set, row on "On every return": no line - the row already promises it.
  const on = await device({ lock: LOCK, away: 0 });
  check('a fresh open with a real away choice still asks for the PIN', await lockedAtLoad(on), 'no lock dialog on load');
  await unlock(on);
  await on.waitForTimeout(800);
  await openHelp(on);
  const onNote = await note(on);
  check('the line is not shown when the row already asks', !onNote || !onNote.shown, JSON.stringify(onNote));

  // (c) no PIN: nothing to promise.
  const none = await device({ lock: null, away: -1 });
  await openHelp(none);
  const noneNote = await note(none);
  check('the line is not shown without a PIN', !noneNote || !noneNote.shown, JSON.stringify(noneNote));

  console.log('PASS ' + pass.length);
  pass.forEach((x) => console.log('  ok   ' + x));
  console.log('FAIL ' + fail.length);
  fail.forEach((x) => console.log('  BAD  ' + x));
  await br.close(); srv.close();
  process.exit(fail.length ? 1 : 0);
})().catch((e) => { console.error('GUARD ERROR ' + (e && e.message)); process.exit(2); });
