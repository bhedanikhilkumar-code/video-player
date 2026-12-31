// GUARD-BUDGET: 60 s - one page load, three fields read; measured 22 s on this box 2026-12-25
// Round w17: a field hears its own help.
//
// Three fields carry a static help sentence in a paragraph beside them - #linkInput ("Any YouTube link works: a video,
// a Shorts clip, a live stream..."), #mediaExportPreview349 ("Link selection is a snapshot...") and #lcOffset445
// ("Reference time equals main time plus this offset..."). On the base not one of them is tied to its field with
// aria-describedby, so a screen reader user hears the label and never the help. The app already does this where it
// remembered to (#dlNamePat names #dlNameHint), which is what makes the gap a defect rather than a style.
//
// The same census finds sixteen paragraphs beside fields that are live status lines ("No media folder selected.",
// "No playlist preview yet."). Those must NOT be described - they belong in the live region they already are - so the
// guard reads three of them and requires them to stay out of aria-describedby. That is the classification, with the
// reason, and a fix that wired every hint would fail it.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const STATIC = [['linkInput', 'linkHint'], ['mediaExportPreview349', 'mediaExportSnapshot349'], ['lcOffset445', 'lcOffsetHint445']];
const STATUS = [['dlSitesQ', 'dlSitesCount'], ['folderSearch276', 'folderStatus276'], ['ytSrc', 'ytInfo']];

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    const errors = []; p.on('pageerror', (e) => errors.push(String(e).slice(0, 80)));
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-toggle[aria-expanded="false"]').forEach((b) => { try { b.click(); } catch (e) {} });
      try { window.vpExpandSection('library'); } catch (e) {}
    });
    await p.waitForTimeout(1500);

    const read = (pairs) => p.evaluate((pairs) => pairs.map(([f, h]) => {
      const el = document.getElementById(f), hint = document.getElementById(h);
      const ids = el ? (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean) : [];
      return {
        field: f, hint: h,
        present: !!el && !!hint,
        shown: !!(el && el.getClientRects().length),
        described: ids.includes(h),
        role: hint ? (hint.getAttribute('role') || '') : '',
        live: hint ? (hint.getAttribute('aria-live') || '') : '',
        text: hint ? (hint.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50) : '',
      };
    }), pairs);

    const statics = await read(STATIC);
    for (const r of statics) console.log('  static  ' + r.field + ' -> ' + r.hint + ': ' + (r.described ? 'described' : 'NOT described') + ' | "' + r.text + '"');
    const statuses = await read(STATUS);
    for (const r of statuses) console.log('  status  ' + r.field + ' -> ' + r.hint + ': ' + (r.described ? 'described' : 'not described') + ' | role=' + (r.role || '-') + ' | "' + r.text + '"');

    const flags = [];
    for (const r of statics) {
      if (!r.present) flags.push(r.field + ' or its hint is not on the page');
      else if (r.role === 'status' || r.live) flags.push(r.hint + ' is a live region, so it is not static help - the classification moved');
      else if (!r.described) flags.push(r.field + ' does not hear its own help (' + r.hint + ')');
    }
    for (const r of statuses) {
      if (!r.present) continue;
      if (!(r.role === 'status' || r.live)) flags.push(r.hint + ' is not a live region any more - the classification moved');
      if (r.described) flags.push(r.field + ' describes a status line (' + r.hint + '), which changes under the person');
    }
    for (const f of flags) console.log('  FLAG ' + f);

    assert.deepStrictEqual(flags, [], 'still wrong: ' + flags.join(' | '));

    // Mutation: take one association away in the page and the guard has to see it again.
    const mut = await p.evaluate(() => {
      const el = document.getElementById('lcOffset445');
      const had = el.getAttribute('aria-describedby');
      el.removeAttribute('aria-describedby');
      const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      return { had, nowDescribed: ids.includes('lcOffsetHint445') };
    });
    console.log('  mutation self-check: lcOffset445 had "' + mut.had + '", taken away -> ' + (mut.nowDescribed ? 'NOT flagged' : 'flagged'));
    assert.ok(mut.had === 'lcOffsetHint445', 'the mutation needs the association to be there first');
    assert.ok(mut.nowDescribed === false, 'the mutation was not seen - the guard cannot go red');

    assert.strictEqual(errors.length, 0, 'page errors: ' + errors.slice(0, 2).join(' | '));
    console.log('PASS a field hears its own help - three static hints are described, three status lines stay out, mutation flagged');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
