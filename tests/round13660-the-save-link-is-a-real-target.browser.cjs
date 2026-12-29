// Round 13660 (w19), from a measure pass at 320 and 390: the Save link on a finished download row is a bare anchor with no
// class, so it renders 30x15 px - the one control that actually gets the file, at 21% of the area of the 44x48 remove chip
// beside it, and the same 30x15 at both widths. It also has no accessible name beyond the word "Save", while its neighbour
// announces "Remove from queue". Measured on main before this round: 30x15 at 320 and 30x15 at 390.
//
// This guard drives a real finished row and measures the control a person taps, at the two phone widths, in both pointer
// states the harness runs.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const LONG = 'A really long lecture recording title about thermodynamics chapter seventeen part two final version.mp4';
  let seq = 0;
  const plan = { 'vid-1': { status: 'done', file: '/files/a.mp4', title: LONG }, 'vid-2': { status: 'error', error: { code: 'extract_failed' } } };
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url();
    if (url.endsWith('/tasks') && req.method() === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      seq += 1; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + seq }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: LONG, site: 'vimeo.com', duration: 42, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    const m = url.match(/\/tasks\/(vid-\d+)$/);
    if (m && plan[m[1]]) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(plan[m[1]]) });
    if (url.includes('/files/')) return route.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.alloc(1024) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(800);
  for (const link of ['https://vimeo.com/111111111', 'https://vimeo.com/222222222']) {
    await p.locator('#dlUrl').fill(link);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(900);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(200);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(2500);

  const measure = () => p.evaluate(() => {
    const save = document.querySelector('#dlQ [data-qkind="save"]');
    if (!save) return { missing: true, rows: document.querySelectorAll('#dlQ li').length };
    const r = save.getBoundingClientRect();
    const remove = document.querySelector('#dlQ [aria-label="Remove from queue"]');
    const rr = remove ? remove.getBoundingClientRect() : null;
    return {
      text: (save.textContent || '').trim(),
      w: Math.round(r.width), h: Math.round(r.height),
      aria: save.getAttribute('aria-label') || '',
      title: save.getAttribute('title') || '',
      cls: String(save.className || ''),
      remove: rr ? { w: Math.round(rr.width), h: Math.round(rr.height), aria: remove.getAttribute('aria-label') || '' } : null,
      // does a tap at the centre of the control land on it, or on something else
      hit: (() => { const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e === save || save.contains(e); })()
    };
  });

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(300);
    const m = await measure();
    let tap = { ok: true, why: '' };
    try { await p.locator('#dlQ [data-qkind="save"]').first().click({ trial: true, timeout: 5000 }); }
    catch (e) { tap = { ok: false, why: String(e.message || e).split('\n')[0] }; }
    assert1(!m.missing, 'a finished row offers a Save control at ' + w + ': ' + JSON.stringify(m));
    assert1(m.w >= 44 && m.h >= 44, 'the Save control is a real target at ' + w + ' wide, at least 44x44 (measured ' + m.w + 'x' + m.h + ')');
    assert1(tap.ok, 'a tap at the centre of the Save control lands on it at ' + w + ': ' + tap.why);
    assert1(/save/i.test(m.aria), 'the Save control has a name that says what it does, not just "Save": ' + JSON.stringify({ aria: m.aria, title: m.title }));
    console.log('PASS at ' + w + ': the Save control is ' + m.w + 'x' + m.h + ', named "' + m.aria + '", and a tap at its centre lands on it');
  }
  console.log('the Save link on a finished row is a real target at 320 and 390');
});
function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
