// GUARD-BUDGET: 120 s - one boot, three finished answers (the file arrives, the file route drops, the file route answers
// 500) against a stubbed server.
// Round 15176 (downloader): a save that cannot be observed must not take the app away, and the card must not invent a
// failure it did not see.
//
// Measured on the tip 2026-12-28 with the card's own Download button and a stubbed server whose check (HEAD) answers fine
// and whose file route then fails: the card handed the browser a page-level anchor, so the browser left the app for the
// file address - a dropped connection or a 500 put its own error page where the card had been, and the copied link went
// with it. That is the shape 15053 fixed for a file that is not there (404/410), still open for a file route that dies
// after a good check.
//
// The save goes through a frame that is never shown now, which is what the queue row has always done. A frame cannot take
// the page with it. The card does not say the save failed, because a cross-origin frame reports nothing back - no event,
// no status, no body - and a sentence about it would be a claim nobody made. What it does offer is Save again beside
// Play, always, whether the save worked or not: the file is still on the server, and that is the way out that needs no
// false word. A file the server refuses outright (404/410) still says so in the card's own words with Retry (15053).
//
// Mutation: put the save back on a page-level anchor - one line, `var a = document.createElement("a")` and a click - and
// the dropped and the 500 shapes go red: the app is not on the screen any more and the URL is the file's.
const assert = require('node:assert/strict');

const NAME = 'clip.wav';
const BYTES = Buffer.concat([Buffer.from('RIFF0000WAVEfmt '), Buffer.alloc(4096, 7)]);
const GONE = 'The file is no longer on the server. Start the download again.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  const APP = p.url();
  // 200: the file arrives. 'abort': the connection drops after the check. 500: the route answers, badly. 404: the server
  // will not serve the file at all.
  let fileMode = 200;
  const calls = [];
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const method = route.request().method();
    const u = new URL(full).pathname;
    calls.push(method + ' ' + u);
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } }) });
    }
    if (u === '/tasks/d1') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', name: NAME, file: '/files/' + NAME }) });
    }
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    if (u.indexOf('/files/') === 0) {
      if (method === 'HEAD') {
        if (fileMode === 404) return route.fulfill({ status: 404, contentType: 'text/html', body: 'not here' });
        return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="' + NAME + '"' }, contentType: 'application/octet-stream', body: '' });
      }
      if (fileMode === 'abort') return route.abort('connectionfailed');
      if (fileMode === 500) return route.fulfill({ status: 500, contentType: 'text/html', body: 'boom' });
      if (fileMode === 404) return route.fulfill({ status: 404, contentType: 'text/html', body: 'not here' });
      return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="' + NAME + '"' }, contentType: 'application/octet-stream', body: BYTES });
    }
    return route.fulfill({ status: 404, body: 'no' });
  });

  const open = async () => {
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
    // A save that takes the app away leaves the browser on its own error page, so every shape starts from the app's
    // address rather than from whatever page the last shape ended on.
    await p.goto(APP, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1600);
    await p.evaluate(() => {
      const sec = document.getElementById('dl');
      if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection('dl');
    });
    await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.waitForTimeout(300);
  };

  // What a person is left with after the press: the app on the screen, the address where it was, what the card says, and
  // whether a save was started at all.
  const press = async () => {
    const before = p.url();
    const saved = p.waitForEvent('download', { timeout: 12000 }).catch(() => null);
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    let state = null;
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(250);
      state = await p.evaluate(() => {
        const e = document.getElementById('dlError'), s = document.getElementById('dlStatus'), r = document.getElementById('dlRetryBtn'), again = document.getElementById('dlSaveAgainBtn');
        return {
          err: e ? (e.textContent || '').trim() : null,
          status: s ? (s.textContent || '').trim() : null,
          retry: r ? !r.hidden : null,
          again: again ? { hidden: again.hidden, text: (again.textContent || '').trim() } : null,
          frame: Array.prototype.slice.call(document.querySelectorAll('iframe')).filter(function (f) { return /\/files\//.test(f.src || '') }).length,
          app: !!document.getElementById('dl'),
        };
      }).catch(() => ({ err: null, status: null, retry: null, again: null, frame: 0, app: false }));
      if (!state.app) break;
      if (state.err) break;
      if (state.status && /^Done! /.test(state.status)) break;
    }
    const dl = await saved;
    let bytes = null;
    if (dl) { try { bytes = require('node:fs').statSync(await dl.path()).size; } catch (e) { bytes = -1; } }
    return { state, download: !!dl, bytes, sameUrl: p.url() === before, url: p.url() };
  };

  fileMode = 200;
  await open();
  calls.length = 0;
  const there = await press();
  console.log('there ' + JSON.stringify(there));

  fileMode = 'abort';
  await open();
  calls.length = 0;
  const dropped = await press();
  console.log('drop  ' + JSON.stringify(dropped));

  fileMode = 500;
  await open();
  calls.length = 0;
  const broke = await press();
  console.log('500   ' + JSON.stringify(broke));

  fileMode = 404;
  await open();
  calls.length = 0;
  const gone = await press();
  console.log('gone  ' + JSON.stringify(gone));

  // The file that is there arrives, and Save again is offered beside Play.
  assert.ok(there.download, 'a finished task whose file answers must hand the browser a file');
  assert.ok(there.bytes > 0, 'the file that arrives must carry bytes, saw ' + there.bytes);
  assert.match(String(there.state && there.state.status), /^Done! Your download will start: /, 'the card names the download it started, saw ' + JSON.stringify(there.state && there.state.status));
  assert.ok(there.state && there.state.again && there.state.again.hidden === false, 'Save again is offered after a download, saw ' + JSON.stringify(there.state && there.state.again));
  assert.ok(there.state && there.state.frame >= 1, 'the save goes through a frame that is never shown, saw ' + JSON.stringify(there.state && there.state.frame));

  // A file route that drops after a good check: the app stays, the address stays, the line stays true, no failure is
  // invented, and Save again is there.
  for (const [label, r] of [['dropped', dropped], ['500', broke]]) {
    assert.ok(r.state && r.state.app, 'a save that fails must not take the app off the screen (' + label + '): ' + JSON.stringify(r));
    assert.ok(r.sameUrl, 'the page must stay where it was, not follow the file address (' + label + '): ' + JSON.stringify(r.url));
    assert.match(String(r.state && r.state.status), /^Done! Your download will start: /, 'the line that was true when it was written stays true (' + label + '), saw ' + JSON.stringify(r.state && r.state.status));
    assert.equal(r.state && r.state.err, '', 'the card must not claim the save failed - a cross-origin frame reports nothing back (' + label + '), saw ' + JSON.stringify(r.state && r.state.err));
    assert.equal(r.state && r.state.retry, false, 'no Retry is offered for a failure nobody saw (' + label + '), saw ' + JSON.stringify(r.state && r.state.retry));
    assert.ok(r.state && r.state.again && r.state.again.hidden === false, 'Save again is offered, which is the way out without a false word (' + label + '), saw ' + JSON.stringify(r.state && r.state.again));
    assert.ok(r.state && r.state.frame >= 1, 'the save went through a frame (' + label + '), saw ' + JSON.stringify(r.state && r.state.frame));
  }

  // A file the server refuses outright still says so, with Retry, and leaves the page alone (15053).
  assert.ok(gone.state && gone.state.app, 'a file the server will not serve must not take the app off the screen: ' + JSON.stringify(gone));
  assert.ok(gone.sameUrl, 'the page must stay where it was, not follow the file address: ' + JSON.stringify(gone.url));
  assert.equal(gone.state && gone.state.err, GONE, 'the card says the file is not there, in its own words: ' + JSON.stringify(gone.state && gone.state.err));
  assert.equal(gone.state && gone.state.retry, true, 'the Retry chip is offered with it, saw ' + JSON.stringify(gone.state && gone.state.retry));

  assert.deepEqual(errors, []);
  console.log('PASS a save that fails keeps the app, and the card claims nothing it did not see');
}).catch(e => { console.error(e); process.exitCode = 1; });
