// Round 9145: the downloader's result sentence lives inside the downloader card. A person who collapses the card while
// a batch runs was told nothing when it finished: measured with two downloads completing behind a collapsed card, the
// status line read "2 downloads finished." with the card still shut, the line out of the accessibility tree and off
// screen, no toast, and no other region on the page saying anything. The change happened and nobody was told - the
// only way to find out was to open the card and notice.
//
// The fix says it where a person can hear it when the card is shut, using the same sentence the line holds, and stays
// quiet when the card is open so the same result is not announced twice.
const assert = require('node:assert/strict');
const API = 'https://vp-downloader.onrender.com';
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let starts = 0;
  const polls = new Map();
  await p.route(API + '/**', route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (path.startsWith('/files/')) return route.fulfill({status:200,headers:{'content-type':'video/mp4','content-disposition':'attachment; filename="a.mp4"'},body:'fixture'});
    if (path === '/tasks') return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:String(++starts)})});
    // The batch has to still be running when the card is shut, so the first poll of each task reports progress and
    // only the second finishes it - a fake server that answers "done" at once finishes before the person can collapse.
    const n = (polls.get(path) || 0) + 1; polls.set(path, n);
    const body = n < 2 ? { status: 'running', progress: 50 } : { status: 'done', file: '/files/a.mp4', name: 'a.mp4' };
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
  });
  await boot();
  await p.evaluate(() => { const n = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) return; return n.call(this); }; });
  const openDl = async () => { if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click(); };
  const shutDl = async () => { if (!(await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed')))) await p.locator('#dl .sec-toggle').click(); };
  const state = () => p.evaluate(() => {
    const inTree = el => !!el && !!(el.offsetWidth || el.offsetHeight) && !el.hasAttribute('hidden') && !el.closest('.sec-collapsed');
    const st = document.getElementById('dlStatus'), t = document.getElementById('vpToast');
    return { collapsed: document.getElementById('dl').classList.contains('sec-collapsed'),
      status: st ? (st.textContent || '').trim() : null, statusInTree: inTree(st),
      toast: t ? (t.textContent || '').trim() : null, toastInTree: inTree(t) };
  });
  const runBatch = async () => {
    await openDl();
    await p.locator('#dlUrl').fill('https://fixture.example/one.mp4 https://fixture.example/two.mp4');
    await p.locator('#dlQAllBtn').click();
    await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b) b.click(); });
    await p.waitForTimeout(400);
  };
  const waitDrained = async () => {
    await p.waitForFunction(() => { const s = document.getElementById('dlStatus'); return s && /finished|failed/i.test(s.textContent || ''); }, null, { timeout: 30000, polling: 200 });
    await p.waitForTimeout(700);
  };

  // 1. The card is shut while the batch runs: the result has to reach a region a person can hear.
  await runBatch();
  await shutDl();
  await waitDrained();
  const shut = await state();
  assert.equal(shut.collapsed, true, 'the card is still the way the person left it: ' + JSON.stringify(shut));
  assert.equal(shut.statusInTree, false, 'and its own line is out of reach, which is the premise of this round: ' + JSON.stringify(shut));
  assert.ok(shut.toast && shut.toast.length > 0, 'so the result is said somewhere a person can hear it: ' + JSON.stringify(shut) + ' dbg=' + JSON.stringify(await p.evaluate(() => window.__dbg9145)));
  assert.equal(shut.toastInTree, true, 'in a region that is on screen and in the accessibility tree: ' + JSON.stringify(shut));
  assert.match(shut.toast, /finished/i, 'and it is the result, not a different note: ' + shut.toast);

  // 2. The card is open: the line carries it and nothing is said twice.
  await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
  await p.evaluate(() => { document.querySelectorAll('#dlQ .dl-q-item button[aria-label]').forEach(b => b.click()); });
  await runBatch();
  await openDl();
  await waitDrained();
  const open = await state();
  assert.equal(open.collapsed, false, 'the card is open: ' + JSON.stringify(open));
  assert.equal(open.statusInTree, true, 'its line is on screen and in the tree: ' + JSON.stringify(open));
  assert.equal(open.toast, '', 'and the same result is not announced a second time through the note: ' + JSON.stringify(open));
  console.log('PASS a finished batch says so when its card is shut: ' + JSON.stringify({ shut: shut.toast, openStatus: open.status, openToast: open.toast }));
}).catch(error => { console.error(error); process.exitCode = 1; });
