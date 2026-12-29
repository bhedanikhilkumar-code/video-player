// GUARD-BUDGET: 110 s - two boots: a dead connection, then a server that answers slowly.
// Round NNNNN (downloader): a dead connection is named at once; a slow server still says it is waking.
const assert = require('node:assert/strict');

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const INFO = { status: 'done', result: { title: 'A clip', site: 'vimeo.com', duration: 60, formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } };

  // 1. a dead connection: every request to the server is dropped before it reaches anything
  await p.route(API + '/**', route => route.abort('failed'));
  await boot();
  await p.waitForTimeout(900);
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  const dead = [];
  for (let i = 0; i < 8; i++) {
    await p.waitForTimeout(1000);
    const s = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
    if (s && dead[dead.length - 1] !== s) dead.push(s);
  }
  console.log('dead connection lines ' + JSON.stringify(dead));
  assert.match(dead.join(' | '), /Could not reach the server/, 'a dead connection is named: ' + JSON.stringify(dead));
  const wakingAfter = dead.slice(dead.findIndex(l => /Could not reach the server/.test(l))).some(l => /Waking up the free server/.test(l));
  assert.equal(wakingAfter, false, 'the waking promise does not come back after the connection is named: ' + JSON.stringify(dead));

  // 2. a slow server: the answer takes 40 seconds, so nothing has failed and the waking line is the true one
  await p.unroute(API + '/**');
  let first = true;
  await p.route(API + '/**', async route => {
    const url = route.request().url(), method = route.request().method();
    if (url.endsWith('/tasks') && method === 'POST') {
      if (first) { first = false; await new Promise(r => setTimeout(r, 40000)); }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.locator('#dlUrl').fill('https://vimeo.com/222222222');
  await p.locator('#dlInfoBtn').click();
  const slow = [];
  for (let i = 0; i < 10; i++) {
    await p.waitForTimeout(1000);
    const s = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
    if (s && slow[slow.length - 1] !== s) slow.push(s);
  }
  console.log('slow server lines ' + JSON.stringify(slow));
  assert.match(slow.join(' | '), /Waking up the free server/, 'a slow server still says it is waking: ' + JSON.stringify(slow));
  assert.equal(/Could not reach the server/.test(slow.join(' ')), false, 'a slow server is not called unreachable: ' + JSON.stringify(slow));
  console.log('PASS a dead connection is named at once and a slow server still says it is waking');
}).catch(error => { console.error(error); process.exitCode = 1; });
