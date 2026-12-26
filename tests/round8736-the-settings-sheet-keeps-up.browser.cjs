// Round 8736: the settings sheet follows a language switch, and a choice made while the language pack is still loading
// survives the pack arriving.
//
// Readings on the fixed tree, both driven with the sheet's own controls:
//   - a language switch through the language button, page open, no reload: "Pause when another tab plays" becomes
//     "जब दूसरा टैब चलाए तब रोकें" and "Pause when I leave this tab" becomes "टैब छोड़ने पर रोकें" within 1.2 s;
//   - with the language pack held back 2.5 s, ticking "Pause when another tab plays" during the wait is stored
//     (vp-prefs crossPause true) and the label is already in the reader's language before the pack arrives, and both
//     are unchanged after it lands - the pack does not overwrite the choice or repaint the label over the state.
// Pin, not a fix: the painter round 8735 named is what makes the first work, and the second was already true.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const PACK = { hi: { 'Daily average': 'पैक-औसत' }, gu: { 'Daily average': 'पैक-સરેરાશ' } };
let delayMs = 0;

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const m = /^lang-(hi|gu)\.js$/.exec(rel);
        if (m) {
          const body = '(window.__vpLangPacks=window.__vpLangPacks||{})["' + m[1] + '"]=' + JSON.stringify(PACK[m[1]]) + ';';
          const send = () => { r.setHeader('content-type', 'text/javascript; charset=utf-8'); r.end(body); };
          if (delayMs) setTimeout(send, delayMs); else send();
          return;
        }
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        if (rel === 'index.html') {
          const html = fs.readFileSync(f, 'utf8').replace('</head>',
            '<meta name="vp-lang-hi" content="lang-hi.js"><meta name="vp-lang-gu" content="lang-gu.js"></head>');
          r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(html); return;
        }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const latin = (t) => (t.replace(/YouTube/g, '').match(/[A-Za-z][A-Za-z'’\-]+/g) || []);

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

  // 1. a language switch, page open the whole time
  {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); } catch (e) {} });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    const before = await p.evaluate(() => ({ cross: (document.getElementById('crossPauseT') || {}).textContent || '', auto: (document.getElementById('autoPauseT') || {}).textContent || '' }));
    check('the labels start in English', () => { assert.match(before.cross, /another tab/); assert.match(before.auto, /leave this tab/); });
    await p.evaluate(() => { const b = document.getElementById('langBtn'); if (b) b.click(); });
    await p.waitForTimeout(1200);
    const after = await p.evaluate(() => ({ lang: document.documentElement.lang, cross: (document.getElementById('crossPauseT') || {}).textContent || '', auto: (document.getElementById('autoPauseT') || {}).textContent || '' }));
    check('the switch reached Hindi without a reload', () => assert.equal(after.lang, 'hi'));
    check('both pause labels changed on screen', () => {
      assert.deepEqual(latin(after.cross), [], 'cross label reads ' + JSON.stringify(after.cross));
      assert.deepEqual(latin(after.auto), [], 'auto label reads ' + JSON.stringify(after.auto));
      assert.notEqual(after.cross, before.cross);
    });
    await ctx.close();
  }

  // 2. a choice made while the pack is still in flight
  {
    delayMs = 2500;
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi' })); } catch (e) {} });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const early = await p.evaluate(() => {
      const chk = document.getElementById('crossPauseChk');
      if (!chk) return { err: 'no checkbox' };
      chk.checked = true; chk.dispatchEvent(new Event('change', { bubbles: true }));
      return { packs: Object.keys(window.__vpLangPacks || {}), label: (document.getElementById('crossPauseT') || {}).textContent || '' };
    });
    check('the pack really was still in flight when the choice was made', () => assert.deepEqual(early.packs, [], 'packs already loaded: ' + JSON.stringify(early.packs)));
    check('the label was already in Hindi before the pack arrived', () => assert.deepEqual(latin(early.label), [], 'label reads ' + JSON.stringify(early.label)));
    await p.waitForTimeout(3500);
    const late = await p.evaluate(() => ({
      packs: Object.keys(window.__vpLangPacks || {}),
      label: (document.getElementById('crossPauseT') || {}).textContent || '',
      stored: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}')).crossPause,
      checked: !!(document.getElementById('crossPauseChk') || {}).checked
    }));
    delayMs = 0;
    check('the pack arrived', () => assert.ok(late.packs.indexOf('hi') >= 0, 'packs: ' + JSON.stringify(late.packs)));
    check('the choice survived the pack arriving', () => { assert.equal(late.stored, true); assert.equal(late.checked, true); });
    check('and the label is still in the reader\'s language', () => assert.deepEqual(latin(late.label), [], 'label reads ' + JSON.stringify(late.label)));
    await ctx.close();
  }

  await browser.close();
  srv.close();
  if (failed) { console.log('round 8736: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8736: PASS');
})().catch(e => { console.log('round 8736: harness error ' + e.message); process.exit(2); });
