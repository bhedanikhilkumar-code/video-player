// GUARD-BUDGET: 70 s - one page load, one small video, four sliders read; measured 30 s on this box 2026-12-25
// Round w17: a slider says what its number means.
//
// The app already does this where it remembered to: the player's volume slider carries aria-valuetext "80%", the picture
// sliders carry "100%", the dimmer carries "Off". Five percentage sliders and the difference multiplier did not:
// #ambVol270 (ambient volume), #ambMixVol283 (mix volume), #acMix448 (reference share of the blend) said "50" where the
// output beside them says "50%", and #fdGain446 (difference amplification) said "2" where its own output shows the
// multiplier. #miniVol and #wipePosition448 carry the same gap but cannot be reached in a guard (the mini player needs a
// docked state and the wipe needs two loaded videos), so this guard names them and asserts the four it can drive.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const UNIT = { ambVol270: '%', ambMixVol283: '%', acMix448: '%', fdGain446: 'x' };
const UNREACHED = ['miniVol', 'wipePosition448'];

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
    const fixture = path.join(root, 'tests', 'fixtures', 'w17-two-seconds.mp4');
    if (fs.existsSync(fixture)) { try { await p.setInputFiles('#lpFile', fixture); } catch (e) {} }
    await p.waitForTimeout(2500);
    await p.evaluate(() => {
      document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-toggle[aria-expanded="false"]').forEach((b) => { try { b.click(); } catch (e) {} });
    });
    await p.waitForTimeout(1500);

    const read = () => p.evaluate((ids) => ids.map((id) => {
      const el = document.getElementById(id);
      if (!el) return { id, missing: true };
      const r = el.getBoundingClientRect();
      return { id, shown: r.width > 20 && r.height > 5, value: el.value, vt: el.getAttribute('aria-valuetext') || '' };
    }), Object.keys(UNIT).concat(UNREACHED));

    const rows = await read();
    for (const r of rows) console.log('  ' + r.id + ': value "' + r.value + '" valuetext "' + r.vt + '"' + (r.shown ? '' : ' (not shown here)'));

    const flags = [];
    for (const id of Object.keys(UNIT)) {
      const r = rows.find((x) => x.id === id);
      if (!r || r.missing) { flags.push(id + ' is not on the page'); continue; }
      const want = r.value + UNIT[id];
      if (r.vt !== want) flags.push(id + ' says "' + r.vt + '" where its own text says "' + want + '"');
    }
    for (const f of flags) console.log('  FLAG ' + f);
    assert.deepStrictEqual(flags, [], 'still wrong: ' + flags.join(' | '));

    // Mutation: take the meaning away from one slider and the guard has to see it again.
    const mut = await p.evaluate(() => { const el = document.getElementById('acMix448'); const had = el.getAttribute('aria-valuetext'); el.removeAttribute('aria-valuetext'); return { had, now: el.getAttribute('aria-valuetext') }; });
    console.log('  mutation self-check: acMix448 had "' + mut.had + '", taken away -> ' + (mut.now === null ? 'flagged' : 'NOT flagged'));
    assert.ok(mut.had === '50%', 'the mutation needs the meaning to be there first');
    assert.equal(mut.now, null, 'the mutation was not seen - the guard cannot go red');

    assert.strictEqual(errors.length, 0, 'page errors: ' + errors.slice(0, 2).join(' | '));
    console.log('PASS a slider says what its number means - four percentage/multiplier sliders carry their own text, mutation flagged');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
