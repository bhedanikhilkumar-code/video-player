// GUARD-BUDGET: 300 s - measured 97.4 s alone on 2026-12-25 (29 codes x single path, queue row and Hindi, plus boot); the pool step is
// roughly twice the solo reading, as 13945 set for browser guards.
//
// Round 14118 (downloader): every code the server can send reaches its own sentence on the card, on both paths, in Hindi too.
//
// 14110 proved by reading that the card's ERR table carries a sentence for every code the server names, and a Hindi and Gujarati row
// for each. That is a claim about two tables. It is not a claim that the card shows either of them: the single-download card reads
// ERR[code] and the queue row reads ERR[code] again through T(), two separate places, and a code can reach the screen through one and
// not the other. Round 14066 already showed this lane the shape - six sentences in the finder, four with no row, and the guard that
// read the table stayed green while a Hindi reader got English.
//
// So this drives the card itself, for every code the server can send, twice: once through the single download (#dlError) and once
// through a queue row (.st.err inside #dlQ li), and then a third time in Hindi. It reads the codes out of server/app.py and the
// expected sentence out of the page the app serves, so it follows both tables rather than restating them.
//
// The server is a free box that sleeps, so every response here is a stub pinned to the shape the real server sends; the codes
// themselves are read from server/app.py, which is what that server runs.
const R = __dirname + '/';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server', 'app.py'), 'utf8');
const src = require('./page-source.cjs')(root);

// Every way this server names a code: Bad("code", ...), code = "code", and the error dicts it builds by hand.
const codes = new Set();
for (const m of server.matchAll(/Bad\(\s*['"]([a-z_]+)['"]/g)) codes.add(m[1]);
for (const m of server.matchAll(/\bcode\s*=\s*['"]([a-z_]+)['"]/g)) codes.add(m[1]);
for (const m of server.matchAll(/['"]code['"]\s*:\s*['"]([a-z_]+)['"]/g)) codes.add(m[1]);
assert.ok(codes.size >= 20, 'the server codes were read (' + codes.size + ')');

// The card's table, read from the page the app actually serves.
const start = src.indexOf('var ERR = {');
assert.ok(start > 0, 'the card carries an ERR table');
const table = src.slice(start, src.indexOf('\n  };', start));
const sentences = new Map();
for (const m of table.matchAll(/^\s*([a-z_]+):\s*"((?:[^"\\]|\\.)*)"/gm)) sentences.set(m[1], m[2]);

// The Hindi and Gujarati rows, in either form the dictionary is written in.
function rowFor(sentence) {
  const key = sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = src.match(new RegExp('TR_MSG\\["' + key + '"\\]\\s*=\\s*\\[([^\\]]*)\\]'))
    || src.match(new RegExp('"' + key + '"\\s*:\\s*\\[([^\\]]*)\\]'));
  if (!m) return null;
  const parts = [...m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => x[1]);
  const hindi = parts.find((p) => /[\u0900-\u097F]/.test(p));
  const guj = parts.find((p) => /[\u0A80-\u0AFF]/.test(p));
  return hindi && guj ? { hindi, guj } : null;
}

const GENERIC = 'Something went wrong. Please try again.';
const unescape = (s) => s.replace(/\\"/g, '"').replace(/\\\\/g, '\\');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const API = 'https://vp-downloader.onrender.com';
  const current = { code: 'convert_failed', path: 'single' };
  let seq = 0;
  const INFO = { status: 'done', result: { title: 'A clip the server refuses', site: 'vimeo.com', duration: 60,
    formats: [{ id: 'f720', height: 720, ext: 'mp4', kind: 'video+audio', size: 1048576 }] } };
  await p.route(API + '/**', async (route) => {
    const req = route.request(); const url = req.url();
    if (url.endsWith('/tasks') && req.method() === 'POST') {
      let body = {}; try { body = JSON.parse(req.postData() || '{}'); } catch (e) {}
      if (body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'info-1' }) });
      if (current.path === 'single') {
        return route.fulfill({ status: 400, contentType: 'application/json',
          body: JSON.stringify({ error: { code: current.code, message: 'stubbed for the guard' } }) });
      }
      seq += 1;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vid-' + seq }) });
    }
    if (/\/tasks\/info-1$/.test(url)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(INFO) });
    const m = url.match(/\/tasks\/(vid-\d+)$/);
    if (m) return route.fulfill({ status: 200, contentType: 'application/json',
      body: JSON.stringify({ status: 'error', error: { code: current.code, message: 'stubbed for the guard' } }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await boot();
  await p.waitForTimeout(1200);

  const errText = () => p.evaluate(() => {
    const e = document.getElementById('dlError');
    return e && !e.hidden ? e.textContent.trim() : '';
  });
  // Round 15312 (w4): the reset clears the sentence, and leaves `hidden` where the app put it. Setting hidden = true here was the
// guard breaking the page it measures: the app writes its sentence and unhides the line on the way out of a failed
// request, but it does not unhide a line somebody else hid, so every code after the first read as silence - 20 s of
// waiting per code, 32 codes, three paths, and the guard died at its budget without ever naming the thing it was
// looking for. Measured with the reset fixed: bad_body 640 ms, bad_codec 1,094 ms, bad_format 1,022 ms, each with its
// own sentence. The same lesson as round 8446: an instrument that changes the page it measures will report on its own
// change.
  const clearErr = () => p.evaluate(() => { const e = document.getElementById('dlError'); if (e) e.textContent = ''; });

  // One info lookup, then every code goes through the download button the card offers.
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(() => { const b = document.getElementById('dlVideoBtn'); return !!b && !b.hidden && b.offsetParent !== null; }, null, { timeout: 30000 });
  await p.waitForTimeout(400);

  const singleSaid = new Map();
  const bad = [];
  current.path = 'single';
  for (const code of [...codes].sort()) {
    current.code = code;
    await clearErr();
    await p.locator('#dlVideoBtn').click();
    await p.waitForFunction(() => { const e = document.getElementById('dlError'); return !!e && !e.hidden && e.textContent.trim().length > 0; }, null, { timeout: 20000 })
      .catch(() => {});
    const said = await errText();
    singleSaid.set(code, said);
    const want = unescape(sentences.get(code) || '');
    if (!said) { bad.push(code + ' (single: no sentence at all)'); continue; }
    if (said === GENERIC) { bad.push(code + ' (single: the generic sentence)'); continue; }
    if (want && said !== want) bad.push(code + ' (single: ' + JSON.stringify(said) + ' is not the table sentence ' + JSON.stringify(want) + ')');
  }
  assert.deepEqual(bad, [], 'every code reaches its own sentence on the single download card: ' + bad.join('; '));

  // The queue row is the other place ERR is read, and it reads it through T().
  current.path = 'queue';
  const queueSaid = new Map();
  const qbad = [];
  for (const code of [...codes].sort()) {
    current.code = code;
    // the finished rows of the case before, so the failed row this reads is this code's
    await p.evaluate(() => { const b = document.getElementById('dlQClearFin'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(200);
    await p.locator('#dlUrl').fill('https://vimeo.com/2' + String(10000000 + seq));
    await p.locator('#dlInfoBtn').click();
    await p.waitForTimeout(700);
    await p.locator('#dlQVideoBtn').click();
    await p.waitForTimeout(200);
    await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
    // the newest failed row: the older ones are the codes this loop already drove
    const got = await p.waitForFunction(() => {
      const lis = [...document.querySelectorAll('#dlQ li')];
      const li = lis.reverse().find((x) => x.querySelector('.st.err'));
      return li ? li.querySelector('.st.err').textContent.trim() : null;
    }, null, { timeout: 20000 }).then((h) => h.jsonValue()).catch(() => '');
    queueSaid.set(code, got);
    const want = unescape(sentences.get(code) || '');
    if (!got) { qbad.push(code + ' (queue: no sentence at all)'); continue; }
    if (got === GENERIC) { qbad.push(code + ' (queue: the generic sentence)'); continue; }
    if (want && got !== want) qbad.push(code + ' (queue: ' + JSON.stringify(got) + ' is not the table sentence ' + JSON.stringify(want) + ')');
  }
  assert.deepEqual(qbad, [], 'every code reaches its own sentence on the queue row: ' + qbad.join('; '));

  // Hindi: the same card, the same codes, and the sentence a Hindi reader is owed.
  await p.evaluate(() => { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true })); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 90000 });
  current.path = 'single';
  await p.locator('#dlUrl').fill('https://vimeo.com/111111111');
  await p.locator('#dlInfoBtn').click();
  await p.waitForFunction(() => { const b = document.getElementById('dlVideoBtn'); return !!b && !b.hidden && b.offsetParent !== null; }, null, { timeout: 30000 });
  await p.waitForTimeout(400);
  const hbad = [];
  for (const code of [...codes].sort()) {
    current.code = code;
    await clearErr();
    await p.locator('#dlVideoBtn').click();
    await p.waitForFunction(() => { const e = document.getElementById('dlError'); return !!e && !e.hidden && e.textContent.trim().length > 0; }, null, { timeout: 20000 })
      .catch(() => {});
    const said = await errText();
    const row = rowFor(unescape(sentences.get(code) || ''));
    if (!said) { hbad.push(code + ' (hindi: no sentence at all)'); continue; }
    if (!/[\u0900-\u097F]/.test(said)) { hbad.push(code + ' (hindi: ' + JSON.stringify(said) + ' is not in Devanagari)'); continue; }
    if (row && said !== unescape(row.hindi)) hbad.push(code + ' (hindi: ' + JSON.stringify(said) + ' is not the Hindi row ' + JSON.stringify(unescape(row.hindi)) + ')');
  }
  assert.deepEqual(hbad, [], 'every code answers in Hindi on the card: ' + hbad.join('; '));

  console.log('PASS all ' + codes.size + ' server codes reach their own sentence on the card - single download, queue row and in Hindi');
});
