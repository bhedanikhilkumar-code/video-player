// GUARD-BUDGET: 90 s - one boot: one finished download, then the sentence under its Save link.
// Round 16215 (downloader): the Save-link sentence names the file limit the server really has.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/**', route => {
    const url = route.request().url(), method = route.request().method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    }
    if (/\/tasks\/i1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'A clip', site: 'vimeo.com', duration: 60, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    if (/\/tasks\/d1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/d1.mp4', name: 'clip.mp4', bytes: 1048576 }) });
    if (/\/files\/d1\.mp4$/.test(url)) return route.fulfill({ status: 200, contentType: 'video/mp4', body: 'x' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(900);
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(900);
  await p.locator('#dlQVideoBtn').click();
  await p.waitForTimeout(300);
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(3500);
  const seen = await p.evaluate(() => ({
    rows: Array.from(document.querySelectorAll('#dlQ li')).map(li => li.textContent.slice(0, 220)),
    hint: (document.getElementById('dlQHintP') || {}).textContent || '',
  }));
  console.log('rows ' + JSON.stringify(seen.rows));
  const row = seen.rows.join(' ');
  assert.match(row, /last 8 files/, 'the Save-link sentence names how many files the server keeps: ' + JSON.stringify(row));
  assert.match(seen.hint, /last 8 files/, 'the queue hint names it too: ' + JSON.stringify(seen.hint));
  console.log('PASS the Save-link sentences name the file limit');
}).catch(error => { console.error(error); process.exitCode = 1; });
