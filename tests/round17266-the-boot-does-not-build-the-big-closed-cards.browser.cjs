// GUARD-BUDGET: 90 s - one page load at 1x plus the idle window and one card open; measured 8 to 12 s on this box in the
// lane's own runs at 2027-01-01 02:30, with other lanes' browsers beside it. The number is the measurement plus margin.
// Round 17266 (w14): the boot does not build the eleven biggest closed cards before first paint.
//
// Measured on the tip before the round (2027-01-01, app-1.0ce9baf12f.js): at the load event the page holds 9,835 nodes and
// 2,241 buttons, and wavSamples555 alone is 1,127 of those nodes. With the round the load event holds ~7,900 nodes and
// ~2,000 buttons, and the eleven cards arrive on idle, before the app is ready.
//
// The guard reads the page at the load event - the moment most deferred builders are still pending - and then waits for the
// cards to arrive and opens the biggest one. A card that never arrives, or a card that opens empty, fails. Two of the eleven
// builders can land before the load event on a slow box (idle fires early), so the budget is on the page's own weight there,
// not on a count of which cards made it: the tip holds 8,617 nodes and 2,206 buttons at that moment, the round 6,579 and 1,948.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) { try { return require(t); } catch (e) {} }
  console.error('skip: playwright is not installed on this box and VP_PLAYWRIGHT names nothing usable');
  process.exit(2);
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const IDS = ['wavSamples555', 'audioExcerpt549', 'playbackCues509', 'localCompare445', 'frameMarkup490',
  'actCalCard', 'offlineShelf432', 'startCard', 'themeLab538', 'searchBuilder487', 'clipCut277'];
const NODE_CEILING = 7600, BUTTON_CEILING = 2050;
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  await p.addInitScript(() => {
    window.__bd = { load: null };
    window.addEventListener('load', () => {
      window.__bd.load = { nodes: document.getElementsByTagName('*').length, buttons: document.querySelectorAll('button').length,
        present: ['wavSamples555', 'audioExcerpt549', 'playbackCues509', 'localCompare445', 'frameMarkup490', 'actCalCard',
          'offlineShelf432', 'startCard', 'themeLab538', 'searchBuilder487', 'clipCut277'].filter((id) => !!document.getElementById(id)) };
    }, { once: true });
  });
  try {
    await p.goto(origin + '/', { waitUntil: 'load', timeout: 60000 });
    await p.evaluate(() => { localStorage.setItem('vp-tour.v1', '1'); if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=17266', { waitUntil: 'load', timeout: 60000 });
    const atLoad = await p.evaluate(() => window.__bd.load);
    assert.ok(atLoad, 'the load event never recorded the page');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    // the eleven cards arrive on idle, before or just after ready
    await p.waitForFunction((ids) => ids.every((id) => !!document.getElementById(id)), IDS, { timeout: 15000 });
    const cards = await p.evaluate((ids) => ids.map((id) => { const d = document.getElementById(id); return { id, nodes: d ? d.getElementsByTagName('*').length : 0 }; }), IDS);
    for (const c of cards) assert.ok(c.nodes > 1, 'card ' + c.id + ' arrived empty');
    const opened = await p.evaluate(async () => {
      const d = document.getElementById('wavSamples555');
      const t = performance.now();
      d.querySelector('summary').click();
      for (let i = 0; i < 40 && !(d.open && d.getElementsByTagName('*').length > 100); i++) await new Promise((r) => setTimeout(r, 25));
      return { open: d.open, nodes: d.getElementsByTagName('*').length, ms: Math.round(performance.now() - t) };
    });
    assert.ok(opened.open && opened.nodes > 100, 'the biggest card did not open with its content');
    console.log('boot-defer: at load ' + atLoad.nodes + ' nodes / ' + atLoad.buttons + ' buttons, ' + atLoad.present.length + ' of 11 cards already built; after idle all 11 present; wavSamples555 opened in ' + opened.ms + ' ms with ' + opened.nodes + ' nodes');
    assert.ok(atLoad.nodes <= NODE_CEILING, 'the boot still holds ' + atLoad.nodes + ' nodes at the load event, ceiling ' + NODE_CEILING);
    assert.ok(atLoad.buttons <= BUTTON_CEILING, 'the boot still holds ' + atLoad.buttons + ' buttons at the load event, ceiling ' + BUTTON_CEILING);
    console.log('PASS round 17266');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL round 17266: ' + (e && e.message)); process.exit(1); });
