// GUARD-BUDGET: 90 s - one boot, two links queued through the card, the batch started, the running row's Cancel pressed
// while the DELETE cannot reach the server.
// Round 15570 (downloader): a queue row's Cancel that never reached the server says so.
//
// Measured on the tip 2026-12-29 at 390x844: a running queue row carries one control, Cancel. It sends the DELETE the card
// sends since 14017, and its handler is `api(...).catch(function () {})` - the failure is swallowed. With the DELETE refused
// (the dropped request the card's own sentence was written for in 14493), the row went on saying "Downloading... 20%" and kept
// polling a task that was still running: the person tapped Cancel and the screen answered nothing at all. The single card has
// said "The cancel did not reach the server, so the download may still finish." since 14493; the queue - the path that runs
// several downloads and is where a person actually waits - said nothing.
//
// Mutation: drop the `it.cancelFailed15570 = true; qRender();` lines from the row's catch and the row keeps its progress with
// no sentence, which is the state this guard measures.
const assert = require('node:assert/strict');

const SAID = 'The cancel did not reach the server, so the download may still finish.';

require(__dirname + '/round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  let n = 0, deletes = 0;
  await p.route(API + '/**', route => {
    const req = route.request(), url = req.url(), method = req.method();
    if (url.endsWith('/tasks') && method === 'POST') {
      let b = {}; try { b = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (b.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      n += 1;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + n }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'done', result: { title: 'A fixture clip', site: 'vimeo.com', duration: 60,
        formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } }) });
    if (/\/tasks\/vid-\d+$/.test(url) && method === 'DELETE') {
      // the request the card's own sentence was written for: it never reaches the server
      deletes += 1;
      return route.abort('failed');
    }
    if (/\/tasks\/vid-\d+$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'running', progress: 20 }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(1200);

  for (const u of ['https://vimeo.com/222222222', 'https://vimeo.com/333333333']) {
    await p.locator('#dlUrl').fill(u);
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(1200);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(250);
  }
  await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
  await p.waitForFunction(() => {
    const li = [...document.querySelectorAll('#dlQ li')].find(x => /\d+%/.test(x.textContent));
    return !!li;
  }, null, { timeout: 20000 });

  const clicked = await p.evaluate(() => {
    const li = [...document.querySelectorAll('#dlQ li')].find(x => /\d+%/.test(x.textContent));
    if (!li) return 'no running row';
    const b = [...li.querySelectorAll('button')].find(x => x.getAttribute('data-qkind') === 'cancel');
    if (!b) return 'no cancel chip: ' + li.textContent.trim().slice(0, 60);
    b.click();
    return 'clicked';
  });
  console.log('cancel ' + clicked);
  assert.equal(clicked, 'clicked', 'a running queue row offers the Cancel this guard presses: ' + clicked);
  await p.waitForTimeout(1500);
  assert.ok(deletes > 0, 'the row\'s Cancel asks the server to stop the task, even when the answer never comes');

  await p.waitForFunction((said) => {
    const li = [...document.querySelectorAll('#dlQ li')].find(x => /\d+%/.test(x.textContent));
    return !!li && li.textContent.indexOf(said) >= 0;
  }, SAID, { timeout: 8000 }).catch(() => {});

  const rows = await p.evaluate(() => [...document.querySelectorAll('#dlQ li')].map(li => li.textContent.trim()));
  console.log('rows after ' + JSON.stringify(rows));
  assert.equal(rows.some(t => t.indexOf(SAID) >= 0), true,
    'a Cancel that did not reach the server says so on the row it was pressed on: ' + JSON.stringify(rows));
  console.log('PASS the running row says its cancel did not reach the server');
}).catch(error => { console.error(error); process.exitCode = 1; });
