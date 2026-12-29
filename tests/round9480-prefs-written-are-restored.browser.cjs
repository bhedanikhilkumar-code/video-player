// Round 9480 (w2): the press-reload-compare sweep, kept as a test, in two halves.
//
// Round 9479 came out of pressing every pressed control once, reloading and comparing.
//
// HALF ONE - every pressed control either writes something or is named as session state. A control that writes
// nothing at all, across every store the app keeps, is either session state (a mode, a one-shot action, a filter
// that lives as long as the search) or a control that should be storing its state and is not - which is exactly
// round 9479's bug. The eight below are session state, each with the reason; a ninth appearing means either a
// new session control to add with its reason, or a real defect caught before a person finds it.
//
// HALF TWO - every preference a control writes comes back after a reload. The other half of 9479's sweep cannot
// be swept this way (a control that never stores anything writes nothing to lose), which is why half one exists.
const assert = require('node:assert/strict');

// Pressed controls that write nothing, and why that is right for each.
const SESSION_ONLY = {
  carBtn287: 'car mode is a display mode for this session, not a preference',
  guestBtn339: 'a guest session is meant to leave nothing behind',
  libNotesBtn: 'a filter inside the library search, alive only while the search is',
  qPlFeedBtn311: 'nothing to choose until a playlist exists, so the first press has nothing to store',
  stopAfterBtn: 'one shot for the playback that is running',
  qEndAlertBtn355: 'needs notification permission, which this run cannot grant',
  laterArchBtn388: 'opens the archive shelf, a view that resets',
  remNtf521: 'needs notification permission, which this run cannot grant'
};

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  const stores = () => p.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); o[k] = localStorage.getItem(k); } return o; });
  const prefsFlat = async () => {
    const raw = await p.evaluate(() => localStorage.getItem('vp-prefs.v1'));
    const flat = (o, pre, out) => { Object.keys(o || {}).forEach((k) => { const v = o[k], kk = pre ? pre + '.' + k : k; if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, kk, out); else out[kk] = JSON.stringify(v); }); return out; };
    return flat(JSON.parse(raw || '{}'), '', {});
  };
  const openAll = () => p.evaluate(() => {
    document.querySelectorAll('section.collapsible.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
  });
  const press = (id) => p.evaluate((i) => { const b = document.getElementById(i); if (b && !b.disabled) b.click(); }, id);

  await openAll();
  await p.waitForTimeout(700);
  const all = await p.evaluate(() => [...document.querySelectorAll('[aria-pressed]')]
    .filter((b) => b.tagName === 'BUTTON' && b.id && b.getBoundingClientRect().height > 0).map((b) => b.id));
  const enabled = [];
  for (const id of all) if (!(await p.evaluate((i) => { const b = document.getElementById(i); return !b || b.disabled; }, id))) enabled.push(id);
  assert.ok(enabled.length > 30, 'there are controls to press (' + enabled.length + ')');

  // HALF ONE: who writes nothing.
  const silent = [];
  for (const id of enabled) {
    const before = await stores();
    await press(id);
    await p.waitForTimeout(40);
    const after = await stores();
    const wrote = Object.keys(after).some((k) => after[k] !== before[k]);
    if (!wrote) silent.push(id);
    else { await press(id); await p.waitForTimeout(20); }
    await p.keyboard.press('Escape');
  }
  const unnamed = silent.filter((id) => !SESSION_ONLY[id]);
  assert.deepEqual(unnamed, [], 'every pressed control either writes something or is named as session state');
  const stale = Object.keys(SESSION_ONLY).filter((id) => silent.indexOf(id) < 0);
  assert.deepEqual(stale, [], 'every control named as session state was actually pressed and wrote nothing');

  // HALF TWO: everything written comes back.
  const before = await prefsFlat();
  for (const id of enabled) { await press(id); await p.waitForTimeout(25); await p.keyboard.press('Escape'); }
  await p.waitForTimeout(400);
  const after = await prefsFlat();
  const changed = Object.keys(after).filter((k) => after[k] !== before[k]);
  assert.ok(changed.length > 20, 'the sweep moved a real share of the preferences (' + changed.length + ' keys)');

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  // Comparing the stored copy straight after a reload proves nothing: the app only writes that store when a
  // preference changes, so the copy from before the reload is still sitting there. One control pressed twice
  // makes the app write its in-memory preferences again, and that is what gets read.
  await p.evaluate(() => { const b = document.getElementById('statsPlaysBtn'); if (b) { b.click(); b.click(); } });
  await p.waitForTimeout(400);
  const reloaded = await prefsFlat();
  const lost = changed.filter((k) => reloaded[k] !== after[k]);
  assert.deepEqual(lost.map((k) => k + ': was ' + after[k] + ', came back ' + reloaded[k]), [],
    'every preference a control wrote came back after the reload');

  assert.deepEqual(errors, []);
  console.log('PASS ' + enabled.length + ' pressed controls: ' + silent.length + ' write nothing and all are named as session state; '
    + changed.length + ' preference keys were written and every one came back after a reload');
}).catch((e) => { console.error(e); process.exitCode = 1; });
