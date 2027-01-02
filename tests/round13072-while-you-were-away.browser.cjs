// Round 13072 (w12, timers lane): a new function for the seam - "While you were away".
//
// The seam's timers do their work at hours nobody is watching: the sleep timer pauses at 23:14, the alarm rings at 6:30, and
// quiet hours keep it silent. Until now the only trace of any of it was a toast at the minute it happened. This card is what
// the person finds afterwards: the night's events, in the order they happened, each with the time the app recorded.
//
// Three states and one writer, and the two rules that matter are negative: nothing happened means no card at all, and a
// card can never claim more than the app wrote down.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13072-while-you-were-away.browser.cjs
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

function serve() {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  return new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res({ srv, origin: 'http://127.0.0.1:' + srv.address().port })); });
}

(async () => {
  const { srv, origin } = await serve();
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const open = async (seed) => {
      const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
      await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
      await ctx.addInitScript((s) => {
        if (location.hostname !== '127.0.0.1') return;
        if (s.pinned) {
          const fixed = new Date(2026, 11, 19, 6, 30, 20, 0).getTime();
          const Real = Date;
          class Pinned extends Real { constructor(...a) { if (a.length === 0) super(fixed); else super(...a); } static now() { return fixed; } }
          window.Date = Pinned;
        }
        localStorage.setItem('vp-tour.v1', '1');
        if (s.prefs) localStorage.setItem('vp-prefs.v1', JSON.stringify(s.prefs));
        if (s.away) localStorage.setItem('vp-away.v1', JSON.stringify(s.away));
      }, seed);
      const page = await ctx.newPage(); page.setDefaultTimeout(30000);
      await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await page.waitForTimeout(1600);
      return { ctx, page };
    };
    const card = (page) => page.evaluate(() => {
      const c = document.getElementById('vpAway'); if (!c) return null;
      const items = [].map.call(c.querySelectorAll('#vpAwayList li'), (li) => ({ k: li.dataset.k || '', text: (li.textContent || '').replace(/\s+/g, ' ').trim() }));
      return { title: (c.querySelector('h3') || {}).textContent || '', items: items };
    });

    // 1) the night the app kept: three writes, shown in the order they happened, each with its own time
    const now = Date.now();
    const night = [
      { k: 'sleep', ts: now - 7 * 3600 * 1000 },
      { k: 'quiet', ts: now - 1 * 3600 * 1000 },
      { k: 'alarm', ts: now - 30 * 60 * 1000 }
    ];
    const one = await open({ away: night });
    const shown = await card(one.page);
    assert.ok(shown, 'the card is there when the night has events');
    // Round 13106: this page was visible while the timer fired, so the card must not claim anyone was away
    assert.equal(shown.title, 'The timers did this', 'and it is titled for what the app can prove (' + JSON.stringify(shown.title) + ')');
    assert.equal(shown.items.length, 3, 'with one line per thing the app did (' + JSON.stringify(shown.items) + ')');
    assert.deepEqual(shown.items.map((i) => i.k), ['sleep', 'quiet', 'alarm'], 'in the order they happened (' + JSON.stringify(shown.items.map((i) => i.k)) + ')');
    assert.match(shown.items[0].text, /sleep timer paused the video at /i, 'the first line says what the sleep timer did (' + JSON.stringify(shown.items[0].text) + ')');
    assert.match(shown.items[1].text, /Quiet hours kept the .* alarm silent\./, 'the second names the silenced alarm (' + JSON.stringify(shown.items[1].text) + ')');
    assert.match(shown.items[2].text, /alarm rang at /i, 'the third names the ring (' + JSON.stringify(shown.items[2].text) + ')');
    // a card that appears unbidden: named, announced and reachable - the dialog role with its own label, and the one
    // control focused as it opens so a keyboard user is on it rather than 1,588 Tabs away
    const a11y = await one.page.evaluate(() => {
      const c = document.getElementById('vpAway');
      const go = document.getElementById('vpAwayGo');
      return { role: c ? c.getAttribute('role') : '', labelled: c ? c.getAttribute('aria-labelledby') : '',
        named: !!(c && document.getElementById(c.getAttribute('aria-labelledby') || 'x')),
        focused: !!(go && document.activeElement === go) };
    });
    assert.equal(a11y.role, 'dialog', 'the card is a dialog, so it is announced as one (' + JSON.stringify(a11y) + ')');
    assert.equal(a11y.labelled, 'vpAwayT', 'labelled by its own heading (' + JSON.stringify(a11y) + ')');
    assert.equal(a11y.named, true, 'and that heading is really in the card (' + JSON.stringify(a11y) + ')');
    assert.equal(a11y.focused, true, 'the dismiss is focused as the card opens, so the tab order reaches it here (' + JSON.stringify(a11y) + ')');
    // and it works from the keyboard alone
    await one.page.keyboard.press('Enter');
    await one.page.waitForTimeout(300);
    assert.equal(await card(one.page), null, 'Enter on the focused dismiss takes the card down');

    // every line carries a clock time, because a record without a time is a claim
    shown.items.forEach((i) => assert.match(i.text, /\d{1,2}:\d{2}/, 'the line names the time it happened (' + JSON.stringify(i.text) + ')'));

    // 2) it shows once: after "Got it", a reload has nothing to say (the card was dismissed above, by Enter)
    assert.equal(await card(one.page), null, 'the card goes when the person has read it');
    await one.page.reload({ waitUntil: 'domcontentloaded' });
    await one.page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await one.page.waitForTimeout(1600);
    assert.equal(await card(one.page), null, 'and it does not come back on the next open');
    await one.ctx.close();

    // 3) nothing happened means no card at all - not an empty one, not a line saying so
    const two = await open({});
    assert.equal(await card(two.page), null, 'a night with nothing recorded shows no card at all');
    await two.ctx.close();

    // 3b) a card that opens while the person is typing in the link field does not take their caret: a dialog that pulls
    // focus out of the box you are in is worse than one you reach with Tab, so the focus move yields to an editable field
    const typed = await open({ away: night });
    await typed.page.evaluate(() => {
      try { localStorage.removeItem('vp-away-seen.v1'); } catch (e) {}
      const old = document.getElementById('vpAway'); if (old) old.remove();
    });
    await typed.page.focus('#linkInput');
    await typed.page.keyboard.type('https://youtu');
    const typedBefore = await typed.page.evaluate(() => ({ active: document.activeElement.id, value: document.getElementById('linkInput').value }));
    assert.equal(typedBefore.active, 'linkInput', 'the field holds focus while the person types (' + JSON.stringify(typedBefore) + ')');
    await typed.page.evaluate(() => { window.__vpAwayCard(); });
    await typed.page.waitForTimeout(200);
    const typedAfter = await typed.page.evaluate(() => {
      const c = document.getElementById('vpAway');
      return { active: document.activeElement.id, value: document.getElementById('linkInput').value, card: !!c, role: c ? c.getAttribute('role') : '' };
    });
    assert.equal(typedAfter.card, true, 'the card still opens while the field is in use (' + JSON.stringify(typedAfter) + ')');
    assert.equal(typedAfter.active, 'linkInput', 'and it leaves the caret where the person put it (' + JSON.stringify(typedAfter) + ')');
    assert.equal(typedAfter.value, 'https://youtu', 'with what they had typed intact (' + JSON.stringify(typedAfter) + ')');
    assert.equal(typedAfter.role, 'dialog', 'still a dialog, so it is announced rather than silently appearing (' + JSON.stringify(typedAfter) + ')');
    // Escape dismisses it from wherever focus is - the keyboard path for the case the focus exception leaves open
    await typed.page.keyboard.press('Escape');
    await typed.page.waitForTimeout(200);
    const esc = await typed.page.evaluate(() => ({ card: !!document.getElementById('vpAway'), active: document.activeElement.id, value: document.getElementById('linkInput').value }));
    assert.equal(esc.card, false, 'Escape takes the card down while the caret is in the link field (' + JSON.stringify(esc) + ')');
    assert.equal(esc.active, 'linkInput', 'without moving the caret (' + JSON.stringify(esc) + ')');
    assert.equal(esc.value, 'https://youtu', 'and without eating what was typed (' + JSON.stringify(esc) + ')');
    // the listener is re-armed for a later card rather than piling up: a fresh card closes on Escape too
    await typed.page.evaluate(() => { try { localStorage.removeItem('vp-away-seen.v1'); } catch (e) {} window.__vpAwayCard(); });
    await typed.page.waitForTimeout(200);
    assert.equal(await card(typed.page) !== null, true, 'a later card opens again on a fresh write');
    await typed.page.keyboard.press('Escape');
    await typed.page.waitForTimeout(200);
    assert.equal(await card(typed.page), null, 'and Escape closes that one too, so the listener was re-armed and not lost');
    await typed.page.evaluate(() => { try { localStorage.removeItem('vp-away-seen.v1'); } catch (e) {} window.__vpAwayCard(); });
    await typed.page.waitForTimeout(200);
    await typed.page.click('#vpAwayGo');
    await typed.page.waitForTimeout(200);
    assert.equal(await card(typed.page), null, 'and its dismiss still works when it is reached with the mouse');
    await typed.ctx.close();

    // 4) the writer: an alarm quiet hours silenced is recorded by the branch that silenced it
    const three = await open({ pinned: true, prefs: { lang: 'en', quiet293: { on: true, from: 6, to: 7 },
      alarm290: { on: true, hh: 6, mm: 30, last: '', src: '', skip: '', days: [], vol: 0 } } });
    let spent = false;
    for (let i = 0; i < 40 && !spent; i++) {
      await three.page.waitForTimeout(500);
      spent = await three.page.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').alarm290 || {}; return a.last === '2026-12-19'; } catch (e) { return false; } });
    }
    assert.equal(spent, true, 'quiet hours spend the alarm day');
    const wrote = await three.page.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-away.v1') || '[]'); } catch (e) { return null; } });
    assert.ok(Array.isArray(wrote) && wrote.some((x) => x.k === 'quiet'), 'the silencing branch writes its own line (' + JSON.stringify(wrote) + ')');
    const quietLine = wrote.filter((x) => x.k === 'quiet')[0];
    assert.equal(typeof quietLine.ts, 'number', 'with the time it happened, from the write itself (' + JSON.stringify(quietLine) + ')');
    await three.ctx.close();

    console.log('PASS while you were away: the night in order with its times, shown once, nothing when nothing happened, Escape from anywhere, and it never takes the caret out of the field you are typing in');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });
