// Round 16252 (w19): a finished download row whose store refused the write said nothing about it. app-2 keeps finished rows
// in vp-dl-done.v1 so a reload can still offer the Save link the free server keeps for fifteen minutes (round 13688); the
// write was wrapped in a bare catch, so a full or blocked store lost that row silently - the row said Done, and after a
// reload the queue was empty with no sentence anywhere about why. The guard drives a real completion against a stubbed
// server with the store refusing the write, and asks the row what it says. Measured before the fix: the row's text carried
// no storage refusal at all.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p }) => {
  await p.route(API + '/**', async (route) => {
    const isPost = route.request().method() === 'POST';
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(isPost ? { id: 't1' } : { status: 'done', file: '/files/abc123.mp4', name: 'abc123.mp4', used: 'ok' }) });
  });
  // the store refuses this one key, the way a full localStorage does - installed before the page loads, so the reload keeps it
  await p.addInitScript(() => {
    try { localStorage.removeItem('vp-dl-done.v1'); } catch (e) {}
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-dl-done.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.call(this, k, v);
    };
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.fill('#dlUrl', 'https://example.com/clip.mp4');
  await p.click('#dlQAllBtn');
  await p.waitForFunction(() => /Save/.test((document.getElementById('dlQ') || {}).textContent || ''), null, { timeout: 25000 });
  await p.waitForTimeout(900);
  const row = await p.evaluate(() => {
    const li = document.querySelector('#dlQ li');
    return li ? { text: (li.innerText || li.textContent || '').replace(/\s+/g, ' ').trim(),
                  saveLink: !!li.querySelector('a[data-qkind="save"]'),
                  notKept: !!li.querySelector('[data-qkind="notkept"]') } : null;
  });
  assert.ok(row, 'the finished row is not on the page');
  assert.equal(row.saveLink, true, 'premise: the finished row offers its Save link: ' + JSON.stringify(row));
  const stored = await p.evaluate(() => localStorage.getItem('vp-dl-done.v1'));
  assert.equal(stored, null, 'premise: the store did refuse the write: ' + String(stored).slice(0, 80));
  assert.equal(row.notKept, true, 'the row the store refused says nothing about it: ' + JSON.stringify(row));
  assert.match(row.text, /Could not save: browser storage is full or blocked\./, 'the row does not carry the app\'s storage refusal: ' + JSON.stringify(row));
  console.log('round16252: ' + JSON.stringify(row));
}).catch((e) => { console.error(e); process.exitCode = 1; });
