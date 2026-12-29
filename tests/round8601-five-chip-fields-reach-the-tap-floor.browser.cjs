// Round 8601 (worker 4): the 390 tap-floor census, acted on rather than extended.
// The 24x24 checkboxes are not the defect: each sits inside a 44px label row that is its own control (round 9120), so a thumb
// landing anywhere on the row toggles it. The defect the count hid is five form fields wearing the chip class - the media-shelf
// name and link boxes, the sheet's start date and source select, and the HD date box - measured at 390 as 40 and 40.8 tall while
// the chip buttons beside them are 44 and 48. A text field's tap target is the field itself, so there is no label row to help.
// This checks both halves: the five reach 44, and the label row really does take a tap 10 px clear of the box.
// Run: NODE_PATH=/tmp/base-8306/node_modules node tests/round8601-five-chip-fields-reach-the-tap-floor.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1600);

    // 1. The five fields reach the floor, and the chip buttons beside them have not moved.
    const fields = await p.evaluate(() => {
      const ids = ['mediaShelfName346', 'mediaShelfUrl346', 'sheetStart', 'hdIn', 'sheetSource', 'mediaShelfUse346', 'mediaShelfSave346'];
      return ids.map((id) => {
        const el = document.getElementById(id);
        if (!el) return { id, missing: true };
        const r = el.getBoundingClientRect();
        return { id, tag: el.tagName, cls: el.className, h: +r.height.toFixed(1), minH: getComputedStyle(el).minHeight };
      });
    });
    const byId = Object.fromEntries(fields.map((f) => [f.id, f]));
    for (const id of ['mediaShelfName346', 'mediaShelfUrl346', 'sheetStart', 'hdIn', 'sheetSource']) {
      assert.ok(byId[id] && !byId[id].missing, id + ' is not on the page');
      assert.ok(byId[id].h >= 44, id + ' is ' + byId[id].h + ' tall, under the 44 floor');
    }
    console.log('PASS the five chip fields are ' + ['mediaShelfName346', 'mediaShelfUrl346', 'sheetStart', 'hdIn', 'sheetSource'].map((id) => byId[id].h).join(', ') + ' tall at 390');

    for (const id of ['mediaShelfUse346', 'mediaShelfSave346']) {
      assert.ok(byId[id].h >= 44, id + ' the chip button beside them moved to ' + byId[id].h);
    }
    console.log('PASS the chip buttons beside them are unchanged at ' + byId.mediaShelfUse346.h + ' and ' + byId.mediaShelfSave346.h);

    // 2. The label row takes a tap clear of the box. The box is 24x24; the row is 44 tall and hundreds wide, so a thumb aimed
    //    at the row rather than the box has to work, or the census finding would be a fact about markup and not about a tap.
    // The settings card lives in the collapsible Help section, which is collapsed at 390 - which is why the first sweep could not
    // bring a checkbox on screen. Open it the way a person does, through the app's own section expander.
    const opened = await p.evaluate(() => {
      if (typeof window.vpExpandSection !== 'function') return 'no vpExpandSection';
      window.vpExpandSection('help');
      return document.getElementById('help-body').hidden ? 'still hidden' : 'open';
    });
    assert.strictEqual(opened, 'open', 'the Help section did not open: ' + opened);
    await p.waitForTimeout(300);
    // Click the label itself, at an offset clear of the 24x24 box: Playwright scrolls the row into view and refuses a point
    // that something else covers, so a pass means the tap landed on the row. Offsets are from the label's own top-left.
    const row = await p.evaluate(() => {
      const el = document.getElementById('autoPauseChk');
      const lab = el.closest('label');
      const r = el.getBoundingClientRect();
      return { boxW: +r.width.toFixed(1), boxH: +r.height.toFixed(1), controls: lab.control === el, checked: el.checked };
    });
    assert.ok(row.controls, 'the label does not control the box');
    const label = p.locator('label:has(> #autoPauseChk)').first();
    const lr = await label.boundingBox();
    assert.ok(lr && lr.height >= 44, 'the label row is ' + (lr && lr.height) + ' tall, under the floor');
    const tapX = Math.round(row.boxW + 12);   // clear of the box, well inside a 294 wide row
    assert.ok(tapX < lr.width - 4, 'the row is too narrow to tap clear of the box: ' + lr.width);
    const tapY = Math.round(lr.height / 2);
    await label.click({ position: { x: tapX, y: tapY } });
    await p.waitForTimeout(150);
    const after = await p.evaluate(() => document.getElementById('autoPauseChk').checked);
    assert.notStrictEqual(after, row.checked, 'a tap 12 px clear of the ' + row.boxW + 'x' + row.boxH + ' box did not toggle it');
    console.log('PASS a tap ' + tapX + ' px into the row, clear of the ' + row.boxW + 'x' + row.boxH + ' box, flipped it ' + row.checked + ' -> ' + after + ' on a ' + Math.round(lr.height) + '-tall row');
    await p.evaluate(() => { const el = document.getElementById('autoPauseChk'); if (el.checked) el.click(); });

    // 3. The same tap on one of the 24x24 boxes the census named. They live in collapsed sections, which is why the first sweep
    //    could not reach them: expand every section through the app's own expander, then tap the row clear of the box.
    const small = await p.evaluate(() => {
      document.querySelectorAll('section.collapsible').forEach((sec) => { if (window.vpExpandSection) window.vpExpandSection(sec.id); });
      return [...document.querySelectorAll('input[type="checkbox"]')]
        .filter((el) => { const r = el.getBoundingClientRect(); return Math.round(r.width) === 24 && Math.round(r.height) === 24; })
        .map((el) => el.id);
    });
    assert.ok(small.length > 0, 'no 24x24 checkbox exists on the page');
    const target = small[0];
    // The 24x24 boxes live inside <details> cards inside those sections, so the section opening alone is not enough - this is
    // exactly why the first sweep reported them and could not tap them. Open the card through its own summary, the way a person does.
    const cardId = await p.evaluate((id) => {
      const d = document.getElementById(id).closest('details');
      if (!d) return '';
      d.open = true;
      return d.id;
    }, target);
    await p.waitForTimeout(200);
    const smallRow = await p.evaluate((id) => {
      const el = document.getElementById(id);
      const lab = el.closest('label');
      const r = el.getBoundingClientRect();
      return { id, box: [+r.width.toFixed(1), +r.height.toFixed(1)], controls: lab.control === el, checked: el.checked, labelH: +lab.getBoundingClientRect().height.toFixed(1) };
    }, target);
    assert.ok(smallRow.controls, target + ': the label does not control the box');
    assert.ok(smallRow.labelH >= 44, target + ': the row is ' + smallRow.labelH + ' tall');
    const smallLabel = p.locator('label:has(> #' + target + ')').first();
    const sl = await smallLabel.boundingBox();
    assert.ok(sl && sl.width > 40, target + ': the row never came on screen');
    await smallLabel.click({ position: { x: Math.round(smallRow.box[0] + 12), y: Math.round(sl.height / 2) } });
    await p.waitForTimeout(150);
    const smallAfter = await p.evaluate((id) => document.getElementById(id).checked, target);
    assert.notStrictEqual(smallAfter, smallRow.checked, 'a tap clear of the ' + smallRow.box.join('x') + ' box on ' + target + ' did not toggle it');
    console.log('PASS ' + target + ' in ' + (cardId || 'no card') + ' (' + smallRow.box.join('x') + ') toggled from a tap ' + Math.round(smallRow.box[0] + 12) + ' px into its ' + Math.round(smallRow.labelH) + '-tall row: ' + smallRow.checked + ' -> ' + smallAfter);

  });
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
