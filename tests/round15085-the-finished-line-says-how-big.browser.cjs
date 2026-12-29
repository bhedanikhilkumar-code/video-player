// GUARD-BUDGET: 75 s - one boot, two finished answers (one that says how many bytes came, one that does not).
// Round 15085 (downloader): the finished line says how big the file is.
//
// The card said "Done! Your download will start: clip.mp4" and nothing else, so a file that arrived at 4 KB instead of 4 MB looked
// exactly like the one that was asked for. The server now answers how many bytes it produced, and the line carries it. An answer
// that does not say (an older server) gets no size: the card does not invent one.
//
// Mutation: take the size off the line and the first assertion goes red naming the line it saw; print a size when the answer
// carries none and the second goes red the same way.
const assert = require('node:assert/strict');

const NAME = 'clip.wav';
const BYTES = Buffer.concat([Buffer.from('RIFF0000WAVEfmt '), Buffer.alloc(4096, 7)]);

require('./round538-harness.cjs')(async ({ p, errors }) => {
  let answerBytes = null;
  await p.route('**/*', async (route) => {
    const full = route.request().url();
    if (!full.includes('onrender.com')) return route.continue();
    const u = new URL(full).pathname;
    let body = '';
    try { body = route.request().postData() || ''; } catch (e) {}
    if (u === '/tasks/i1') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', result: { title: 'Fixture clip', duration: 30, site: 'example.com', formats: [{ id: 'f1', ext: 'wav', height: 480, kind: 'video+audio' }] } }) });
    }
    if (u === '/tasks/d1') {
      const answer = { status: 'done', name: NAME, file: '/files/' + NAME };
      if (answerBytes !== null) answer.bytes = answerBytes;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer) });
    }
    if (u === '/tasks' && body.indexOf('"info"') >= 0) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i1' }) });
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd1' }) });
    if (u.indexOf('/files/') === 0) {
      return route.fulfill({ status: 200, headers: { 'content-disposition': 'attachment; filename="' + NAME + '"' }, contentType: 'application/octet-stream', body: BYTES });
    }
    return route.fulfill({ status: 404, body: '' });
  });

  const once = async () => {
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (/^vp-dl/.test(k)) localStorage.removeItem(k); } catch (e) {} });
    await p.reload();
    await p.waitForTimeout(1600);
    await p.evaluate(() => {
      const sec = document.getElementById('dl');
      if (sec && sec.classList.contains('sec-collapsed')) window.vpExpandSection('dl');
    });
    await p.locator('#dlUrl').fill('https://fixture.example/clip.wav');
    await p.locator('#dlInfoBtn').click();
    await p.locator('#dlBox').waitFor({ state: 'visible', timeout: 20000 });
    await p.waitForTimeout(300);
    const saved = p.waitForEvent('download', { timeout: 20000 }).catch(() => null);
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    let line = null;
    for (let i = 0; i < 80; i++) {
      await p.waitForTimeout(250);
      line = await p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '').catch(() => null);
      if (line && /^Done! /.test(line)) break;
    }
    await saved;
    return (line || '').trim();
  };

  // The answer says how many bytes came: the finished line says so too.
  answerBytes = 4112;
  const withSize = await once();
  console.log('withSize ' + JSON.stringify(withSize));
  assert.match(withSize, /^Done! Your download will start: clip\.wav \(4\.0 KB\)$/, 'the finished line says how big the file is, it says ' + JSON.stringify(withSize));

  // An answer that does not say gets no size invented for it.
  answerBytes = null;
  const without = await once();
  console.log('without ' + JSON.stringify(without));
  assert.match(without, /^Done! Your download will start: clip\.wav$/, 'a finished answer with no size says none, it says ' + JSON.stringify(without));

  assert.deepEqual(errors, []);
  console.log('PASS the finished line says how big the file is');
}).catch(e => { console.error(e); process.exitCode = 1; });
