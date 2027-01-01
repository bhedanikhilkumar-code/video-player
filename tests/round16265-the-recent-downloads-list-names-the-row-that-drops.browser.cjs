// GUARD-BUDGET: 100 s - one boot, two downloads: the direct "Download video" path, then the queued path.
// Round 16265 (downloader): the recent-downloads list names the ten it keeps, and names the row that drops off.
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
    if (/\/tasks\/i1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Newest clip', site: 'vimeo.com', duration: 60, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    if (/\/tasks\/d1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/d1.mp4', name: 'clip.mp4', bytes: 1048576 }) });
    if (/\/files\/d1\.mp4$/.test(url)) return route.fulfill({ status: 200, contentType: 'video/mp4', body: 'x' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(900);

  const seedTen = async () => {
    await p.evaluate(() => {
      const rows = [];
      for (let i = 1; i <= 10; i++) rows.push({ url: 'https://vimeo.com/' + i, title: 'Old ' + i, kind: 'video', t: Date.now() - (11 - i) * 60000 });
      localStorage.setItem('vp-dl-hist', JSON.stringify(rows));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
  };
  const read = () => p.evaluate(() => ({
    cap: (document.getElementById('dlHistCap') || {}).textContent || '',
    drop: (document.getElementById('dlHistDrop') || {}).textContent || '',
    hidden: (document.getElementById('dlHistDrop') || {}).hidden,
    rows: document.querySelectorAll('#dlHist li').length,
  }));

  await seedTen();
  const cap = await read();
  console.log('hint ' + JSON.stringify(cap.cap));
  assert.match(cap.cap, /last 10 downloads/, 'the panel names the ten it keeps: ' + JSON.stringify(cap.cap));
  assert.equal(cap.hidden, true, 'nothing has dropped yet, so the line is hidden');

  // 1. the direct path
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(900);
  await p.locator('#dlVideoBtn').click();
  await p.waitForTimeout(3000);
  const direct = await read();
  console.log('direct ' + JSON.stringify(direct));
  assert.equal(direct.rows, 10, 'the list still holds ten after the eleventh download');
  assert.match(direct.drop, /Oldest download dropped: Old 10/, 'the direct path names the row that dropped: ' + JSON.stringify(direct.drop));

  // 2. the queued path
  await seedTen();
  await p.locator('#dlUrl').fill('https://vimeo.com/222222222');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(900);
  await p.locator('#dlQVideoBtn').click();
  await p.waitForTimeout(200);
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(3000);
  const queued = await read();
  console.log('queued ' + JSON.stringify(queued));
  assert.equal(queued.rows, 10, 'the list still holds ten after the queued download');
  assert.match(queued.drop, /Oldest download dropped: Old 10/, 'the queued path names the row that dropped: ' + JSON.stringify(queued.drop));

  console.log('PASS the recent-downloads list names its ten and names the row that drops, on both paths');
}).catch(error => { console.error(error); process.exitCode = 1; });
