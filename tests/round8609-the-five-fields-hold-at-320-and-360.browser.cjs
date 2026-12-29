// Round 8609: the rule that raised the five chip fields is unconditional, so 320 and 360 inherit it - and nobody had looked at those
// widths. This is the measurement, not a fix: at 320x568 and 360x640 the five fields have to be 44 tall and a tap clear of a 24x24
// box has to still flip it from its row, or the rule only works at the width it was written for.
// Run: NODE_PATH=/tmp/base-8306/node_modules node tests/round8609-the-five-fields-hold-at-320-and-360.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const FIELDS = ['mediaShelfName346', 'mediaShelfUrl346', 'sheetStart', 'hdIn', 'sheetSource'];

(async () => {
  await harness(async ({ p }) => {
    for (const [w, h] of [[320, 568], [360, 640]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1500);

      const heights = await p.evaluate((ids) => ids.map((id) => {
        const el = document.getElementById(id);
        return el ? +el.getBoundingClientRect().height.toFixed(1) : null;
      }), FIELDS);
      FIELDS.forEach((id, i) => {
        assert.ok(heights[i] !== null, id + ' is not on the page at ' + w);
        assert.ok(heights[i] >= 44, id + ' is ' + heights[i] + ' tall at ' + w + ', under the 44 floor');
      });
      const noSideways = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      assert.ok(noSideways, 'the page scrolls sideways at ' + w);
      console.log('PASS at ' + w + 'x' + h + ' the five fields are ' + heights.join(', ') + ' and the page does not scroll sideways');

      // A tap on a 24x24 box's row still flips it, through both openers.
      const target = await p.evaluate(() => {
        document.querySelectorAll('section.collapsible').forEach((sec) => { if (window.vpExpandSection) window.vpExpandSection(sec.id); });
        const el = [...document.querySelectorAll('input[type="checkbox"]')].find((b) => {
          const r = b.getBoundingClientRect();
          return Math.round(r.width) === 24 && Math.round(r.height) === 24;
        });
        if (!el) return null;
        const d = el.closest('details');
        if (d) d.open = true;
        const lab = el.closest('label');
        return { id: el.id, box: +el.getBoundingClientRect().width.toFixed(1), rowH: +lab.getBoundingClientRect().height.toFixed(1), checked: el.checked, controls: lab.control === el };
      });
      assert.ok(target, 'no 24x24 checkbox at ' + w);
      assert.ok(target.controls, target.id + ': the label does not control the box at ' + w);
      assert.ok(target.rowH >= 44, target.id + ': the row is ' + target.rowH + ' tall at ' + w);
      const label = p.locator('label:has(> #' + target.id + ')').first();
      const lb = await label.boundingBox();
      assert.ok(lb && lb.width > 40, target.id + ': the row never came on screen at ' + w);
      await label.click({ position: { x: Math.round(target.box + 12), y: Math.round(lb.height / 2) } });
      await p.waitForTimeout(150);
      const after = await p.evaluate((id) => document.getElementById(id).checked, target.id);
      assert.notStrictEqual(after, target.checked, 'a tap clear of the ' + target.box + ' box on ' + target.id + ' did not toggle it at ' + w);
      console.log('PASS at ' + w + ' a tap ' + Math.round(target.box + 12) + ' px into ' + target.id + "'s " + Math.round(target.rowH) + '-tall row flipped it ' + target.checked + ' -> ' + after);
    }
  });
})().catch((e) => { console.error('FAILED', e && e.message); process.exit(1); });
