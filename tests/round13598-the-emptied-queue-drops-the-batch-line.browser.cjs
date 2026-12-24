const R = '/home/sandbox/w19land/tests/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  let seq = 0;
  const plan = { 'vid-1': { status: 'done', file: '/files/a.mp4', title: 'One' }, 'vid-2': { status: 'error', error: { code: 'extract_failed' } } };
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url();
    if (url.endsWith('/tasks') && req.method() === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      seq += 1; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + seq }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: 'A clip', site: 'vimeo.com', duration: 42, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    const m = url.match(/\/tasks\/(vid-\d+)$/);
    if (m && plan[m[1]]) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(plan[m[1]]) });
    if (url.includes('/files/')) return route.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.alloc(1024) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot(); await p.waitForTimeout(1200);
  for (const link of ['https://vimeo.com/111111111', 'https://vimeo.com/222222222']) {
    await p.locator('#dlUrl').fill(link); await p.locator('#dlInfoBtn').click(); await p.waitForTimeout(1200);
    await p.locator('#dlQVideoBtn').click(); await p.waitForTimeout(200);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(2200);
  const chips = await p.evaluate(() => [...document.querySelectorAll('#dlQ li')].map(li => ({
    row: (li.querySelector('.l') || {}).textContent || '',
    chips: [...li.querySelectorAll('button, a')].map(b => ({ tag: b.tagName, text: (b.textContent || '').trim().slice(0, 20),
      label: b.getAttribute('aria-label') || '', kind: b.getAttribute('data-qkind') || '', cls: b.className })),
  })));
  console.log('QCHIPS', JSON.stringify(chips));
  // C: the summary after clearing the finished row
  const state = () => p.evaluate(() => [...document.querySelectorAll('#dlQ li')].map(li => ({ t: (li.querySelector('.l') || {}).textContent, err: !!li.querySelector('.st.err'), st: (li.querySelector('.st') || {}).textContent })));
  const before = JSON.stringify(await state());
  await p.evaluate(() => { const c = document.getElementById('dlQClearFin'); if (c && !c.hidden) c.click(); });
  await p.waitForTimeout(600);
  const after = JSON.stringify({ rows: await state(), status: await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent), wrapHidden: await p.evaluate(() => document.getElementById('dlQWrap').hidden) });
  console.log('CLEARFIN', JSON.stringify({ before, after }));
  const st = JSON.parse(after).status;
  if (/\d+ finished|finished, /.test(st)) { const e = new Error('an emptied queue stops describing the batch that just left it: ' + JSON.stringify(st)); e.name='AssertionError'; throw e; }
  console.log('PASS an emptied queue says what it says when it is empty, instead of the batch sentence');
  console.log('QCHIPS-OK');
});
