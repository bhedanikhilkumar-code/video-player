// Round 9476 (w2): the sleep timer's refusal was written to the card's own label, and while a timer runs the
// one-second tick repaints that label - so typing 999 with a timer going showed "Choose 1 to 720 whole minutes."
// for about a second and then the countdown. The person had just been told nothing, and the box looked ignored.
// Round 9023 had already moved the twelve-hour refusal to the sleep toast for exactly this reason; the range note
// and the missing-time note were left behind on the label. They use the same toast now.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { document.querySelectorAll('section.collapsible.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(500);

  const read = () => p.evaluate(() => ({ label: document.getElementById('sleepLabel').textContent,
    toast: (document.getElementById('vpToast') || {}).textContent || '' }));
  const startTimer = async (minutes) => {
    await p.evaluate((m) => { const f = document.getElementById('sleepMinutes'); f.value = m; document.getElementById('sleepStart').click(); }, String(minutes));
    await p.waitForTimeout(1300);
  };
  const tryMinutes = async (value) => {
    await p.evaluate((v) => { const f = document.getElementById('sleepMinutes'); f.value = v; document.getElementById('sleepStart').click(); }, value);
    await p.waitForTimeout(300);
    const soon = await read();
    await p.waitForTimeout(1600);           // two ticks of the running countdown
    return { soon, later: await read() };
  };

  // No timer running: the note is there and stays there.
  const idle = await tryMinutes('999');
  assert.ok(/1 to 720/.test(idle.later.toast) || /1 to 720/.test(idle.later.label), 'en: the range is said when nothing is running (' + JSON.stringify(idle.later) + ')');

  // A timer running: the note has to outlive the countdown repaint.
  await startTimer(30);
  const busy = await tryMinutes('999');
  assert.ok(/1 to 720/.test(busy.soon.toast), 'en: the range is said at once (' + JSON.stringify(busy.soon) + ')');
  assert.ok(/1 to 720/.test(busy.later.toast), 'en: the range is still on screen after the countdown repaints (' + JSON.stringify(busy.later) + ')');
  assert.ok(/Pauses in/.test(busy.later.label), 'en: the countdown is what the label says (' + busy.later.label + ')');

  // The same for a clock time that was never picked.
  await p.evaluate(() => { const t = document.getElementById('sleepAtTime'); if (t) t.value = ''; const b = document.getElementById('sleepAtBtn'); if (b) b.click(); });
  await p.waitForTimeout(1900);
  const at = await read();
  assert.ok(/time first/i.test(at.toast), 'en: the missing time is said on the toast (' + JSON.stringify(at) + ')');

  // And in Hindi, which is what the card's other notes already do.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await startTimer(30);
  const hi = await tryMinutes('999');
  assert.ok(/[\u0900-\u097F]/.test(hi.later.toast) && /720/.test(hi.later.toast), 'hi: the range note is Hindi and survives the repaint (' + JSON.stringify(hi.later) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the sleep timer says why it refused, and the note outlives the countdown repaint');
}).catch((e) => { console.error(e); process.exitCode = 1; });
