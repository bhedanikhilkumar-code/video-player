// Round 13855 (w19), from w13's finding: with the file answering 404, the row is right - gone, no Save, Download again -
// and the card one line above still read "The download finished." The card and the row have to agree.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const FILE = 'https://files.example/out.mp4';
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url(); const method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-1' }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: 'A lecture', site: 'vimeo.com', duration: 42, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    if (/\/tasks\/vid-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', file: FILE, name: 'out.mp4' }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  // the file the server no longer has
  await p.route(FILE, (route) => route.fulfill({ status: 404, body: 'gone' }));

  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(900);
  await p.locator('#dlQVideoBtn').click();
  await p.waitForTimeout(200);
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(6000);

  const before = await p.evaluate(() => ({
    card: (document.getElementById('dlStatus') || {}).textContent || '',
    row: [...document.querySelectorAll('#dlQ li .st')].map(e => (e.textContent || '').replace(/\s+/g, ' ').trim())
  }));
  console.log('BEFORE ' + JSON.stringify(before));
  // the app checks the Save link itself when the task comes back done, so by now the row knows the file is gone
  assert1(before.row.some(t => /no longer available/i.test(t)), 'the row says the file is gone: ' + JSON.stringify(before.row));

  const after = await p.evaluate(() => ({
    card: (document.getElementById('dlStatus') || {}).textContent || '',
    row: [...document.querySelectorAll('#dlQ li .st')].map(e => (e.textContent || '').replace(/\s+/g, ' ').trim()),
    save: !!document.querySelector('#dlQ [data-qkind="save"]'),
    again: !!document.querySelector('#dlQ [data-qkind="again"]'),
    overflowX: document.documentElement.scrollWidth - innerWidth
  }));
  console.log('AFTER ' + JSON.stringify(after));
  assert1(after.row.some(t => /no longer available/i.test(t)), 'the row says the file is gone: ' + JSON.stringify(after.row));
  assert1(!/finished/i.test(after.card), 'the card does not say the download finished over a file the app knows is gone: ' + JSON.stringify(after.card));
  assert1(/no longer available/i.test(after.card), 'the card says what the row says, in the row\'s own words: ' + JSON.stringify(after.card));
  assert1(!after.save && after.again, 'the row offers Download again and no Save: ' + JSON.stringify({ save: after.save, again: after.again }));
  assert1(after.overflowX === 0, 'nothing overflows at 390: ' + after.overflowX);

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(250);
    const v = await p.evaluate(() => ({ overflowX: document.documentElement.scrollWidth - innerWidth, card: (document.getElementById('dlStatus') || {}).textContent || '' }));
    assert1(v.overflowX === 0 && !/finished/i.test(v.card), 'the card still refuses to claim a finish at ' + w + ': ' + JSON.stringify(v));
  }
  console.log('PASS the card and the row agree that the file is gone, and neither claims a finish');
});
function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
