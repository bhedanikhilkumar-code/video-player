// Round 13574 (w19), from main: a failed queue row's sentence took the row's width and left the title a 71 px column at 390
// and 58 px at 320, so an ordinary title broke into a ladder of one or two words a line. Measured before the fix: the title
// span was 71 px wide and 84 px tall (four lines) at 390, 58 px and 105 px at 320.
//
// The failed row now puts its title on a line of its own, full width, with the sentence and the chips below it. A finished
// row is untouched: its title still sits beside its chips.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  let seq = 0;
  const plan = { 'vid-1': { status: 'done', file: '/files/a.mp4', title: 'One' },
                 'vid-2': { status: 'error', error: { code: 'extract_failed' } } };
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url();
    if (url.endsWith('/tasks') && req.method() === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      seq += 1;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + seq }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: 'A longish clip title for the row', site: 'vimeo.com', duration: 3725,
        formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    const m = url.match(/\/tasks\/(vid-\d+)$/);
    if (m && plan[m[1]]) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(plan[m[1]]) });
    if (url.includes('/files/')) return route.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.alloc(2048) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(1200);
  for (const link of ['https://vimeo.com/111111111', 'https://vimeo.com/222222222']) {
    await p.locator('#dlUrl').fill(link);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1200);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(2500);

  const measure = () => p.evaluate(() => {
    const lis = [...document.querySelectorAll('#dlQ li')];
    const failed = lis.find((li) => li.querySelector('.st.err'));
    const done = lis.find((li) => !li.querySelector('.st.err'));
    const box = (el) => { const r = el.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
    const lineOf = (el) => { const cs = getComputedStyle(el); return parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; };
    const out = { row: null, title: null, lines: null, titleShare: null, doneTitle: null, doneShare: null, over: null };
    if (failed) {
      const t = failed.querySelector('.l');
      out.row = box(failed); out.title = box(t); out.lines = Math.round(out.title.h / lineOf(t));
      out.titleShare = Math.round((out.title.w / out.row.w) * 100);
      out.over = failed.scrollWidth > failed.clientWidth + 1;
    }
    if (done) {
      const t = done.querySelector('.l');
      out.doneTitle = box(t); out.doneShare = Math.round((out.doneTitle.w / box(done).w) * 100);
    }
    return out;
  });

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 900 });
    await p.waitForTimeout(400);
    const m = await measure();
    if (!m.row) { const e = new Error('no failed row on screen at ' + w); e.name = 'AssertionError'; throw e; }
    if (!(m.lines <= 1)) {
      const e = new Error('the failed row keeps its title on one line at ' + w + ' px: ' + JSON.stringify(m)); e.name = 'AssertionError'; throw e;
    }
    if (!(m.titleShare >= 90)) {
      const e = new Error('and the title gets the row\'s width at ' + w + ' px, not a column beside the sentence: ' + JSON.stringify(m)); e.name = 'AssertionError'; throw e;
    }
    if (m.over) { const e = new Error('the row does not overflow at ' + w + ' px: ' + JSON.stringify(m)); e.name = 'AssertionError'; throw e; }
    if (!(m.doneShare < 90)) {
      const e = new Error('a finished row still puts its title beside its chips at ' + w + ' px: ' + JSON.stringify(m)); e.name = 'AssertionError'; throw e;
    }
    console.log('PASS at ' + w + ' px the failed row keeps its title on one line, full width, and the finished row is unchanged');
  }
  console.log('a failed queue row keeps its title readable at both widths');
});
