// GUARD-BUDGET: 60 s - it boots the page twice, once in English and once in Hindi, and asks the browser for one computed name
// in each
// Round 13098 (w16): the queue list says what it is.
//
// The list under "Up next (queue)" holds the queued videos and carried no accessible name, so a reader moving by lists heard
// "list, 2 items" with nothing saying it was the queue. It is named from what it holds - the queue - from the dictionary, and
// the name follows a language change.
//
// The guard asks the browser for the name it computes for the list, not for the attribute, in English and again in Hindi, so a
// hardcoded English name fails the second reading. The list sits inside a card styled content-visibility:auto and is scrolled
// into view first, because Chrome leaves off-screen content out of the accessibility tree entirely.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

async function nameIn(br, origin, lang) {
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
  await p.waitForFunction(() => !!document.getElementById('queueList'), null, { timeout: 20000 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(300);

  const cdp = await ctx.newCDPSession(p);
  await cdp.send('DOM.enable');
  await cdp.send('Accessibility.enable');
  const nameOf = async (id) => {
    for (let attempt = 0; attempt < 6; attempt++) {
      // the card is styled content-visibility:auto, and Chrome leaves off-screen content out of the accessibility tree
      // entirely - so the list has to be scrolled into view before the browser will name it
      await p.evaluate((i) => { const el = document.getElementById(i); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); }, id);
      await p.waitForTimeout(250);
      const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.getElementById(' + JSON.stringify(id) + ')' });
      if (result && result.objectId) {
        const { node } = await cdp.send('DOM.describeNode', { objectId: result.objectId });
        const { nodes } = await cdp.send('Accessibility.queryAXTree', { backendNodeId: node.backendNodeId });
        const list = nodes.find((n) => n.role && n.role.value === 'list');
        if (list) return (list.name && list.name.value) || '';
      }
    }
    return null;
  };
  const name = await nameOf('queueList');
  const items = await p.evaluate(() => { const el = document.getElementById('queueList'); return el ? el.children.length : -1; });
  await ctx.close();
  return { name, items };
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
    const en = await nameIn(br, origin, 'en');
    console.log('english: ' + JSON.stringify(en));
    assert.equal(en.name, 'Queue', 'the list says what it holds: ' + JSON.stringify(en));
    assert.ok(en.items >= 1, 'and it is the queue list, with its rows: ' + JSON.stringify(en));

    const hi = await nameIn(br, origin, 'hi');
    console.log('hindi: ' + JSON.stringify(hi));
    assert.equal(hi.name, 'कतार', 'and it is named in Hindi too, not hardcoded English: ' + JSON.stringify(hi));
    console.log('PASS the queue list says what it is');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
