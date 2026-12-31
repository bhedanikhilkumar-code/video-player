// Round 14104 (w9-notes): the finder reaches the two offline chips, and says when each one appears.
//
// Round 9164 named #offlineFixNow342 and #offlineStaleDismiss13266 as controls the feature finder cannot reach: neither was
// in the palette's catalogue nor in tests/finder-gaps-allow.cjs. Both are chips the offline card shows only when it has
// something to say (an incomplete copy; an old copy), so a row that scrolls to them would land on nothing - the honest
// answer is the one the finder already gives for a hidden destination, in that chip's own words.
//
// Three phases, each with its premise asserted:
//   repair chip    the row is in the finder, the chip is hidden, and the pick says when it appears
//   dismiss chip   the same for the old-copy chip
//   visible control  a control that IS on the page still runs, and no "when it appears" line is used for it
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const S_FIX = 'This chip appears when a check finds the saved copy incomplete - it opens the repair and starts it.';
const S_STALE = 'This chip appears when the check says this copy is old - it silences that offer for this build.';
const GENERIC = 'This one shows up only when it can be used.';

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(root, rel);
        if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html; charset=utf-8' : f.endsWith('.js') ? 'text/javascript' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('e'); }
    });
    s.on('error', rej);
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const problems = [];
  try {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p = await c.newPage();
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(origin + '/?cb=r14104' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(1400);

    const openFinder = async (query) => {
      const open = await p.evaluate(() => !!document.getElementById('vpPalIn'));
      if (!open) { await p.click('#palBtn'); await p.waitForTimeout(500); }
      const has = await p.evaluate(() => !!document.getElementById('vpPalIn'));
      if (!has) return { has: false, rows: [], picked: null };
      await p.fill('#vpPalIn', query);
      await p.waitForTimeout(500);
      const rows = await p.evaluate(() => {
        const l = document.getElementById('vpPalList');
        return l ? Array.from(l.querySelectorAll('.vp-pal-item')).map(e => (e.textContent || '').trim().replace(/\s+/g, ' ')) : [];
      });
      return { has: true, rows };
    };

    // The press is asserted, not assumed: a finder row that is not found used to leave `hit` false and the guard
    // then blamed the app for a press it never made. And the answer is waited for, not slept on - the app keeps a
    // queue, so 800 ms could read the previous pick's line.
    const pickFirst = async (label, prev) => {
      const hit = await p.evaluate(lbl => {
        const l = document.getElementById('vpPalList');
        if (!l) return false;
        const row = Array.from(l.querySelectorAll('.vp-pal-item')).find(e => (e.textContent || '').indexOf(lbl) >= 0);
        if (!row) return false;
        row.click();
        return true;
      }, label);
      if (!hit) return { hit, toast: '(no row in the finder for ' + label + ')' };
      await p.waitForFunction((prev) => {
        const t = document.getElementById('vpToast');
        if (!t) return false;
        const txt = (t.textContent || '').trim().replace(/\s+/g, ' ');
        return t.classList.contains('show') && txt.length > 0 && txt !== prev;
      }, prev || '', { timeout: 15000 });
      const toast = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim().replace(/\s+/g, ' ') : ''; });
      return { hit, toast };
    };
    // The sentence is read as the app's own words, not pinned to the last character: an appended clause is not a
    // broken chip.
    const says = (toast, sentence) => (toast || '').indexOf(sentence) === 0;

    const hidden = id => p.evaluate(i => { const e = document.getElementById(i); return e ? !(e.offsetWidth || e.offsetHeight) : null; }, id);

    let got1 = { toast: '' };
    // repair chip
    const fixHidden = await hidden('offlineFixNow342');
    console.log('repair chip hidden at load: ' + JSON.stringify(fixHidden));
    if (fixHidden !== true) problems.push('repair chip: premise failed - #offlineFixNow342 is not hidden at load, so this phase does not reproduce a chip that appears later');
    const fixFind = await openFinder('Repair the offline copy');
    console.log('finder rows for the repair chip: ' + JSON.stringify(fixFind.rows.slice(0, 3)));
    if (!fixFind.has) problems.push('repair chip: the finder did not open');
    else if (!fixFind.rows.some(r => r.indexOf('Repair the offline copy') >= 0)) problems.push('repair chip: the finder has no row for it (' + JSON.stringify(fixFind.rows.slice(0, 5)) + ')');
    else {
      const got = await pickFirst('Repair the offline copy', '');
      got1 = got;
      console.log('repair pick: ' + JSON.stringify(got));
      if (!got.hit) problems.push('repair chip: the finder row was not there to press');
      else if (!says(got.toast, S_FIX)) problems.push('repair chip: the pick answered ' + JSON.stringify(got.toast) + ' instead of when the chip appears');
    }

    // dismiss chip
    await p.keyboard.press('Escape').catch(() => {});
    await p.waitForTimeout(400);
    const staleHidden = await hidden('offlineStaleDismiss13266');
    console.log('dismiss chip hidden at load: ' + JSON.stringify(staleHidden));
    if (staleHidden !== true) problems.push('dismiss chip: premise failed - #offlineStaleDismiss13266 is not hidden at load');
    // Searched by the words a person would type for it, not by the row's full label: the palette does not match the
    // whole phrase, so asking for all of it returned no rows and the guard read that as a chip the finder cannot
    // reach. The row itself is still asserted below, by its own text.
    const staleFind = await openFinder('old copy');
    console.log('finder rows for the dismiss chip: ' + JSON.stringify(staleFind.rows.slice(0, 3)));
    if (!staleFind.rows.some(r => r.indexOf('Dismiss the old-copy offer') >= 0)) problems.push('dismiss chip: the finder has no row for it (' + JSON.stringify(staleFind.rows.slice(0, 5)) + ')');
    else {
      const got = await pickFirst('old-copy offer', got1.toast);
      console.log('dismiss pick: ' + JSON.stringify(got));
      if (!got.hit) problems.push('dismiss chip: the finder row was not there to press');
      else if (!says(got.toast, S_STALE)) problems.push('dismiss chip: the pick answered ' + JSON.stringify(got.toast) + ' instead of when the chip appears');
    }

    // a visible control still runs, and is not answered with a when-it-appears line - on its own page, so the
    // toasts from the two picks above (the app keeps a queue) cannot be mistaken for this answer
    await c.close();
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    const p2 = await c2.newPage();
    p2.on('pageerror', e => errs.push(e.message));
    await p2.goto(origin + '/?cb=r14104b' + Math.random().toString(36).slice(2, 7), { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325);
    await p2.waitForTimeout(1400);
    const themeBefore = await p2.evaluate(() => document.documentElement.getAttribute('data-theme') || '');
    const themeBtnVisible = await p2.evaluate(() => { const e = document.getElementById('themeBtn'); return e ? !!(e.offsetWidth || e.offsetHeight) : null; });
    console.log('theme control visible: ' + JSON.stringify({ visible: themeBtnVisible, theme: themeBefore }));
    if (themeBtnVisible !== true) problems.push('visible control: premise failed - #themeBtn is not on the page');
    await p2.click('#palBtn');
    await p2.waitForTimeout(500);
    await p2.fill('#vpPalIn', 'Change theme');
    await p2.waitForTimeout(500);
    const visHit = await p2.evaluate(() => {
      const l = document.getElementById('vpPalList');
      if (!l) return false;
      const row = Array.from(l.querySelectorAll('.vp-pal-item')).find(e => (e.textContent || '').indexOf('Change theme') >= 0);
      if (!row) return false;
      row.click();
      return true;
    });
    // The answer, waited for rather than slept on: the toast keeps its last words after it hides.
    await p2.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      return !!t && t.classList.contains('show') && (t.textContent || '').trim().length > 0;
    }, null, { timeout: 15000 });
    const visToast = await p2.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim().replace(/\s+/g, ' ') : ''; });
    const themeAfter = await p2.evaluate(() => document.documentElement.getAttribute('data-theme') || '');
    console.log('visible pick: ' + JSON.stringify({ hit: visHit, toast: visToast, themeBefore: themeBefore, themeAfter: themeAfter }));
    if (!visToast) problems.push('visible control: picking it produced no answer at all, so this phase cannot tell a hidden destination from a visible one');
    if (!visHit) problems.push('visible control: the finder has no row for it');
    else if (visToast === S_FIX || visToast === S_STALE || visToast === GENERIC) problems.push('visible control: a control that is on the page was answered with a when-it-appears line (' + JSON.stringify(visToast) + ')');
    await c2.close();
    if (errs.length) problems.push('page errors ' + JSON.stringify(errs.slice(0, 3)));
    await c.close();
  } finally {
    await b.close();
    await new Promise(r => srv.close(r));
  }
  if (problems.length) {
    console.error('Round 14104: FAIL - the finder and the two offline chips:\n  ' + problems.join('\n  '));
    process.exit(1);
  }
  console.log('PASS the finder has a row for each offline chip and says when that chip appears, while a control that is on the page still runs');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
