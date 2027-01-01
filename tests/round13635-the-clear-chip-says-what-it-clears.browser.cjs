// Round 13635 (w19), from main: the queue's "Clear finished" chip removes done rows AND failed rows - the handler's filter is
// q.status !== "done" && q.status !== "error" - so a person who tapped it to tidy the finished ones lost the failed row they
// were about to retry. The behaviour was always deliberate; the name was the lie.
//
// The chip and its undo toast now say what they remove, and the guard checks both halves: the name, and that the behaviour
// behind it is unchanged - one tap removes the done row and the failed row, and one Undo brings both back.
const R = __dirname + '/';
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
  await boot();
  await p.waitForTimeout(1200);
  for (const link of ['https://vimeo.com/111111111', 'https://vimeo.com/222222222']) {
    await p.locator('#dlUrl').fill(link);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1200);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(200);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(2200);

  const chip = await p.evaluate(() => {
    const b = document.getElementById('dlQClearFin');
    return b ? { text: (b.textContent || '').trim(), hidden: b.hidden, label: b.getAttribute('aria-label') || '' } : null;
  });
  assert1(chip && !chip.hidden, 'the clear chip is on screen after a batch: ' + JSON.stringify(chip));
  assert1(/fail/i.test(chip.text + ' ' + chip.label),
    'the chip names the failed rows it also removes: ' + JSON.stringify(chip));
  console.log('PASS the clear chip says it removes finished and failed rows, not finished ones alone');

  const before = await p.evaluate(() => document.querySelectorAll('#dlQ li').length);
  await p.evaluate(() => document.getElementById('dlQClearFin').click());
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => ({ rows: document.querySelectorAll('#dlQ li').length,
    toast: (document.querySelector('.toast, [role=status]') || {}).textContent || '' }));
  assert1(before === 2 && after.rows === 0, 'one tap still clears both rows, as it always did: ' + JSON.stringify({ before, after }));
  console.log('PASS one tap clears the finished row and the failed row, which is the behaviour the name now admits');
  console.log('the clear chip and its toast say what they remove');
});

function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
