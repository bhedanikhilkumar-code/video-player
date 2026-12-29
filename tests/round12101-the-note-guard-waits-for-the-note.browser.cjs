// Round 12101 (worker 5, toast ordering): the boot note does not sit on Load video, and this guard waits for the note.
//
// Round 11617 found the defect: on a 320x568 phone the boot note's Turn on chip covered the middle of the primary button, and a
// tap meant for Load video turned on Low-end mode. This is the guard that catches it - round 12101 rewrote it to wait for the
// note's own show class instead of sleeping 1500 ms, because the flat sleep failed for load rather than for the app. Round
// 11617's own copy of this guard is retired in round 12464: two guards measuring the same three widths, one of them red for
// timing, is worse than one that waits and says why.
//
// It holds both halves: at 320x568, 360x640 and 390x844 no part of Load video is under the note and the button's centre reaches
// the button; the note is still on screen after the lift; and a tap there changes no saved preference. The ceiling is proved
// rather than assumed - with the offer suppressed through prefs.lowFxHinted the guard fails with its own sentence.
//
// The state is set, not reached: this harness has no network, so the note appears from the app's own low-end heuristic. The
// test asserts the note is up first, so a run where the offer never appears fails loudly instead of passing empty.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  const geom = (p) => p.evaluate(() => {
    const t = document.getElementById('vpToast'), b = document.getElementById('loadBtn');
    const r = t && t.getBoundingClientRect(), q = b && b.getBoundingClientRect();
    const overlap = (r && q) ? Math.max(0, Math.round(Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top))) : 0;
    let hit = null;
    if (q) { const e = document.elementFromPoint(Math.round(q.left + q.width / 2), Math.round(q.top + q.height / 2)); hit = e ? (e.id || e.className || e.tagName) : null; }
    return { shown: !!t && t.classList.contains('show'), text: t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) : '',
      toast: r ? [Math.round(r.top), Math.round(r.bottom)] : null, button: q ? [Math.round(q.top), Math.round(q.bottom)] : null,
      overlap, hit };
  });

  try {
    // 320x568 is the phone the defect was measured on; 360x640 and 390x844 are the controls: the note must be clear of the
    // button there too, and it must still be on screen (a lift that pushed it off the top would pass a bare overlap check).
    for (const [w, h] of [[320, 568], [360, 640], [390, 844]]) {
      const ctx = await br.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
      await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
      await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
        localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
      const p = await ctx.newPage(); p.setDefaultTimeout(25000);
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      // Round 11797 fix (w5): this waited a flat 1500 ms and then asserted the note was up, so under load - three contexts
      // in one run, with other lanes' suites on the same box - the note had not appeared yet and the guard failed for a
      // reason that was not the app. Measured on 70b00e8f: the note is up at 1500 ms at all three widths when the box is
      // quiet, and later than that when it is not. It is waited for now, and the wait failing is its own sentence.
      try {
        await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!t && t.classList.contains('show'); }, null, { timeout: 20000 });
      } catch (e) {
        assert.fail(w + 'x' + h + ': the boot note never appeared within 20 s, so there is nothing to measure');
      }
      await p.waitForTimeout(200);

      const g = await geom(p);
      const at = w + 'x' + h;
      assert.equal(g.shown, true, at + ': the boot note is up, so there is something to collide with: ' + JSON.stringify(g));
      assert.ok(g.toast && g.button, at + ': the note and the Load video button are both on screen: ' + JSON.stringify(g));
      assert.equal(g.overlap, 0, at + ': no part of Load video is under the note: toast ' + JSON.stringify(g.toast)
        + ' button ' + JSON.stringify(g.button) + ' overlap ' + g.overlap + ' px');
      assert.ok(g.toast[0] >= 0, at + ': the note is still on screen after the lift, top ' + g.toast[0]);
      assert.equal(g.hit === 'loadBtn' || g.hit === 'loadBtnInner', true,
        at + ': a tap on the middle of Load video reaches Load video, not something drawn over it: it reaches ' + g.hit);

      if (w === 320) {
        const before = await p.evaluate(() => localStorage.getItem('vp-prefs.v1'));
        const c = await p.evaluate(() => { const b = document.getElementById('loadBtn').getBoundingClientRect();
          return { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) }; });
        await p.mouse.click(c.x, c.y);
        await p.waitForTimeout(600);
        const after = await p.evaluate(() => localStorage.getItem('vp-prefs.v1'));
        assert.equal(after, before, at + ': a tap on Load video does not change a saved preference');
      }
      console.log(at + ': note ' + JSON.stringify(g.toast) + ' clear of Load video ' + JSON.stringify(g.button) + ', centre reaches ' + g.hit);
      await ctx.close();
    }
    console.log('ok: the note clears the primary action at 320x568, 360x640 and 390x844, and a tap there changes nothing');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
