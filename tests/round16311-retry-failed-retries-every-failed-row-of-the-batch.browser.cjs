// GUARD-BUDGET: 100 s - one boot: three downloads that all fail, then the Retry failed chip.
// Round NNNNN (downloader): Retry failed retries every row the batch failed, not just the last one.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  let posts = [], first = true, failMode = true;
  await p.route(API + '/**', async route => {
    const url = route.request().url(), method = route.request().method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
      posts.push(b.url || '');
      // the first download answers late, so the other links are queued behind it and the three rows form one batch
      if (first) { first = false; await new Promise(r => setTimeout(r, 4000)); }
      if (failMode) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ error: { code: 'extract_failed' } }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + posts.length }) });
    }
    if (/\/tasks\/d\d+$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/d1.mp4', name: 'clip.mp4', bytes: 1048576 }) });
    if (/\/files\/d1\.mp4$/.test(url)) return route.fulfill({ status: 200, contentType: 'video/mp4', body: 'x' });
    if (/\/tasks\/i1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'A clip', site: 'vimeo.com', duration: 60, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(900);
  await p.evaluate(() => { try { localStorage.removeItem('vp-dl-queue.v1'); } catch (e) {} });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  for (const u of ['https://vimeo.com/111111111', 'https://vimeo.com/222222222', 'https://vimeo.com/333333333']) {
    await p.locator('#dlUrl').fill(u);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(800);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(200);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(9000);
  const failedRows = await p.evaluate(() => Array.from(document.querySelectorAll('#dlQ li')).filter(li => /Could not get a video/.test(li.textContent)).length);
  console.log('failed rows ' + failedRows);
  assert.equal(failedRows, 3, 'all three rows failed: ' + failedRows);

  console.log('writes ' + JSON.stringify(await p.evaluate(() => window.__dbgSet || [])));
  posts = [];
  failMode = false;   // the retry succeeds, so every retried row leaves the failure sentence for good
  await p.locator('#dlQRetry').click();
  const notes = [];
  for (let i = 0; i < 40; i++) {
    await p.waitForTimeout(300);
    const t = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    if (t && notes[notes.length - 1] !== t) notes.push(t);
  }
  console.log('notes ' + JSON.stringify(notes) + ' posts ' + JSON.stringify(posts));
  assert.match(notes.join(' | '), /Retrying 3 failed downloads/, 'the note counts the three rows it retries: ' + JSON.stringify(notes));
  assert.equal(posts.length, 3, 'all three failed rows are retried: ' + JSON.stringify(posts));
  const left = await p.evaluate(() => Array.from(document.querySelectorAll('#dlQ li')).filter(li => /Could not get a video/.test(li.textContent)).length);
  console.log('rows still on the failure sentence after the retries ' + left);
  assert.equal(left, 0, 'every retried row leaves the failure sentence behind: ' + left);
  console.log('PASS Retry failed retries every failed row of the batch');
}).catch(error => { console.error(error); process.exitCode = 1; });
