// Round 12953 (w16): a badge note waits for the track change to be said.
//
// The badge row is checked whenever the library repaints, and the star is a repaint: a person tapping it during the
// countdown to the next video got "Badge unlocked: Collector" over the countdown line that was telling them which video
// was coming. Two independent paths met on one beat and nothing coordinated them, so the one sentence about the video
// was the one cut off.
//
// This guard drives that beat for real: a two-row queue, the first video ends, the countdown starts, and the star is
// tapped while it runs. The badge note must arrive after the app has said what is playing - measured against the app's
// own act of saying it, the Now playing title, not against a delay this guard picks.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const fake = require('./fake-player-iframe.cjs');
const root = path.resolve(__dirname, '..');

const ALL = { first: true, ten: true, cent: true, hour1: true, hour10: true, early: true, owl: true,
  streak3: true, streak7: true, marathon: true, star5: false, fan3: true, plan5: true };
const PREFS = { lang: 'en', upnextSecs: 5, autoCont: true, badgesSeed: true, badges: ALL };
const LIB = { queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'aqz-KE-bpKQ', title: 'Two' }],
  favs: [{ id: 'fav00000001', title: 'Fav one' }, { id: 'fav00000002', title: 'Fav two' },
    { id: 'fav00000003', title: 'Fav three' }, { id: 'fav00000004', title: 'Fav four' }],
  hist: [], later: [] };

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
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(([prefs, lib]) => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    }, [PREFS, LIB]);
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);
    await fake.install(p);
    await p.evaluate(() => {
      const inp = document.querySelector('#url, #linkInput, input[type="url"]');
      inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
    await fake.waitForCommand(p, 'setVolume', 15000);

    // Watch the two surfaces the whole time: the line the reader sees, and the app's own Now playing title.
    await p.evaluate(() => {
      window.__trace = [];
      const t0 = Date.now();
      window.__traceTimer = setInterval(() => {
        const t = (document.getElementById('vpToast') || {}).textContent || '';
        const b = (document.getElementById('backgroundVideo') || {}).textContent || '';
        window.__trace.push({ t: Date.now() - t0, toast: t.trim().replace(/\u200b/g, ''), bg: b.trim() });
      }, 100);
    });

    const f = fake.playerFrame(p);
    await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
    await p.waitForFunction(() => { const s = document.getElementById('upnextSr'); return s && /Next in/.test(s.textContent || ''); }, null, { timeout: 15000 });
    const said = await p.evaluate(() => document.getElementById('upnextSr').textContent.trim());
    // the tap is retried, not repeated for luck: a note on the line can sit over the star, and a tap the toast swallowed
    // measures the instrument rather than the app. The loop stops as soon as the favourite is saved.
    let star = 'no star';
    for (let i = 0; i < 6; i++) {
      star = await p.evaluate(() => { const b = document.getElementById('favBtn'); if (!b) return 'no star'; b.click(); return (b.textContent || '').trim(); });
      const n = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || []).length);
      if (n >= 5) break;
      await p.waitForTimeout(150);
    }
    // let the swap happen and the new video start, the way a real player would: the app moves to row two and plays it
    await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /aqz-KE-bpKQ/.test(f.src)), null, { timeout: 20000 }).catch((e) => { throw new Error('round12953-a-badge-note-waits-for-the-track-change: no frame ever pointed at that video within its timeout - the state this guard measures below is the badge on that frame, so a timeout here is the finding, not a slow box: ' + e.message); });
    let note = null;
    try {
      await p.waitForFunction(() => /Badge unlocked/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 30000 });
      note = 'seen';
    } catch (e) { note = 'never appeared'; }
    const trace = await p.evaluate(() => { clearInterval(window.__traceTimer); return window.__trace; });
    const firstBadge = trace.find((r) => /Badge unlocked/.test(r.toast));
    const firstTitle = trace.find((r) => r.bg === 'Two');
    console.log('countdown said:', JSON.stringify(said));
    console.log('star after tap:', JSON.stringify(star));
    console.log('badge note:', note, firstBadge ? JSON.stringify(firstBadge) : '(none)');
    console.log('now playing title said at:', firstTitle ? firstTitle.t + 'ms ' + JSON.stringify(firstTitle.bg) : '(never)');
    console.log('lines seen:', JSON.stringify([...new Set(trace.map((r) => r.toast).filter(Boolean))].slice(0, 12)));
    assert.ok(/Next in/.test(said), 'the countdown said what was coming: ' + said);
    assert.ok(firstBadge, 'the badge note arrived at all (it never took the line)');
    assert.ok(firstTitle, 'the app said the new title on the Now playing line');
    assert.ok(firstBadge.t > firstTitle.t,
      'the badge note waited for the track change to be said: note at ' + firstBadge.t + 'ms, title at ' + firstTitle.t + 'ms');
    console.log('GUARD OK: the badge note came ' + (firstBadge.t - firstTitle.t) + 'ms after the new title was said, and the countdown said "' + said + '"');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
