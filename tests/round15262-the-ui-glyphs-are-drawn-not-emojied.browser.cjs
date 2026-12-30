/* Lane w27: fifteen glyphs the UI leaned on are drawn, not emojied.
 *
 * Measured on the tip: the arrow, tick, both stars, pencil, plus, play, checkbox, calendar, lock, cross, bookmark, bell,
 * inbox and die all came from emoji characters, and on a device without an emoji font every one of them draws as the
 * missing-glyph box - the queue chips, "Mix the rest", "Clear queue" and "Search on YouTube" read as empty squares.
 * This guard reads the screen: none of those characters may survive in the text, and every replacement must be a drawn
 * shape with a real box, with the words kept.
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

  const c = await br.newContext({ viewport: { width: 1280, height: 1400 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await c.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
  const p = await c.newPage();
  await p.goto(origin, { waitUntil: 'load' });
  await p.evaluate(({ vids }) => {
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: vids, favs: [vids[0]], later: [vids[1]], hist: [], pls: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ id: 'pl1', name: 'mix', ids: [vids[0].id] }]));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [vids[0].id + '|5']: 'a note' }));
    localStorage.setItem('vp-saved-searches.v1', JSON.stringify([{ q: 'video' }]));
    localStorage.setItem('vp-backup-last.v1', String(Date.now()));
  }, { vids: [vid('aaaaaaaaa01', 'one'), vid('aaaaaaaaa02', 'two'), vid('aaaaaaaaa03', 'three')] });
  await p.goto(origin, { waitUntil: 'load' });
  await p.waitForTimeout(1800);
  await p.evaluate(() => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    document.querySelectorAll('section.sec-collapsed').forEach((s) => { s.classList.remove('sec-collapsed'); const inner = s.querySelector('.sec-body-in'); if (inner) { inner.style.height = 'auto'; inner.style.overflow = 'visible'; } const b = s.querySelector('.sec-body'); if (b) b.hidden = false; });
  });
  await p.waitForTimeout(900);

  const scan = await p.evaluate(async () => {
    // every emoji-dependent character, not a chosen list: nothing may reach the screen as a font fallback
    const isEmoji = (cp) => (cp >= 0x1F000 && cp <= 0x1FAFF) || (cp >= 0x2600 && cp <= 0x27BF) || (cp >= 0x2B00 && cp <= 0x2BFF) || (cp >= 0x2190 && cp <= 0x21FF) || (cp >= 0x2300 && cp <= 0x23FF) || (cp >= 0x25A0 && cp <= 0x25FF) || cp === 0xFE0F;
    const found = {};
    let nodes = 0;
    const scanNow = () => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const el = n.parentElement; if (!el) continue;
        if (el.closest('script,style,textarea,.vp-ic')) continue;
        const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        if (r.width === 0 || r.height === 0 || cs.visibility === 'hidden' || cs.display === 'none') continue;
        const t = n.nodeValue || '';
        let hit = false;
        for (const ch of t) { const cp = ch.codePointAt(0); if (isEmoji(cp)) { found[ch] = (found[ch] || 0) + 1; hit = true; } }
        if (hit) nodes++;
      }
    };
    const openAll = () => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      document.querySelectorAll('section.sec-collapsed').forEach((s) => { s.classList.remove('sec-collapsed'); const i = s.querySelector('.sec-body-in'); if (i) { i.style.height = 'auto'; i.style.overflow = 'visible'; } const b = s.querySelector('.sec-body'); if (b) b.hidden = false; });
    };
    openAll();
    await new Promise((r) => setTimeout(r, 500));
    scanNow();
    // walk every tab and card header, so each panel's labels are laid out and read at least once
    const tabs = Array.from(document.querySelectorAll('[role=tab], .tab, .tabs button, nav .chip, .sec-head, summary'));
    for (const t of tabs) {
      try { t.click(); await new Promise((r) => setTimeout(r, 120)); openAll(); await new Promise((r) => setTimeout(r, 150)); } catch (e) {}
    }
    // three readings: at once, after two seconds and after five - a panel that paints late must not slip through
    await new Promise((r) => setTimeout(r, 900));
    scanNow();
    const firstPass = JSON.parse(JSON.stringify(found));
    await new Promise((r) => setTimeout(r, 2000));
    scanNow();
    const secondPass = JSON.parse(JSON.stringify(found));
    await new Promise((r) => setTimeout(r, 3000));
    scanNow();
    const thirdPass = JSON.parse(JSON.stringify(found));
    const icons = Array.from(document.querySelectorAll('.vp-ic svg')).map((s) => {
      const r = s.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), shapes: s.querySelectorAll('path,circle,rect,line,polyline').length };
    }).filter((i) => i.w > 0 && i.h > 0);
    const shuf = document.getElementById('contShufBtn');
    return { found, nodes, firstPass, secondPass, thirdPass, iconCount: icons.length, icons, tabs: tabs.length, shufText: shuf ? shuf.textContent.replace(/\s+/g, ' ').trim() : null };
  });

  check('no emoji glyph survives in the visible text', scan.nodes === 0, JSON.stringify(scan.found));
  check('none survives two seconds later either', Object.keys(scan.secondPass).length === 0, JSON.stringify(scan.secondPass));
  check('none survives five seconds later either', Object.keys(scan.thirdPass).length === 0, JSON.stringify(scan.thirdPass));
  check('the replacements are drawn on screen', scan.iconCount >= 40, scan.iconCount + ' icons over ' + scan.tabs + ' panels');
  check('every drawn glyph has a real box', scan.iconCount >= 15 && scan.icons.every((i) => i.w >= 10 && i.h >= 10), JSON.stringify(scan.icons.slice(0, 8)));
  check('every drawn glyph is a shape', scan.iconCount >= 15 && scan.icons.every((i) => i.shapes >= 1), JSON.stringify(scan.icons.slice(0, 8)));
  check('the words stay under the icon', scan.shufText === 'Shuffle play', scan.shufText);

  const before = scan.icons.map((i) => i.w + 'x' + i.h);
  await p.evaluate(() => {
    const st = document.createElement('style'); st.id = 'w27NoEmoji';
    st.textContent = '*{font-family:"DejaVu Sans","Liberation Sans",sans-serif !important}';
    document.head.appendChild(st);
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    document.querySelectorAll('section.sec-collapsed').forEach((s) => { s.classList.remove('sec-collapsed'); const i = s.querySelector('.sec-body-in'); if (i) { i.style.height = 'auto'; i.style.overflow = 'visible'; } const b = s.querySelector('.sec-body'); if (b) b.hidden = false; });
  });
  await p.waitForTimeout(900);
  const after = await p.evaluate(() => Array.from(document.querySelectorAll('.vp-ic svg')).map((s) => { const r = s.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); }).filter((t) => t !== '0x0'));
  check('the drawn glyphs keep their box with the emoji font blocked', after.length >= 40 && after.every((t) => { const [w, h] = t.split('x').map(Number); return w >= 10 && h >= 10; }), after.length + ' drawn after the block, smallest ' + JSON.stringify(after.slice(0, 6)));

  if (SHOT) { try { await p.evaluate(() => { const q = document.querySelector('#queueList') || document.querySelector('.main'); if (q) q.scrollIntoView({ block: 'start' }); }); await p.waitForTimeout(400); await p.screenshot({ path: SHOT }); } catch (e) { console.log('  shot skipped: ' + (e && e.message)); } }

  await br.close(); srv.close();
  console.log('PASS ' + pass.length);
  pass.forEach((n) => console.log('  ok   ' + n));
  console.log('FAIL ' + fail.length);
  fail.forEach((n) => console.log('  BAD  ' + n));
  process.exit(fail.length ? 1 : 0);
})();
