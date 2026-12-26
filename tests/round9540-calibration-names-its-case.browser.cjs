// Round 9540 (w2): the calibration card names the one thing that is wrong.
//
// Measured on main: two identical line starts, two times the wrong way round, and two equal times all printed the same
// sentence - "Choose two increasing line starts and video times. Timing scale must be between 0.25 and 4." - whose second
// half was about a scale the card had not computed yet, since it refuses before it gets there.
//
// Each case names itself now, from one function per check, and the negative-time sentence is the one round 9534 added for
// the workbench rather than a second copy of the same words.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'round9540-'));
fs.writeFileSync(path.join(DIR, 'a.vtt'), fs.readFileSync(path.join(__dirname, 'cues9527.vtt'), 'utf8'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    ['transcriptCard261', 'calibration263'].forEach((id) => { const c = document.getElementById(id); if (c) c.open = true; });
  });
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'a.vtt'));
  await p.waitForTimeout(1200);
  const msg = () => p.evaluate(() => ((document.getElementById('caMsg263') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const run = async (one, t1, two, t2) => {
    await p.evaluate((v) => {
      const set = (id, val) => { const el = document.getElementById(id); if (el) { el.value = String(val); el.dispatchEvent(new Event('input', { bubbles: true })); } };
      set('caOne263', v.one); set('caTimeOne263', v.t1); set('caTwo263', v.two); set('caTimeTwo263', v.t2);
      const b = document.getElementById('caPreview263'); if (b) b.click();
    }, { one: one, t1: t1, two: two, t2: t2 });
    await p.waitForTimeout(500);
    return msg();
  };

  assert.equal(await run(2, 0.2, 2, 1.0), 'The second line has to start after the first.', 'the same line twice names the line order');
  assert.equal(await run(1, 1.0, 3, 0.2), 'The second video time has to be after the first.', 'times the wrong way round name the times');
  assert.equal(await run(1, 0.5, 3, 0.5), 'The second video time has to be after the first.', 'two equal times name the times too');
  assert.equal(await run(1, -1, 3, 1.0), 'A time cannot be negative.', 'a negative time is the sentence the workbench already uses');
  assert.equal(await run(1, 0.2, 3, 400), 'Those two points give a timing scale outside 0.25 to 4.', 'an unusable scale names the scale');

  // On a Hindi page the sentence is Hindi, like the rest of the card.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    ['transcriptCard261', 'calibration263'].forEach((id) => { const c = document.getElementById(id); if (c) c.open = true; });
  });
  await p.waitForTimeout(700);
  await p.locator('#trFile261').setInputFiles(path.join(DIR, 'a.vtt'));
  await p.waitForTimeout(1200);
  const hi = await run(2, 0.2, 2, 1.0);
  assert.ok(/[\u0900-\u097F]/.test(hi), 'on a Hindi page the refusal is in Hindi ("' + hi + '")');

  assert.deepEqual(errors, []);
  console.log('PASS the calibration card names the one condition that failed, in the page\'s language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
