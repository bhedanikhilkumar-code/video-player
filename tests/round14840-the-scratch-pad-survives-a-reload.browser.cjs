/* Round 14840 (lane w27): the scratch pad must keep the note across a reload.
 *
 * What the screen promises: the scratch box says "One free note, not tied to any video - ideas, links to check,
 * anything. Saved on this device as you type." On the base the note does not survive a reload: the box writes
 * vp-scratch.v1 as JSON.stringify(text), a plain string, and round 14595's damage rule treats that store like the
 * plain-object ones, so the app's own note is called damage and the key is dropped at boot. Measured: typed
 * "typed by the person", reloaded, the store read null and the box was empty.
 *
 * This guard types a note, reloads, and checks the note is still there - on the screen and in the store - and that a
 * settings export carries it.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const NOTE = 'buy the blue notebook and check the tide times';

function serve(root) {
  return http.createServer((q, r) => {
    try {
      const rel = new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html';
      const f = path.join(root, rel);
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
}

const fail = [];
function want(ok, what) { if (!ok) fail.push(what); }

(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block', acceptDownloads: true });
  await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  const p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  const dls = [];
  p.on('download', async (d) => { try { const f = '/tmp/w27round-scratch-' + dls.length + '.json'; await d.saveAs(f); dls.push({ name: d.suggestedFilename(), path: f }); } catch (e) {} });

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    });
    await p.goto(origin + '/?cb=w27round' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1500);

    // Type the note the way a person does: into the box, through its own input event.
    const typed = await p.evaluate((note) => {
      const box = document.getElementById('scratchBox');
      if (!box) return false;
      box.focus();
      box.value = note;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      return true;
    }, NOTE);
    want(typed, 'the scratch box should be on the page');
    await p.waitForTimeout(900);
    const afterTyping = await p.evaluate(() => ({ store: localStorage.getItem('vp-scratch.v1'), box: (document.getElementById('scratchBox') || {}).value }));
    want(afterTyping.box === NOTE, 'the box should hold the note while typing, it held: ' + JSON.stringify(afterTyping.box));

    // Reload - the whole point.
    await p.goto(origin + '/?cb=w27round2' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1800);

    const afterReload = await p.evaluate(() => ({ store: localStorage.getItem('vp-scratch.v1'), box: (document.getElementById('scratchBox') || {}).value }));
    want(afterReload.store !== null, 'the note must still be in the store after a reload, the store read: ' + JSON.stringify(afterReload.store));
    want(afterReload.box === NOTE, 'the box must show the note after a reload, it showed: ' + JSON.stringify(afterReload.box));

    // ...and a settings export carries it.
    await p.evaluate(() => document.getElementById('libExpSet289').click());
    await p.waitForTimeout(1600);
    want(dls.length === 1, 'the settings chip should write one file, it wrote: ' + dls.length);
    if (dls.length) {
      const text = fs.readFileSync(dls[0].path, 'utf8');
      want(text.includes('vp-scratch.v1'), 'the settings file should carry vp-scratch.v1');
      want(text.includes(NOTE), 'the settings file should carry the note itself');
    }

    /* Old notes and damaged values. The reader rule is now "a string is the shape, anything else that parses is
       damage", so the guard pins both ends: a note already saved as a string by an older copy of the app must come
       back, and a value that is not a note at all must be cleaned instead of shown as junk. (An object was never a
       shape the box can show - assigning it to the textarea would print "[object Object]" - so dropping it is right.) */
    const cases = [
      { label: 'an old string note', raw: JSON.stringify('an old note from before the fix'), wantBox: 'an old note from before the fix', wantStore: true },
      // A value that starts like JSON and does not parse - the shape the boot check validates. (A plain "not json"
      // is skipped by that check on purpose: only a value that was meant to be JSON is validated.)
      { label: 'a corrupt value', raw: '{"t": "unterminated', wantBox: '', wantStore: false },
      { label: 'an object value', raw: JSON.stringify({ t: 'object note' }), wantBox: '', wantStore: false },
    ];
    for (const c of cases) {
      await p.evaluate((raw) => { localStorage.setItem('vp-scratch.v1', raw); }, c.raw);
      await p.goto(origin + '/?cb=w27round-' + Date.now() + Math.random(), { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
      await p.waitForTimeout(1500);
      const got = await p.evaluate(() => ({ store: localStorage.getItem('vp-scratch.v1'), box: (document.getElementById('scratchBox') || {}).value }));
      want(got.box === c.wantBox, c.label + ': the box should read ' + JSON.stringify(c.wantBox) + ', it read ' + JSON.stringify(got.box));
      want((got.store !== null) === c.wantStore, c.label + ': the store should ' + (c.wantStore ? 'keep' : 'drop') + ' the value, it held ' + JSON.stringify(got.store));
    }

    if (process.env.VP_SHOT) {
      // Playwright scrolls the real scroller; the pad may sit in a collapsed section, so open it first.
      await p.evaluate(() => {
        const box = document.getElementById('scratchBox');
        if (!box) return;
        let el = box;
        while (el && el !== document.body) { if (el.tagName === 'DETAILS') { el.open = true; break; } el = el.parentElement; }
        const sec = box.closest('.sec-collapsed');
        if (sec) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
      });
      await p.waitForTimeout(400);
      // A full-page shot always carries the pad, whatever section it sits in.
      await p.screenshot({ path: process.env.VP_SHOT, fullPage: true });
    }
  } catch (e) {
    fail.push('threw: ' + (e && e.message ? e.message : String(e)));
  } finally {
    await br.close();
    srv.close();
  }
  if (fail.length) { console.error('FAIL\n- ' + fail.join('\n- ')); process.exit(1); }
  console.log('PASS: the note typed into the scratch pad is still there after a reload, and a settings export carries it.');
})();
