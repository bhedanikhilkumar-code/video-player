// Round ROUND (w29): the queue row's swipe says how far it must go - 100 px removes, a shorter one springs back.
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));
const fail = (m) => { console.error('FAIL ' + m); process.exitCode = 1; };
const row = (id) => ({ id, title: id, ts: Date.now(), t: 0, dur: 600, done: false });
(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.evaluate(() => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qvid0000001', title: 'one', ts: Date.now(), t: 0, dur: 600, done: false }, { id: 'qvid0000002', title: 'two', ts: Date.now(), t: 0, dur: 600, done: false }], favs: [], later: [], hist: [], qcur: 0 }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([]));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1700);
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));
    await p.waitForTimeout(400);
    const state = () => p.evaluate(() => {
      const q = JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || [];
      const vis = (e) => !!e && (e.offsetParent !== null || e.getClientRects().length > 0);
      const t = document.getElementById('vpToast');
      return { ids: q.map(x => x.id), rows: document.querySelectorAll('#queueList li.lib-item').length, note: t && vis(t) ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    });
    const swipe = (dist, pid) => p.evaluate(({ dist, pid }) => {
      const li = document.querySelector('#queueList li.lib-item');
      if (!li) return 'no row';
      const r = li.getBoundingClientRect();
      const x0 = r.left + 30, y0 = r.top + r.height / 2;
      const ev = (type, x, buttons) => new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: pid, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y0, buttons });
      li.dispatchEvent(ev('pointerdown', x0, 1));
      li.dispatchEvent(ev('pointermove', x0 - dist / 2, 1));
      li.dispatchEvent(ev('pointermove', x0 - dist, 1));
      li.dispatchEvent(ev('pointerup', x0 - dist, 0));
      return 'sent';
    }, { dist, pid });
    const before = await state();
    if (before.ids.length !== 2) fail('the queue did not start with two rows: ' + JSON.stringify(before));
    await swipe(40, 21);
    await p.waitForTimeout(900);
    const short = await state();
    if (short.ids.length !== 2) fail('a 40 px swipe removed a row (' + JSON.stringify(short) + ') - a shorter one must spring back');
    if (!short.ids.includes('qvid0000001')) fail('the short swipe lost the first row: ' + JSON.stringify(short));
    await swipe(130, 22);
    await p.waitForTimeout(1200);
    const long = await state();
    if (long.ids.length !== 1 || long.ids[0] !== 'qvid0000002') fail('a 130 px swipe did not remove the first row: ' + JSON.stringify(long));
    if (long.rows !== 1) fail('the removed row is still drawn: ' + JSON.stringify(long));
    if (!/undo/i.test(long.note)) fail('the removal did not offer the undo: ' + JSON.stringify(long.note));
    console.log('ok ' + JSON.stringify({ short: short.ids.length, long: long.ids, note: long.note.slice(0, 60) }));
  });
})().catch(e => { console.error('ERR ' + (e && e.stack || e)); process.exit(1); });
