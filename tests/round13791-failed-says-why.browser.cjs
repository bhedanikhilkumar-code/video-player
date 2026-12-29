// Round 13791 (w19), from measuring a batch that failed four different ways: every failure the app recognises is named -
// "The free server restarted and no longer has this task...", "Could not get a video from this link...", "That video is too
// large for the free server..." - and a failure it does not recognise is the bare word "Failed". Measured on main with
// {status:'error', error:{code:'server_error'}}: the row said exactly "Failed", next to three rows that each said what
// happened.
//
// The guard drives an unknown code and requires a sentence a person can act on, and drives the known ones in the same batch
// so a fallback cannot swallow them.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  let seq = 0;
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url(); const method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      seq += 1; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + seq }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: 'A lecture', site: 'vimeo.com', duration: 42, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    const m = url.match(/\/tasks\/(vid-\d+)$/);
    if (m) {
      const id = m[1];
      if (id === 'vid-1') return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'not found' }) });
      if (id === 'vid-2') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'extract_failed' } }) });
      if (id === 'vid-3') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'too_large', message: 'file too large' } }) });
      if (id === 'vid-4') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', error: { code: 'server_error' } }) });
      if (id === 'vid-5') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error' }) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });

  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  for (const link of ['https://vimeo.com/111111111', 'https://vimeo.com/222222222', 'https://vimeo.com/333333333', 'https://vimeo.com/444444444', 'https://vimeo.com/555555555']) {
    await p.locator('#dlUrl').fill(link);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(900);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(200);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(12000);

  const rows = await p.evaluate(() => [...document.querySelectorAll('#dlQ li')].map((li, i) => {
    const st = li.querySelector('.st');
    return { i, err: st ? (st.textContent || '').replace(/\s+/g, ' ').trim() : '', cls: String(li.className || '') };
  }));

  assert1(rows.length === 5, 'all five rows are in the queue: ' + JSON.stringify(rows));
  // the three the app knows keep their own sentences
  assert1(/no longer has this task/i.test(rows[0].err), 'a 404 still says the server no longer has the task: ' + JSON.stringify(rows[0]));
  assert1(/private|block/i.test(rows[1].err), 'an extract failure still names the link as the problem: ' + JSON.stringify(rows[1]));
  assert1(/too large/i.test(rows[2].err), 'a too-large video still says so: ' + JSON.stringify(rows[2]));
  // the two it does not know must say something true rather than the bare word
  // an error code the app does not know: it must say the download failed and that the server gave no reason
  assert1(!/^failed\.?$/i.test(rows[3].err), 'a failure the app does not recognise is not the bare word "Failed": ' + JSON.stringify(rows[3]));
  assert1(rows[3].err.length >= 25, 'and it is a sentence a person can act on: ' + JSON.stringify(rows[3]));
  assert1(/failed/i.test(rows[3].err) && /did not say|no reason/i.test(rows[3].err),
    'and it says the download failed and that the server did not say why: ' + JSON.stringify(rows[3]));
  // a task that comes back as an error with no error object at all: still not the bare word
  assert1(!/^failed\.?$/i.test(rows[4].err) && rows[4].err.length >= 25,
    'an error with no reason at all is still a sentence rather than the bare word: ' + JSON.stringify(rows[4]));
  console.log('PASS the known failures keep their own sentences and the unknown ones say what is true: ' + JSON.stringify(rows.map(r => r.err.slice(0, 60))));

  for (const w of [390, 320]) {
    await p.setViewportSize({ width: w, height: 844 });
    await p.waitForTimeout(250);
    const v = await p.evaluate(() => ({
      rows: document.querySelectorAll('#dlQ li').length,
      overflowX: document.documentElement.scrollWidth - innerWidth,
      unknown: [...document.querySelectorAll('#dlQ li .st')].map(e => (e.textContent || '').trim()).filter(t => /failed/i.test(t) && t.length < 10).length
    }));
    assert1(v.overflowX === 0 && v.unknown === 0, 'no bare "Failed" and no overflow at ' + w + ': ' + JSON.stringify(v));
    console.log('PASS at ' + w + ': ' + JSON.stringify(v));
  }
  console.log('a failed download the app cannot explain still tells the person something true');
});
function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
