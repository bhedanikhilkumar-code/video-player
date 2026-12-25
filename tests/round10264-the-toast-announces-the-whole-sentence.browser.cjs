// Round 10264 (worker 5, toast component): the toast announces the whole sentence.
//
// `#vpToast` is `role="status"` with `aria-live="polite"`, so a note is announced - but with no `aria-atomic` a reader is
// allowed to announce only the part of the region that changed, and a note that replaces another can be read as a fragment.
// The app's own sr-only regions (the queue progress region from 10263, `switchLive431`) already set `aria-atomic="true"`;
// the toast was the odd one out.
//
// Measured here (390x844, English): after a real toast, the element is role=status, aria-live=polite, aria-atomic=true,
// and it carries the whole sentence rather than a fragment.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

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
    await p.waitForTimeout(800);

    // Round 14123 (worker 5): round 14030 moved the live region off the toast and onto the words - the region was the whole
    // note, so every button inside it joined what a reader announced ("Queue cleared, 1 videoUndo (Alt+Z)"). The attributes
    // this guard is about still exist, on the span that holds the sentence, made once with the toast so it exists before its
    // text changes. So the reader finds the region rather than assuming it is the host, and reads the sentence from it.
    const toast = () => p.evaluate(() => {
      const t = document.querySelector('#vpToast');
      if (!t) return { missing: true };
      const region = t.querySelector('[role="status"]') || t;
      return { text: (region.textContent || '').trim(), role: region.getAttribute('role'), live: region.getAttribute('aria-live'), atomic: region.getAttribute('aria-atomic'), onHost: region === t };
    });

    const before = await toast();
    assert.equal(before.missing, undefined, 'the toast element exists at boot');
    assert.equal(before.role, 'status', 'the toast is a status region: ' + JSON.stringify(before.role));
    assert.equal(before.live, 'polite', 'the toast is announced politely: ' + JSON.stringify(before.live));
    assert.equal(before.atomic, 'true', 'the whole sentence is announced, not a changed fragment: ' + JSON.stringify(before.atomic));

    // the app raises notes of its own (the low-end-mode prompt among them) and the line queues them, so the note is raised
    // ONCE and awaited on a real budget. Round 13323: this guard raises one note and waits for it, instead of raising twelve
    // and reading whatever was in the region - twelve raises queued twelve notes behind the app's own, and a run where the
    // prompt held the line asserted the prompt's words (measured on main: pass, pass, fail).
    await p.evaluate(() => { window.toast('Round 10264 sentence, whole.'); });
    let after = await toast();
    for (let i = 0; i < 100 && !/Round 10264 sentence, whole\./.test(after.text); i++) {
      await p.waitForTimeout(200);
      after = await toast();
    }
    assert.equal(after.atomic, 'true', 'the attribute survives a real toast, which recreates the element');
    // Round 13323: a red line here must say whose sentence the region was holding, so the next person to see it knows whether
    // the contract broke or the line was busy with a note the app raised.
    assert.match(after.text, /Round 10264 sentence, whole\./,
      'the region never carried this guard\'s note within 20 s; it carried ' + JSON.stringify(after.text)
      + ' - that is another note the app raised (the low-end-mode prompt is one), so this is the line being busy, not the '
      + 'whole-sentence contract failing');

    console.log('ok: role=' + before.role + ' live=' + before.live + ' atomic=' + before.atomic + ' | ' + JSON.stringify(after.text));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
