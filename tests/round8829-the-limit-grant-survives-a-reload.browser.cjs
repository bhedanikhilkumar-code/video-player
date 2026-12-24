// Round 8829: the limit card's answers are about today, so they survive a reload.
//
// Measured before: with today at 1900 seconds and a 30 minute limit, the card came up, "Keep watching today" closed
// it and the limit stayed off for that page - and a reload brought the card straight back, undoing the choice. The
// card's own words are "15 more minutes added for today" and "Limit off for the rest of today", so the promise was
// about the day, not about the tab. A phone that discards a background tab does this to a person without a reload.
//
// The grant now lives on the device with the day it was given for; a grant from an earlier day is no grant at all,
// and changing the limit in the Sleep card still clears it, because that is the person setting a new limit.
const assert = require('node:assert/strict');
const KEY = 'vp-stats.v1', GRANT = 'vp-dlim-grant.v1';
const dk = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const seed = (p) => p.evaluate(({ KEY, GRANT }) => {
  const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
  pr.dailyLimit = 30; pr.eyeRest = 0; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
  const st = JSON.parse(localStorage.getItem(KEY) || '{}');
  st.total = 1900; st.plays = 0; st.videos = st.videos || {}; st.days = st.days || {};
  const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  st.days[k] = 1900; localStorage.setItem(KEY, JSON.stringify(st));
  localStorage.removeItem(GRANT);
}, { KEY, GRANT });
const card = (p) => p.evaluate(() => ({ up: !!document.getElementById('vpLimit'), paused: document.querySelector('#lpVideo').paused }));
const play = async (p, pick, files) => {
  await pick([files[0]]); await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 5; v.play(); });
};
const boot2 = async (p) => { await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 }); };

require('./round445-harness.cjs')(async ({ p, boot, pick, files, errors }) => {
  await boot(); await seed(p); await boot2(p);

  // "Keep watching today", then a reload: the card must not come back the same day.
  await play(p, pick, files);
  await p.waitForTimeout(13000);
  assert.equal((await card(p)).up, true, 'the card came up over the limit');
  await p.evaluate(() => document.querySelector('#vpLimit [data-a="today"]').click());
  await p.waitForTimeout(900);
  assert.equal((await card(p)).up, false, 'and "Keep watching today" closed it');
  const grant = await p.evaluate(({ GRANT }) => JSON.parse(localStorage.getItem(GRANT) || 'null'), { GRANT });
  assert.ok(grant && grant.day === dk() && grant.secs > 0, `the grant was written down with today's date (${JSON.stringify(grant)})`);
  await boot2(p);
  await play(p, pick, files);
  await p.waitForTimeout(13000);
  assert.equal((await card(p)).up, false, 'after a reload the same day the limit stays off, as the card promised');
  assert.equal((await card(p)).paused, false, 'and the file keeps playing');

  // A grant from an earlier day is no grant: the card comes back.
  await p.evaluate(({ GRANT }) => { const g = JSON.parse(localStorage.getItem(GRANT)); g.day = '2020-01-01'; localStorage.setItem(GRANT, JSON.stringify(g)); }, { GRANT });
  await boot2(p);
  await play(p, pick, files);
  await p.waitForTimeout(13000);
  assert.equal((await card(p)).up, true, "yesterday's grant does not hold today");

  // "+15 min more" also survives a reload, and it is minutes, not the rest of the day.
  await p.evaluate(() => document.querySelector('#vpLimit [data-a="more"]').click());
  await p.waitForTimeout(900);
  const extra = await p.evaluate(({ GRANT }) => JSON.parse(localStorage.getItem(GRANT) || 'null'), { GRANT });
  assert.equal(extra.secs, 900, `"+15 min more" recorded fifteen minutes (${JSON.stringify(extra)})`);
  await boot2(p);
  await play(p, pick, files);
  await p.waitForTimeout(13000);
  assert.equal((await card(p)).up, false, 'and after a reload those fifteen minutes still count');

  // Setting a new limit in the Sleep card clears the grant, because that is a new limit.
  await p.evaluate(() => { const b = document.querySelector('#dlimChips .chip'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const cleared = await p.evaluate(({ GRANT }) => JSON.parse(localStorage.getItem(GRANT) || 'null'), { GRANT });
  assert.ok(cleared && cleared.secs === 0, `choosing a limit clears the grant (${JSON.stringify(cleared)})`);

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS round 8829: the limit card\'s grant is kept for the day it was given for - "Keep watching today" and "+15 min more" both survive a reload, yesterday\'s grant does not, and setting a new limit clears it');
});
