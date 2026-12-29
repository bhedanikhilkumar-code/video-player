/* Lane w27: the Getting started card draws its tick, so it reads the same on a device with no emoji font.
 *
 * Measured on the tip: with the card open at "7 of 8 done", every row showed the same empty square - the two marks were
 * U+2705 and U+2B1C, and a device without an emoji font draws both as the missing-glyph box, so the one glyph that says
 * a step is done said nothing. The mark is now an inline SVG: a check inside a ring when done, a dashed empty ring when
 * not. This guard reads the shape, the size and the words, and repeats the reading with the emoji font blocked.
 */
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require(process.env.VP_PLAYWRIGHT || 'playwright');
const ROOT = process.env.VP_ROOT || process.cwd();
const SHOT = process.env.VP_SHOT || '';
function serve(root) { return http.createServer((q, r) => { try { const rel = new URL(q.url, 'http://x').pathname.replace(/^\//, '') || 'index.html'; const f = path.join(root, rel); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } }); }
const vid = (id, t) => ({ id, title: t, url: 'https://youtu.be/' + id, dur: 100 });

(async () => {
  const srv = serve(ROOT);
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: process.env.VP_CHROME || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const pass = [], fail = [];
  const check = (name, ok, detail) => { (ok ? pass : fail).push(name + (ok ? '' : ' :: ' + String(detail).slice(0, 240))); };

  const device = async (seed) => {
    const c = await br.newContext({ viewport: { width: 1280, height: 1200 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    const p = await c.newPage();
    await p.goto(origin, { waitUntil: 'load' });
    await p.evaluate((seed) => {
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
      for (const k of Object.keys(seed)) localStorage.setItem(k, typeof seed[k] === 'string' ? seed[k] : JSON.stringify(seed[k]));
    }, seed);
    await p.goto(origin, { waitUntil: 'load' });
    await p.waitForTimeout(1700);
    await p.evaluate(() => { const c = document.getElementById('startCard'); if (c) { c.open = true; c.scrollIntoView({ block: 'center' }); } });
    await p.waitForTimeout(400);
    return { page: p, ctx: c };
  };
  const readMarks = (p) => p.evaluate(() => {
    const marks = Array.from(document.querySelectorAll('#gsList .gs-tick'));
    return marks.map((m) => {
      const r = m.getBoundingClientRect();
      const svg = m.querySelector('svg');
      const sr = svg ? svg.getBoundingClientRect() : { width: 0, height: 0 };
      return {
        done: m.classList.contains('is-done'),
        w: Math.round(r.width), h: Math.round(r.height),
        sw: Math.round(sr.width), sh: Math.round(sr.height),
        text: (m.textContent || '').trim(),
        svg: !!svg,
        path: !!(svg && svg.querySelector('path')),
        circle: !!(svg && svg.querySelector('circle')),
        rows: (m.parentElement ? m.parentElement.textContent : '').replace(/\s+/g, ' ').trim().slice(0, 40),
      };
    });
  });

  // (a) a full device: every mark is a drawn check, none of them emoji text
  const full = await device({
    'vp-library.v1': { queue: [vid('aaaaaaaaa01', 'one')], favs: [vid('aaaaaaaaa02', 'two')], later: [vid('aaaaaaaaa03', 'three')], hist: [vid('aaaaaaaaa04', 'four')], pls: [] },
    'vp-playlists.v1': [{ id: 'pl1', name: 'mix', ids: ['aaaaaaaaa05'] }],
    'vp-notes.v1': { 'aaaaaaaaa01|5': 'note' },
    'vp-saved-searches.v1': [{ q: 'video' }],
    'vp-backup-last.v1': String(Date.now()),
  });
  const fullMarks = await readMarks(full.page);
  check('the card carries a mark on every step', fullMarks.length === 8, fullMarks.length);
  check('every mark has a real box', fullMarks.length === 8 && fullMarks.every((m) => m.w >= 12 && m.h >= 12), JSON.stringify(fullMarks.map((m) => m.w + 'x' + m.h)));
  check('no mark is emoji text', fullMarks.length === 8 && fullMarks.every((m) => m.text === ''), JSON.stringify(fullMarks.map((m) => m.text)));
  check('every mark is an inline svg', fullMarks.length === 8 && fullMarks.every((m) => m.svg && m.circle), JSON.stringify(fullMarks.map((m) => m.svg)));
  check('a done mark draws the check stroke', fullMarks.filter((m) => m.done).length === 8 && fullMarks.every((m) => m.path), JSON.stringify(fullMarks.filter((m) => m.done).map((m) => m.path)));
  check('all eight are done here', fullMarks.filter((m) => m.done).length === 8, fullMarks.filter((m) => m.done).length);
  if (SHOT) { try { await (await full.page.$('#startCard')).screenshot({ path: SHOT }); } catch (e) { console.log('  shot skipped: ' + (e && e.message)); } }

  // (b) the same card with the emoji font out of the way: the shapes must not change
  const blocked = await full.page.evaluate(() => {
    const st = document.createElement('style'); st.id = 'w27NoEmoji';
    st.textContent = '*{font-family:"DejaVu Sans","Liberation Sans",sans-serif !important}';
    document.head.appendChild(st);
    return true;
  });
  await full.page.waitForTimeout(400);
  const blockedMarks = await readMarks(full.page);
  check('the font override is in place', blocked, 'style not added');
  check('the drawn mark keeps its size with the emoji font blocked', JSON.stringify(blockedMarks.map((m) => m.sw + 'x' + m.sh)) === JSON.stringify(fullMarks.map((m) => m.sw + 'x' + m.sh)) && blockedMarks.every((m) => m.sw >= 12 && m.sh >= 12), JSON.stringify(blockedMarks.map((m) => m.sw + 'x' + m.sh)));
  check('the marks keep their shape with the emoji font blocked', blockedMarks.length === 8 && blockedMarks.every((m) => m.svg && m.circle && m.path === m.done), JSON.stringify(blockedMarks.map((m) => m.svg + '/' + m.path)));
  if (SHOT) { try { await (await full.page.$('#startCard')).screenshot({ path: SHOT.replace(/\.png$/, '-nofont.png') }); } catch (e) {} }
  await full.ctx.close();

  // (c) a step that is not done draws the empty ring, not the check
  const partial = await device({ 'vp-library.v1': { queue: [vid('aaaaaaaaa01', 'one')], favs: [], later: [], hist: [], pls: [] } });
  const partMarks = await readMarks(partial.page);
  const undone = partMarks.filter((m) => !m.done);
  check('a step that is not done draws no check stroke', undone.length === 7 && undone.every((m) => !m.path && m.circle), JSON.stringify(undone.map((m) => m.done + '/' + m.path)));
  check('the done step still draws its check', partMarks.filter((m) => m.done).length === 1 && partMarks.filter((m) => m.done).every((m) => m.path), JSON.stringify(partMarks.map((m) => m.done + '/' + m.path)));
  check('the words still name the state', partMarks.some((m) => /Done/.test(m.rows)) && partMarks.some((m) => /Show me/.test(m.rows)), JSON.stringify(partMarks.map((m) => m.rows)));
  await partial.ctx.close();

  await br.close(); srv.close();
  console.log('PASS ' + pass.length);
  pass.forEach((n) => console.log('  ok   ' + n));
  console.log('FAIL ' + fail.length);
  fail.forEach((n) => console.log('  BAD  ' + n));
  process.exit(fail.length ? 1 : 0);
})();
