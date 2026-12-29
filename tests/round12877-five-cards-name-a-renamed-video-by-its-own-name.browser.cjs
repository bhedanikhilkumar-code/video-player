// Round 12877 (worker 5, library cards): five cards named a renamed video by the title the app no longer shows.
//
// One video, renamed "Holiday clip" over the stored title "Old Title", in the queue, favourites, Watch later and history. The
// main rows read the custom name. Five cards read the stored one: the mix builder's list, the Around card, the Sessions card,
// the Due card and the tag picker's options - and the Play chips' labels meant a screen reader said the old name while the page
// showed the new one. Each built the name as `x.title || titleFor(x.id)`, which reads the stored title first; titleFor asks
// customName480 itself, so the lookup was there and the stored title simply won.
//
// The guard seeds that one video into all four lists, expands the library, and holds every card to the custom name.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const CUSTOM = 'Holiday clip';
const STORED = 'Old Title';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  await ctx.addInitScript(([custom, stored]) => { if (location.hostname !== '127.0.0.1') return;
    const ID = 'ccccccccccc', now = Date.now();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, customNames480: { [ID]: custom } }));
    const item = { id: ID, title: stored, dur: 600 };
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [item], favs: [item], later: [item],
      hist: [{ id: ID, title: stored, ts: now, t: 30, dur: 600, done: false }] }));
  }, [CUSTOM, STORED]);
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(1200);

    const read = await p.evaluate(() => {
      const txt = (el) => el ? el.textContent.trim() : null;
      const card = (sel) => document.querySelector(sel);
      // only the per-video Play chips: the cards also carry session-level buttons ("Queue this session"), which name a
      // stretch of time rather than a video and are not this round's business
      const chips = [...document.querySelectorAll('#arList button, #sessCard button, #dueCard button')]
        .map((b) => b.getAttribute('aria-label')).filter((l) => l && /^Play: /.test(l));
      return {
        mix: [...document.querySelectorAll('#mixCard #mxList bdi')].map((e) => e.textContent.trim()),
        around: [...document.querySelectorAll('#arList .ar-n')].map((e) => e.textContent.trim()),
        sessions: [...document.querySelectorAll('#sessCard .ss-t')].map((e) => e.textContent.trim()),
        due: [...document.querySelectorAll('#dueCard .due-t')].map((e) => e.textContent.trim()),
        tags: [...document.querySelectorAll('#tagsCard #tgVid option')].map((e) => e.textContent.trim()),
        chips,
        present: { mix: !!card('#mixCard'), around: !!card('#arList'), sessions: !!card('#sessCard'), due: !!card('#dueCard'), tags: !!card('#tagsCard') },
        storedOnScreen: [...document.querySelectorAll('body *')].some((e) => e.children.length === 0 && e.textContent.trim() === 'Old Title'),
      };
    });

    for (const [k, v] of Object.entries(read.present)) {
      assert.equal(v, true, 'the ' + k + ' card is on the page, which is what makes this a state a person reaches');
    }
    const rows = { mix: read.mix, around: read.around, sessions: read.sessions, due: read.due, tags: read.tags };
    for (const [k, list] of Object.entries(rows)) {
      assert.ok(list.length > 0, 'the ' + k + ' card lists the video (' + JSON.stringify(list) + ')');
      for (const name of list) {
        assert.equal(name, CUSTOM, 'the ' + k + ' card names the video by the name the app shows (got ' + JSON.stringify(name) + ')');
      }
    }
    assert.ok(read.chips.length > 0, 'the cards have their Play chips (' + read.chips.length + ')');
    for (const label of read.chips) {
      assert.ok(!label.includes(STORED), 'a chip label does not read the stored title (' + label + ')');
      assert.ok(label.includes(CUSTOM), 'a chip label names the video the way the page does (' + label + ')');
    }
    assert.equal(read.storedOnScreen, false, 'the stored title is on no visible row while the custom name is what the app shows');
    console.log('  mix ' + JSON.stringify(read.mix) + ' · around ' + JSON.stringify(read.around) + ' · sessions ' + JSON.stringify(read.sessions) + ' · due ' + JSON.stringify(read.due) + ' · tags ' + JSON.stringify(read.tags));
    console.log('ok: the five cards name a renamed video the way every other row does');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
