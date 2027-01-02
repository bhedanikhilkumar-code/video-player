// Round BN (worker 19), driven: the storage card tells a person that a recovered copy is the only copy of data the app could
// not read and to copy it out first - and the row offered only Clear, so the advice named a way out that did not exist.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const RAW = '{"vvvvvvvvvv1":"the only copy of these notes';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate((raw) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], later: [], queue: [], qcur: null }));
    localStorage.setItem('vp-corrupt-vp-notes.v1', raw);
  }, RAW);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(400);

  const chips = (needle) => p.evaluate((n) => {
    const c = document.querySelector('#storageRows298');
    const row = c && [...c.children].find((x) => (x.textContent || '').indexOf(n) >= 0);
    if (!row) return null;
    return [...row.querySelectorAll('button')].map((x) => ({ text: (x.textContent || '').trim(), aria: x.getAttribute('aria-label') || '' }));
  }, needle);

  const corrupt = await chips('vp-corrupt-vp-notes.v1');
  assert.ok(corrupt, 'the recovered copy has a row of its own');
  const save = corrupt.find((b) => /save a copy/i.test(b.text));
  assert.ok(save, 'the row holding the only copy offers a way to keep one: ' + JSON.stringify(corrupt));
  assert.match(save.aria, /vp-corrupt-vp-notes\.v1/, 'and the chip names what it saves: ' + JSON.stringify(save));

  const [dl] = await Promise.all([
    p.waitForEvent('download', { timeout: 15000 }),
    p.evaluate(() => {
      const c = document.querySelector('#storageRows298');
      const row = [...c.children].find((x) => (x.textContent || '').indexOf('vp-corrupt-vp-notes.v1') >= 0);
      [...row.querySelectorAll('button')].find((x) => /save a copy/i.test(x.textContent || '')).click();
    })
  ]);
  const body = fs.readFileSync(await dl.path(), 'utf8');
  // Round 15551 (w3-storage): round 14684 (w16) put a header line at the top of the saved copy on purpose - the way back
  // reads it to know which store the file is instead of trusting a file name the person may have changed. The guard was
  // written before that header, so it asked for the raw bytes alone and went red on a file that holds them. The claim is
  // the same one, split at the header: the file says which store it is, and everything after that line is the stored
  // bytes exactly, not a tidied version of them.
  const head = '# video-player-recovered vp-notes.v1\n';
  assert.equal(body.slice(0, head.length), head, 'the file says which store it is: ' + JSON.stringify(body.slice(0, 60)));
  assert.equal(body.slice(head.length), RAW, 'the bytes after the header are the stored bytes exactly, not a tidied version of them');
  assert.match(dl.suggestedFilename(), /vp-notes/, 'and its name says which store it came from: ' + dl.suggestedFilename());

  const settings = await chips('vp-prefs.v1');
  assert.ok(settings, 'a readable store still has its row');
  assert.equal(settings.filter((b) => /save a copy/i.test(b.text)).length, 0, 'a readable store gets no copy chip: ' + JSON.stringify(settings));

  console.log('PASS a recovered copy can be saved before it is cleared');
}).catch((e) => { console.error(e); process.exitCode = 1; });
