// GUARD-BUDGET: 90 s - one boot: a running row and a waiting row, then the Clear chip.
// Round 16195 (downloader): the Clear chip does not say the queue is cleared while a download is still running.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  // the first download never finishes: its tasks poll answers "downloading" for ever, so the row stays running
  await p.route(API + '/**', route => {
    const url = route.request().url(), method = route.request().method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    }
    if (/\/tasks\/i1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'A clip', site: 'vimeo.com', duration: 60, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    if (/\/tasks\/d1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'downloading', progress: 40 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { localStorage.removeItem('vp-dl-queue.v1'); } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  for (const u of ['https://vimeo.com/111111111', 'https://vimeo.com/222222222']) {
    await p.locator('#dlUrl').fill(u);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(900);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(200);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(2500);
  const before = await p.evaluate(() => ({
    rows: document.querySelectorAll('#dlQ li').length,
    texts: Array.from(document.querySelectorAll('#dlQ li')).map(li => li.textContent.slice(0, 50)),
  }));
  console.log('before ' + JSON.stringify(before));
  await p.locator('#dlQClear').click();
  await p.waitForTimeout(700);
  const seen = await p.evaluate(() => ({
    note: (document.getElementById('vpToast') || {}).textContent || '',
    rows: document.querySelectorAll('#dlQ li').length,
    texts: Array.from(document.querySelectorAll('#dlQ li')).map(li => li.textContent.slice(0, 50)),
  }));
  console.log('after clear ' + JSON.stringify(seen));
  assert.ok(seen.rows >= 1, 'the running row stays in the queue: ' + JSON.stringify(seen));
  assert.equal(/queue cleared/i.test(seen.note), false, 'the queue still holds a running row, so the note does not say it is cleared: ' + JSON.stringify(seen.note));
  console.log('PASS the clear note does not call a queue with a running row cleared');
}).catch(error => { console.error(error); process.exitCode = 1; });
