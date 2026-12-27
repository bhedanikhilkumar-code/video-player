// Round 11936 (w2): the round-204 fix was never pinned - a failure left the wake line spinning under the error.
//
// Round 204 cleared the status line when a lookup or a download failed, because the line went on promising "Waking up
// the free server..." (or a frozen "Downloading... 34%") under a red error, after everything had stopped. Nothing has
// guarded it since: a mutation sweep on 2026-12-18 removed the clearing line and every downloader guard stayed green.
//
// This drives the case the line is for - the request answers only after the six-second wake line is up - and then
// fails. What the person must see is the error and nothing else claiming progress. Proven red by that mutation.
const test = require('./round538-harness.cjs');

test(async ({ p }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/health', (r) => r.fulfill({ status: 200, body: 'ok' }));
  await p.route(API + '/tasks', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't11936' }) }));
  await p.route(API + '/tasks/t11936', async (r) => {
    await new Promise((res) => setTimeout(res, 8000));
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'extract_failed', message: 'The media request failed.' } }) });
  });

  await p.locator('#dlUrl').fill('https://vimeo.com/76979871');
  await p.locator('#dlInfoBtn').click();

  // the six-second line is what a slow server shows before the failure arrives
  const during = await p.waitForFunction(() => {
    const t = (document.getElementById('dlStatus') || {}).textContent || '';
    return /free server/i.test(t) ? t : false;
  }, null, { timeout: 30000 }).then((h) => h.jsonValue()).catch(() => '');

  await p.waitForFunction(() => {
    const e = document.getElementById('dlError');
    return !!e && !e.hidden && e.textContent.trim().length > 0;
  }, null, { timeout: 40000 });

  const after = await p.evaluate(() => ({
    err: (document.getElementById('dlError') || {}).textContent.trim(),
    status: (document.getElementById('dlStatus') || {}).textContent.trim(),
    bar: !!(document.getElementById('dlBar') && !document.getElementById('dlBar').hidden),
  }));
  if (process.env.VP_DL_REPORT) console.log('DL_STOPPED ' + JSON.stringify({ during, after }));

  if (!during) {
    throw new Error('premise: the wake line was never shown before the failure (' + JSON.stringify(after) + ')');
  }
  if (after.status) {
    throw new Error('the status line still claims progress under the error: ' + JSON.stringify(after));
  }
  if (after.bar) {
    throw new Error('the progress bar is still shown under the error: ' + JSON.stringify(after));
  }
  if (!after.err) {
    throw new Error('the failure sentence is missing: ' + JSON.stringify(after));
  }
  console.log('PASS a failed lookup leaves no progress line or bar under the error');
});
