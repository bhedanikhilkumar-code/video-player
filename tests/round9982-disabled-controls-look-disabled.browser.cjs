// Round 9982 (worker 5): a control the script disables has to look disabled.
//
// The script disables 290 controls by id. 262 of them are buttons or chips, and the stylesheet dims those (`.btn:disabled`,
// `.chip:disabled`, `#lp button:disabled`). The rest are inputs, selects and fieldsets scattered through the analysis cards,
// and most of them have no rule at all: the script turns them off when the feature has nothing to work on, and the control
// keeps its normal border, its normal text colour and a normal cursor, so it reads as editable and does nothing.
//
// Measured, not guessed: each control is read twice, once enabled and once disabled, and the guard fails when the two
// readings are identical. That is the direction a "does it look disabled" check has to run in - a rule that only ever
// checks for a dimming style passes just as happily on a control that never dims.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

// Controls the script disables that the stylesheet had no rule for when this round was written. Two of them are fieldsets
// that turn a whole group off at once.
const CONTROLS = ['acMix448', 'ctAnchors513', 'ctShift513', 'dualTiming499', 'emThreshold564', 'exTimestampDuration860',
  'exTimestampOffset859', 'fdThreshold446', 'galReviewNext494', 'mediaResumeClear347', 'slRow566', 'wsBin576', 'wsBit588',
  'wsByteLanePick622', 'wsClassPick593', 'wsFrame590', 'wsGainMatchMode783', 'wsHeadroomTarget782', 'wsQuantilePick623',
  'wsWindowPick591'];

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
    await p.waitForTimeout(500);

    const rows = await p.evaluate((IDS) => {
      const read = (e) => { const cs = getComputedStyle(e); return { opacity: cs.opacity, cursor: cs.cursor }; };
      const out = [];
      for (const id of IDS) {
        const e = document.getElementById(id);
        if (!e) { out.push({ id, missing: true }); continue; }
        const was = e.disabled;
        e.disabled = false; const on = read(e);
        e.disabled = true; const off = read(e);
        e.disabled = was;
        out.push({ id, on, off, same: on.opacity === off.opacity && on.cursor === off.cursor });
      }
      return out;
    }, CONTROLS);

    const missing = rows.filter((r) => r.missing).map((r) => r.id);
    assert.deepEqual(missing, [], 'every control this guard names is still in the page (missing: ' + missing.join(', ') + ')');
    const same = rows.filter((r) => r.same);
    assert.deepEqual(same.map((r) => r.id + ' ' + JSON.stringify(r.off)), [],
      'every control the script disables changes how it looks when it is disabled');
    const dimmed = rows.filter((r) => !r.same).map((r) => r.id + ' ' + r.on.opacity + '->' + r.off.opacity);
    console.log('ok: ' + dimmed.length + ' controls checked, all change when disabled: ' + dimmed.slice(0, 8).join(', ') + (dimmed.length > 8 ? ' ...' : ''));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
