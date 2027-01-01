// Round 13688 (w17): a finished download row survives a reload with its Save link and its real age.
//
// Measured on the tip at d3f5dbb9: app-2 keeps its download queue in memory - `var Q = []` and no store of the queue
// anywhere - so a finished row, the only row that carries a Save link, is gone on the first reload. The free server
// keeps the file for fifteen minutes, so the file is still there and the row that led to it is not.
//
// Two halves, because the rule has two sides: a row the server finished must be written down (part 2 drives a real
// completion against a stubbed server), and a row written down must come back saying how old it really is (part 1).
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const OLD = 'https://server.invalid/old-file.mp4';
  const FRESH = 'https://server.invalid/fresh-file.mp4';
  const rowsNow = () => p.evaluate(() => {
    const q = document.getElementById('dlQ');
    if (!q) return { err: 'no #dlQ' };
    const rows = [...q.querySelectorAll('li')].map((li) => {
      const b = li.getBoundingClientRect();
      const cs = getComputedStyle(li);
      const link = li.querySelector('a[href]');
      return { painted: cs.display !== 'none' && !li.hidden && b.height > 0,
        text: (li.innerText || li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 140),
        href: link ? link.getAttribute('href') : null };
    });
    const painted = rows.filter((x) => x.painted);
    return { total: rows.length, painted: painted.length, rows: painted };
  });

  // ---- part 1: a finished row that was written down comes back, and says how old it is
  await p.addInitScript(({ OLD, FRESH }) => {
    try {
      // this init script runs on every navigation: the store is seeded once, so the row part 2 writes is the row that is read
      if (localStorage.getItem('vp-seeded-w17') === '1') return;
      localStorage.setItem('vp-seeded-w17', '1');
      const now = Date.now();
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', '{}');
      localStorage.setItem('vp-dl-done.v1', JSON.stringify([
        { file: OLD, name: 'old-file.mp4', title: 'Old download', kind: 'video', url: 'https://example.com/old.mp4', started8878: now - 20 * 60 * 1000, at: now - 20 * 60 * 1000 },
        { file: FRESH, name: 'fresh-file.mp4', title: 'Fresh download', kind: 'video', url: 'https://example.com/fresh.mp4', started8878: now - 60 * 1000, at: now - 60 * 1000 },
        { status: 'running', title: 'Still running', name: 'running.mp4' },
        { status: 'failed', file: 'https://server.invalid/failed.mp4', title: 'Failed one', name: 'failed.mp4' },
      ]));
    } catch (e) {}
  }, { OLD, FRESH });
  await boot();
  await p.waitForTimeout(2500);
  const r = await rowsNow();
  const p1 = [];
  if (r.err) p1.push(r.err);
  else {
    const hasOld = r.rows.some((x) => x.href === OLD), hasFresh = r.rows.some((x) => x.href === FRESH);
    if (r.painted !== 2) p1.push('the queue paints ' + r.painted + ' row(s) after a reload, not the two finished rows in the store');
    if (!hasOld) p1.push('the row for the file finished twenty minutes ago did not come back');
    if (!hasFresh) p1.push('the row for the file finished a minute ago did not come back');
    if (!r.rows.some((x) => x.href === OLD && /may have expired/.test(x.text))) p1.push('the reloaded old row does not say its Save link may have expired - the age label must count from the stored moment, not from load');
    if (r.rows.some((x) => x.href === FRESH && /may have expired/.test(x.text))) p1.push('the reloaded fresh row says its Save link may have expired, which is wrong');
    if (r.rows.some((x) => /Still running|running\.mp4/.test(x.text))) p1.push('an entry that was still running came back as a finished row');
    if (r.rows.some((x) => /Failed one|failed\.mp4/.test(x.text))) p1.push('an entry that had failed came back as a finished row');
  }
  console.log('part 1 (a written row comes back): ' + JSON.stringify(r));

  // ---- part 2: a completion writes the row down (the server is stubbed here; this page has no real downloader)
  const DONE_FILE = API + '/files/abc123.mp4';
  await p.evaluate(() => { try { localStorage.removeItem('vp-dl-done.v1'); } catch (e) {} });
  await p.route('https://vp-downloader.onrender.com/**', async (route) => {
    const isPost = route.request().method() === 'POST';
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify(isPost ? { id: 't1' } : { status: 'done', file: '/files/abc123.mp4', name: 'abc123.mp4', used: 'ok' }) });
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.fill('#dlUrl', 'https://example.com/clip.mp4');
  await p.click('#dlQAllBtn');
  await p.waitForFunction(() => /Save/.test((document.getElementById('dlQ') || {}).textContent || ''), null, { timeout: 25000 }).catch((e) => { throw new Error('round13688-a-finished-download-row-survives-a-reload: the queue never showed a row with Save in it within its timeout - the state this guard reads below is that row, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.waitForTimeout(800);
  const store = await p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-dl-done.v1') || 'null'); } catch (e) { return 'parse-error'; } });
  const p2 = [];
  if (!Array.isArray(store) || !store.length) p2.push('a download the server finished wrote nothing down, so nothing can come back after a reload');
  else {
    const e = store.find((x) => x && x.file === DONE_FILE);
    if (!e) p2.push('the store holds no row for the finished file ' + DONE_FILE + ' - it holds ' + JSON.stringify(store).slice(0, 200));
    else if (!(e.started8878 > Date.now() - 10 * 60 * 1000)) p2.push('the stored row carries no moment the server answered, so its age would start from the next load');
  }
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(2500);
  const after = await rowsNow();
  const back = after.rows ? after.rows.find((x) => x.href === DONE_FILE) : null;
  if (!back) p2.push('after the reload the finished row is not on the page - the store was written and nothing read it back');
  else if (!/Save/.test(back.text)) p2.push('the reloaded row has no Save link: ' + back.text);
  console.log('part 2 (a completion is written down): store=' + JSON.stringify(store).slice(0, 240) + ' afterReload=' + JSON.stringify(after).slice(0, 240));

  const problems = p1.concat(p2);
  if (problems.length) { console.error('FAIL - a finished download row does not survive a reload:\n  ' + problems.join('\n  ')); process.exitCode = 1; return; }
  assert.deepEqual(errors, []);
  console.log('PASS a finished download row is written down when the server answers, comes back after a reload with its Save link, counts its age from the stored moment, and unfinished or failed entries do not come back at all.');
});
