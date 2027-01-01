// GUARD-BUDGET: 90 s - one boot, two pastes: two links with a junk token, then two links alone.
// Round NNNNN (downloader): a pasted item that is not a link is named, not silently dropped.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  await p.route(API + '/**', route => {
    const url = route.request().url(), method = route.request().method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    }
    if (/\/tasks\/i1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'A clip', site: 'vimeo.com', duration: 60, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(900);
  const paste = async (text) => {
    await p.evaluate(() => { try { localStorage.removeItem('vp-dl-queue.v1'); } catch (e) {} });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1200);
    await p.locator('#dlUrl').fill(text);
    await p.locator('#dlQAllBtn').click();
    const notes = [];
    for (let i = 0; i < 20; i++) {
      await p.waitForTimeout(300);
      const t = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
      if (t && notes[notes.length - 1] !== t) notes.push(t);
    }
    return { notes: notes.join(' | '), rows: await p.evaluate(() => document.querySelectorAll('#dlQ li').length) };
  };

  const mixed = await paste('https://vimeo.com/111111111 notalink https://vimeo.com/222222222');
  console.log('mixed ' + JSON.stringify(mixed));
  assert.equal(mixed.rows, 2, 'the two real links are queued: ' + mixed.rows);
  assert.match(mixed.notes, /not a link/, 'the item that is not a link is named: ' + JSON.stringify(mixed.notes));

  const clean = await paste('https://vimeo.com/333333333 https://vimeo.com/444444444');
  console.log('clean ' + JSON.stringify(clean));
  assert.equal(clean.rows, 2, 'both links are queued: ' + clean.rows);
  assert.equal(/not a link/.test(clean.notes), false, 'nothing is called a non-link when every item is a link: ' + JSON.stringify(clean.notes));
  console.log('PASS a pasted item that is not a link is named');
}).catch(error => { console.error(error); process.exitCode = 1; });
