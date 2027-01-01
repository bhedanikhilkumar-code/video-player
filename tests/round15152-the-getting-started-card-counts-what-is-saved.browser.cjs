/* Lane w27: the "Getting started" card ticks its eight steps from what is really saved, and counts them honestly.
 *
 * Measured on the tip: an empty device reads "0 of 8 done"; a queue row and a favourite read "2 of 8 done" with exactly
 * those two steps ticked; every store filled reads "All 8 steps done. You know your way around." with all eight ticked;
 * a note that is only spaces does not tick "Write a note" ("One of 8 done"). This guard pins that, because the card's
 * promise is that nothing extra is stored and each tick is the app's own record.
 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');
const ROOT = process.env.VP_ROOT || process.cwd();
const SHOT = process.env.VP_SHOT || '';

function serve(root) {
  return http.createServer((q, r) => {
    try {
      const rel = new URL(q.url, 'http://x').pathname.replace(/^\//, '') || 'index.html';
      const f = path.join(root, rel);
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
}
const vid = (id, t) => ({ id, title: t, url: 'https://youtu.be/' + id, dur: 100 });
const ALL8 = ['Play a video', 'Add a video to the queue', 'Make a favourite', 'Save a video for later',
  'Save a playlist', 'Write a note', 'Save a search', 'Make a backup'];

(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const pass = [], fail = [];
  const check = (name, ok, detail) => { (ok ? pass : fail).push(name + (ok ? '' : ' :: ' + String(detail).slice(0, 240))); };

  const device = async (seed) => {
    const c = await br.newContext({ viewport: { width: 1280, height: 1200 }, serviceWorkers: 'block' });
    await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    const p = await c.newPage();
    await p.goto(origin, { waitUntil: 'load' });
    await p.evaluate((seed) => {
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
      for (const k of Object.keys(seed)) localStorage.setItem(k, typeof seed[k] === 'string' ? seed[k] : JSON.stringify(seed[k]));
    }, seed);
    await p.goto(origin, { waitUntil: 'load' });
    await p.waitForTimeout(1700);
    const read = await p.evaluate(() => {
      const card = document.getElementById('startCard');
      if (!card) return { err: 'no #startCard' };
      const msg = document.getElementById('gsMsg');
      const items = Array.from(card.querySelectorAll('#gsList li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim());
      /* Round 15252 (lane w27): this guard read the tick as the character U+2705 at the start of the row, and round
         15153 replaced that character with an inline SVG - so on the tip this guard read no ticks at all and failed two
         checks while the card was right. It reads the drawn mark now, and still understands the old character, so it
         passes on both bundles. */
      const drawn = Array.from(card.querySelectorAll('#gsList .gs-tick'));
      const rowName = (li) => (li.textContent || '').replace(/\s+/g, ' ').trim().replace(/\s*(Show me|Done|Not done yet)$/, '').trim();
      const ticked = drawn.length
        ? drawn.filter((m) => m.classList.contains('is-done')).map((m) => rowName(m.parentElement))
        : items.filter((t) => t.charAt(0) === '\u2705').map((t) => t.replace(/^\u2705\s*/, '').replace(/\s*(Show me|Done)$/, '').trim());
      const desc = card.querySelector('p.hint');
      return { desc: desc ? desc.textContent.replace(/\s+/g, ' ').trim() : null, msg: msg ? msg.textContent.replace(/\s+/g, ' ').trim() : null, items, ticked, bar: (document.getElementById('gsBar') || {}).getAttribute ? document.getElementById('gsBar').getAttribute('aria-valuenow') : null };
    });
    return { page: p, ctx: c, read };
  };

  // (a) nothing saved: the card starts at zero and ticks nothing
  const empty = await device({});
  check('the card names its promise', empty.read.desc === 'Eight first steps. Each one is ticked by itself when you do it.', empty.read.desc);
  check('an empty device reads 0 of 8 done', empty.read.msg === '0 of 8 done', empty.read.msg);
  check('an empty device ticks no step', empty.read.ticked.length === 0, JSON.stringify(empty.read.ticked));
  await empty.ctx.close();

  // (b) a queue row and a favourite: exactly two ticks, and the count says two
  const two = await device({ 'vp-library.v1': { queue: [vid('aaaaaaaaa01', 'one')], favs: [vid('aaaaaaaaa02', 'two')], later: [], hist: [], pls: [] } });
  check('a queue row and a favourite read 2 of 8 done', two.read.msg === '2 of 8 done', two.read.msg);
  check('exactly the queue and favourite steps are ticked', JSON.stringify(two.read.ticked) === JSON.stringify(['Add a video to the queue', 'Make a favourite']), JSON.stringify(two.read.ticked));
  await two.ctx.close();

  // (c) every store filled: all eight ticked, and the card says so in words
  const all = await device({
    'vp-library.v1': { queue: [vid('aaaaaaaaa01', 'one')], favs: [vid('aaaaaaaaa02', 'two')], later: [vid('aaaaaaaaa03', 'three')], hist: [vid('aaaaaaaaa04', 'four')], pls: [] },
    'vp-playlists.v1': [{ id: 'pl1', name: 'mix', ids: ['aaaaaaaaa05'] }],
    'vp-notes.v1': { 'aaaaaaaaa01|5': 'note' },
    'vp-saved-searches.v1': [{ q: 'video' }],
    'vp-backup-last.v1': String(Date.now()),
  });
  check('a full device ticks all eight steps', JSON.stringify(all.read.ticked) === JSON.stringify(ALL8), JSON.stringify(all.read.ticked));
  check('a full device says all eight are done', all.read.msg === 'All 8 steps done. You know your way around.', all.read.msg);
  if (SHOT) { try { await all.page.evaluate(() => { const c = document.getElementById('startCard'); if (c) c.open = true; }); await all.page.waitForTimeout(400); const el = await all.page.$('#startCard'); if (el) { await el.scrollIntoViewIfNeeded(); await all.page.waitForTimeout(300); await el.screenshot({ path: SHOT }); } } catch (e) { console.log('  shot skipped: ' + (e && e.message)); } }
  await all.ctx.close();

  // (d) a note of spaces is not a note: the step stays open
  const blank = await device({
    'vp-library.v1': { queue: [vid('aaaaaaaaa01', 'one')], favs: [], later: [], hist: [], pls: [] },
    'vp-notes.v1': { 'aaaaaaaaa01|5': '   ' },
  });
  check('a note of spaces does not tick "Write a note"', !blank.read.ticked.includes('Write a note'), JSON.stringify(blank.read.ticked));
  check('with only a queue row the card reads One of 8 done', blank.read.msg === 'One of 8 done', blank.read.msg);
  await blank.ctx.close();

  await br.close(); srv.close();
  console.log('PASS ' + pass.length);
  pass.forEach((n) => console.log('  ok   ' + n));
  console.log('FAIL ' + fail.length);
  fail.forEach((n) => console.log('  BAD  ' + n));
  process.exit(fail.length ? 1 : 0);
})();
