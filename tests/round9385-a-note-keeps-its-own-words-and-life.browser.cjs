// Round 9385: a note's words and its life come from the same call, and there is only ever one note element.
// Measured on unpatched main: opening a file with a saved place while another note held the line left the line
// showing the OTHER note's words with the resume note's ten-second life, and the document held two elements with
// id vpToast - the visible one carrying the previous sentence, the new one taking every later note. So the sentence
// that explains the position was painted into an element nobody could see, and a note queued behind the visible one
// never got its turn.
const assert = require('node:assert/strict');
// Round 11274 (worker 19): the fixture is built when the box does not have it. Before this, a box whose /tmp had been
// reset failed here with a TimeoutError on readyState - which read as the store never recovering, the opposite of what
// this guard proves. tests/soak-fixture.cjs says why it exists.
const A = require('./soak-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const snap = () => p.evaluate(() => {
    const el = document.getElementById('vpToast');
    const n = document.querySelectorAll('#vpToast').length;
    if (!el) return { n: n, vis: false, t: '', tms: '' };
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    return { n: n, vis: cs.display !== 'none' && Number(cs.opacity) > 0.05 && r.height > 0, t: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50), tms: el.style.getPropertyValue('--tms') };
  });
  const openOn = async () => { await p.locator('#lpFile').setInputFiles(A); await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 }); };
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800);
  await openOn();
  await p.evaluate(() => { lpVideo.currentTime = 40; lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(6000);
  await p.evaluate(() => { try { lpVideo.pause(); } catch (e) {} });
  await p.waitForTimeout(500);
  const place = await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'); const e = m[Object.keys(m)[0]]; return typeof e === 'number' ? e : e && e.t; });
  assert.ok(place >= 42, 'a place is saved (' + place + ')');
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800);
  // another note takes the line, then the file opens in the same breath - the order that split the line in two
  await p.evaluate(() => { window.toast('A note about something else', 4000); });
  await openOn();
  await p.waitForTimeout(1200);
  const after = await snap();
  assert.equal(after.n, 1, 'there is exactly one note element in the document (' + after.n + ')');
  assert.ok(/Back at/.test(after.t), 'the note on the line is the resume note, not the one before it (' + JSON.stringify(after) + ')');
  assert.equal(after.tms, '10000ms', 'and the line carries the resume note\'s own life, not the previous note\'s (' + after.tms + ')');
  // the note it displaced is still read afterwards
  let sawOther = /something else/.test(after.t);
  const t0 = Date.now();
  while (!sawOther && Date.now() - t0 < 16000) { const s = await snap(); if (s.vis && /something else/.test(s.t)) sawOther = true; await p.waitForTimeout(200); }
  assert.ok(sawOther, 'the note that was displaced still gets its turn (' + JSON.stringify(await snap()) + ')');
  console.log('PASS one note element, the resume note owns the line with its own 10 s life, and the displaced note is read after it');
}).catch(e => { console.error(e); process.exitCode = 1; });
