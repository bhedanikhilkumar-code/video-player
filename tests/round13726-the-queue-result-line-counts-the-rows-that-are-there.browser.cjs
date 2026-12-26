// Round 13726 (w17): the queue's result line counts the rows that are there.
//
// Measured on the tip at 0b1c7f45: two downloads, one finished and one refused, and the line read "1 finished, 1 failed."
// Pressing the failed row's own Remove chip took the row away - and the Retry chip with it - while the sentence still
// named a failure the page no longer held. queueResult9061() counts over the live queue but was only ever called when a
// batch ended; the remove handler recomputed the running line (Round 10190) and never the result line.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  let mode = 'mixed'; // mixed = first link finishes, second is refused; twofail = both refused
  await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', '{}'); } catch (e) {} });
  await p.route('https://vp-downloader.onrender.com/**', async (r) => {
    const req = r.request();
    const post = req.method() === 'POST';
    const body = req.postData() || '';
    const bad = mode === 'twofail' ? true : /bad\.mp4/.test(body);
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(post ? (bad ? { error: { code: 'extract_failed' } } : { id: 't1' }) : { status: 'done', file: '/files/ok.mp4', name: 'ok.mp4', used: 'ok' }) });
  });
  const line = () => p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#dlQ li')].map((li) => ({ err: li.className.indexOf('is-err') >= 0, text: (li.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50) })));
  const add = async (n) => {
    await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
    const links = ['good.mp4', 'bad.mp4', 'good2.mp4', 'bad2.mp4'].slice(0, n).map((x) => 'https://example.com/' + x).join('\n');
    await p.fill('#dlUrl', links);
    await p.evaluate(() => document.getElementById('dlQAllBtn').click());
    await p.waitForTimeout(4000);
  };
  const removeErr = () => p.evaluate(() => {
    const li = [...document.querySelectorAll('#dlQ li')].find((x) => x.className.indexOf('is-err') >= 0);
    const b = li && li.querySelector('button[data-qkind="remove"]');
    if (b) { b.click(); return true; } return false;
  });
  const retryPainted = () => p.evaluate(() => { const b = document.getElementById('dlQRetry'); if (!b) return false; const r = b.getBoundingClientRect(); return !b.hidden && r.width > 0 && getComputedStyle(b).display !== 'none'; });

  await boot();
  await p.waitForTimeout(1500);
  const problems = [];

  // A: a failed row removed leaves no failure named, and no Retry chip to act on one
  await add(2);
  const a0 = { rows: await rows(), line: await line() };
  if (!/fail/i.test(a0.line)) problems.push('the batch of one finished and one failed did not name the failure: "' + a0.line + '"');
  if (!(await removeErr())) problems.push('no failed row to remove in the mixed batch');
  await p.waitForTimeout(900);
  const a1 = { rows: await rows(), line: await line(), retry: await retryPainted() };
  if (a1.rows.some((x) => x.err)) problems.push('a failed row is still on the page after the remove');
  if (/fail/i.test(a1.line)) problems.push('the line still names a failure after the failed row was removed: "' + a1.line + '" with ' + a1.rows.length + ' row(s) left');
  if (a1.retry) problems.push('the Retry chip is painted with no failed row on the page');

  // B: a batch that still holds its failed row keeps its sentence
  mode = 'twofail';
  await p.evaluate(() => { const b = document.getElementById('dlQClearFin'); if (b) b.click(); });
  await p.waitForTimeout(600);
  await add(2);
  const b0 = { rows: await rows(), line: await line() };
  if (!/fail/i.test(b0.line)) problems.push('two failed rows did not produce a failure sentence: "' + b0.line + '"');
  if (!(await removeErr())) problems.push('no failed row to remove in the two-failed batch');
  await p.waitForTimeout(900);
  const b1 = { rows: await rows(), line: await line() };
  if (!b1.rows.some((x) => x.err)) problems.push('the second failed row vanished too, so this case measured nothing');
  if (!/fail/i.test(b1.line)) problems.push('the line dropped the failure while a failed row is still on the page: "' + b1.line + '"');

  // C: the last row removed goes back to the card's own empty sentence
  if (!(await removeErr())) problems.push('no failed row left to remove in the last step');
  await p.waitForTimeout(900);
  const c1 = { rows: await rows(), line: await line() };
  if (c1.rows.length) problems.push('rows are still on the page after removing the last one: ' + c1.rows.length);
  if (/fail|finished/i.test(c1.line)) problems.push('an empty queue still counts rows that are gone: "' + c1.line + '"');

  // D: the Clear chip clears finished and failed together and resets the line
  mode = 'mixed';
  await add(2);
  await p.evaluate(() => { const b = document.getElementById('dlQClearFin'); if (b) b.click(); });
  await p.waitForTimeout(800);
  const d1 = { rows: await rows(), line: await line() };
  if (d1.rows.length) problems.push('the Clear chip left ' + d1.rows.length + ' row(s) on the page');
  if (/fail|finished/i.test(d1.line)) problems.push('the Clear chip left a count behind: "' + d1.line + '"');

  console.log('A before ' + JSON.stringify(a0) + ' after ' + JSON.stringify(a1));
  console.log('B before ' + JSON.stringify(b0) + ' after ' + JSON.stringify(b1));
  console.log('C ' + JSON.stringify(c1) + ' D ' + JSON.stringify(d1));
  if (problems.length) { console.error('FAIL - the queue result line names rows that are not on the page:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS the result line counts the rows that are there: removing the last failed row drops the failure from the sentence, a batch that still holds a failed row keeps it, and an emptied queue goes back to its own sentence.');
});
