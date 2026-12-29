// Round 13690 (w19), from a measure pass on the download surface: a finished row offers a Save link that dies when the
// server's 15 minutes are up, and the row never says so. The window was only in the paragraph under the whole queue
// (#dlQHintP), and the row itself only spoke after the deadline, with "Save link may have expired. Open it to see."
// Measured on main: a finished row's text is "Video - <title> Save" with nothing about time.
//
// The guard asks the row, not the page: while a finished row is still savable, that row says what the deadline is and what
// to do about it, in the words the expired path already uses.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  let seq = 0;
  const plan = { 'vid-1': { status: 'done', file: '/files/a.mp4', title: 'A lecture on thermodynamics' } };
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url();
    if (url.endsWith('/tasks') && req.method() === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      seq += 1; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + seq }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: 'A lecture on thermodynamics', site: 'vimeo.com', duration: 42, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    const m = url.match(/\/tasks\/(vid-\d+)$/);
    if (m && plan[m[1]]) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(plan[m[1]]) });
    if (url.includes('/files/')) return route.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.alloc(1024) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(800);
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForTimeout(900);
  await p.locator('#dlQVideoBtn').click();
  await p.waitForTimeout(200);
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(2500);

  const read = () => p.evaluate(() => {
    const li = document.querySelector('#dlQ li');
    if (!li) return { missing: true };
    const save = li.querySelector('[data-qkind="save"]');
    const r = li.getBoundingClientRect();
    return {
      row: (li.textContent || '').replace(/\s+/g, ' ').trim(),
      hasSave: !!save,
      // the row is still savable: the Save control is there and the row does not yet say it has expired
      savable: !!save && !/may have expired|no longer available/i.test(li.textContent || ''),
      w: Math.round(r.width), h: Math.round(r.height)
    };
  });

  const m = await read();
  assert1(!m.missing && m.hasSave, 'a finished row offers a Save control: ' + JSON.stringify(m));
  assert1(m.savable, 'the row is still inside its window when this is asked: ' + JSON.stringify(m));
  assert1(/15 minutes/i.test(m.row), 'the row itself says the file is kept for 15 minutes: ' + JSON.stringify(m.row));
  assert1(/save/i.test(m.row.replace(/save/gi, (s) => s)) && /before|so save|save it/i.test(m.row),
    'the row says what to do about the deadline: ' + JSON.stringify(m.row));
  console.log('PASS the finished row says its own deadline: ' + JSON.stringify(m.row));

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(250);
    const v = await read();
    assert1(v.w > 0 && v.w <= w && v.h > 0, 'the row has a real box at ' + w + ' wide: ' + JSON.stringify({ w: v.w, h: v.h }));
    assert1(/15 minutes/i.test(v.row), 'the deadline is still on the row at ' + w + ' wide: ' + JSON.stringify(v.row));
    console.log('PASS at ' + w + ': the row is ' + v.w + 'x' + v.h + ' and still carries the deadline');
  }
  console.log('a finished row says when its Save link dies, before it dies');
});
function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
