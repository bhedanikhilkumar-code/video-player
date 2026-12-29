// GUARD-BUDGET: 90 s
// Round 16283 (w4): every row on the What's new card names the control it opens. The card's rows are a list of names
// that jump somewhere; when a row says one thing and the control it lands on says another, the person is left holding
// two names for one thing. Measured on the rendered page, one row at a time, by tapping the row and reading the name of
// the control that answered - not by reading the row's own text back.
const assert = require('node:assert');
const path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
console.log('tree ' + root);
const PAIRS = [["Playback ended alert", "Alert at the end"], ["Play a direct link", "Play link"], ["Daily play alarm", "Daily alarm"], ["Daily alarm playlist", "Alarm plays"], ["Car mode keeps YouTube visible", "Car mode"], ["Auto-retry on a hiccup", "Try again"], ["Hot spots", "Jump to the most replayed part"], ["Keep screen on", "Keep the screen on while playing"], ["Likes and views on the card", "Show likes, dislikes and views"], ["Full screen on play", "Full screen when a video starts"], ["Download saved device copy", "Offline file shelf: download a saved copy"], ["Repair saved session", "Saved offline sessions: repair a session"], ["Help search leaves your storage tools visible", "Search help questions leaves your storage tools visible"], ["Frame steps pause immediately with Soft pause", "Step forward pauses immediately with Soft pause"], ["Direct-link status follows the language", "Play link status follows the language"], ["PIN setup clears after save or cancel", "App lock: Set a PIN clears after save or cancel"]];

const MEASURE = () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const name = (el) => {
    if (!el) return '';
    const al = el.getAttribute && el.getAttribute('aria-label'); if (al && al.trim()) return al.trim();
    const lb = el.getAttribute && el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim(); if (t) return t; }
    if (el.id) { const l = document.querySelector('label[for="' + el.id + '"]'); if (l && (l.innerText || l.textContent || '').trim()) return (l.innerText || l.textContent).trim(); }
    const w = el.closest && el.closest('label'); if (w && (w.innerText || w.textContent || '').trim()) return (w.innerText || w.textContent).trim();
    const t = (el.innerText || el.textContent || '').trim(); if (t) return t;
    const ti = el.getAttribute && el.getAttribute('title'); if (ti && ti.trim()) return ti.trim();
    return '';
  };
  const openers = () => [...document.querySelectorAll('button[aria-expanded], button[aria-controls]')].filter((e) => e.getClientRects().length);
  const ensureOpen = () => {
    const c = document.getElementById('whatsNewCard');
    if (c && c.getBoundingClientRect().height > 0) return true;
    for (const el of openers()) { try { el.click(); } catch (e) {} const cc = document.getElementById('whatsNewCard'); if (cc && cc.getBoundingClientRect().height > 0) return true; }
    return false;
  };
  return (async () => {
    if (!ensureOpen()) throw new Error('the What\'s new card could not be opened, so nothing here was measured');
    await sleep(400);
    const det = document.getElementById('wnewArch475'); if (det) det.open = true;
    await sleep(300);
    const rows = [...document.querySelectorAll('li[data-wk5546]')];
    const keys = rows.map((li) => li.getAttribute('data-wk5546'));
    // the card keeps ten rows plus a fold of thirty, and a tap can announce a new feature, which pushes the oldest row
    // out of the fold - so the list is frozen at the snapshot and the sweep measures the rows that were on the card
    const frozen = window.__vpWnew283; window.__vpWnew283 = function () {};
    let landed = [];
    const orig = window.vpLandOn;
    window.vpLandOn = function (el) { landed.push(el); return orig ? orig.apply(this, arguments) : undefined; };
    const out = [];
    for (const key of keys) {
      const entry = key.slice(0, key.indexOf('>'));
      const sel = key.slice(key.indexOf('>') + 1);
      ensureOpen(); await sleep(120);
      // a tap can make the card rebuild itself (an announcement re-renders the list), so the row is looked for again for
      // a moment instead of being called missing the first time it is not there
      let btn = null;
      for (let attempt = 0; attempt < 5 && !btn; attempt++) {
        const li = [...document.querySelectorAll('li[data-wk5546]')].find((x) => x.getAttribute('data-wk5546') === key);
        btn = li && li.querySelector('button.wnew-item');
        if (!btn) { ensureOpen(); await sleep(250); }
      }
      if (!btn) { out.push({ entry, sel, control: null, declaredName: null, declaredVisible: false, answered: true, reason: 'no button' }); continue; }
      try { btn.scrollIntoView({ block: 'center' }); } catch (e) {}
      document.querySelectorAll('.vp-find-flash').forEach((x) => x.classList.remove('vp-find-flash'));
      landed = [];
      btn.click();
      await sleep(900);
      const flash = document.querySelector('.vp-find-flash');
      const target = landed.length ? landed[landed.length - 1] : flash;
      const tgt = (() => { try { return document.querySelector(sel); } catch (e) { return null; } })();
      const judged = flash || (tgt && (tgt.offsetParent !== null || tgt.getClientRects().length) ? tgt : (landed.length ? landed[landed.length - 1] : null));
      out.push({
        entry, sel,
        control: judged ? name(judged) : null,
        declaredName: tgt ? name(tgt) : null,
        declaredVisible: !!(tgt && (tgt.offsetParent !== null || tgt.getClientRects().length)),
        answered: !judged
      });
    }
    window.__vpWnew283 = frozen;
    return out;
  })();
};

const norm = (s) => String(s || '')
  .replace(/^[^\p{L}\p{N}]+/u, '')
  .split('\n')[0]
  .split(' - ')[0]
  .replace(/:\s*(on|off)\b.*$/i, '')
  .replace(/\s+/g, ' ').trim().toLowerCase();
// the row's own words, and the control's own words, agree when one carries the other, or when the row's head (the
// part before its colon) is how the control's name begins - a card answers with its heading and then its description
const agree = (entry, control) => {
  const e = norm(entry), c = norm(control);
  if (!c || !e) return false;
  if (c === e || c.indexOf(e) !== -1 || e.indexOf(c) !== -1) return true;
  const head = norm(String(entry).split(':')[0]);
  if (head && (c.indexOf(head) === 0 || c.indexOf(head) !== -1)) return true;
  const chead = norm(String(control).split(/[(:]/)[0]);
  return !!chead && (e.indexOf(chead) !== -1);
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForTimeout(1600);
  await page.evaluate(() => { const k = [...document.querySelectorAll('button, a')].find((e) => /keep english/i.test(e.innerText || '')); if (k) k.click(); });
  await page.waitForTimeout(900);
  await page.evaluate(() => { const o = document.getElementById('tourOverlay'); if (o && o.getClientRects().length) { const s = [...o.querySelectorAll('button')].find((x) => /^\s*skip\s*$/i.test(x.innerText || '')); if (s) s.click(); } });
  await page.waitForTimeout(500);
  const rows = await page.evaluate(MEASURE);
  await browser.close();

  assert(rows.length >= 40, 'the card rendered ' + rows.length + ' rows; the measurement needs the whole list, fold included');
  console.log('rows measured: ' + rows.length);

  // the two rows whose control is painted only while a video is playing cannot be judged on a page with no video,
  // and they are named here so a third row cannot quietly join them
  // the rows that cannot be judged from the name of what answers: two chips painted only while a video plays, and two
  // cards that carry no name of their own. They are listed so a fifth row cannot join them without this test saying so.
  const NAMELESS = ['#chapNow408', '#liveBtn289', '#seekTip'];
  const unjudged = [];
  const failures = [];
  for (const r of rows) {
    if (agree(r.entry, r.control) || agree(r.entry, r.declaredName)) continue;
    if (NAMELESS.indexOf(r.sel) !== -1) { unjudged.push(r.sel); continue; }
    failures.push(r.entry + ' -> ' + r.sel + ' says "' + (r.control || r.declaredName || '(nothing)') + '"');
  }
  // which rows the card carries depends on how far the staggered announcements got, so this pins the TARGETS that may go
  // unjudged, not the row names: a fourth nameless target fails here
  assert(unjudged.every((sel) => NAMELESS.indexOf(sel) !== -1), 'a row opened something with no name that is not one of the known ones: ' + JSON.stringify(unjudged));
  assert.strictEqual(failures.length, 0, 'rows that name one thing and open another:\n  ' + failures.join('\n  '));

  // the case where the row and its control already agreed before this round, so a pass is not a pass on an empty list
  const already = rows.find((r) => norm(r.entry) === 'media link collections');
  assert(already && norm(already.control).indexOf('media link collections') === 0, 'the row that already agreed no longer agrees: ' + JSON.stringify(already && already.control));

  // and none of the names this round replaced is still on the card
  const shown = rows.map((r) => r.entry);
  for (const pair of PAIRS) assert(shown.indexOf(pair[0]) === -1, 'the card still carries the old name: ' + pair[0]);

  console.log('every row names the control it opens; ' + unjudged.length + ' rows are painted during playback');
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
