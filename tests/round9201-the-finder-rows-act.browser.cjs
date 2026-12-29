// Run with: node tests/round9201-the-finder-rows-act.browser.cjs
//
// The feature finder (Ctrl+K) is the third promise surface: "Takes you to the control." This drives its rows the way a
// person does - keyboard for the active row, a mouse click for another - and then the pinned group, which only exists
// because a person pinned a row and must still resolve afterwards.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8553;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(2000);

    const pal = () => p.evaluate(() => {
      const d = document.getElementById('vpPal');
      const rows = [...document.querySelectorAll('#vpPalList .vp-pal-item')];
      const groups = [...document.querySelectorAll('#vpPalList .vp-pal-grpcap')].map((g) => g.textContent.trim().slice(0, 30));
      return {
        // The palette is removed from the page when it closes, not just closed: read "open" as "still there and open".
        open: !!(d && d.open),
        visible: d ? (d.checkVisibility ? d.checkVisibility() : null) : null,
        rows: rows.length,
        groups,
        active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null,
        firstLabel: rows[0] ? rows[0].textContent.trim().replace(/\s+/g, ' ').slice(0, 60) : null
      };
    });

    // Premise: the palette opens on Ctrl+K with the caret in its box, and typing narrows the list.
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(500);
    const opened = await pal();
    assert.equal(opened.open, true, 'Ctrl+K opens the finder');
    assert.equal(opened.active, 'vpPalIn', 'and the caret is in its box');
    await p.keyboard.type('subtitle');
    await p.waitForTimeout(600);
    const typed = await pal();
    assert.ok(typed.rows > 0, 'typing lists matching rows (' + typed.rows + ')');

    // Keyboard: Enter on the active row takes the person to the control.
    const scrollBefore = await p.evaluate(() => Math.round(window.scrollY));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(900);
    const afterEnter = await pal();
    const landed = await p.evaluate(() => {
      const a = document.activeElement;
      const vis = (e) => !!(e && (e.offsetParent !== null || (e.getClientRects && e.getClientRects().length)));
      const t = document.getElementById('vpToast');
      return { scrollY: Math.round(window.scrollY), active: a ? (a.id || a.tagName) : null, activeVisible: vis(a), toast: t ? t.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : '' };
    });
    assert.equal(afterEnter.open, false, 'Enter closes the finder (the dialog leaves the page)');
    // Three ways a row can act, and one of them must happen: the page moves, the focus moves to something on screen,
    // or an answer is raised that says where the control is. Silence is the defect this round is hunting.
    const moved = landed.scrollY !== scrollBefore;
    const focused = landed.active && landed.active !== 'BODY' && landed.activeVisible;
    const answered = /\w{4,}/.test(landed.toast) && /load|open|appears|shows|first|pick|choose|need|set/i.test(landed.toast);
    assert.ok(moved || focused || answered,
      'and it acted: scroll ' + scrollBefore + ' -> ' + landed.scrollY + ', focus ' + landed.active + ', note "' + landed.toast + '"');

    // Mouse: a click on a row does the same.
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(400);
    await p.keyboard.type('subtitle');
    await p.waitForTimeout(500);
    // Round 9205: this row is found by its own name, not by where it sits - a finder list is reordered and filtered
    // by design, so a position is a claim the next added row can break (round 8991 is the guard for that rule).
    const secondLabel = await p.evaluate(() => {
      const row = [...document.querySelectorAll('#vpPalList .vp-pal-item')].find((r) => /Subtitle size key/i.test(r.textContent));
      return row ? row.textContent.trim().replace(/\s+/g, ' ').slice(0, 50) : null;
    });
    assert.ok(secondLabel, 'the "Subtitle size key" row is listed (' + secondLabel + ')');
    const scrollBefore2 = await p.evaluate(() => Math.round(window.scrollY));
    await p.evaluate(() => { const row = [...document.querySelectorAll('#vpPalList .vp-pal-item')].find((r) => /Subtitle size key/i.test(r.textContent)); if (row) row.click(); });
    await p.waitForTimeout(900);
    const afterClick = await pal();
    const landed2 = await p.evaluate(() => ({ scrollY: Math.round(window.scrollY), active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null }));
    assert.equal(afterClick.open, false, 'a click closes the finder too (the dialog leaves the page)');
    const landed2Toast = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : ''; });
    assert.ok(landed2.scrollY !== scrollBefore2 || landed2.active !== 'BODY' || /\w{4,}/.test(landed2Toast),
      'and it acted: scroll ' + scrollBefore2 + ' -> ' + landed2.scrollY + ', focus ' + landed2.active + ', note "' + landed2Toast + '"');

    // The pinned group: pin a row, reopen with an empty box, and the pinned row must still resolve.
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(400);
    await p.keyboard.type('subtitle');
    await p.waitForTimeout(500);
    const pinInfo = await p.evaluate(() => {
      const row = document.querySelector('#vpPalList .vp-pal-item');
      const pin = row ? row.querySelector('[class*="pin"], [data-pin], [aria-label*="pin" i]') : null;
      if (!pin) return { found: false, rowHtml: row ? row.innerHTML.slice(0, 200) : null };
      const label = row.textContent.trim().replace(/\s+/g, ' ').slice(0, 50);
      pin.click();
      return { found: true, label, pinCls: String(pin.className).slice(0, 30), pinTag: pin.tagName };
    });
    assert.equal(pinInfo.found, true, 'the row offers a pin control (row markup: ' + (pinInfo.rowHtml || '') + ')');
    await p.waitForTimeout(400);
    // Clear the box: the pinned group is what an empty finder shows.
    await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.waitForTimeout(700);
    const pinned = await pal();
    assert.ok(pinned.groups.some((g) => /pin/i.test(g)), 'an empty finder shows a pinned group (groups: ' + pinned.groups.join(' | ') + ')');
    const pinnedFirst = await p.evaluate(() => {
      const rows = [...document.querySelectorAll('#vpPalList .vp-pal-item')];
      return rows[0] ? { label: rows[0].textContent.trim().replace(/\s+/g, ' ').slice(0, 60), active: rows[0].className } : null;
    });
    assert.ok(pinnedFirst && new RegExp(pinInfo.label.split(' ')[0], 'i').test(pinnedFirst.label),
      'and the pinned row is in it ("' + (pinnedFirst ? pinnedFirst.label : '') + '" vs pinned "' + pinInfo.label + '")');
    const scrollBefore3 = await p.evaluate(() => Math.round(window.scrollY));
    await p.evaluate(() => { document.querySelector('#vpPalList .vp-pal-item').click(); });
    await p.waitForTimeout(900);
    const landed3 = await p.evaluate(() => ({ open: !!(document.getElementById('vpPal') && document.getElementById('vpPal').open), scrollY: Math.round(window.scrollY), active: document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : null }));
    assert.equal(landed3.open, false, 'the pinned row closes the finder when used');
    const toast3 = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : ''; });
    assert.ok(landed3.scrollY !== scrollBefore3 || landed3.active !== 'BODY' || /\w{4,}/.test(toast3),
      'and still acts: scroll ' + scrollBefore3 + ' -> ' + landed3.scrollY + ', focus ' + landed3.active + ', note "' + toast3 + '"');

    // And a row whose target is on screen must actually take the person there, not just answer: without this, three
    // rows that only raise a note would pass as working.
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(400);
    await p.keyboard.type('language');
    await p.waitForTimeout(600);
    const langRows = await p.evaluate(() => [...document.querySelectorAll('#vpPalList .vp-pal-item')].slice(0, 3).map((r) => r.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)));
    assert.ok(langRows.length > 0, 'the language rows are listed (' + langRows.join(' / ') + ')');
    const scrollBefore4 = await p.evaluate(() => Math.round(window.scrollY));
    await p.keyboard.press('Enter');
    await p.waitForTimeout(1000);
    const landed4 = await p.evaluate(() => {
      const a = document.activeElement;
      return { scrollY: Math.round(window.scrollY), active: a ? (a.id || a.tagName) : null, toast: (document.getElementById('vpToast') || {}).textContent.replace(/\s+/g, ' ').trim().slice(0, 80) };
    });
    assert.ok(landed4.scrollY !== scrollBefore4 || landed4.active !== 'BODY',
      'a row whose target is on screen moves the page or the focus: scroll ' + scrollBefore4 + ' -> ' + landed4.scrollY + ', focus ' + landed4.active + ', note "' + landed4.toast + '"');

    assert.equal(errors.length, 0, 'nothing threw (saw: ' + errors.slice(0, 2).join(' | ') + ')');
    await context.close();
    console.log('PASS the finder rows act: Ctrl+K opens with the caret in the box, typing lists ' + typed.rows + ' rows; Enter gave scroll ' +
      landed.scrollY + ' / focus ' + landed.active + ' / note "' + landed.toast + '"; the click gave scroll ' + landed2.scrollY + ' / focus ' +
      landed2.active + ' / note "' + landed2Toast + '"; and the pinned row "' + pinInfo.label + '" resolved from the pinned group with note "' + toast3 +
      '" (groups: ' + pinned.groups.join(' | ') + ').');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
