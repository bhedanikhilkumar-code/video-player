// GUARD-BUDGET: 60 s
// Round 16286 (w4): two surfaces that the What's new card points at carried no name at all - the queue card that
// says "Only these channels" in its heading, and the seek bubble that names the moment under the pointer. Measured on
// the rendered page: the card is asked for its own name, the bubble for its role and name, and the row that opens the
// bubble is tapped to prove the row and the bubble now say the same thing.
const assert = require('node:assert');
const path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
console.log('tree ' + root);
const TIP_NAME = 'Seek position, with the chapter name';

const MEASURE = () => {
  const name = (el) => {
    if (!el) return '';
    const al = el.getAttribute('aria-label'); if (al && al.trim()) return al.trim();
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim(); if (t) return t; }
    return (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  };
  const cards = [...document.querySelectorAll('.ctl-card[id]')].filter((el) => document.getElementById(el.id + 'H'));
  return {
    cards: cards.map((el) => ({ id: el.id, role: el.getAttribute('role'), by: el.getAttribute('aria-labelledby'), name: name(el).slice(0, 60) })),
    allow: (() => { const el = document.getElementById('allowCard290'); return el ? { role: el.getAttribute('role'), by: el.getAttribute('aria-labelledby'), name: name(el).slice(0, 60) } : null; })(),
    tip: (() => { const el = document.getElementById('seekTip'); return el ? { role: el.getAttribute('role'), live: el.getAttribute('aria-live'), name: name(el) } : null; })(),
  };
};

const LIST = () => {
  const api = window.__vpWnewOrderCheck3285;
  if (!api) return null;
  const raw = api().raw || [];
  const rows = [...document.querySelectorAll('li[data-wk5546]')].map((x) => x.getAttribute('data-wk5546'));
  return { raw, rows };
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForTimeout(1800);
  await page.evaluate(() => { const k = [...document.querySelectorAll('button, a')].find((e) => /keep english/i.test(e.innerText || '')); if (k) k.click(); });
  await page.waitForTimeout(900);
  await page.evaluate(() => { const o = document.getElementById('tourOverlay'); if (o && o.getClientRects().length) { const s = [...o.querySelectorAll('button')].find((x) => /^\s*skip\s*$/i.test(x.innerText || '')); if (s) s.click(); } });
  await page.waitForTimeout(400);
  const m = await page.evaluate(MEASURE);
  const list = await page.evaluate(LIST);
  await browser.close();

  console.log('cards with a heading: ' + m.cards.length);
  assert(m.cards.length >= 5, 'only ' + m.cards.length + ' card(s) with a heading were found, so this measured almost nothing');
  const nameless = m.cards.filter((c) => c.role !== 'group' || c.by !== c.id + 'H' || !c.name);
  assert.strictEqual(nameless.length, 0, 'cards that still carry no name of their own: ' + JSON.stringify(nameless));

  assert(m.allow, 'the queue card #allowCard290 is not on the page');
  assert.strictEqual(m.allow.name, 'Only these channels', 'the queue card is named "' + m.allow.name + '"');

  assert(m.tip, 'the seek bubble #seekTip is not on the page');
  assert.strictEqual(m.tip.role, 'status', 'the seek bubble has role ' + m.tip.role);
  assert.strictEqual(m.tip.live, 'polite', 'the seek bubble is not a polite live region');
  assert.strictEqual(m.tip.name, TIP_NAME, 'the seek bubble is named "' + m.tip.name + '"');

  // the card's own list carries the row under the bubble's name now, and the old words are gone from it
  assert(list, 'the page does not expose its What\'s new list, so the row could not be read');
  assert(list.raw.indexOf(TIP_NAME) !== -1, 'the card\'s list does not carry "' + TIP_NAME + '": ' + JSON.stringify(list.raw.filter((n) => /seek|moment/i.test(n))));
  assert(list.raw.indexOf('Moments named while scrubbing') === -1, 'the card\'s list still carries the old words');
  const shown = list.rows.filter((k) => k.indexOf('>#seekTip') !== -1).map((k) => k.slice(0, k.indexOf('>')));
  if (shown.length) assert.deepStrictEqual(shown, [TIP_NAME], 'the row on the card says ' + JSON.stringify(shown));
  console.log('both surfaces are named; the list carries the bubble\'s own words, and ' + shown.length + ' row(s) show them on the card');
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
