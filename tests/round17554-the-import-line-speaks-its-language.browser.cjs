// Round 17554 (lane w30): the import result line reads as a sentence in Hindi and Gujarati.
//
// Measured on main by importing the app's own backup with the page in Hindi: "इम्पोर्ट किए 2 कतार में, 2 पसंदीदा और 0
// प्लेलिस्ट." - the verb in front of the numbers and then the locative ("in the queue") where a count word belongs.
// Gujarati read the same shape: "ઇમ્પોર્ટ થયા 2 કતારમાં, 2 મનપસંદ અને 0 પ્લેલિસ્ટ."
// The guard exports a backup from a seeded device, wipes it, imports that file in Hindi and in Gujarati, and holds the
// line to the fixed wording; English is held to its own sentence so the fragment fix cannot change it.
const assert = require('node:assert');
const fs = require('node:fs');
const harness = require('./round538-harness.cjs');

const seed = (p, lang, full) => p.evaluate(([lang, full]) => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, lowFxHinted: true, langPick360: true }));
  if (!full) return;
  const mk = (n, pre) => { const a = []; for (let i = 0; i < n; i++) a.push({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600, done: i % 3 === 0 }); return a; };
  localStorage.setItem('vp-library.v1', JSON.stringify({ queue: mk(2, 'q'), favs: mk(2, 'f'), later: mk(2, 'l'), hist: mk(3, 'h') }));
  localStorage.setItem('vp-marks.v1', JSON.stringify({ aaaaaaaaaaa: [{ t: 10 }, { t: 20 }] }));
  localStorage.setItem('vp-notes.v1', JSON.stringify({ aaaaaaaaaaa: 'one two' }));
}, [lang, full]);

const importIn = async (p, boot, lang, file) => {
  await seed(p, lang, false);
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);
  await p.locator('#libImportFile').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file) });
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    const c = document.querySelector('.vp-ask-card') || document.querySelector('#vpAskBg');
    if (!c) return;
    const yes = [...c.querySelectorAll('button')].filter((b) => !/Cancel|Not now|Close|रद्द|अभी नहीं|બંધ|રદ/i.test((b.textContent || '').trim()));
    const t = yes[yes.length - 1];
    if (t) t.click();
  }).catch(() => {});
  for (let i = 0; i < 8; i++) {
    await p.waitForTimeout(600);
    const r = await p.evaluate(() => { const el = document.getElementById('libBackupMsg'); return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : null; }).catch(() => null);
    if (r && r.length) return r;
  }
  return '';
};

const run = (lang, want) => async ({ p, boot }) => {
  await seed(p, lang, true);
  await boot();
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);
  const dlP = p.waitForEvent('download', { timeout: 15000 }).catch(() => null);
  await p.locator('#libExport').click({ timeout: 15000 }).catch(() => {});
  const dl = await dlP;
  assert.ok(dl, 'premise: the app exported its own backup: ' + lang);
  const file = fs.readFileSync(await dl.path(), 'utf8');
  const msg = await importIn(p, boot, lang, file);
  assert.ok(msg, 'premise: the import reported what it did: ' + lang);
  assert.match(msg, new RegExp(want.line), 'the import line does not read as a sentence in this language: ' + JSON.stringify(msg));
  for (const bad of want.notIn) assert.ok(msg.indexOf(bad) < 0, 'the import line still carries "' + bad + '": ' + JSON.stringify(msg));
  console.log('GREEN the-import-line-speaks-its-language', lang, '|', msg.slice(0, 120));
};

(async () => {
  await harness(run('en', { line: '^Imported 2 queued, 2 favourites and 0 playlists\\.', notIn: [] }));
  await harness(run('hi', { line: '^इम्पोर्ट किए: 2 कतार, 2 पसंदीदा और 0 प्लेलिस्ट\\.', notIn: ['कतार में,'] }));
  await harness(run('gu', { line: '^ઇમ્પોર્ટ થયા: 2 કતાર, 2 મનપસંદ અને 0 પ્લેલિસ્ટ\\.', notIn: ['કતારમાં,'] }));
})().catch((e) => { console.error('HARNESS-FAIL', e && e.message); process.exit(1); });
