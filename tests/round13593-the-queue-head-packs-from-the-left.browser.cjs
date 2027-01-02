// Round 13593 (w19), from main: the queue head is a space-between flex row, so as its chips wrapped they alternated left and
// right - five lines at 390 and at 320, "Retry failed" alone on the right, "Clear finished" alone on the left, and 200 px of
// controls before the first download. Measured before the fix at both widths: chip x positions 227, 0, 244, 0, 265, 0.
//
// The heading takes a line of its own and the chips pack from the left, in the order they are read.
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
      body: JSON.stringify({ status: 'done', result: { title: 'A clip', site: 'vimeo.com', duration: 42,
        formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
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

  const read = () => p.evaluate(() => {
    const h = document.querySelector('#dlQWrap .lib-head');
    const r = h.getBoundingClientRect();
    const h3 = h.querySelector('h3');
    const hr = h3.getBoundingClientRect();
    const chips = [...h.children].filter(c => c !== h3 && !c.hidden).map(c => {
      const b = c.getBoundingClientRect();
      return { t: (c.textContent || '').trim().slice(0, 18), x: Math.round(b.x - r.x), y: Math.round(b.y - r.y), w: Math.round(b.width) };
    });
    const lines = {};
    chips.forEach(c => { (lines[c.y] = lines[c.y] || []).push(c); });
    const lineStarts = Object.keys(lines).sort((a, b) => a - b).map(y => ({ y: Number(y), first: Math.min(...lines[y].map(c => c.x)), n: lines[y].length }));
    return { h: Math.round(r.height), w: Math.round(r.width), heading: { x: Math.round(hr.x - r.x), w: Math.round(hr.width) },
      chips: chips.length, lineStarts };
  });

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(400);
    const m = await read();
    const loose = m.lineStarts.filter(l => l.first > 8);
    if (loose.length) {
      const e = new Error('every line of queue controls starts at the head\'s left edge at ' + w + ' px, with none zig-zagging to the right: ' + JSON.stringify(m));
      e.name = 'AssertionError'; throw e;
    }
    if (!(m.heading.w >= Math.round(m.w * 0.9))) {
      const e = new Error('the heading has a line of its own at ' + w + ' px: ' + JSON.stringify(m)); e.name = 'AssertionError'; throw e;
    }
    if (!(m.h <= 180)) {
      const e = new Error('and the controls take less room than the zig-zag did at ' + w + ' px: ' + JSON.stringify(m)); e.name = 'AssertionError'; throw e;
    }
    console.log('PASS at ' + w + ' px the queue controls pack from the left under their heading, ' + m.lineStarts.length + ' lines, ' + m.h + ' px tall');
  }
  console.log('the queue head reads in order instead of zig-zagging across the card');
});
