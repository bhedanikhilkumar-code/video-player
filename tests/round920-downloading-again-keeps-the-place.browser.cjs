// Round 920: a re-download of the same request starts where the previous copy was left.
//
// A downloaded file played under a key built from the server's address, and that address carries the task's
// own id. So the second download of the same request was a different file with no saved place: the person
// started at zero and nothing said why. Each copy now keeps its own place under its own address, and a fresh
// copy starts from the last place saved for the same request (source, kind, format, quality, range).
//
// Two cases the fix must not trade away, both measured below. Two copies of one request on the device keep
// separate places, so playing one does not move the other. And there is no second store to disagree with the
// first: the inheritance is a one-time copy at download completion that never overwrites a place the new copy
// already has, so "which store wins for the file being played" cannot arise - the file's own address always
// does. A different request on the same source (a trimmed copy) inherits nothing.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const API = 'https://vp-downloader.onrender.com';
const MEDIA = fs.readFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let n = 0; const files = [];
  await p.route(API + '/**', route => {
    const req = route.request(), u = new URL(req.url()).pathname;
    let body = null; try { body = req.postDataJSON(); } catch (e) {}
    if (u.startsWith('/files/')) return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="clip.mp4"', 'accept-ranges': 'bytes' }, body: MEDIA });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (body && body.type === 'info' ? 'i' : 'd') + (++n) }) });
    if (u.startsWith('/tasks/i')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    const id = u.split('/').pop(); files.push(API + '/files/' + id); // only reached for /tasks/<id> status polls
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/' + id, name: 'clip.mp4' }) });
  });
  await boot();
  await p.evaluate(() => { const native = HTMLAnchorElement.prototype.click; window.allow920 = false; HTMLAnchorElement.prototype.click = function () { if (this.download && !window.allow920 && !String(this.href).startsWith('blob:')) return; return native.call(this); }; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const download = async (from, to) => {
    await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.locator('#dlFrom').fill(from || '');
    await p.locator('#dlTo').fill(to || '');
    await p.locator('#dlVideoBtn').click();
    // The play button stays visible from the previous download, so the status line is what says this one
    // finished: it leaves "Done!" while the task runs and comes back when the new copy is ready.
    await p.waitForFunction(() => !/Done!/.test(document.getElementById('dlStatus').textContent), null, { timeout: 20000 }).catch((e) => { throw new Error('round920-downloading-again-keeps-the-place: the download status never left Done! within its timeout - the state this guard reads below is the status of the download it just started, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.waitForFunction(() => /Done!/.test(document.getElementById('dlStatus').textContent), null, { timeout: 30000 });
    await p.locator('#dlPlayBtn').waitFor({ state: 'visible', timeout: 25000 });
  };
  const at = () => p.evaluate(() => Math.round((document.getElementById('lpVideo').currentTime || 0) * 10) / 10);
  const places = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'));
  // Round 9384: a place is now stored with the time of the activity that produced it, so read the number out of either shape.
  const placeOf = (m, k) => { const e = m[k]; return typeof e === 'number' ? e : (e && typeof e.t === 'number' ? e.t : 0); };
  const playHere = async (addr, seconds) => {
    await p.evaluate(a => window.vpPlayUrl(a, 'dl|' + a), addr);
    await p.waitForTimeout(1500);
    await p.evaluate(async s => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = s; await v.play().catch(() => {}); }, seconds);
    await p.waitForTimeout(6500);
    await p.evaluate(() => document.getElementById('lpVideo').pause());
    await p.waitForTimeout(600);
  };

  // Copy one, left at 6 s.
  await download();
  const first = files[files.length - 1];
  await playHere(first, 6);
  const p1 = await places();
  const e920 = p1['dl|' + first]; const v920 = typeof e920 === 'number' ? e920 : (e920 && e920.t);
  assert.equal(v920 >= 10, true, 'the first copy saves where it stopped under its own address: ' + JSON.stringify(p1));

  // The same request again: it starts where the first copy was left.
  await download();
  const second = files[files.length - 1];
  assert.notEqual(second, first, 'the second download is a different address (' + JSON.stringify(files) + ')');
  await p.locator('#dlPlayBtn').click();
  await p.waitForTimeout(1800);
  const resumed = await at();
  assert.ok(resumed >= 10 && resumed <= 16, 'the second copy starts where the first was left (' + resumed + 's)');

  // Two copies on the device keep separate places: moving one does not move the other.
  await playHere(first, 12);
  const p2 = await places();
  assert.equal(placeOf(p2, 'dl|' + first) >= 16, true, 'the first copy keeps its own place (' + placeOf(p2, 'dl|' + first) + ')');
  assert.equal(placeOf(p2, 'dl|' + second) >= 10 && placeOf(p2, 'dl|' + second) <= 16, true, 'and the second copy is where it was (' + placeOf(p2, 'dl|' + second) + ')');

  // A third copy of the same request follows the newest copy of it, not the oldest.
  await download();
  await p.locator('#dlPlayBtn').click();
  await p.waitForTimeout(1800);
  const third = await at();
  assert.ok(third >= 10 && third <= 16, 'a third copy follows the newest place for that request (' + third + 's)');

  // A different request on the same source inherits nothing.
  await download('0:00', '0:05');
  await p.locator('#dlPlayBtn').click();
  await p.waitForTimeout(1800);
  const trimmed = await at();
  assert.ok(trimmed < 2, 'a trimmed copy of the same source starts at the beginning (' + trimmed + 's)');
  console.log('PASS a re-download resumes, two copies keep separate places, and a different request inherits nothing');
}).catch(error => { console.error(error); process.exitCode = 1; });
