// GUARD-BUDGET: 120 s - one boot, two presses of the same chip: one with the file still on the server, one after it has gone.
// Round 15276 (downloader): Save again asks the address first.
//
// Measured on the tip 2026-12-28 at 390x844: a card left open past the server's fifteen minutes still offered Save again, and
// pressing it saved an address the server no longer serves - a GET went out, no file arrived, no sentence appeared, and the
// done line above it went on saying the download would start. The chip answered nothing, which is the same wrong as the
// Retry chip in the wait (15208) and a download called a download before it was asked for (15053).
//
// Save again now asks the address first, the way the download itself does: a file the server refuses (404/410) says so in the
// card's own sentence with Retry, and a check that cannot run from here still saves, because the file was just made and the
// save is the thing that works (11810).
//
// Mutation: put back `btn.addEventListener("click", function () { saveFrame15176(lastFile); });` - the chip saves without
// asking - and the swept shape goes red: no sentence and no chip after the press.
const assert = require('node:assert/strict');

const NAME = 'clip.wav';
const BYTES = Buffer.concat([Buffer.from('RIFF0000WAVEfmt '), Buffer.alloc(4096, 7)]);
const GONE = 'The file is no longer on the server. Start the download again.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const APP = p.url();
  let fileMode = 200;
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    const m = route.request().method();
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', webpage_url: 'https://fixture.example/clip.wav', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks' && m === 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    if (u === '/tasks/d1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', name: NAME, file: '/files/' + NAME, bytes: BYTES.length }) });
    if (u.indexOf('/files/') === 0) {
      if (fileMode !== 200) return route.fulfill({ status: fileMode, contentType: 'text/html', body: 'not here' });
      if (m === 'HEAD') return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="' + NAME + '"' }, contentType: 'application/octet-stream', body: '' });
      return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="' + NAME + '"' }, contentType: 'application/octet-stream', body: BYTES });
    }
    return route.fulfill({ status: 404, body: 'no' });
  });
  const downloads = [];
  p.on('download', (d) => downloads.push(d.suggestedFilename()));

  await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
  await p.goto(APP, { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.getElementById('dl'); if (s && s.classList.contains('sec-collapsed')) window.vpExpandSection('dl'); });
  await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  await p.evaluate(() => document.getElementById('dlVideoBtn').click());
  await p.waitForFunction(() => /^Done! /.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 20000 });
  const chip = await p.evaluate(() => { const b = document.getElementById('dlSaveAgainBtn'); return b ? { hidden: b.hidden, text: (b.textContent || '').trim() } : null; });
  assert.ok(chip && chip.hidden === false, 'the chip is offered after a download: ' + JSON.stringify(chip));

  const read = () => p.evaluate(() => ({
    err: (document.getElementById('dlError') || {}).textContent || '',
    status: (document.getElementById('dlStatus') || {}).textContent || '',
    retry: !document.getElementById('dlRetryBtn').hidden,
    app: !!document.getElementById('dl'),
  }));

  const wantA = downloads.length + 1;
  await p.evaluate(() => document.getElementById('dlSaveAgainBtn').click());
  for (let i = 0; i < 40 && downloads.length < wantA; i++) await p.waitForTimeout(250);
  const there = await read();
  console.log('there ' + JSON.stringify(there) + ' downloads ' + JSON.stringify(downloads));
  assert.equal(downloads.length, wantA, 'the chip still saves a file that is there: ' + JSON.stringify(downloads));
  assert.equal(there.err, '', 'and it says nothing bad about a file that answers: ' + JSON.stringify(there.err));

  fileMode = 404;
  const before = downloads.length;
  await p.evaluate(() => document.getElementById('dlSaveAgainBtn').click());
  await p.waitForTimeout(2500);
  const gone = await read();
  console.log('gone  ' + JSON.stringify(gone) + ' downloads ' + JSON.stringify(downloads));
  assert.ok(gone.app, 'the card stays on the screen: ' + JSON.stringify(gone));
  assert.equal(gone.err, GONE, 'the card says the file is no longer on the server: ' + JSON.stringify(gone.err));
  assert.equal(gone.retry, true, 'the Retry chip is offered with it: ' + JSON.stringify(gone.retry));
  assert.equal(downloads.length, before, 'and nothing is saved from an address the server refuses: ' + JSON.stringify(downloads));

  assert.deepEqual(errors, []);
  console.log('PASS Save again asks the address first, and a swept file says so');
}).catch(e => { console.error(e); process.exitCode = 1; });
