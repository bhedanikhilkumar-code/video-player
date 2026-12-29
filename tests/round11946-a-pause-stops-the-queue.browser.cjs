// Round 11946 (w2): a rate-limited queue marched through every remaining row.
//
// Measured today with the server answering HTTP 429 rate_limited: three queued links produced three start requests within
// seconds, each refused, and the card said "All 3 downloads failed." while every row named the pause. Round 11945 stopped
// a single start from retrying; the queue one layer down still asked the same server again with the next row at once.
//
// This stubs the 429 and queues three links through the card's own door. The app must ask once, say the pause, and leave
// the other two rows waiting rather than failing them.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

test(async ({ p }) => {
  const API = 'https://vp-downloader.onrender.com';
  let posts = 0;
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  /* Round 13968 made the bulk press open each link before it queues the row, so the card asks the server once per link for a
     lookup and only then starts a download. The pause is about the download start, so the lookup is answered here and only the
     start is counted and refused - otherwise the guard measures the lookups and never reaches the pause it is about. */
  let lookups = 0;
  await p.route(API + '/tasks', (r) => {
    let body = null; try { body = r.request().postDataJSON(); } catch (e) {}
    if (body && body.type === 'info') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + (++lookups) }) });
    posts++;
    return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 'rate_limited', message: 'Please wait a minute before trying again.' } }) });
  });
  await p.route(API + '/tasks/*', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp3' }) }));

  await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two\nhttps://soundcloud.com/three');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(800);
  const rows = await p.evaluate(() => document.querySelectorAll('#dlQ li').length);
  assert.equal(rows, 3, 'premise: three links are queued (' + rows + ')');

  // the queue starts itself when links are queued, so this waits rather than pressing Start - pressing it would be a
  // person asking again, which is not what this guard is about
  await p.waitForTimeout(9000);

  const out = await p.evaluate(() => ({
    status: (document.getElementById('dlStatus') || {}).textContent || '',
    rows: Array.from(document.querySelectorAll('#dlQ li')).map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()),
  }));
  if (process.env.VP_Q2_REPORT) console.log('QUEUE posts=' + posts + ' status=' + JSON.stringify(out.status) + ' rows=' + JSON.stringify(out.rows));

  assert.equal(posts, 1, 'the queue asks once for a pause, not once per waiting row: ' + posts + ' POSTs');
  assert.match(out.status, /pause/i, 'the card names the pause: ' + JSON.stringify(out.status));
  assert.equal(/All 3 downloads failed/i.test(out.status), false, 'it does not call the whole batch a failure: ' + JSON.stringify(out.status));
  const waiting = out.rows.filter((t) => /Waiting/i.test(t)).length;
  assert.equal(waiting, 2, 'the other two rows are still waiting, not failed: ' + JSON.stringify(out.rows));

  // the same sentence in Hindi is not left in English
  await p.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    raw.lang = 'hi'; raw.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(raw));
  });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  posts = 0;
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => { posts++; return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ error: { code: 'rate_limited', message: 'x' } }) }); });
  await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two');
  await p.locator('#dlQAllBtn').click();
  await p.waitForTimeout(8000);
  const hi = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
  if (process.env.VP_Q2_REPORT) console.log('QUEUE_HI ' + JSON.stringify(hi));
  assert.match(hi, /[\u0900-\u097F]/, 'the pause-and-waiting sentence is in Devanagari in Hindi: ' + JSON.stringify(hi));

  console.log('PASS a rate-limited queue stops after one ask, says the pause, and leaves the rest waiting');
});
