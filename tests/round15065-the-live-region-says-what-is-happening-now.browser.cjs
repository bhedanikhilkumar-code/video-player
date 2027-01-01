// GUARD-BUDGET: 75 s - one boot, one queued download saved and one whose file is gone, against a stubbed server.
// Round 15065 (downloader): the queue's live region says what is happening now, not what happened once.
//
// Measured on the tip (browser, stubbed API, 2026-12-27): pressing Save on a finished row announced "Checking Save link…" to a
// screen reader, the check answered that the file was there, the save started - and the region was never written again, so it
// went on saying a check was running while the file was already on its way. Measured on the base: after the save the region read
// "Checking Save link…", and it is the one place a screen-reader user is told anything about Save.
//
// Now a save that starts says so in that region. The two states that tell someone what to do next - the file is gone, and this
// app cannot look - are unchanged, and the gone one is pinned here beside it.
//
// Mutation: take the save sentence away and the saved assertion goes red naming "Checking Save link…", which is what the base
// says.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const NAME = 'row.wav';
const BYTES = Buffer.concat([Buffer.from('RIFF0000WAVEfmt '), Buffer.alloc(4096, 7)]);
const CHECKING = 'Checking Save link…';
const SAVING = 'Saving the file to your device.';
const GONE = 'Save link is no longer available. Download again from this row.';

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

  const live = () => p.evaluate(() => {
    const el = document.getElementById('dlQSr');
    const li = document.querySelector('#dlQ li');
    return { sr: el ? (el.textContent || '') : null, row: li ? li.textContent.trim().replace(/\s+/g, ' ').slice(0, 200) : null, save: !!(li && li.querySelector('[data-qkind="save"]')) };
  });

  // One queued download, watched until its row has settled and its check has had time to answer.
  const queued = async () => {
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
    await p.evaluate(() => document.getElementById('dlQVideoBtn').click());
    let state = null;
    for (let i = 0; i < 80; i++) {
      await p.waitForTimeout(250);
      state = await live();
      if (state.save) break;
      if (state.row && /no longer available|Download again/.test(state.row)) break;
    }
    // Wait until the row itself has stopped saying the check is running, so the check has answered either way.
    for (let i = 0; i < 24; i++) {
      await p.waitForTimeout(250);
      const now = await live();
      if (!/Checking Save link/.test(String(now.row))) break;
    }
    return live();
  };

  // The file is there: a save that starts says so, instead of leaving the region on the check it started with.
  fileStatus = 200;
  const quiet = await queued();
  console.log('ready ' + JSON.stringify(quiet));
  assert.ok(quiet.save, 'premise: the finished row offers Save: ' + JSON.stringify(quiet));

  const saved = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p.evaluate(() => { const li = document.querySelector('#dlQ li'); const a = li && li.querySelector('[data-qkind="save"]'); if (a) a.click(); });
  const dl = await saved;
  let bytes = null;
  if (dl) { try { bytes = require('node:fs').statSync(await dl.path()).size; } catch (e) { bytes = -1; } }
  await p.waitForTimeout(1200);
  const afterSave = await live();
  console.log('saved ' + JSON.stringify({ afterSave, download: !!dl, bytes }));
  assert.ok(dl, 'the Save chip hands the browser the file');
  assert.ok(bytes > 0, 'the saved file carries bytes, saw ' + bytes);
  assert.equal(afterSave.sr, SAVING, 'after a save the live region says the save started, it says ' + JSON.stringify(afterSave.sr));

  // And a file the server will not serve still says what to do, not that it is saving.
  fileStatus = 404;
  const gone = await queued();
  console.log('gone  ' + JSON.stringify(gone));
  assert.ok(/no longer available/.test(String(gone.row)), 'the row says the file is gone: ' + JSON.stringify(gone.row));
  assert.equal(gone.sr, GONE, 'the live region says the file is gone, it says ' + JSON.stringify(gone.sr));

  // Both sentences are in the person's own language, not English under a Hindi card.
  const page = pageSource();
  for (const s of [SAVING]) {
    const at = page.indexOf('"' + s + '": [');
    assert.ok(at > 0, 'the sentence "' + s + '" has a row in the app dictionary');
    const pair = page.slice(at, at + 700).match(/": \[\s*"([^"]*)"\s*,\s*"([^"]*)"\s*\]/);
    assert.ok(pair, 'the dictionary row for "' + s + '" carries both languages');
    assert.ok(/[\u0900-\u097F]/.test(pair[1]), 'the Hindi row is in Devanagari: ' + JSON.stringify(pair[1]));
    assert.ok(/[\u0A80-\u0AFF]/.test(pair[2]), 'the Gujarati row is in Gujarati: ' + JSON.stringify(pair[2]));
  }

  assert.deepEqual(errors, []);
  console.log('PASS the queue live region says what is happening now');
}).catch(e => { console.error(e); process.exitCode = 1; });
