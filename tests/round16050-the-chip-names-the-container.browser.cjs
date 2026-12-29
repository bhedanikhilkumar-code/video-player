// GUARD-BUDGET: 90 s - one boot, three downloads of the same link: a format the server cannot keep in its own container
// (a webm video stream on its own, merged into an mp4), a format that keeps its container, and "best".
// Round 16050 (downloader): the chip names the container, so the file has to be it - or the card has to say what it came as.
//
// The card's format list is the promise: "1080p webm VP9" says the file will be a webm. A video stream on its own has to be
// merged with sound, and the server merges into mp4 unless the person asked for another container (server/app.py: merge or
// "mp4"), so a webm row comes back as an mp4 file. The card says so when a container was asked for (13954) - it said nothing
// when the person simply picked the row the list offered, which is the usual way.
//
// Mutation: drop the wantExt block and the webm case keeps its silence while the file is an mp4.
const assert = require('node:assert/strict');

const SAID = 'The file came as MP4, not the webm you picked.';

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'Fixture', duration: 30, site: 'example.com',
    webpage_url: 'https://fixture.example/clip', formats: [
      { id: 'v-webm', ext: 'webm', kind: 'video', height: 1080, vcodec: 'vp9', size: 1048576 },
      { id: 'v-mp4', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1', size: 1048576 },
    ] } };
  let picked = 'v-webm';
  let container = 'mp4';
  await p.route(API + '/**', route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
      picked = b.format || 'best';
      container = picked === 'v-mp4' || picked === 'best' ? 'mp4' : 'mp4';   // a webm stream on its own is merged into mp4
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    }
    if (/\/tasks\/i1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    if (/\/tasks\/d1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', file: '/files/d1.mp4', name: 'clip.' + container, bytes: 1048576,
        container: container, height: picked === 'v-webm' ? 1080 : 720 }) });
    if (/\/files\/d1\.mp4$/.test(url)) return route.fulfill({ status: 200, contentType: 'video/mp4', body: 'x' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  const run = async (formatId) => {
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
    await p.locator('#dlUrl').fill('https://fixture.example/clip');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.selectOption('#dlFmt', formatId);
    await p.locator('#dlVideoBtn').click();
    await p.waitForFunction(() => /Done!/.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(400);
    return p.evaluate(() => ({
      status: (document.getElementById('dlStatus') || {}).textContent || '',
      toast: (document.getElementById('vpToast') || {}).textContent || '',
    }));
  };

  const webm = await run('v-webm');
  console.log('webm pick ' + JSON.stringify(webm));
  assert.equal(webm.status.indexOf(SAID) >= 0 || webm.toast.indexOf(SAID) >= 0, true,
    'a format the server cannot keep in its own container says what the file came as: ' + JSON.stringify(webm));

  const mp4 = await run('v-mp4');
  console.log('mp4 pick ' + JSON.stringify(mp4));
  assert.equal(mp4.status.indexOf('not the') >= 0 || mp4.toast.indexOf('not the') >= 0, false,
    'a format that keeps its container says nothing extra: ' + JSON.stringify(mp4));

  const best = await run('best');
  console.log('best pick ' + JSON.stringify(best));
  assert.equal(best.status.indexOf('not the') >= 0 || best.toast.indexOf('not the') >= 0, false,
    '"best" promises no container, so nothing is corrected: ' + JSON.stringify(best));
  console.log('PASS the container promise is kept or corrected');
}).catch(error => { console.error(error); process.exitCode = 1; });
