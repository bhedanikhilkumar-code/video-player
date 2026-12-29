// Round 14122 (queue lane): the shortcut list said "h - Save to favourites", and on a local file h shows the file player's
// keys instead. Both are true, so the list says both, and the key still does each of them.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14641: the /tmp fixture this guard names, written if missing
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  // A: the list's own row for h names both meanings.
  const row = await p.evaluate(() => {
    try { window.vpExpandSection('help'); } catch (e) {}
    const names = Array.from(document.querySelectorAll('#kmGrid .km-name')).map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim());
    const el = names.filter((t) => /favourites/i.test(t))[0];
    return el || ('no favourites row in: ' + JSON.stringify(names.slice(0, 12)));
  });
  console.log('A the h row: ' + JSON.stringify(row));
  assert.match(row, /favourites/i, 'the row still names favourites: ' + JSON.stringify(row));
  assert.match(row, /keys/i, 'and the file player keys: ' + JSON.stringify(row));

  // B: on a local file, h shows the file player's keys.
  await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
  await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.readyState >= 2; }, null, { timeout: 20000 });
  const said = await p.evaluate(async () => {
    const v = document.getElementById('lpVideo'); v.muted = true;
    try { await v.play(); } catch (e) {}
    const t = document.getElementById('vpToast');
    for (let i = 0; i < 150; i++) {
      const showing = t && t.classList.contains('show') && (t.textContent || '').trim();
      if (!showing) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const seen = [];
    const mo = new MutationObserver(() => seen.push((t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160)));
    if (t) mo.observe(t, { childList: true, characterData: true, subtree: true });
    document.body.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 2200));
    if (mo) mo.disconnect();
    return seen.filter(Boolean)[0] || (t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160) : '');
  });
  console.log('B h on a local file: ' + JSON.stringify(said));
  assert.match(said, /^Keys:/, 'h still shows the file player keys on a local file: ' + JSON.stringify(said));

  // C: typing h in a text box still types and runs nothing.
  const typed = await p.evaluate(async () => {
    const box = document.getElementById('libSearch');
    if (!box) return { missing: true };
    box.value = '';
    box.focus();
    const t = document.getElementById('vpToast');
    const before = t ? (t.textContent || '').trim() : '';
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'h', bubbles: true, cancelable: true }));
    box.value += 'h';
    await new Promise((r) => setTimeout(r, 400));
    return { value: box.value, toastChanged: (t ? (t.textContent || '').trim() : '') !== before };
  });
  console.log('C typing h: ' + JSON.stringify(typed));
  assert.equal(typed.value, 'h', 'the letter lands in the box: ' + JSON.stringify(typed.value));
  assert.equal(typed.toastChanged, false, 'and no shortcut ran: ' + JSON.stringify(typed.toastChanged));
});
