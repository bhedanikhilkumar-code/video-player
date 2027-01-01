// The queue's mixed batch is the case where the whole thing has to stay honest: three links go in, one of them fails, and a
// person has to be able to tell which one failed, see the other two finish, read a summary that counts both, and retry only
// the one that failed. Measured on the page before this guard existed, all four already held - so this is a regression pin,
// not a repair: it fails if the summary stops counting, if a failure stops the rest of the batch, or if Retry failed starts
// re-running links that already finished.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
  await p.waitForTimeout(300);

  // A server that fails exactly one link: the one whose address contains "/one". Everything else answers with a finished
  // file, which is what the queue needs to mark a row done.
  await p.evaluate(() => {
    window.__vpWakeCfg8728 = { retryBase: 200 };
    window.__log = []; window.__map = {}; window.__n = 0;
    window.fetch = function (u, o) {
      var s = String(u), body = null;
      try { body = o && o.body ? JSON.parse(o.body) : null; } catch (e) {}
      var m = s.match(/\/tasks\/([^/?]+)/);
      if (m) {
        var url = window.__map[m[1]] || '';
        var bad = url.indexOf('/one') >= 0;
        window.__log.push(m[1] + ' ' + url);
        var payload = bad
          ? { status: 'error', error: { code: 'extract_failed' } }
          : { status: 'done', file: 'https://example.com/file.mp4', result: { title: 'ok', duration: 5, formats: [{ id: 'f1', label: '720p', ext: 'mp4', height: 720 }] } };
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(payload); }, text: function () { return Promise.resolve('{}'); } });
      }
      var id = 't' + (++window.__n);
      if (body && body.url) window.__map[id] = String(body.url);
      return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ id: id }); }, text: function () { return Promise.resolve('{}'); } });
    };
  });

  const queue = async (url) => p.evaluate((u) => {
    const inp = document.getElementById('dlUrl');
    inp.value = u; inp.dispatchEvent(new Event('input', { bubbles: true }));
    const b = document.getElementById('dlQAllBtn'); if (b) b.click();
  }, url);
  for (const u of ['https://example.com/one', 'https://example.com/two', 'https://example.com/three']) {
    await queue(u);
    await p.waitForTimeout(250);
  }
  // The batch is settled when each of the three rows has been given a state and the summary counts both sides - that is
  // exactly what this guard reads below. It used to look for "finished"/"failed" in a finished row's class or words, which
  // the app never writes (a finished row is class "st" with no state word), so the predicate never held and the empty
  // catch hid a 40s timeout on a healthy page. This round waits on the state this guard measures, and names it if it
  // never comes.
  const settled = await p.waitForFunction(() => {
    const q = document.getElementById('dlQ');
    const rows = q ? [...q.querySelectorAll('li')] : [];
    const summary = ((document.getElementById('dlStatus') || {}).textContent || '').replace(/\s+/g, ' ').trim();
    return rows.length === 3 && rows.every((r) => !!r.querySelector('.st')) && /^\d+ finished, \d+ failed\.$/.test(summary);
  }, null, { timeout: 40000 }).then(() => true).catch(() => false);
  assert.ok(settled, 'the mixed batch must settle before this guard reads it: three rows each given a state, and a summary that counts both sides');
  await p.waitForTimeout(1500);

  const state = await p.evaluate(() => {
    const q = document.getElementById('dlQ');
    const rows = q ? [...q.querySelectorAll('li')] : [];
    return {
      rows: rows.map((r) => {
        const st = r.querySelector('.st');
        return { cls: st ? st.className : '', text: st ? (st.textContent || '').replace(/\s+/g, ' ').trim() : '' };
      }),
      summary: (document.getElementById('dlStatus').textContent || '').replace(/\s+/g, ' ').trim(),
      retryShown: (() => { const b = document.getElementById('dlQRetry'); return !!(b && !b.hidden); })(),
      log: window.__log.slice(),
    };
  });

  assert.equal(state.rows.length, 3, 'three links went into the queue, got ' + state.rows.length);
  const failed = state.rows.filter((r) => /err/.test(r.cls));
  const finished = state.rows.filter((r) => !/err/.test(r.cls));
  assert.equal(failed.length, 1, 'exactly one row is the failure, got ' + JSON.stringify(state.rows));
  assert.ok(failed[0].text.length > 10, 'the failed row says what went wrong: ' + JSON.stringify(failed[0].text));
  assert.equal(finished.length, 2, 'the other two rows did not fail with it, got ' + JSON.stringify(state.rows));
  assert.equal(state.summary, '2 finished, 1 failed.', 'the summary counts both sides, got ' + JSON.stringify(state.summary));
  assert.ok(state.retryShown, 'the Retry failed chip is offered');

  // Retry has to re-run the one that failed, not the whole batch.
  const before = state.log.length;
  await p.evaluate(() => { const b = document.getElementById('dlQRetry'); if (b && !b.hidden) b.click(); });
  await p.waitForTimeout(3000);
  const after = await p.evaluate((n) => window.__log.slice(n), before);
  assert.ok(after.length >= 1, 'retrying a failed row asks the server again, got ' + JSON.stringify(after));
  assert.ok(after.every((l) => l.indexOf('/one') >= 0), 'retry touches only the link that failed, got ' + JSON.stringify(after));
  console.log('rows=' + JSON.stringify(state.rows.map((r) => r.cls)) + ' summary=' + JSON.stringify(state.summary) + ' retry=' + JSON.stringify(after));
  console.log('PASS a mixed batch says which link failed, finishes the rest, counts both, and retries only the failure');
});
