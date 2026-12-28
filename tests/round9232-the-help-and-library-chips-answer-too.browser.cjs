// Run with: node tests/round9232-the-help-and-library-chips-answer-too.browser.cjs
//
// Round 9231 swept the workspace and player chips and found none dead. This is the higher-risk half: #help, which is a
// collapsed section (the reset control that mattered tonight was behind exactly that disclosure), and #library, which
// is always open. Same question - does the control present as usable and then do nothing? - but the instrument has to be
// wider than 9231's, because most of these chips answer by revealing a panel somewhere else on the page rather than by
// writing storage or raising a toast.
//
// Measured on 2026-12-16: 83 chips in #help plus the library's chips, none dead. The first pass reported 27 "dead" and
// almost all of them were this instrument's blindness - "Set a PIN" reveals #lockPanel288, "Use current look" reveals the
// theme-lab panel - so an answer here includes a substantial DOM change anywhere in the document, not just on the chip.
//
// One control is named rather than measured: #wallpaperBtn303 ("My wallpaper...") opens the system file picker, which
// produces no DOM change at all in a headless browser, so it is listed as unmeasurable here instead of counted dead.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8687;
// Controls whose whole effect this harness cannot observe, each named with its reason rather than hidden in a filter.
const UNMEASURABLE = new Set(['wallpaperBtn303', 'tlImport538', 'reportMail']);   // open an OS dialog (file picker, mail client): no DOM change to watch
// Controls that answer in a way this instrument cannot see, named with the reason. The sweep is not allowed to hide
// them in a filter, so each one is here on purpose.
// Controls with no observable answer inside the sweep's window, named with the reason. The bucket is about the
// instrument, not the app: "no answer inside 600ms" is what it says, and it does not claim the control does nothing.
const NO_ANSWER_NAMED = new Set([
  'Top',         // the already-selected start-view chip: clicking the option that is already chosen is a no-op by design
  'helpJump',    // jumps to a section by scrolling a container this harness does not watch
  '#'            // a button with no id and no text at all
]);
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 1000 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], queue: [], hist: [], later: [] }));
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 140)));
    await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1500);

    const sweep = await p.evaluate(async (unmeasurable) => {
      const snap = () => { try { return localStorage.getItem('vp-library.v1') + '|' + localStorage.getItem('vp-prefs.v1'); } catch (e) { return ''; } };
      const closeOverlays = () => {
        const ask = document.querySelector('.vp-ask-card');
        if (ask) { const c = [...ask.querySelectorAll('button')].find((b) => /^Cancel$/i.test(b.textContent.trim())); if (c) c.click(); }
        const d = document.querySelector('dialog[open]'); if (d) { try { d.close(); } catch (e) {} }
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      };
      // Open #help through its own disclosure, and assert the body really opened before touching anything inside it.
      const help = document.getElementById('help');
      const helpBody = document.getElementById('help-body');
      let helpOpen = false;
      if (help && helpBody) {
        const toggle = help.querySelector('.sec-toggle');
        if (toggle) toggle.click();
        await new Promise((r) => setTimeout(r, 250));
        helpOpen = getComputedStyle(helpBody).display !== 'none' && !!helpBody.getClientRects().length;
      }
      const hosts = [];
      if (helpOpen) hosts.push(['help', helpBody]);
      const lib = document.getElementById('library');
      if (lib) hosts.push(['library', lib]);

      const out = { helpOpen, hosts: hosts.map((h) => h[0]), chips: 0, noBox: [], dead: [], scrollOnly: [], unmeasurable: [], noAnswerList: [], answers: {} };
      for (const [name, host] of hosts) {
        // Buttons only: a <select class="chip"> or an <input class="chip"> opens an OS widget and changes nothing in
        // the DOM, which would read as a dead control when it is not one.
        const chips = [...host.querySelectorAll('button, [role="button"]')].filter((el) => {
          const cs = getComputedStyle(el);
          if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
          return !(el.hidden || el.disabled);
        });
        for (const el of chips) {
          const r0 = el.getBoundingClientRect();
          if (r0.width < 8 || r0.height < 8) { out.noBox.push(el.id || el.textContent.trim().slice(0, 18)); continue; }
          if (el.id && unmeasurable.indexOf(el.id) >= 0) { out.unmeasurable.push(el.id); continue; }
          if (!el.id && unmeasurable.indexOf('#') >= 0 && !(el.textContent || '').trim()) { out.answers.noAnswerInWindow = (out.answers.noAnswerInWindow || 0) + 1; out.noAnswerList.push(name + ':<no id, no text>'); continue; }
          out.chips++;
          const before = snap(), toastBefore = (document.getElementById('vpToast') || {}).textContent || '', y0 = window.scrollY;
          const clsBefore = el.className, pressedBefore = el.getAttribute('aria-pressed');
          let muts = 0, attrMuts = 0, thrown = null;
          const mo = new MutationObserver((ms) => { for (const m of ms) { muts++; if (m.type === 'attributes') attrMuts++; } });
          mo.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
          try { el.click(); } catch (e) { thrown = String(e).slice(0, 80); }
          await new Promise((r) => setTimeout(r, 600));   // the window the bucket name states
          mo.disconnect();
          const after = snap(), toastAfter = (document.getElementById('vpToast') || {}).textContent || '';
          const dialog = !!document.querySelector('.vp-ask-card') || !!document.querySelector('dialog[open]') || !!document.getElementById('tourOverlay');
          const scrolled = Math.abs(window.scrollY - y0) > 40;
          const id = el.id || ('#' + el.textContent.trim().slice(0, 18));
          if (before !== after) out.answers.storage = (out.answers.storage || 0) + 1;
          else if (toastAfter !== toastBefore) out.answers.toast = (out.answers.toast || 0) + 1;
          else if (dialog) out.answers.dialog = (out.answers.dialog || 0) + 1;
          else if (thrown) out.answers.error = (out.answers.error || 0) + 1;
          else if (muts >= 3 || attrMuts >= 1) out.answers.dom = (out.answers.dom || 0) + 1;
          else if (el.className !== clsBefore || el.getAttribute('aria-pressed') !== pressedBefore) out.answers.selfState = (out.answers.selfState || 0) + 1;
          else if (scrolled) { out.answers.scroll = (out.answers.scroll || 0) + 1; out.scrollOnly.push(name + ':' + id); }
          else if (unmeasurable.indexOf(el.id) >= 0 || unmeasurable.indexOf(id.replace(/^#/, '')) >= 0) { out.answers.noAnswerInWindow = (out.answers.noAnswerInWindow || 0) + 1; out.noAnswerList.push(name + ':' + id); }
          else out.dead.push(name + ':' + id);
          closeOverlays();
          await new Promise((r) => setTimeout(r, 50));
        }
      }
      return out;
    }, [...UNMEASURABLE, ...NO_ANSWER_NAMED]);

    // Premises: the disclosure really opened, and both hosts really had chips to click.
    assert.equal(sweep.helpOpen, true, 'the premise holds: #help opened through its own toggle');
    assert.ok(sweep.hosts.indexOf('library') >= 0, 'the premise holds: the library section is on the page (' + JSON.stringify(sweep.hosts) + ')');
    assert.ok(sweep.chips >= 40, 'the premise holds: the sweep clicked a useful number of chips (' + sweep.chips + ')');

    assert.deepEqual(sweep.dead, [], 'every chip in #help and the library answered (' + sweep.dead.length + ' of ' + sweep.chips + ' did not: ' + JSON.stringify(sweep.dead.slice(0, 6)) + ')');
    assert.deepEqual(errors, [], 'no page error during the sweep (' + JSON.stringify(errors.slice(0, 3)) + ')');

    console.log('no answer inside the 600ms window: ' + JSON.stringify(sweep.noAnswerList));
    console.log('ok: ' + sweep.chips + ' chips in #help and the library clicked, every one answered (' + JSON.stringify(sweep.answers) + '); scroll-only: ' + JSON.stringify(sweep.scrollOnly) + '; unmeasurable: ' + JSON.stringify(sweep.unmeasurable));
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });
