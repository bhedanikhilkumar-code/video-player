// GUARD-BUDGET: 40 s - it boots the page once, queues two links and asks the browser for the list's computed name
// Round 13081 (w16): the queue says which list it is.
//
// The download queue's list carried no accessible name: a reader moving by lists found seventy-one unnamed ones on the page
// and heard "list, 2 items" for this one, with nothing saying it was the download queue. The list is named from its own
// heading now, so it reads as "Download queue, list, 2 items".
//
// The guard asks the browser for the name it computes for #dlQ - not for the attribute - and requires the heading's words.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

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
    let seq = 0;
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      const p2 = new URL(u).pathname;
      if (!u.startsWith(origin)) {
        if (p2 === '/tasks' && route.request().method() === 'POST') { seq++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + seq }) }); }
        if (/^\/tasks\/t\d+$/.test(p2)) { const id = p2.split('/').pop(); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track ' + id, formats: [{ kind: 'video', url: '/files/' + id, label: 'video' }], items: [] }, file: '/files/' + id, name: 'track-' + id + '.mp3' }) }); }
        return route.fulfill({ status: 404, body: '{}' });
      }
      return route.continue();
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two');
    await p.locator('#dlQAllBtn').click();
    await p.waitForTimeout(2500);

    const heading = await p.evaluate(() => { const h = document.getElementById('lhDlQ'); return h ? (h.textContent || '').trim() : null; });
    assert.equal(heading, 'Download queue', 'the queue still has its own heading: ' + heading);

    const cdp = await ctx.newCDPSession(p);
    await cdp.send('DOM.enable');
    await cdp.send('Accessibility.enable');
    const { result } = await cdp.send('Runtime.evaluate', { expression: 'document.getElementById("dlQ")' });
    const { node } = await cdp.send('DOM.describeNode', { objectId: result.objectId });
    const { nodes } = await cdp.send('Accessibility.queryAXTree', { backendNodeId: node.backendNodeId });
    const list = nodes.find((n) => n.role && n.role.value === 'list');
    assert.ok(list, 'the queue is still a list: ' + JSON.stringify(nodes.map((n) => n.role && n.role.value)));
    const name = (list.name && list.name.value) || '';
    const items = await p.evaluate(() => document.querySelectorAll('#dlQ li').length);
    console.log('computed name: ' + JSON.stringify(name) + ', rows: ' + items);
    // Compare the words, not the case: the heading is styled uppercase and Chrome computes the accessible name from the
    // rendered text ("DOWNLOAD QUEUE"), so pinning the case would redden the day the styling changes and would be saying
    // nothing about the name this guard is here to prove.
    assert.equal(name.trim().toLowerCase(), heading.trim().toLowerCase(), 'the list says which list it is: ' + JSON.stringify(name));
    assert.equal(items, 2, 'and it still holds the rows: ' + items);
    console.log('PASS the queue says which list it is');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
