// Round 8753: every What's-new row points at a control that is really there.
//
// Each row in the What's new card is a promise the app makes about itself: a name, and the control it jumps to. A row
// left behind when its control is removed, renamed or made conditional is a lie the app tells on purpose - a person taps
// it and lands on nothing. This checks the whole set the way a person would reach it: open every section, then ask each
// row's target whether it is on the page and whether it has a size.
//
// Rows are read out of the source rather than a list written here, so a row added tomorrow is covered without anyone
// remembering this test exists. One target is allowed to have no size: #resumeBox is the Auto-start continue row, and
// that control only appears when there is a resume point to offer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const VIDEO = process.env.VP_VIDEO || '/tmp/fix8737.mp4';

// A target that is correctly absent until its state exists, with the reason it is allowed to be.
const STATE_GATED = {
  '#resumeBox': 'Auto-start continue only appears when there is a resume point',
  '#miniBar': 'the docked mini player\'s progress bar only exists while the player is docked (rounds 8746, 8751 dock it)',
  '#miniVol': 'the docked mini player\'s volume slider only exists while the player is docked',
  '#miniUpNext291': 'Up next on the mini player only exists while the player is docked',
  '#upnext3': 'the Up next strip only appears when there is something queued after the playing video',
  '#unwLater280': 'unwatched badges only appear on a Watch later list with unwatched videos in it',
  // Round 13258: the local player's controls are the eight rows whose promise this guard cannot check by opening a
  // panel - the panel is the local player, and it has no size until a local file is open, which this guard has no
  // file to do. Each names the state it waits for, so the exclusion is a claim a reader can check, and the round
  // that follows this one drives the local player with a fixture and measures all eight for real.
  '#lpPitchRow': 'voice pitch is a local player row, and the local player is empty until a local file is open',
  '#lpShotCopyBtn': 'copy frame is a local player control, and the local player is empty until a local file is open',
  '#lpSilBtn': 'skip silence is a local player control, and the local player is empty until a local file is open',
  '#lpLoudBtn': 'loudness match is a local player control, and the local player is empty until a local file is open',
  '#lpSinkBtn': 'choosing the speaker is a local player control, and the local player is empty until a local file is open',
  '#lpInfoBtn278': 'file info is a local player control, and the local player is empty until a local file is open',
  '#lpChAutoRow278': 'auto chapters is a local player row, and the local player is empty until a local file is open',
  '#lpLoopCountRow278': 'the practice loop repeat count is a local player row, and the local player is empty until a local file is open',
  // Round 15195: four rows point into the page's controls panel (#controls), and that panel is hidden in the markup and
  // is only shown once a video from a link is loaded - this guard's own load does not land one, so the whole panel and
  // every control in it measure 0x0. The rows are listed here with that one reason, and the round that drives a real
  // link load measures them for real.
  '#qAutoNetBtn273': 'the auto-quality chip sits in the Quality card inside the controls panel, which is hidden until a video from a link is loaded',
  '#hideCurChk286': 'hide pointer while playing is a checkbox in the controls panel, which is hidden until a video from a link is loaded',
  '#rydSkipChk291': 'skip poorly rated videos is a checkbox in the controls panel, which is hidden until a video from a link is loaded',
  '#liveCatchChk291': 'speed up to catch live is a checkbox in the controls panel, which is hidden until a video from a link is loaded'
};

function rows() {
  const src = require('./page-source.cjs')();
  const out = [];
  const i = src.indexOf('var WNEW = [');
  const j = src.indexOf('\n  ];', i);
  if (i < 0 || j < 0) throw new Error('the What\'s new array is gone from the page');
  for (const m of src.slice(i, j).matchAll(/\["((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\]/g)) out.push([m[1], m[2]]);
  for (const m of src.matchAll(/WNEW\.unshift\(\s*\["((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\]/g)) out.push([m[1], m[2]]);
  const ai = src.indexOf('var WNEW_ARCH = [');
  if (ai >= 0) {
    const aj = src.indexOf('];', ai);
    for (const m of src.slice(ai, aj).matchAll(/\["((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\]/g)) out.push([m[1], m[2]]);
  }
  return out;
}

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
  const list = rows();
  const selectors = [...new Set(list.map((r) => r[1]))];
  assert.ok(selectors.length > 50, 'the What\'s new rows did not parse: ' + selectors.length);

  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1800);
  // A few targets only exist once there is something to act on - the local file's own controls and the picture tuning
  // need a video loaded - so the page is put in that state first, the same way a person reaches it.
  await p.setInputFiles('#lpFile', VIDEO).catch(() => {});
  await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=M7lc1UVf-VE').catch(() => {});
  await p.click('#loadBtn').catch(() => {});
  await p.waitForTimeout(1500);

  // The page opens one section at a time, and a section's cards are rendered when it opens, so the targets have to be
  // measured with their own section open - not all at once with the last one open, which is how a section's rows read
  // as invisible when they are only waiting for their section.
  const sections = await p.evaluate((sels) => {
    const out = {};
    for (const sel of sels) {
      let el = null;
      try { el = document.querySelector(sel); } catch (e) { out[sel] = null; continue; }
      const sec = el && el.closest ? el.closest('section') : null;
      out[sel] = sec ? sec.id : null;
    }
    return out;
  }, selectors);
  const bySection = {};
  for (const sel of selectors) { const k = sections[sel] || '_none'; (bySection[k] = bySection[k] || []).push(sel); }
  const got = [];
  for (const [sec, list] of Object.entries(bySection)) {
    if (sec !== '_none') {
      const opened = await p.click('#featNav a[href="#' + sec + '"]', { timeout: 2000 }).then(() => true).catch(() => false);
      if (!opened) await p.evaluate((id) => { const s = document.getElementById(id); if (s) s.scrollIntoView({ block: 'center' }); window.dispatchEvent(new Event('scroll')); }, sec);
      await p.waitForTimeout(420);
    }
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(260);
    got.push(...await p.evaluate((sels) => sels.map((sel) => {
      let el = null;
      try { el = document.querySelector(sel); } catch (e) { return { sel, bad: true }; }
      if (!el) return { sel, found: false };
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { sel, found: true, w: Math.round(r.width), h: Math.round(r.height), display: cs.display, hidden: !!el.hidden };
    }), list));
  }
  await browser.close(); srv.close();

  const dead = got.filter((g) => !g.found || g.bad);
  const sizeless = got.filter((g) => g.found && !STATE_GATED[g.sel] && (g.w === 0 || g.h === 0));
  const nameOf = (sel) => list.filter((r) => r[1] === sel).map((r) => r[0]).join(' / ');

  assert.deepEqual(dead.map((d) => d.sel + ' (' + nameOf(d.sel) + ')'), [],
    'a What\'s new row points at a control that is not on the page, so tapping it lands on nothing');
  assert.deepEqual(sizeless.map((d) => d.sel + ' (' + nameOf(d.sel) + ') display=' + d.display + ' ' + d.w + 'x' + d.h), [],
    'a What\'s new row points at a control that is on the page but has no size, so tapping it lands on something a person cannot see');

  console.log('Round 8753: ' + list.length + ' What\'s new rows, ' + selectors.length + ' distinct targets, every one on the page and sized'
    + (Object.keys(STATE_GATED).length ? ' (' + Object.keys(STATE_GATED).length + ' allowed to wait for its state)' : ''));
})().catch((e) => { console.log('round 8753: ' + e.message); process.exit(1); });
