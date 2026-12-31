// Round 9984 (worker 5): which of the seven per-card dimming rules the app actually reaches.
//
// Round 16903 (w2): the dimming test read `opacity < 1`, which is only one of the ways this page dims a control. The
// activity calendar's next-day chip is disabled at boot with opacity 1 - it is dimmed by its own background and ink
// (rgb(241, 246, 244) on rgb(90, 84, 87) instead of the enabled chip's transparent on rgb(31, 26, 28)) and by a
// not-allowed cursor. The guard called that rule dead and has been red since, so a live rule was about to be swept.
// It now measures the only thing the claim needs: does the control's look change when it is disabled? Each disabled
// element is read, un-disabled for one read, and put back, and a change in opacity, background or ink counts - a
// cursor change alone does not, since a cursor never tells a person the control cannot answer.
//
// Round 9983 found that an id-based scan cannot tell a live dimming rule from a dead one, because the script also disables
// whole collections. This settles it in the browser for the seven, by reading the live DOM at boot: how many elements each
// rule's selector matches, and how many of those the app has already disabled.
//
// Three of the seven are live at boot and are asserted here, because a rule that dims a control the app really disables is
// live CSS and must not be deleted by a future sweep:
//   #actCalCard .ac-nav .chip      acNext is disabled at boot
//   #dwellCard432 .dwell-action432 all eight are disabled at boot
//   .pl-addcur select              plPick is disabled at boot
//
// The other four are measured and reported, not asserted: #vpCar287 .car-btn matches nothing at boot (the car card is built
// later), and #speedChips .chip, #rushSpeedChips .chip and .dl-chk input[type="checkbox"] match elements that are all
// enabled at boot. Settling those needs the state that disables them - a speed change while media is loading, rush mode on,
// and a download card with a running transfer - which this round did not drive.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const LIVE = [
  { sel: '#actCalCard .ac-nav .chip', why: 'the activity calendar disables its next-day chip at boot' },
  { sel: '#dwellCard432 .dwell-action432', why: 'the dwell card disables its actions until a target is picked' },
  { sel: '.pl-addcur select', why: 'the playlist picker is disabled with no saved playlists' }
];
const REPORTED = ['#vpCar287 .car-btn', '#speedChips .chip', '#rushSpeedChips .chip', '.dl-chk input[type="checkbox"]'];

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

    const state = await p.evaluate((sels) => {
      const out = {};
      for (const s of sels) {
        const els = [...document.querySelectorAll(s)];
        const off = els.filter((e) => e.disabled);
        const read = (e) => { const c = getComputedStyle(e); return { op: c.opacity, cur: c.cursor, bg: c.backgroundColor, color: c.color }; };
        // A disabled control has to actually dim: the rule's own job. This page dims by ink, background and cursor as
        // well as by opacity, so the test is whether the look changes at all when the control is disabled - read it
        // disabled, read it once un-disabled, put it back.
        let dimmed = 0;
        for (const e of off) {
          const before = read(e);
          e.disabled = false;
          const after = read(e);
          e.disabled = true;
          // Only a visible change counts: a cursor alone does not show a person that the control cannot answer.
          if (before.op !== after.op || before.bg !== after.bg || before.color !== after.color) dimmed++;
        }
        out[s] = { count: els.length, disabled: off.length, dimmed };
      }
      return out;
    }, [...LIVE.map((l) => l.sel), ...REPORTED]);

    for (const l of LIVE) {
      const s = state[l.sel];
      assert.ok(s.count > 0, l.sel + ' still matches something in the page (' + l.why + ')');
      assert.ok(s.disabled > 0, l.sel + ' has a control the app really disables (' + l.why + ')');
      assert.ok(s.dimmed > 0, l.sel + ': the disabled control is dimmed by the rule, so the rule is live CSS');
    }
    const reported = REPORTED.map((s) => s + ' ' + state[s].count + '/' + state[s].disabled);
    console.log('ok: live at boot - ' + LIVE.map((l) => l.sel + ' ' + state[l.sel].disabled + '/' + state[l.sel].count).join(', ')
      + ' | reported - ' + reported.join(', '));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
