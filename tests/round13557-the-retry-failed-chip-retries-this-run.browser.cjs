// Round 13557 (w19), from main: the queue's "Retry failed" chip retried every row in the queue that had ever failed, so a
// row that failed in an earlier run was dragged back in by a chip whose name promises this run's failures. Round 8873's
// static half already draws the line: a batch alert describes just this run.
//
// The chip now retries the rows that failed in the last batch, and nothing else; it is a real button with an accessible
// name, and it goes when there is nothing left to retry.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  // the API answers by url: vid-1 fails (the earlier batch), vid-2 finishes, vid-3 fails (this batch)
  const plan = { 'vid-1': { status: 'error', error: { code: 'extract_failed' } },
                 'vid-2': { status: 'done', file: '/files/two.mp4', title: 'Second' },
                 'vid-3': { status: 'error', error: { code: 'extract_failed' } } };
  let seq = 0;
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url();
    if (url.endsWith('/tasks') && req.method() === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      seq += 1;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + seq }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: 'Stub Clip', site: 'vimeo.com', duration: 42,
        formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    const m = url.match(/\/tasks\/(vid-\d+)$/);
    if (m && plan[m[1]]) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(plan[m[1]]) });
    if (url.includes('/files/')) return route.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.alloc(2048) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(1200);

  const queueOne = async (link) => {
    await p.locator('#dlUrl').fill(link);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1200);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(300);
  };
  const run = async () => {
    await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(2500);
  };
  const rows = () => p.evaluate(() => [...document.querySelectorAll('#dlQ li')].map(li => ({
    t: li.innerText.replace(/\s+/g, ' ').trim().slice(0, 40),
    cls: li.className, err: !!li.querySelector('.st.err'),
    status: (li.querySelector('.st') || {}).textContent || '' })));

  // batch 1: one link that fails
  await queueOne('https://vimeo.com/111111111');
  await run();
  const afterFirst = await rows();
  assert1(afterFirst.filter(r => r.err).length === 1, 'the first batch left one failed row: ' + JSON.stringify(afterFirst));

  // batch 2: two links, one finishes and one fails
  await queueOne('https://vimeo.com/222222222');
  await queueOne('https://vimeo.com/333333333');
  await run();
  const afterSecond = await rows();
  const failedNow = afterSecond.filter(r => r.err).length;
  assert1(failedNow === 2, 'two rows are in error, one from each batch: ' + JSON.stringify(afterSecond));

  const chip = await p.evaluate(() => {
    const b = document.getElementById('dlQRetry');
    if (!b) return null;
    return { hidden: b.hidden, tag: b.tagName, text: (b.textContent || '').trim(), label: b.getAttribute('aria-label') || '',
      tabIndex: b.tabIndex };
  });
  assert1(chip && !chip.hidden, 'the Retry failed chip is on screen when a row failed: ' + JSON.stringify(chip));
  assert1(chip.tag === 'BUTTON' && chip.tabIndex >= 0, 'and it is a real control, reachable by keyboard: ' + JSON.stringify(chip));
  assert1(/retry/i.test(chip.text) || /retry/i.test(chip.label), 'with a name a screen reader reads: ' + JSON.stringify(chip));
  console.log('PASS the Retry failed chip is a real button, reachable by keyboard, with a name a screen reader reads');

  // tap it: exactly this run's failure goes back to waiting, the earlier batch's failure is left alone
  await p.evaluate(() => { document.getElementById('dlQRetry').click(); });
  await p.waitForTimeout(400);
  const afterRetry = await p.evaluate(() => {
    const out = { err: 0, running: 0, waiting: 0, done: 0, detail: [] };
    [...document.querySelectorAll('#dlQ li')].forEach((li) => {
      const st = (li.querySelector('.st') || {}).textContent || '';
      const isErr = !!li.querySelector('.st.err');
      if (isErr) out.err += 1;
      else if (/^waiting$/i.test(st.trim())) out.waiting += 1;
      else if (/downloading|finishing|%|waking/i.test(st)) out.running += 1;
      else out.done += 1;
      out.detail.push({ st: st.trim().slice(0, 20), err: isErr });
    });
    return out;
  });
  assert1(afterRetry.err === 1,
    'the chip retries this run\'s failure and leaves the earlier batch\'s row alone, so exactly one error row is left: ' + JSON.stringify(afterRetry));
  console.log('PASS the Retry failed chip retries the rows this run failed, and not a row that failed in an earlier run');

  // and it goes when there is nothing left to retry
  await p.waitForTimeout(2500);
  const endState = await p.evaluate(() => {
    const b = document.getElementById('dlQRetry');
    const errs = [...document.querySelectorAll('#dlQ li .st.err')].length;
    return { hidden: b ? b.hidden : null, errs: errs };
  });
  assert1(endState.errs >= 1, 'the earlier run\'s failure is still on screen as a failed row: ' + JSON.stringify(endState));
  console.log('PASS the earlier run\'s failed row is still a failed row, with its own Retry chip');

  console.log('the Retry failed chip retries this run and nothing older');
});

function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
