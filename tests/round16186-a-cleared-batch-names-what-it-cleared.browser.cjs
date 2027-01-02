// GUARD-BUDGET: 90 s - one boot, two batches: two failed rows, then one finished and one failed.
// Round 16186 (downloader): the clear chip says what it actually cleared.
//
// The chip removes every finished and every failed row and the note names both kinds every time. Measured on this tree with two
// rows that both failed: "Cleared 2 finished and failed downloads." - no download had finished, and the note told the person one
// had been cleared. A batch is exactly where a person counts what they lost.
//
// Mutation: put the single both-kinds sentence back and the failed-only case goes red.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'A clip', site: 'vimeo.com', duration: 60, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } };
  let plan = [];   // what each download post answers: 'done' or 'fail'
  let posts = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
      const kind = plan[posts++] || 'fail';
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(kind === 'done' ? { id: 'd' + posts } : { error: { code: 'extract_failed' } }) });
    }
    if (/\/tasks\/i1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    if (/\/tasks\/d\d+$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: '/files/d1.mp4', name: 'clip.mp4', bytes: 1048576 }) });
    if (/\/files\/d1\.mp4$/.test(url)) return route.fulfill({ status: 200, contentType: 'video/mp4', body: 'x' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  // Lane w2, guard triage: the clear note was read 600 ms after the press, and the app clears a note's words shortly
  // after showing them - so a loaded box could read an empty note and blame the chip. Every note each load writes is
  // recorded as it passes, and the batch reads the recorded one.
  await p.addInitScript(() => {
    window.__notes16186 = [];
    setInterval(() => {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (s && window.__notes16186.indexOf(s) < 0) window.__notes16186.push(s);
    }, 20);
  });
  await boot();
  await p.waitForTimeout(1000);

  const runBatch = async (links, answers) => {
    plan = answers; posts = 0;
    await p.evaluate(() => { try { localStorage.removeItem('vp-dl-queue.v1'); } catch (e) {} });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
    for (const u of links) {
      await p.locator('#dlUrl').fill(u);
      await p.locator('#dlInfoBtn').click();
      await p.waitForTimeout(1000);
      await p.locator('#dlQVideoBtn').click();
      await p.waitForTimeout(200);
    }
    await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(2500);
    await p.locator('#dlQClearFin').click();
    await p.waitForFunction(() => (window.__notes16186 || []).some((s) => /^Cleared/.test(s)), null, { timeout: 12000, polling: 100 }).catch(() => {});
    return p.evaluate(() => {
      const said = (window.__notes16186 || []).filter((s) => /^Cleared/.test(s));
      return said.length ? said[said.length - 1] : '';
    });
  };

  const failed = await runBatch(['https://vimeo.com/111111111', 'https://vimeo.com/222222222'], ['fail', 'fail']);
  console.log('failed only ' + JSON.stringify(failed));
  assert.match(failed, /Cleared 2 failed downloads/, 'two failed rows are called failed: ' + JSON.stringify(failed));
  assert.equal(/finished/.test(failed), false, 'nothing finished, so the note does not say finished: ' + JSON.stringify(failed));

  const mixed = await runBatch(['https://vimeo.com/333333333', 'https://vimeo.com/444444444'], ['done', 'fail']);
  console.log('mixed ' + JSON.stringify(mixed));
  assert.match(mixed, /Cleared 1 finished and 1 failed/, 'one of each is named as one of each: ' + JSON.stringify(mixed));
  console.log('PASS the clear note names what it cleared');
}).catch(error => { console.error(error); process.exitCode = 1; });
