// Round 921: the download-request map keeps the newest thirty entries.
//
// Round 920 added vp-dl-req.v1 - which request each finished download's place was last saved under, so a
// re-download can start where the previous copy was left. Nothing ever removed an entry, so the map grew with
// every request ever downloaded, and every entry past the newest is an address the server dropped fifteen
// minutes after its task. It now keeps the newest thirty, the same size the resume map itself is held to.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const API = 'https://vp-downloader.onrender.com';
const MEDIA = fs.readFileSync(path.join(__dirname, 'round9192-dark-frame.mp4'));
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u.startsWith('/files/')) return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="clip.mp4"' }, body: MEDIA });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/' + u.split('/').pop(), name: 'clip.mp4' }) });
  });
  await boot();
  await p.evaluate(() => { const native = HTMLAnchorElement.prototype.click; window.allow921 = false; HTMLAnchorElement.prototype.click = function () { if (this.download && !window.allow921 && !String(this.href).startsWith('blob:')) return; return native.call(this); }; });
  await p.evaluate(() => {
    const m = {};
    for (let i = 0; i < 30; i++) m['dl|https://fixture.example/old' + i + '.mp4|video|best|||'] = 'dl|https://vp-downloader.onrender.com/files/old' + i;
    localStorage.setItem('vp-dl-req.v1', JSON.stringify(m));
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const download = async () => {
    await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.locator('#dlVideoBtn').click();
    await p.waitForFunction(() => !/Done!/.test(document.getElementById('dlStatus').textContent), null, { timeout: 20000 }).catch((e) => { throw new Error('round921-download-request-map-is-capped: the download status never left Done! within its timeout - the state this guard reads below is the status of the download it just started, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.waitForFunction(() => /Done!/.test(document.getElementById('dlStatus').textContent), null, { timeout: 30000 });
  };
  const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-dl-req.v1') || '{}'));

  await download();
  const after = await store();
  const keys = Object.keys(after);
  assert.equal(keys.length, 30, 'the map is held to thirty entries after a thirty-first request (' + keys.length + ')');
  assert.ok(keys.some(k => k.indexOf('https://fixture.example/clip.mp4') > 0), 'the request just downloaded is in the map');
  assert.equal(keys.some(k => k.indexOf('/old0.mp4') > 0), false, 'and the oldest entry is the one that went');
  assert.equal(keys.some(k => k.indexOf('/old29.mp4') > 0), true, 'while the newest of the old ones stays');

  await download();
  const again = Object.keys(await store());
  assert.equal(again.length, 30, 'downloading the same request again does not grow the map (' + again.length + ')');
  console.log('PASS the download-request map keeps the newest thirty entries and the oldest one goes');
}).catch(error => { console.error(error); process.exitCode = 1; });
