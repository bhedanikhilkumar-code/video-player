/* Round 8139 (w2): the shortcut sheet states numbers, and until now nothing checked them against what the
   keys actually do. Round 8124 checked that the digits survive translation; 8122 that every named key is
   bound; 8138 fixed the row that named a fixed step for a setting. This one drives the keys and compares
   the measured movement with the words on the sheet - the only check in this family that cannot be fooled
   by reading the source.
   Measured on a 35-second clip before writing the assertions: ArrowRight moves 10 (the default seek
   step), Shift+ArrowRight moves 1, L and J move 10, and the digits land on 0%, 10%, 50% and 90%.
   What the sheet says, and what this pins:
   - sc3 "J / L: 10 seconds" against the measured 10 in each direction.
   - sc28 "Shift + Left / Right: 1 second" against the measured 1.
   - sc6 "0 - 9: jump to 0% - 90%" against the measured 0% for 0 and 90% for 9, and the ends of the range
     are the ends of the range.
   - sc2 names the seek step and its allowed values rather than a fixed number (8138), so the check here
     is that the measured move is one of the values the row lists - true whatever the person has set.
   A row that states a number the keys do not move is the sc2 defect from round 8124, and it is the one
   kind of wrong number a translation check can never see. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

// The words on the sheet, read out of the markup, so the assertion compares behaviour with the page.
const row = (id) => { const m = src.match(new RegExp('<li id="' + id + '">([\\s\\S]*?)</li>')); assert.ok(m, 'the sheet has ' + id); return m[1].replace(/<[^>]+>/g, ''); };

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration) && v.duration > 5; }, null, { timeout: 30000 });
  const duration = await p.evaluate(() => document.querySelector('#lpVideo').duration);
  const seek = async (t) => { await p.evaluate((x) => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = x; }, t); await p.waitForTimeout(150); };
  const now = () => p.evaluate(() => document.querySelector('#lpVideo').currentTime);

  // J / L: the row states a number of seconds, and both keys must move exactly that.
  const stated = Number((row('sc3').match(/(\d+)\s*second/) || [])[1]);
  assert.ok(stated > 0, 'sc3 states a number of seconds: ' + row('sc3'));
  await seek(10); await p.keyboard.press('l'); const fwd = (await now()) - 10;
  await seek(10); await p.keyboard.press('j'); const back = 10 - (await now());
  assert.equal(Math.round(fwd), stated, 'L moves the seconds sc3 states: ' + fwd + ' vs ' + stated);
  assert.equal(Math.round(back), stated, 'J moves the seconds sc3 states: ' + back + ' vs ' + stated);

  // Shift + arrows: fixed at one second, and the row says one.
  const shiftStated = Number((row('sc28').match(/(\d+)\s*second/) || [])[1]);
  await seek(10); await p.keyboard.press('Shift+ArrowRight'); const fine = (await now()) - 10;
  assert.equal(Math.round(fine), shiftStated, 'Shift+Right moves the seconds sc28 states: ' + fine + ' vs ' + shiftStated);

  // 0 - 9: the row states a range, and the keys must reach both ends of it.
  const range = row('sc6').match(/(\d+)%\s*-\s*(\d+)%/);
  assert.ok(range, 'sc6 states a percentage range: ' + row('sc6'));
  await seek(1); await p.keyboard.press('0'); const pct0 = (await now()) / duration * 100;
  await seek(1); await p.keyboard.press('9'); const pct9 = (await now()) / duration * 100;
  assert.equal(Math.round(pct0), Number(range[1]), 'key 0 jumps to the start of the range sc6 states: ' + pct0);
  assert.equal(Math.round(pct9), Number(range[2]), 'key 9 jumps to the end of the range sc6 states: ' + pct9);

  // Arrows: the row names the seek step and the values it can take, so the move must be one of them.
  const allowed = (row('sc2').match(/\(([\d,\s]+)\s*(?:or\s*\d+\s*)?seconds\)/) || [])[1];
  assert.ok(allowed, 'sc2 names the values the seek step can take: ' + row('sc2'));
  const bracket = (row('sc2').match(/\(([^)]*seconds)\)/) || [])[1] || '';
  const values = (bracket.match(/\d+/g) || []).map(Number);
  await seek(10); await p.keyboard.press('ArrowRight'); const step = Math.round((await now()) - 10);
  assert.ok(values.indexOf(step) >= 0, 'Right moves one of the steps sc2 lists (' + values.join(', ') + '): ' + step);

  assert.deepEqual(errors, []);
  console.log('PASS the sheet matches what the keys do: J/L ' + stated + 's, Shift+arrow ' + shiftStated + 's, digits ' + range[1] + '-' + range[2] + '%, arrow ' + step + 's');
}).catch((e) => { console.error(e); process.exitCode = 1; });
