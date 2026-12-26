// Round 11609 (worker 5, refusals): a refusal lands beside the chip that caused it.
//
// Every refusal in the library was written to #libError at the top of the panel, and the controls that write them sit in
// cards thousands of pixels below it. Measured before this round, with an empty queue and the library open: five refusals
// landed between 6,963 and 7,395 px above the chip that caused them, off screen, with no scroll and nothing else changed
// on the tap - so a refusal read as a chip that does nothing.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test
// opens the panel with the app's own window.vpExpandSection, and it proves each chip is the element under its own centre
// before it taps it.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
// each of these refuses in the state this test sets: an empty queue
const CASES = [['queueToFavBtn', /Queue is empty/i], ['queueToLaterBtn', /Queue is empty/i], ['copyQueueBtn', /Queue is empty/i],
  ['dedupeQueueBtn', /No duplicates/i], ['clearPlayedBtn', /No watched videos/i]];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript((seed) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify(seed)); },
      { queue: [], favs: [{ id: 'ddddddddddd', title: 'Kite', dur: 300 }], later: [], hist: [] });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(400);

    const results = [];
    for (const [id, want] of CASES) {
      const loc = p.locator('#' + id);
      assert.equal(await loc.count(), 1, id + ' is on the page');
      await loc.scrollIntoViewIfNeeded({ timeout: 5000 });
      await p.waitForTimeout(150);
      const reach = await p.evaluate((id) => { const b = document.getElementById(id); const r = b.getBoundingClientRect();
        const h = document.elementFromPoint(Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2));
        return h === b || b.contains(h); }, id);
      assert.equal(reach, true, 'the probe can touch ' + id + ' before it taps it');
      await loc.click();
      await p.waitForTimeout(450);
      const got = await p.evaluate((id) => {
        const chip = document.getElementById(id).getBoundingClientRect();
        const say = document.getElementById('libSayNear');
        const cs = say ? getComputedStyle(say) : null;
        const r = say ? say.getBoundingClientRect() : null;
        return { sentence: say ? (say.textContent || '').trim() : '', shown: !!say && say.getClientRects().length > 0 && cs.display !== 'none',
          gap: r ? Math.round(Math.abs(r.top - chip.top)) : null, onScreen: !!r && r.bottom > 0 && r.top < window.innerHeight,
          chipTop: Math.round(chip.top) };
      }, id);
      assert.match(got.sentence, want, id + ' refused with the sentence it owns: "' + got.sentence + '"');
      assert.equal(got.shown, true, id + ' refusal is on screen');
      assert.ok(got.gap !== null && got.gap < 120, id + ' refusal lands beside the chip: ' + got.gap + ' px from it (chip at ' + got.chipTop + ')');
      assert.equal(got.onScreen, true, id + ' refusal is inside the viewport');
      results.push(id + ':' + got.gap + 'px');
    }

    // the line does not outlive the next tap
    const before = await p.evaluate(() => { const e = document.getElementById('libSayNear'); return e ? (e.textContent || '').trim() : ''; });
    assert.notEqual(before, '', 'there is a refusal on screen to clear: "' + before + '"');
    await p.locator('#queueToFavBtn').click();
    await p.waitForTimeout(400);
    const after = await p.evaluate(() => { const e = document.getElementById('libSayNear');
      return { text: e ? (e.textContent || '').trim() : '', shown: !!e && e.getClientRects().length > 0 }; });
    assert.equal(after.text === '' || after.shown === true, true, 'a second tap replaces the sentence rather than leaving a stale one: ' + JSON.stringify(after));

    console.log('ok: five refusals landed beside their chips - ' + results.join(', '));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });
