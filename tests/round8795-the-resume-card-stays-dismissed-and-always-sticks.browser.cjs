// Round 8795 (w6): the resume card's two promises, pinned.
//
// The card carries a dismiss x and an "Always" checkbox. Both are the same class of promise as a hidden tour that comes
// back: the thing you dismissed must not return, and the thing you turned on must still be on. Measured on the current
// bundle, with real mouse clicks and a hit test before each one:
//   - dismiss removes vp-resume.v1, hides the card, and it stays away through a reload and a language switch;
//   - Always sets prefs.autoCont, survives a reload and a language switch, and on the next boot the card is replaced by an
//     automatic resume - the video is loaded into the player instead of being offered.
// This round changes nothing in the app. It pins both so the next person to touch the resume path finds out immediately
// if either promise breaks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const RES = { id: 'M7lc1UVf-VE', title: 'Half watched', t: 120, dur: 600 };

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  // Seed once per context: the addInitScript runs on every navigation, so a re-seed would refill what the person removed.
  async function makeContext(autoCont) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(({ res, autoCont }) => { try {
      if (!localStorage.getItem('__seed8795')) {
        localStorage.setItem('__seed8795', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true, autoCont: autoCont }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [{ id: res.id, title: res.title, t: res.t, dur: res.dur, ts: Date.now() - 3600e3 }], playlists: [] }));
        localStorage.setItem('vp-resume.v1', JSON.stringify(res));
      }
    } catch (e) {} }, { res: RES, autoCont });
    return ctx;
  }

  const state = (p) => p.evaluate(() => {
    const box = document.getElementById('resumeBox');
    const chk = document.getElementById('autoContChk');
    let prefs = {}; try { prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); } catch (e) {}
    return {
      visible: !!(box && !box.hidden && box.getClientRects().length),
      checked: chk ? chk.checked : null,
      autoCont: prefs.autoCont === true,
      lang: prefs.lang,
      saved: localStorage.getItem('vp-resume.v1'),
      link: (document.getElementById('linkInput') || {}).value || null
    };
  });

  const realClick = async (p, sel) => {
    const box = await p.evaluate((sel) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const r = e.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, hitOk: !!(hit && (hit === e || e.contains(hit))) };
    }, sel);
    assert.ok(box && box.hitOk, 'the control is on the page and a click lands on it: ' + sel);
    await p.mouse.click(box.x, box.y);
  };

  // A: dismiss, then reload, then switch language.
  const ctxA = await makeContext(false);
  const pA = await ctxA.newPage();
  await pA.goto(origin + '/', { waitUntil: 'commit' });
  await pA.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await pA.waitForTimeout(1200);
  const a0 = await state(pA);
  assert.ok(a0.visible, 'the card is offered before it is dismissed: ' + JSON.stringify(a0));
  await realClick(pA, '#resumeX');
  await pA.waitForTimeout(400);
  const a1 = await state(pA);
  assert.equal(a1.visible, false, 'dismissing hides the card: ' + JSON.stringify(a1));
  assert.equal(a1.saved, null, 'and forgets the saved point, so nothing can offer it again: ' + JSON.stringify(a1));
  await pA.reload({ waitUntil: 'commit' });
  await pA.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await pA.waitForTimeout(1200);
  const a2 = await state(pA);
  assert.equal(a2.visible, false, 'a reload does not bring the dismissed card back: ' + JSON.stringify(a2));
  await pA.evaluate(() => { const l = document.getElementById('langBtn'); if (l) l.click(); });
  await pA.waitForTimeout(1000);
  const a3 = await state(pA);
  assert.notEqual(a3.lang, a2.lang, 'the language really changed for this read: ' + JSON.stringify(a3));
  assert.equal(a3.visible, false, 'and a language switch does not bring it back either: ' + JSON.stringify(a3));
  await ctxA.close();

  // B: turn on Always, then reload, then switch language; the next boot resumes instead of asking.
  const ctxB = await makeContext(false);
  const pB = await ctxB.newPage();
  await pB.goto(origin + '/', { waitUntil: 'commit' });
  await pB.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await pB.waitForTimeout(1200);
  const b0 = await state(pB);
  assert.equal(b0.checked, false, 'Always starts off: ' + JSON.stringify(b0));
  await realClick(pB, '#autoContChk');
  await pB.waitForTimeout(400);
  const b1 = await state(pB);
  assert.equal(b1.autoCont, true, 'turning it on is remembered in the settings: ' + JSON.stringify(b1));
  await pB.reload({ waitUntil: 'commit' });
  await pB.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await pB.waitForTimeout(2500);
  const b2 = await state(pB);
  assert.equal(b2.checked, true, 'a reload keeps the box ticked: ' + JSON.stringify(b2));
  assert.equal(b2.autoCont, true, 'and the setting is still on: ' + JSON.stringify(b2));
  assert.equal(b2.visible, false, 'with Always on the card is not offered again: ' + JSON.stringify(b2));
  assert.match(b2.link || '', /M7lc1UVf-VE/, 'because the app resumed the video itself instead of asking: ' + JSON.stringify(b2));
  await pB.evaluate(() => { const l = document.getElementById('langBtn'); if (l) l.click(); });
  await pB.waitForTimeout(1000);
  const b3 = await state(pB);
  assert.notEqual(b3.lang, b2.lang, 'the language really changed for this read: ' + JSON.stringify(b3));
  assert.equal(b3.checked, true, 'and a language switch keeps it on: ' + JSON.stringify(b3));
  await ctxB.close();

  await browser.close(); srv.close();
  console.log('round8795: the resume card stays dismissed and Always sticks -', JSON.stringify({ a1, a2, a3, b1, b2, b3 }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
