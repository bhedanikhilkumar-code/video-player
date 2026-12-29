// Round 7638: with the on-screen keyboard up, a field the browser did not bring into view sits behind it, and
// the chip that commits it is then out of reach without dismissing the keyboard. The focus handler nudges the
// page only when the field is below the keyboard's top edge - the phones whose browser already pans the field
// into view must see no movement at all, because a second scroll there would fight the browser and jump the
// page. Headless Chromium cannot raise a real keyboard, so the keyboard is stood in for with the same
// --vp-kb variable and html.vp-kb-open class the note and the pill already key off.
// The handler is exercised with a dispatched focusin rather than a real focus(): a real focus also lets the
// browser scroll the field into view, which on a 44,000px page moves the page by itself and would be mistaken
// for the handler's work. A dispatched focusin runs the handler and nothing else.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  await p.setViewportSize({ width: 320, height: 568 });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await p.evaluate(() => { document.querySelectorAll('section.sec-collapsed .sec-toggle').forEach(b => b.click()); document.querySelectorAll('details:not([open]) > summary').forEach(s => s.click()); });
  await p.waitForTimeout(1000);
  const KB = 300;
  const kbOn = () => p.evaluate(k => { document.documentElement.style.setProperty('--vp-kb', k + 'px'); document.documentElement.classList.add('vp-kb-open'); }, KB);
  const kbOff = () => p.evaluate(() => { document.documentElement.classList.remove('vp-kb-open'); document.documentElement.style.setProperty('--vp-kb', '0px'); });
  const blur = () => p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });

  // ---- half one: a field already clear of the keyboard must not move the page ----
  await kbOn();
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  const clearY = await p.evaluate(() => Math.round(scrollY));
  const faq = await p.evaluate(() => {
    // put the field high on the screen, well clear of where the keyboard's top edge sits
    const el = document.getElementById('faqSearch');
    const top = el.getBoundingClientRect().top + scrollY;
    window.scrollTo(0, Math.max(0, top - 120));
    return Math.round(scrollY);
  });
  await p.waitForTimeout(250);
  const yBeforeClear = await p.evaluate(() => Math.round(scrollY));
  await p.evaluate(() => document.getElementById('faqSearch').dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
  await p.waitForTimeout(400);
  const afterClear = await p.evaluate(() => ({ y: Math.round(scrollY), r: (() => { const b = document.getElementById('faqSearch').getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom) }; })(), limit: innerHeight - 300 }));
  assert.ok(afterClear.r.bottom <= afterClear.limit, 'the FAQ search sits above the keyboard line for this half (' + JSON.stringify(afterClear) + ')');
  assert.equal(afterClear.y, yBeforeClear, 'a field already clear of the keyboard does not move the page (' + yBeforeClear + ' -> ' + afterClear.y + ')');
  await blur();

  // ---- half two: a field behind the keyboard is brought clear, with a margin ----
  const ySetup = await p.evaluate(() => {
    const el = document.getElementById('linkInput');
    // put the field just below the keyboard line, the state the browser failed to fix
    window.scrollTo(0, 0);
    const top = el.getBoundingClientRect().top + scrollY;
    window.scrollTo(0, Math.max(0, top - (innerHeight - 300) - 40));
    return { y: Math.round(scrollY) };
  });
  await p.waitForTimeout(300);
  const beforeFocus = await p.evaluate(() => { const b = document.getElementById('linkInput').getBoundingClientRect();
    return { y: Math.round(scrollY), top: Math.round(b.top), bottom: Math.round(b.bottom), limit: innerHeight - 300 }; });
  assert.ok(beforeFocus.bottom > beforeFocus.limit, 'the link field starts behind the keyboard for this half (' + JSON.stringify(beforeFocus) + ')');
  await p.evaluate(() => document.getElementById('linkInput').dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
  await p.waitForTimeout(500);
  const afterFocus = await p.evaluate(() => { const b = document.getElementById('linkInput').getBoundingClientRect();
    return { y: Math.round(scrollY), top: Math.round(b.top), bottom: Math.round(b.bottom), limit: innerHeight - 300 }; });
  assert.ok(afterFocus.y > beforeFocus.y, 'focusing a field behind the keyboard scrolls the page (' + beforeFocus.y + ' -> ' + afterFocus.y + ')');
  assert.ok(afterFocus.bottom <= afterFocus.limit, 'and the field ends clear of the keyboard (' + JSON.stringify(afterFocus) + ')');
  assert.ok(afterFocus.limit - afterFocus.bottom >= 8, 'with a margin under it (' + (afterFocus.limit - afterFocus.bottom) + 'px)');

  // ---- and with no keyboard measured, nothing moves at all ----
  await blur();
  await kbOff();
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(200);
  const noKb = await p.evaluate(() => {
    const el = document.getElementById('linkInput');
    const top = el.getBoundingClientRect().top + scrollY;
    window.scrollTo(0, Math.max(0, top - innerHeight + 60));
    return Math.round(scrollY);
  });
  await p.waitForTimeout(250);
  const yNoKb = await p.evaluate(() => Math.round(scrollY));
  await p.evaluate(() => document.getElementById('linkInput').dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => Math.round(scrollY)), yNoKb, 'with no keyboard up, focusing a field low on the screen does not scroll the page');
  console.log('PASS the keyboard nudges only the field it has to, and leaves a clear field and a keyboardless page alone');
});
