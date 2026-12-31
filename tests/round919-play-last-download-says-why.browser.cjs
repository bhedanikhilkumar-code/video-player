// Round 919: the downloader's own play button says why the file is gone.
//
// The button plays the address the server handed over, and the server keeps that file for fifteen minutes.
// When it had gone, the player's line said "This link could not be played. Check the address or try another
// link." - advice for an address the person never typed - while the line under the download still said the
// download was on its way. One expired file, two lines, both wrong about why.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const API = 'https://vp-downloader.onrender.com';
const MEDIA = fs.readFileSync(path.join(__dirname, 'round9192-dark-frame.mp4'));
// Round 16996 (downloader): the line names the file cap as well as the minutes, because a ninth download drops the
// oldest file in minutes - the row has said so since round 16215.
const EXPIRED = 'This download link has expired - the server keeps the last 8 files for 15 minutes. Download it again here.';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let fileAnswer = 200;
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u.startsWith('/files/')) return route.fulfill({ status: fileAnswer, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="test.mp4"' }, body: fileAnswer === 200 ? MEDIA : 'gone' });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: body && body.type === 'info' ? 'i1' : 'd1' }) });
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/d1', name: 'test.mp4' }) });
  });
  await boot();
  await p.evaluate(() => {
    const native = HTMLAnchorElement.prototype.click;
    window.allow919 = false;
    HTMLAnchorElement.prototype.click = function () { if (this.download && !window.allow919 && !String(this.href).startsWith('blob:')) return; return native.call(this); };
  });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/test.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  await p.locator('#dlVideoBtn').click();
  const play = p.locator('#dlPlayBtn');
  await play.waitFor({ state: 'visible', timeout: 25000 });
  const lines = () => p.evaluate(() => ({
    player: document.getElementById('lpSessionMsg').textContent.trim(),
    download: document.getElementById('dlStatus').textContent.trim()
  }));

  await play.click();
  await p.waitForTimeout(2500);
  const good = await lines();
  assert.doesNotMatch(good.player, /expired/, 'a file that is there is not called expired: ' + good.player);

  fileAnswer = 404;
  await play.click();
  await p.waitForTimeout(4000);
  const gone = await lines();
  assert.match(gone.download, /last 8 files/i, 'the line names the file cap too, because a ninth download drops the oldest file in minutes: ' + gone.download);
  assert.equal(gone.player, EXPIRED, 'the player names the fifteen minutes instead of blaming the address');
  assert.equal(gone.download, EXPIRED, 'and the line under the download says the same thing, not that it is on its way');
  assert.equal(await p.locator('#dlVideoBtn').isEnabled(), true, 'the download button the sentence points at is there and enabled');
  assert.equal(p.url().includes('localhost'), true, 'and the app is still the page in front of the person');
  console.log('PASS an expired download link says why on the player line and the download line, in the same words');
}).catch(error => { console.error(error); process.exitCode = 1; });
