// Round 9358: two accessibility lines read off the DOM.
//
// "Colour-blind safe look (safe accent pair, active states also underlined)" - the accent becomes the safe pair and an
// active control that carried no underline before carries one.
// "App color ... Changes the main accent color of the app. Saved on this device." - a picked colour becomes the accent
// and is still there after a reload.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const accent = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  // The picked colour is carried on the page as data-accent; --accent is only the safe look's own variable.
  const picked = () => p.evaluate(() => document.documentElement.getAttribute('data-accent'));
  const activeDeco = () => p.evaluate(() => {
    const el = document.querySelector('[aria-pressed="true"]') || document.querySelector('.chip.active');
    return el ? { id: el.id, deco: getComputedStyle(el).textDecorationLine } : null;
  });

  const beforeDeco = await activeDeco();
  assert.ok(beforeDeco, 'there is an active control to read');
  assert.notEqual(beforeDeco.deco, 'underline', 'it carries no underline before the safe look (' + beforeDeco.deco + ')');

  await p.evaluate(() => { const c = document.getElementById('cbSafe296'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(500);
  const safe = await p.evaluate(() => document.documentElement.classList.contains('cb-safe'));
  assert.equal(safe, true, 'the safe look marks the page');
  const safeAccent = await accent();
  assert.match(safeAccent, /^#[0-9a-f]{6}$/i, 'and sets a safe accent pair (' + safeAccent + ')');
  const afterDeco = await activeDeco();
  assert.equal(afterDeco.deco, 'underline', 'and the active control is underlined (' + afterDeco.deco + ')');

  // The accent picker, with the safe look off so the picker is what decides.
  await p.evaluate(() => { const c = document.getElementById('cbSafe296'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(400);
  const dot = await p.evaluate(() => {
    const row = document.getElementById('accentRow');
    const b = row && [...row.children].find((x) => !x.classList.contains('active'));
    if (!b) return null;
    b.click();
    return b.dataset.value || b.getAttribute('data-value');
  });
  await p.waitForTimeout(600);
  assert.ok(dot, 'the accent row offers a colour to pick');
  const chosen = await picked();
  assert.equal(String(chosen), String(dot), 'the picked colour becomes the accent (' + chosen + ')');

  await boot();
  await p.waitForTimeout(700);
  const reloaded = await picked();
  assert.equal(String(reloaded), String(dot), 'and it is still there after a reload (' + reloaded + ')');

  console.log('Round 9358: the safe look set ' + safeAccent + ' and underlined the active control (' + beforeDeco.deco + ' -> ' + afterDeco.deco + '); the picked accent ' + dot + ' was applied and survived a reload');
  process.exit(0);
});
