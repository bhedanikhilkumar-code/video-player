// Round 9213: every caption look choice the chips offer is a value the loader keeps.
//
// The caption look is four chip rows - size, background, font, position - and each row's values are written into
// the player store by the chip and read back through an explicit set of accepted values at load. Two lists, one
// written by hand each time somebody adds an option. Round 9210 was the same drift in the speed row: the chips
// went to 4 and the loader stopped at 3, so the choice was saved and thrown away.
//
// The static half reads the option values out of the arrays the chip rows are built from and the accepted sets
// out of the loader, and fails naming the option that would not survive. The live half clicks the last option in
// each of the four rows, reloads, and reads the store back, which covers the size row whose values are not a
// single array.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function optionValues(name) {
  const at = src.indexOf('var ' + name + ' = [[');
  assert.ok(at > 0, 'the ' + name + ' list was found');
  const block = src.slice(at, src.indexOf('];', at));
  return [...block.matchAll(/\[\s*"([^"]*)"\s*,/g)].map((m) => m[1]).filter((v) => v !== '');
}
function accepted(field) {
  const m = src.match(new RegExp('sv\\.' + field + '\\s*===\\s*"[^"]+"(?:\\s*\\|\\|\\s*sv\\.' + field + '\\s*===\\s*"[^"]+")*'));
  assert.ok(m, 'the accepted set for ' + field + ' was found');
  return [...m[0].matchAll(/===\s*"([^"]+)"/g)].map((x) => x[1]);
}

const rows = [['BG', 'ccBg'], ['POS', 'ccPos'], ['FONTS', 'ccFont']];
const dropped = [];
rows.forEach(([list, field]) => {
  const ok = accepted(field);
  optionValues(list).forEach((v) => { if (ok.indexOf(v) === -1) dropped.push(list + ' option "' + v + '" is not in the set cc' + field.slice(2) + ' accepts (' + ok.join(', ') + ')'); });
});
assert.deepEqual(dropped, [], 'every caption look option the chips offer is one the loader keeps: ' + dropped.join(' | '));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'en'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const chose = await p.evaluate(() => {
    const out = [];
    ['lpSubBgs', 'lpSubSizes', 'lpSubFont356', 'lpSubPos356'].forEach((id) => {
      const host = document.getElementById(id);
      const btns = host ? [...host.querySelectorAll('button')] : [];
      if (btns.length < 2) { out.push({ id, missing: true }); return; }
      const last = btns[btns.length - 1];
      last.click();
      out.push({ id, value: last.dataset ? last.dataset.value : null });
    });
    return out;
  });
  assert.deepEqual(chose.filter((c) => c.missing || !c.value), [], 'each caption look row offers at least two options (' + JSON.stringify(chose) + ')');
  await p.waitForTimeout(400);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-lp.v1') || 'null'));
  const FIELDS = { lpSubBgs: 'ccBg', lpSubSizes: 'ccSize', lpSubFont356: 'ccFont', lpSubPos356: 'ccPos' };
  chose.forEach((c) => assert.equal(saved[FIELDS[c.id]], c.value, c.id + ' saved the value it offers (' + saved[FIELDS[c.id]] + ' vs ' + c.value + ')'));

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-lp.v1') || 'null'));
  const lost = chose.filter((c) => after[FIELDS[c.id]] !== c.value).map((c) => FIELDS[c.id] + ' = "' + c.value + '" came back as ' + JSON.stringify(after[FIELDS[c.id]]));
  assert.deepEqual(lost, [], 'every caption look choice survives a reload: ' + lost.join(' | '));

  assert.deepEqual(errors, []);
  console.log('PASS every caption look choice survives a reload');
}).catch((e) => { console.error(e); process.exitCode = 1; });
