// Round 14189 (downloader): a download running in the queue can be stopped from its own row.
//
// Measured on the base before this round: two links queued and started, the running row carried no buttons at all - the single card's
// Cancel chip (14017) is the card's own, and the queue row only ever had "x", the remove control, on the rows that had not started. So
// a batch that had started a download could not be stopped.
//
// This drives the card's own queue: two links queued, the batch started, the running row's Cancel pressed. It asserts that a DELETE
// for that row's task goes to the server, that the row says what happened in the server's own words ("You cancelled this download.")
// and that the row offers Retry afterwards.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const seen = [];
  const cancelled = new Set();
  let n = 0;
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url(); const method = req.method();
    seen.push(method + ' ' + url.replace(API, ''));
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      n += 1;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + n }) });
    }
    if (/\/cancel$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cancelled: true }) });
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: 'A fixture clip', site: 'vimeo.com', duration: 60,
        formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    const m = url.match(/\/tasks\/(vid-\d+)$/);
    if (m && method === 'DELETE') {
      cancelled.add(m[1]);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cancelled: true }) });
    }
    if (m) {
      if (cancelled.has(m[1])) return route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ status: 'error', error: { code: 'cancelled', message: 'You cancelled this download.' } }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 20 }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(1200);

  for (const u of ['https://vimeo.com/222222222', 'https://vimeo.com/333333333']) {
    await p.locator('#dlUrl').fill(u);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1200);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForFunction(() => {
    const li = [...document.querySelectorAll('#dlQ li')].find((x) => /\d+%/.test(x.textContent));
    return !!li;
  }, null, { timeout: 20000 });

  const runningRow = () => p.evaluate(() => {
    const li = [...document.querySelectorAll('#dlQ li')].find((x) => /\d+%/.test(x.textContent));
    if (!li) return null;
    return {
      text: li.textContent.trim().slice(0, 80),
      buttons: [...li.querySelectorAll('button')].map((b) => ({ kind: b.getAttribute('data-qkind'), text: b.textContent.trim() })),
    };
  });

  const before = await runningRow();
  if (!before) throw new Error('no running row to measure');
  const cancel = before.buttons.find((b) => b.kind === 'cancel');
  if (!cancel) {
    throw new Error('a download running in the queue must offer a way to stop it, and its row carried only '
      + JSON.stringify(before.buttons) + ': ' + JSON.stringify(before.text));
  }

  await p.evaluate(() => {
    const li = [...document.querySelectorAll('#dlQ li')].find((x) => /\d+%/.test(x.textContent));
    const b = [...li.querySelectorAll('button')].find((x) => x.getAttribute('data-qkind') === 'cancel');
    b.click();
  });
  await p.waitForTimeout(1500);
  const deletes = seen.filter((s) => s.startsWith('DELETE /tasks/vid-'));
  if (!deletes.length) throw new Error('the row\'s Cancel must tell the server: ' + JSON.stringify(seen));

  const after = await p.waitForFunction(() => {
    const li = [...document.querySelectorAll('#dlQ li')].find((x) => x.querySelector('.st.err'));
    if (!li) return null;
    return {
      text: li.querySelector('.st.err').textContent.trim(),
      buttons: [...li.querySelectorAll('button')].map((b) => ({ kind: b.getAttribute('data-qkind'), text: b.textContent.trim() })),
    };
  }, null, { timeout: 20000 }).then((h) => h.jsonValue());

  if (!/cancelled/i.test(after.text)) {
    throw new Error('the row must say the person stopped it, in the server\'s own words: ' + JSON.stringify(after.text));
  }
  if (!after.buttons.some((b) => b.kind === 'retry')) {
    throw new Error('a cancelled row must offer Retry like any other failed row: ' + JSON.stringify(after.buttons));
  }
  console.log('PASS a running queue row can be stopped: ' + JSON.stringify(deletes) + ', row says ' + JSON.stringify(after.text));
});
