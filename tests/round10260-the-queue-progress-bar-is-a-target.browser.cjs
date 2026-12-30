// Round 10260 (worker 5, queue progress component): the bar becomes the tap target for what Q does.
//
// Before this round the queue's progress strip was read-only: role="img", a count ("0 / 3"), a fill, and nothing to press.
// The one thing a person wants from it - where the playing video sits in a long queue - was reachable only by knowing the
// Q shortcut. So the strip is a button now: 44px tall, both pointer states, named in all three languages, and pressing it
// does exactly what Q does.
//
// Measured here (390x844), three titled rows seeded through the backup import:
//   rest      role=button, tabindex=0, 44px tall, cursor pointer, no hover background
//   hover     a background appears
//   keyboard  Tab reaches it and a focus ring appears
//   press     click and Enter both answer "Not playing from the queue - here it is."
//   languages English, Hindi and Gujarati aria-labels, the label repainted by the language change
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
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    await nav;
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const bar = () => p.evaluate(() => {
      const el = document.querySelector('#qProg');
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        role: el.getAttribute('role'),
        tabindex: el.getAttribute('tabindex'),
        label: el.getAttribute('aria-label') || '',
        height: Math.round(r.height),
        cursor: s.cursor,
        bg: s.backgroundColor,
        outline: s.outlineWidth,
        text: (el.textContent || '').trim(),
        hidden: el.hidden,
      };
    });

    const rest = await bar();
    assert.equal(rest.hidden, false, 'the bar is shown with rows in the queue');
    assert.equal(rest.role, 'button', 'the strip is a button, not a picture: ' + JSON.stringify(rest.role));
    assert.equal(rest.tabindex, '0', 'a keyboard can reach it: ' + JSON.stringify(rest.tabindex));
    assert.ok(rest.height >= 44, 'the target is at least 44px tall: ' + rest.height + 'px');
    assert.equal(rest.cursor, 'pointer', 'the mouse says it is pressable: ' + JSON.stringify(rest.cursor));
    assert.match(rest.label, /Find the playing video in the queue/, 'the name says what pressing it does: ' + JSON.stringify(rest.label));
    assert.match(rest.label, /0 \/ 3/, 'the name still carries the count: ' + JSON.stringify(rest.label));

    // hover - the pointer sometimes lands before the bar has settled, so it is retried rather than trusted once
    let hover = await bar();
    for (let i = 0; i < 8 && hover.bg === rest.bg; i++) {
      await p.locator('#qProg').hover();
      await p.waitForTimeout(250);
      hover = await bar();
    }
    assert.notEqual(hover.bg, rest.bg, 'the hover state is visible: ' + JSON.stringify([rest.bg, hover.bg]));

    // keyboard: the bar takes focus, and a focus-visible rule is present for it
    await p.mouse.move(0, 0);
    const focusable = await p.evaluate(() => {
      const el = document.querySelector('#qProg');
      el.focus();
      const rules = [];
      for (const sheet of Array.from(document.styleSheets)) {
        let list = null;
        try { list = sheet.cssRules; } catch (e) { continue; }
        for (const r of Array.from(list || [])) if (r.selectorText && /#qProg|qprog/.test(r.selectorText) && /focus/.test(r.selectorText)) rules.push(r.cssText);
      }
      return { active: document.activeElement === el, rules };
    });
    assert.ok(focusable.active, 'the bar takes focus');
    assert.ok(focusable.rules.some((r) => /outline/.test(r)), 'a focus ring is defined for the bar: ' + JSON.stringify(focusable.rules));

    // press: click, then Enter
    const toast = () => p.evaluate(() => ((document.querySelector('#vpToast') || {}).textContent || '').trim());
    const clear = () => p.evaluate(() => { const t = document.querySelector('#vpToast'); if (t) t.textContent = ''; });
    await clear();
    await p.locator('#qProg').click();
    await p.waitForTimeout(600);
    assert.match(await toast(), /Not playing from the queue - here it is\./, 'clicking the bar does what Q does');
    await p.waitForTimeout(3600);
    await clear();
    await p.evaluate(() => document.querySelector('#qProg').focus());
    await p.keyboard.press('Enter');
    await p.waitForTimeout(600);
    assert.match(await toast(), /Not playing from the queue - here it is\./, 'Enter on the bar does what Q does');

    // languages: the label is repainted by the language change
    const lang = async (clicks) => {
      for (let i = 0; i < clicks; i++) {
        await p.locator('#langBtn').click();
        await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 30000 }).catch(() => null);
        await p.waitForTimeout(400);
      }
      return p.evaluate(() => ({ html: document.documentElement.lang, label: (document.querySelector('#qProg') || {}).getAttribute ? document.querySelector('#qProg').getAttribute('aria-label') : '' }));
    };
    const hi = await lang(1);
    assert.equal(hi.html, 'hi', 'the page is in Hindi');
    assert.match(hi.label, /[\u0900-\u097F]/, 'the bar is named in Hindi: ' + JSON.stringify(hi.label));
    const gu = await lang(1);
    assert.equal(gu.html, 'gu', 'the page is in Gujarati');
    assert.match(gu.label, /[\u0A80-\u0AFF]/, 'the bar is named in Gujarati: ' + JSON.stringify(gu.label));

    console.log('ok: ' + rest.role + ' h=' + rest.height + 'px label=' + JSON.stringify(rest.label)
      + ' | hover bg ' + JSON.stringify(hover.bg) + ' | focus rules ' + focusable.rules.length
      + ' | hi ' + JSON.stringify(hi.label) + ' | gu ' + JSON.stringify(gu.label));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
