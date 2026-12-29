// Run with: node tests/round-pending-the-empty-shelf-says-what-it-is.browser.cjs
//
// Worker 14, round 12926. Measured before this round with the probe kept outside the tree, /downloads/probe-shelf-empty.cjs, with
// nothing saved: the offline shelf is a 654px card at 1000px and 955px at 390px, and it is made of the intro, the pick button, the
// sentence "No offline files yet. Choose files you own from this device." at 14px, then three panels that exist only to act on files
// - Offline file bundle with its export disabled, Offline session builder (216px on desktop, 400px on the phone) and Saved offline
// sessions (0/20) - and only then the rows region, at zero height, with the warning under it. The sentence that explains the empty
// shelf sat 388px (desktop) and 618px (phone) above the place a saved file would appear, and the card advertised three features the
// person could not use. With one file the same card is 921px and 1314px and every panel is earning its space.
//
// The repair keeps every word: the same sentence, from the same TR_MSG key, renders inside the rows region where the files would be,
// and the three file-dependent panels are not shown until there is a file. This test holds the empty state, the full state, the round
// trip between them, and the sentence in the app's own Hindi.
const { chromium } = require('playwright');
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.webp': 'image/webp', '.css': 'text/css' };
const SENTENCE = "No offline files yet. Choose files you own from this device.";
const PANELS = ['offlineBundle437', 'offlineSession435', 'offlineSaved435'];

function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  try {
    const b = fs.readFileSync(path.join(root, p));
    res.setHeader('content-type', TYPES[path.extname(p)] || 'application/octet-stream');
    res.setHeader('cache-control', 'no-cache');
    res.end(b);
  } catch (e) { res.statusCode = 404; res.end(); }
}

const read = () => {
  const card = document.getElementById('offlineShelf432');
  const rows = document.getElementById('offlineRows432');
  const count = document.getElementById('offlineCount432');
  const pick = document.getElementById('offlinePick432');
  const warn = card.querySelector('.offline-warning432');
  const empty = rows ? rows.querySelector('.offline-empty12528') : null;
  const er = empty ? empty.getBoundingClientRect() : null;
  return {
    cardH: Math.round(card.getBoundingClientRect().height),
    panels: ['offlineBundle437', 'offlineSession435', 'offlineSaved435'].map(id => { const el = document.getElementById(id); return { id: id, hidden: el ? el.hidden : null, h: el && !el.hidden ? Math.round(el.getBoundingClientRect().height) : 0 }; }),
    rowsKids: rows ? rows.children.length : null,
    rowsH: rows ? Math.round(rows.getBoundingClientRect().height) : null,
    empty: empty ? { text: (empty.textContent || '').trim(), h: Math.round(er.height), y: Math.round(er.y), role: empty.getAttribute('role') } : null,
    countHidden: count ? count.hidden : null,
    countText: count ? (count.textContent || '').trim() : null,
    pickBottom: pick ? Math.round(pick.getBoundingClientRect().bottom) : null,
    warnY: warn ? Math.round(warn.getBoundingClientRect().y) : null,
    statusH: (function () { const st = document.getElementById('offlineStatus432'); return st && !st.hidden ? Math.round(st.getBoundingClientRect().height) : 0; })(),
    statusText: (function () { const st = document.getElementById('offlineStatus432'); return st ? (st.textContent || '').trim() : null; })(),
  };
};

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-empty-shelf-'));
  const key = path.join(tmp, 'k.pem'), cert = path.join(tmp, 'c.pem');
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', cert, '-days', '2',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost'], { stdio: 'ignore' });
  const server = https.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const origin = 'https://localhost:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--ignore-certificate-errors', '--allow-insecure-localhost'],
  });

  const boot = async (opts) => {
    const context = await browser.newContext(Object.assign({ ignoreHTTPSErrors: true, viewport: { width: 1000, height: 700 } }, opts || {}));
    await context.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-offline-told.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await page.evaluate(() => { const s = document.getElementById('offlineShelf432'); if (s) { s.open = true; s.scrollIntoView(); } });
    await page.waitForTimeout(500);
    return { context, page, errors };
  };

  const addFile = (page) => page.evaluate(async () => {
    const bytes = new Uint8Array(1024);
    for (let i = 0; i < bytes.length; i++) bytes[i] = i & 255;
    const file = new File([bytes], 'sample-clip.webm', { type: 'video/webm', lastModified: Date.now() });
    const dt = new DataTransfer();
    dt.items.add(file);
    const input = document.getElementById('offlineFiles432');
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });

  try {
    const shots = [];
    for (const vp of [{ name: 'desktop', width: 1000, height: 700 }, { name: 'phone', width: 390, height: 844 }]) {
      const b = await boot({ viewport: { width: vp.width, height: vp.height } });
      const { page, context, errors } = b;

      // 1. The empty shelf: what a person meets when they open the feature with nothing saved.
      const empty = await page.evaluate(read);
      for (const p of empty.panels) assert.equal(p.hidden, true, vp.name + ': with nothing saved the panel that needs files must not be shown: ' + p.id + ' hidden=' + p.hidden);
      assert.equal(empty.rowsKids, 1, vp.name + ': the rows region must hold the empty state: ' + JSON.stringify(empty));
      assert.ok(empty.empty, vp.name + ': the empty state must be there: ' + JSON.stringify(empty));
      assert.equal(empty.empty.text, SENTENCE, vp.name + ': the empty state keeps the app\'s own sentence, word for word: ' + empty.empty.text);
      assert.equal(empty.empty.role, 'status', vp.name + ': the sentence is announced when the shelf empties: ' + empty.empty.role);
      assert.ok(empty.empty.h > 0, vp.name + ': the empty state has to take space: ' + empty.empty.h);
      assert.ok(empty.empty.y >= empty.pickBottom, vp.name + ': the empty state sits under the pick button, not above it: ' + empty.empty.y + ' vs ' + empty.pickBottom);
      assert.ok(empty.empty.y < empty.warnY, vp.name + ': and above the warning: ' + empty.empty.y + ' vs ' + empty.warnY);
      assert.equal(empty.countHidden, true, vp.name + ': the count line has nothing to count: ' + JSON.stringify(empty));
      assert.equal(empty.countText, '', vp.name + ': and says nothing: ' + empty.countText);
      // The picture the round is decided by: the empty shelf itself, on a phone, cropped to the card.
      if (vp.name === 'phone') await page.locator('#offlineShelf432').screenshot({ path: '/downloads/shelf-empty-run-phone.png' });
      shots.push(vp.name + ' empty card ' + empty.cardH + 'px, panels shown ' + empty.panels.filter(p => !p.hidden).length + ', empty state ' + empty.empty.h + 'px');

      // 2. The control: one real file through the picker. Every panel that needs a file has to come back.
      await addFile(page);
      await page.waitForFunction(() => document.querySelectorAll('#offlineRows432 .offline-row432').length === 1, null, { timeout: 30000 });
      await page.waitForTimeout(400);
      const one = await page.evaluate(read);
      for (const p of one.panels) assert.equal(p.hidden, false, vp.name + ': with a file saved the panel must be shown: ' + p.id + ' hidden=' + p.hidden);
      assert.equal(one.empty, null, vp.name + ': and the empty state must be gone: ' + JSON.stringify(one.empty));
      assert.ok(/^Offline files: 1/.test(one.countText), vp.name + ': the count line counts again: ' + one.countText);
      assert.ok(one.rowsH > 0, vp.name + ': the row has its own space: ' + one.rowsH);
      assert.ok(one.cardH > empty.cardH + 100, vp.name + ': an empty shelf is a smaller shelf than a full one: ' + one.cardH + ' vs ' + empty.cardH);
      shots.push(vp.name + ' one file card ' + one.cardH + 'px, panels shown ' + one.panels.filter(p => !p.hidden).length);

      // 3. The round trip: remove the last copy and the shelf has to say it is empty again.
      await page.click('#offlineClearAll8129');
      await page.waitForFunction(() => !!document.getElementById('vpAskBg'), null, { timeout: 10000 });
      await page.evaluate(() => { const bg = document.getElementById('vpAskBg'); const row = bg.querySelector('.vp-ask-row'); const chips = row ? row.querySelectorAll('.chip') : []; if (chips.length) chips[chips.length - 1].click(); });
      await page.waitForFunction(() => !!document.querySelector('#offlineRows432 .offline-empty12528'), null, { timeout: 30000 });
      await page.waitForTimeout(300);
      const back = await page.evaluate(read);
      for (const p of back.panels) assert.equal(p.hidden, true, vp.name + ': the panels go away again when the last copy does: ' + p.id);
      assert.equal(back.empty && back.empty.text, SENTENCE, vp.name + ': and the shelf says what it is again: ' + JSON.stringify(back.empty));
      // After the removal the shelf also carries the line saying what it just did, so the card is exactly that much taller.
      assert.ok(Math.abs(back.cardH - empty.cardH) <= back.statusH + 6, vp.name + ': the card comes back to its empty height, plus only the line reporting the removal: ' + back.cardH + ' vs ' + empty.cardH + ' (status ' + back.statusH + 'px: ' + back.statusText + ')');
      assert.deepEqual(errors, [], vp.name + ': the page must run without errors: ' + errors.join(' | '));
      await context.close();
    }

    // 4. The sentence in the app's own Hindi, not an English one left behind.
    const hi = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
    await hi.addInitScript(() => {
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-offline-told.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      } catch (e) {}
    });
    const hp = await hi.newPage();
    const herrors = [];
    hp.on('pageerror', e => herrors.push(String(e)));
    await hp.goto(origin + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await hp.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
    await hp.evaluate(() => { const s = document.getElementById('offlineShelf432'); if (s) { s.open = true; s.scrollIntoView(); } });
    await hp.waitForTimeout(700);
    const hindi = await hp.evaluate(read);
    assert.ok(hindi.empty, 'the Hindi shelf must have an empty state too: ' + JSON.stringify(hindi));
    assert.notEqual(hindi.empty.text, SENTENCE, 'the Hindi empty state must not be the English sentence: ' + hindi.empty.text);
    assert.ok(/[\u0900-\u097F]/.test(hindi.empty.text), 'the Hindi empty state must be in Devanagari, the app\'s own translation: ' + hindi.empty.text);
    assert.deepEqual(herrors, [], 'the page must run without errors in Hindi: ' + herrors.join(' | '));
    shots.push('hindi empty state: ' + hindi.empty.text.slice(0, 40));
    await hi.close();

    console.log(shots.join(' | '));
    console.log('ok');
  } finally {
    await browser.close().catch(() => {});
    try { server.close(); } catch (e) {}
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
