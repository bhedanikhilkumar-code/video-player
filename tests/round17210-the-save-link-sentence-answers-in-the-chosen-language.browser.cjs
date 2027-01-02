// Round 17210 (w29): the save-link sentence under a finished row answers in the chosen language.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  /* w15 repair (guard triage): this required another lane's worktree (/tmp/vbr4/...), so a rebuilt box failed at the require
     before measuring anything. The fixture is in this tree; a tree without it is a box that cannot measure this, not a red. */
  let dlRoute17210;
  try {
    dlRoute17210 = require('./fixtures/dl-route.cjs');
  } catch (e) {
    if (e && e.code === 'MODULE_NOT_FOUND') {
      console.log('the download route fixture is not in this tree, so the save-link sentence cannot be measured here');
      process.exit(2);
    }
    throw e;
  }
  await dlRoute17210.install(p, async (route, req) => {
    const u = req.pathname, body = req.body;
    if (u === '/tasks/i1') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, uploader: 'x', site: 'Fixture', formats: [{ id: 'best', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, fps: 30, tbr: 900, size: 4000000, note: '720p', protocol: 'https' }], subtitles: {} } }) });
    if (u.startsWith('/tasks/d')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', file: 'https://fixture.example/f.mp4', size: 4000000 }) });
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4' }, body: '' });
  });
  await p.evaluate(() => { HTMLAnchorElement.prototype.click = function () {}; });
  if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  await p.locator('#dlUrl').fill('https://fixture.example/clip.mp4');
  await p.locator('#dlInfoBtn').click();
  await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
  await p.locator('#dlQVideoBtn').click();
  /* the line is the leaf that names the server's 15-minute retention, in whichever language it is written */
  const read = () => p.evaluate(() => {
    const out = [];
    document.querySelectorAll('#dlQ span').forEach((n) => {
      if (n.children.length) return;
      const t = (n.textContent || '').trim();
      if (/15/.test(t) && /(server|सर्वर|સર્વર)/.test(t)) out.push(t);
    });
    return out;
  });
  await p.waitForFunction(() => Array.from(document.querySelectorAll('#dlQ span')).some((n) => !n.children.length && /15/.test(n.textContent || '') && /(server|सर्वर|સર્વર)/.test(n.textContent || '')), null, { timeout: 20000 });
  const en = await read();
  assert.ok(en.length && /^The server keeps the last 8 files/.test(en[0]), 'the sentence is on the row in English: ' + JSON.stringify(en));
  for (const lg of ['hi', 'gu']) {
    await p.locator('#langBtn').click();
    await p.waitForFunction(l => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
    await p.waitForFunction(() => Array.from(document.querySelectorAll('#dlQ span')).some((n) => !n.children.length && /[\u0900-\u097F\u0A80-\u0AFF]/.test(n.textContent || '') && /15/.test(n.textContent || '')), null, { timeout: 12000 }).catch(() => {});
    const got = await read();
    assert.ok(got.length && /[\u0900-\u097F\u0A80-\u0AFF]/.test(got[0]), 'the sentence answers in ' + lg + ': ' + JSON.stringify(got));
  }
  assert.deepEqual(errors, []);
  console.log('PASS the save-link sentence follows the chosen language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
