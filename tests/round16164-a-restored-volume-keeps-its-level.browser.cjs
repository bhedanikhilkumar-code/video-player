// Guard: a backup carries the volume a video was remembered at, and the restore puts that same level back.
// Round 16164 (w3-storage): the import read the remembered volume as a percentage and rounded it, so 0.6 came back as 1.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.cwd();
const OUT = '/tmp/guard-volume-backup.json';
(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  const device = async () => {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    return { ctx, p };
  };
  try {
    const A = await device();
    await A.p.evaluate(() => { localStorage.setItem('vp-vmem.v1', JSON.stringify({ 'aaaaaaaaaaa': { rate: 1.5, vol: 0.6 } })); });
    await A.p.reload({ waitUntil: 'domcontentloaded' });
    await A.p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await A.p.waitForTimeout(1200);
    const onA = await A.p.evaluate(() => localStorage.getItem('vp-vmem.v1'));
    assert.ok(/0\.6/.test(onA || ''), 'premise: the first device remembers a volume of 0.6 (' + onA + ')');
    await A.p.evaluate(() => { const b = document.getElementById('libCopyBackup'); if (b) b.click(); });
    await A.p.waitForTimeout(1500);
    const backup = await A.p.evaluate(async () => await navigator.clipboard.readText());
    fs.writeFileSync(OUT, backup || '');
    assert.ok(/0\.6/.test(backup || ''), 'premise: the backup carries that 0.6 (' + String(backup || '').slice(0, 0) + 'bytes ' + (backup || '').length + ')');
    await A.ctx.close();

    const B = await device();
    await B.p.setInputFiles('#libImportFile', OUT);
    await B.p.waitForTimeout(2200);
    const nav = B.p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null);
    await B.p.evaluate(() => { const d = document.getElementById('vpAskBg'); if (!d) return; const b = [...d.querySelectorAll('button')].find((x) => /^\s*Import\s*$/i.test((x.textContent || '').trim())); if (b) b.click(); });
    await nav;
    await B.p.waitForTimeout(2500);
    const onB = await B.p.evaluate(() => localStorage.getItem('vp-vmem.v1'));
    let vmem = {};
    try { vmem = JSON.parse(onB || '{}'); } catch (e) { vmem = {}; }
    assert.equal(vmem['aaaaaaaaaaa'] && vmem['aaaaaaaaaaa'].vol, 0.6, 'the restored volume is the level the person set, 0.6: ' + onB);
    assert.equal(vmem['aaaaaaaaaaa'] && vmem['aaaaaaaaaaa'].rate, 1.5, 'and the remembered speed comes with it, 1.5: ' + onB);
    assert.equal(vmem['bbbbbbbbbbb'], undefined, 'a video the backup has no memory for gains none: ' + JSON.stringify(vmem['bbbbbbbbbbb']));
    await B.ctx.close(); await br.close(); srv.close();
    console.log('PASS a restored volume keeps its level (0.6 stays 0.6) and the speed comes with it');
  } catch (e) { console.log('FAIL ' + String(e && e.message).split('\n')[0]); try { await br.close(); srv.close(); } catch (x) {} process.exitCode = 1; }
})();
