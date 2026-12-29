// GUARD-BUDGET: 60 s - it boots the page twice, once in English and once in Hindi, and asks the browser for two computed
// names in each
// Round 13092 (w16): the two lists under Favourites say which is which.
//
// favList holds the videos saved for later and rbList holds the reminders; both sit under the one heading "Watch later"
// and neither carried an accessible name, so a reader moving by lists heard "list, 1 item" twice with nothing telling them
// apart. Each list is named from what it holds now, from the dictionary, and follows a language change.
//
// The guard asks the browser for the name it computes for each list - not for the attribute - in English and again in Hindi,
// so a name that is hardcoded English fails the second reading.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

async function namesIn(br, origin, lang) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', async (route) => {
    const u = route.request().url();
    if (!u.startsWith(origin)) return route.fulfill({ status: 404, body: '{}' });
    return route.continue();
  });
  await ctx.addInitScript((l) => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l })); }, lang);
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  // both lists have to be on the page before anything is read: the library paints them after it fills, and a read that lands
  // between the paint and the fill is a missing element, not an empty name
  await p.waitForFunction(() => !!(document.getElementById('favList') && document.getElementById('rbList')), null, { timeout: 20000 });
  // the reminders list lives inside a collapsed section, and a collapsed list is not in the accessibility tree at all, so
  // open every section first: the reading is about what a person meets when they get there
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('DOM.enable');
  await cdp.send('Accessibility.enable');
  // The library repaints its lists as it fills, so a read can land between the old node and the new one: retry a few times
  // rather than calling a missing element an empty name.
  const nameOf = async (id) => {
    for (let attempt = 0; attempt < 6; attempt++) {
      // the card sits inside a section styled content-visibility:auto, and Chrome leaves off-screen content out of the
      // accessibility tree entirely - so the list has to be scrolled into view before the browser will name it
      await p.evaluate((i) => { const el = document.getElementById(i); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, id);
      await p.waitForTimeout(250);
      const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.getElementById(' + JSON.stringify(id) + ')' });
      if (result && result.objectId) {
        const { node } = await cdp.send('DOM.describeNode', { objectId: result.objectId });
        const { nodes } = await cdp.send('Accessibility.queryAXTree', { backendNodeId: node.backendNodeId });
        const list = nodes.find((n) => n.role && n.role.value === 'list');
        if (list) return (list.name && list.name.value) || '';
      }
      await p.waitForTimeout(300);
    }
    return null;
  };
  const later = await nameOf('favList');
  const rem = await nameOf('rbList');
  const counts = await p.evaluate(() => ({ later: (document.getElementById('favList') || {}).children.length, rem: (document.getElementById('rbList') || {}).children.length }));
  await ctx.close();
  return { later, rem, counts };
}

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
    const en = await namesIn(br, origin, 'en');
    console.log('english: ' + JSON.stringify(en));
    assert.equal(en.later, 'Favourites', 'the favourites list says what it holds: ' + JSON.stringify(en));
    assert.equal(en.rem, 'Ratings', 'the ratings list says what it holds: ' + JSON.stringify(en));
    assert.ok(en.counts.later >= 1 && en.counts.rem >= 1, 'both lists are the ones under the heading: ' + JSON.stringify(en.counts));

    const hi = await namesIn(br, origin, 'hi');
    console.log('hindi: ' + JSON.stringify(hi));
    assert.equal(hi.later, 'पसंदीदा', 'the favourites list is named in Hindi too, not hardcoded English: ' + JSON.stringify(hi));
    assert.equal(hi.rem, 'रेटिंग', 'and the ratings list with its own row: ' + JSON.stringify(hi));
    console.log('PASS the two lists under Favourites say which is which');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
