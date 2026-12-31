// GUARD-BUDGET: 60 s - one boot, two queued downloads and one single download against a stubbed server.
// Round 13837 (lane 13): a task that names no file is not a download.
//
// Measured on the tip with the task answering done and file "": the card said "The download finished.", the row offered Save
// and its address was https://vp-downloader.onrender.com - the server root, not a file - and the done store kept that row, so
// the next visit offered Save for the same HTML page. The single download had the same hole and handed the browser the root.
//
// A done answer that names no path is the failure the server already reports, so the row takes that path and its existing
// sentence. Nothing new enters the vocabulary.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  let answer = { status: 'done', file: '', name: '' };
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    let body = ''; try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', formats: [{ format_id: 'f1', ext: 'mp4', height: 480 }] } }) });
    if (u === '/tasks/d1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    if (u.indexOf('/files/') === 0) return route.fulfill({ status: 200, headers: { 'Content-Disposition': 'attachment; filename="clip.mp4"' }, body: 'BYTES' });
    return route.fulfill({ status: 404, body: 'no' });
  });
  // the handoff is counted, not performed: a row that names no file must not hand anything over
  await p.evaluate(() => { window.__handoffs = 0; HTMLAnchorElement.prototype.click = function () { window.__handoffs++; }; });
  if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  const fresh = async () => {
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
    await p.reload();
    await p.waitForTimeout(1800);
    await p.evaluate(() => { window.__handoffs = 0; HTMLAnchorElement.prototype.click = function () { window.__handoffs++; }; });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  };
  const queued = async () => {
    await p.locator('#dlQVideoBtn').click();
    await p.waitForFunction(() => /finished|failed/i.test(document.getElementById('dlStatus').textContent), null, { timeout: 20000 });
    await p.waitForTimeout(1500);
    return p.evaluate(() => {
      const q = document.getElementById('dlQ'); const li = q ? q.querySelector('li') : null;
      return { status: document.getElementById('dlStatus').textContent.trim().slice(0, 90),
        row: li ? li.textContent.trim().replace(/\s+/g, ' ').slice(0, 140) : '',
        save: !!(li && li.querySelector('[data-qkind="save"]')),
        store: (localStorage.getItem('vp-dl-done.v1') || '').slice(0, 120), handoffs: window.__handoffs };
    });
  };

  answer = { status: 'done', file: '', name: '' };
  await fresh();
  const empty = await queued();
  answer = { status: 'done', file: '/files/here', name: 'clip.mp4' };
  await fresh();
  const good = await queued();
  answer = { status: 'done', file: 'https://files.example/abs.mp4', name: 'abs.mp4' };
  await fresh();
  const abs = await queued();
  answer = { status: 'done', file: '', name: '' };
  await fresh();
  await p.locator('#dlVideoBtn').click();
  await p.waitForTimeout(3000);
  const single = await p.evaluate(() => ({ status: (document.getElementById('dlStatus').textContent + ' ' + document.getElementById('dlError').textContent).trim().replace(/\s+/g, ' ').slice(0, 120), handoffs: window.__handoffs }));

  console.log('abs ' + JSON.stringify(abs));
  console.log('empty ' + JSON.stringify(empty) + '\ngood ' + JSON.stringify(good) + '\nsingle ' + JSON.stringify(single));
  assert.ok(!/finished/i.test(empty.status), 'a done answer with no file does not say the download finished, saw ' + JSON.stringify(empty.status));
  assert.equal(empty.save, false, 'and it offers no Save, saw ' + JSON.stringify(empty.row));
  assert.ok(!/vp-downloader/.test(empty.store), 'and the done store keeps nothing for it, saw ' + JSON.stringify(empty.store));
  assert.equal(abs.save, true, 'an absolute address the app can carry is still a file, saw ' + JSON.stringify(abs));
  assert.ok(/files\.example/.test(abs.store), 'and the store keeps the absolute address as it came, saw ' + JSON.stringify(abs.store));
  assert.equal(good.save, true, 'a file that is there is still offered, saw ' + JSON.stringify(good.row));
  assert.ok(!/finished/i.test(single.status), 'the single download does not claim a file it was not given, saw ' + JSON.stringify(single.status));
  assert.equal(single.handoffs, 0, 'and it hands the browser nothing, saw ' + JSON.stringify(single));
  assert.ok(/failed|could not|no video|private|block/i.test(single.status), 'and it says the download failed, saw ' + JSON.stringify(single.status));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
