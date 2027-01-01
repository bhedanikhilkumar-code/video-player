// GUARD-BUDGET: 90 s - one boot, two finished answers (the file is there, the file is not) against a stubbed server.
// Round 15053 (downloader): a finished task whose file the server will not serve is not a download.
//
// Measured on the tip with the card's own Download button and a stubbed server that answers the finished task with a file
// the file route then refuses (404 - the answer the live server gives for a file it has swept, which it does 15 minutes
// after the task): the card said "Done! Your download will start: clip.wav" and handed the browser an address it had never
// looked at. No download arrived, and the browser put its own error page where the app had been - the whole card gone, and
// nothing anywhere said why. The queue row's Save chip was fixed for exactly this in 12984; the card's Download button was
// left with the hole.
//
// The finished download is now checked before it is called a download: the file is asked for first (HEAD), and only a file
// that answers is handed to the browser and named on the card. A file that is not there (404 or 410) says so in the card's
// own error line, with the Retry chip, and leaves the page where it is. A check that cannot run at all (the app cannot look
// at the file from here, which is 11810's measurement) still saves: the file was just made, and the save is the one thing
// that works.
//
// Mutation: take the check away - save the address the task named without asking for it first - and the "not there" shape
// goes red again: no download, no sentence, and the app is not on the screen any more.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const NAME = 'clip.wav';
const BYTES = Buffer.concat([Buffer.from('RIFF0000WAVEfmt '), Buffer.alloc(4096, 7)]);
const SENTENCE = 'The file is no longer on the server. Start the download again.';

require('./round538-harness.cjs')(async ({ p, errors }) => {
  let fileStatus = 200;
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
      if (fileStatus !== 200) return route.fulfill({ status: fileStatus, contentType: 'text/html', body: 'not here' });
      return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="' + NAME + '"' }, contentType: 'application/octet-stream', body: BYTES });
    }
    return route.fulfill({ status: 404, body: 'no' });
  });

  const open = async () => {
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
    await p.reload();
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

  // The state a person is left in after the press: what the card says, whether the app is still on the screen, and
  // whether a file arrived.
  const press = async () => {
    const before = p.url();
    const saved = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    let state = null;
    for (let i = 0; i < 60; i++) {
      await p.waitForTimeout(250);
      state = await p.evaluate(() => {
        const e = document.getElementById('dlError'), s = document.getElementById('dlStatus'), r = document.getElementById('dlRetryBtn');
        return {
          err: e ? (e.textContent || '').trim() : null,
          status: s ? (s.textContent || '').trim() : null,
          retry: r ? !r.hidden : null,
          app: !!document.getElementById('dl'),
        };
      }).catch(() => ({ err: null, status: null, retry: null, app: false }));
      if (!state.app) break;
      if (state.err) break;
      if (state.status && /^Done! /.test(state.status) && /files\//.test(calls.join(' '))) break;
    }
    const dl = await saved;
    let bytes = null;
    if (dl) { try { bytes = require('node:fs').statSync(await dl.path()).size; } catch (e) { bytes = -1; } }
    const hist = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-dl-hist') || '[]').length; } catch (e) { return -1; } }).catch(() => -1);
    return { state, download: !!dl, bytes, hist, sameUrl: p.url() === before };
  };

  fileStatus = 200;
  await open();
  calls.length = 0;
  const there = await press();
  console.log('there ' + JSON.stringify(there) + ' calls ' + JSON.stringify([...new Set(calls)]));

  fileStatus = 404;
  await open();
  calls.length = 0;
  const gone = await press();
  console.log('gone  ' + JSON.stringify(gone) + ' calls ' + JSON.stringify([...new Set(calls)]));

  // The file that is there really arrives: the check must not cost a person their download.
  assert.ok(there.download, 'a finished task whose file answers must hand the browser a file');
  assert.ok(there.bytes > 0, 'the file that arrives must carry bytes, saw ' + there.bytes);
  assert.match(String(there.state && there.state.status), /^Done! Your download will start: /, 'the card names the download it started, saw ' + JSON.stringify(there.state && there.state.status));
  assert.ok(there.hist >= 1, 'a download that arrived leaves a row in the history, saw ' + there.hist);

  // The file that is not there is not a download, and the app stays where it is.
  assert.ok(gone.state && gone.state.app, 'a file the server will not serve must not take the app off the screen: ' + JSON.stringify(gone));
  assert.ok(gone.sameUrl, 'the page must stay where it was, not follow the file address: ' + JSON.stringify(gone.state));
  assert.ok(!gone.download, 'no file must be handed to the browser for an address the server refuses');
  assert.equal(gone.state && gone.state.err, SENTENCE, 'the card says the file is not there, in its own words: ' + JSON.stringify(gone.state && gone.state.err));
  assert.equal(gone.state && gone.state.retry, true, 'the Retry chip is offered with it, saw ' + JSON.stringify(gone.state && gone.state.retry));
  assert.equal(gone.hist, 0, 'a file that did not arrive leaves no history row, saw ' + gone.hist);
  assert.ok(calls.indexOf('HEAD /files/' + NAME) >= 0, 'the file is asked for before it is called a download, saw ' + JSON.stringify([...new Set(calls)]));

  // And the sentence is in the person's own language, not English under a Hindi card.
  const page = pageSource();
  const at = page.indexOf('"' + SENTENCE + '": [');
  assert.ok(at > 0, 'the sentence has a row in the app dictionary');
  const pair = page.slice(at, at + 700).match(/": \[\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\]/);
  assert.ok(pair, 'the dictionary row carries both languages');
  assert.ok(/[\u0900-\u097F]/.test(pair[1]), 'the Hindi row is in Devanagari: ' + JSON.stringify(pair[1]));
  assert.ok(/[\u0A80-\u0AFF]/.test(pair[2]), 'the Gujarati row is in Gujarati: ' + JSON.stringify(pair[2]));

  assert.deepEqual(errors, []);
  console.log('PASS a file the server will not serve is not called a download');
}).catch(e => { console.error(e); process.exitCode = 1; });
