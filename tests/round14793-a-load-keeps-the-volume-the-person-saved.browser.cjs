// GUARD-BUDGET: 90 s - one boot and three video loads on this box at 2026-12-27 03:3x.
// Round 14793 (lane queue): a video load keeps the volume the person saved.
//
// Measured on the tip (2026-12-27, app-1.BUNDLE): per-video volume off, so the card promises "one volume for every
// video". The slider set to 90 (vp-prefs.v1 volume 90), then every video load put the slider and its label at 100%:
// A boot 100 (saved 80), after 90, B open 100, A open 100. The player reports its own default level in its first
// infoDelivery, the handler adopted it as the person's choice (prefs.volume = volIn; vol.value = volIn), and the
// saved 90 was replaced on screen by 100 - the app's own number, not the player's behaviour, is what the person sees.
//
// The guard saves a volume, loads two videos, and reads the slider, its label and the saved value on each load.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/gatedeps/node_modules/playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('playwright not found - set VP_PLAYWRIGHT to the playwright package this box has');
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');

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
  try {
    const p = await br.newPage({ viewport: { width: 1280, height: 1400 } }); p.setDefaultTimeout(30000);
    const snap = () => p.evaluate(() => ({
      vol: Number(document.getElementById('vol').value),
      label: (document.getElementById('volLabel') || {}).textContent || '',
      saved: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').volume,
    }));
    const nav = async (id) => {
      await Promise.all([
        p.waitForNavigation({ waitUntil: 'domcontentloaded' }),
        p.evaluate((id) => { const u = new URL(location.href); u.searchParams.set('v', id); u.searchParams.set('g', Date.now()); location.href = u.toString(); }, id),
      ]);
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
      await p.waitForTimeout(1800);
    };

    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate(() => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ volume: 80, pvVol: false }));
    });
    await p.goto(origin + '/?v=dQw4w9WgXcQ&g=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 90000 });
    await p.waitForTimeout(1800);
    const boot = await snap();
    assert.equal(boot.vol, 80, 'the first load opens on the saved 80%: ' + JSON.stringify(boot));
    assert.equal(boot.label, '80%', 'and its label says so: ' + JSON.stringify(boot));

    await p.evaluate(() => { const s = document.getElementById('vol'); s.value = '90'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    const set = await snap();
    assert.equal(set.saved, 90, 'the volume is saved: ' + JSON.stringify(set));

    await nav('9bZkp7q19f0');
    const b = await snap();
    assert.equal(b.vol, 90, 'the next video opens on the saved 90%, not the player default: ' + JSON.stringify(b));
    assert.equal(b.label, '90%', 'and its label says 90%: ' + JSON.stringify(b));
    assert.equal(b.saved, 90, 'the saved value is still 90: ' + JSON.stringify(b));

    await nav('dQw4w9WgXcQ');
    const back = await snap();
    assert.equal(back.vol, 90, 'and back again on 90%: ' + JSON.stringify(back));
    assert.equal(back.label, '90%', 'with the label on 90%: ' + JSON.stringify(back));
    assert.equal(back.saved, 90, 'saved still 90: ' + JSON.stringify(back));
    // a volume the person really picked at 100 must survive the switch too: the fix must not block a real 100
    await p.evaluate(() => { const s = document.getElementById('vol'); s.value = '100'; s.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    assert.equal((await snap()).saved, 100, 'the person\'s own 100% is saved: ' + JSON.stringify(await snap()));
    await nav('9bZkp7q19f0');
    const loud = await snap();
    assert.equal(loud.vol, 100, 'and the next video opens on it: ' + JSON.stringify(loud));
    assert.equal(loud.label, '100%', 'with the label on 100%: ' + JSON.stringify(loud));
    assert.equal(loud.saved, 100, 'saved still 100: ' + JSON.stringify(loud));
    console.log('ok - ' + JSON.stringify(back) + ' | own 100 ' + JSON.stringify(loud));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
