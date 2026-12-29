// GUARD-BUDGET: 60 s - one boot, three downloads through a stubbed server.
// Round 13826 (lane 13): a finished download row checks the file before it offers it.
//
// The task answering "done" is not a file on the disk. The browser is handed the address and the card says "The download
// finished." - measured with the file route answering 404, the card said finished and the row offered Save for a file the
// server did not have. The Save chip already ran a HEAD before it took anything; that check now runs when the row is offered.
//
// Only 404 and 410 mean gone. A 405, a host that will not answer HEAD, or a dropped connection is unknown, and unknown leaves
// the row as it was - a fix that hides a working file is worse than the lie it replaces.
const assert = require('node:assert/strict');
const FILES = { '/files/gone': 404, '/files/nohead': 405, '/files/here': 200 };

require('./round538-harness.cjs')(async ({ p, errors }) => {
  let file = '/files/gone';
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    let body = ''; try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', formats: [{ format_id: 'f1', ext: 'mp4', height: 480 }] } }) });
    if (u === '/tasks/d1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: file, name: 'clip.mp4' }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    if (FILES[u] !== undefined) return route.fulfill({ status: FILES[u], headers: { 'Content-Disposition': 'attachment; filename="clip.mp4"' }, body: FILES[u] === 200 ? 'BYTES' : 'no' });
    return route.fulfill({ status: 404, body: 'no' });
  });
  // the handoff itself is not what this guard measures: the row's offer is.
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();

  const run = async (which) => {
    file = which;
    // a row that finished is kept for the next visit, so each case starts from a page with no rows at all
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
    await p.reload();
    await p.waitForTimeout(1800);
    await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.evaluate(() => {
      const i = document.getElementById('dlUrl'); i.value = 'https://fixture.example/clip.mp4'; i.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.locator('#dlQVideoBtn').click();
    await p.waitForFunction(() => /finished|failed/i.test(document.getElementById('dlStatus').textContent), null, { timeout: 20000 });
    await p.waitForTimeout(1200);
    return p.evaluate(() => {
      const q = document.getElementById('dlQ');
      const li = q ? q.querySelector('li') : null;
      return { text: li ? li.textContent.trim().replace(/\s+/g, ' ').slice(0, 160) : '', save: !!(li && li.querySelector('[data-qkind="save"]')) };
    });
  };

  // a row that finished earlier comes back on the next visit; it must take the same answer
  const restored = await (async () => {
    await p.evaluate(() => {
      for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k);
      localStorage.setItem('vp-dl-done.v1', JSON.stringify([{ file: 'https://vp-downloader.onrender.com/files/gone', name: 'clip.mp4', title: 'Old clip', kind: 'video', url: 'https://fixture.example/old.mp4', started8878: Date.now() - 60000, saveOk8878: 0, at: Date.now() - 60000 }]));
    });
    await p.reload();
    await p.waitForTimeout(2600);
    return p.evaluate(() => {
      const q = document.getElementById('dlQ');
      const li = q ? q.querySelector('li') : null;
      return { text: li ? li.textContent.trim().replace(/\s+/g, ' ').slice(0, 160) : '', save: !!(li && li.querySelector('[data-qkind="save"]')) };
    });
  })();

  const gone = await run('/files/gone');
  const nohead = await run('/files/nohead');
  const here = await run('/files/here');
  console.log('restored ' + JSON.stringify(restored));
  console.log('rows: gone ' + JSON.stringify(gone) + ', nohead ' + JSON.stringify(nohead) + ', here ' + JSON.stringify(here));
  // the words are w19's surface: this asserts the state, not the sentence - no Save offered, and nothing claiming the file is
  // still there or that the download finished.
  assert.ok(!/keeps each file|finished/i.test(gone.text), 'a file the server no longer has stops claiming it is there, saw ' + JSON.stringify(gone.text));
  assert.equal(gone.save, false, 'and it does not offer Save, saw ' + JSON.stringify(gone.text));
  assert.equal(nohead.save, true, 'a HEAD that is refused is unknown, not gone, so Save stays, saw ' + JSON.stringify(nohead.text));
  assert.equal(here.save, true, 'a file that is there is offered, saw ' + JSON.stringify(here.text));
  assert.ok(!/keeps each file|finished/i.test(restored.text), 'a row restored from an earlier visit takes the same answer, saw ' + JSON.stringify(restored.text));
  assert.equal(restored.save, false, 'and it does not offer Save either, saw ' + JSON.stringify(restored.text));
  assert.deepEqual(errors, []);
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
