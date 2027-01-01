// GUARD-BUDGET: 120 s
// Round 16261 (w4): every control a person can reach has a name a screen reader can say, and every word on the page is
// readable against what is behind it. Measured on the rendered page, because a name can come from a label, a title, an
// image alt or the text inside the control, and only the browser knows which of those is true.
const assert = require('node:assert');
const path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

const NAMED = () => {
  const name = (el) => {
    const al = el.getAttribute('aria-label'); if (al && al.trim()) return al.trim();
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ').trim(); if (t) return t; }
    const ti = el.getAttribute('title'); if (ti && ti.trim()) return ti.trim();
    if (el.id) { const l = document.querySelector('label[for="' + el.id + '"]'); if (l && (l.innerText || l.textContent || '').trim()) return (l.innerText || l.textContent).trim(); }
    const w = el.closest('label'); if (w && (w.innerText || w.textContent || '').trim()) return (w.innerText || w.textContent).trim();
    const txt = (el.innerText || el.textContent || '').trim(); if (txt) return txt;
    const img = el.querySelector('img[alt]'); if (img && img.alt.trim()) return img.alt.trim();
    const svg = el.querySelector('svg title'); if (svg && svg.textContent.trim()) return svg.textContent.trim();
    return '';
  };
  const all = [...document.querySelectorAll('button, [role="button"], input, select, textarea, a[href]')];
  const vis = all.filter((el) => el.offsetParent !== null || el.getClientRects().length);
  return vis.filter((el) => !name(el)).map((el) => el.tagName.toLowerCase() + '#' + (el.id || el.className || '?'));
};

const CONTRAST = () => {
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const parse = (s) => {
    let m = (s || '').match(/rgba?\(([^)]+)\)/);
    if (m) { const n = m[1].split(',').map(Number); return { rgb: n.slice(0, 3), a: n.length > 3 ? n[3] : 1 }; }
    m = (s || '').match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/);
    if (m) return { rgb: [1, 2, 3].map((i) => Math.round(Number(m[i]) * 255)), a: m[4] === undefined ? 1 : Number(m[4]) };
    return null;
  };
  const bgOf = (el) => { let e = el; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.5) return c.rgb; e = e.parentElement; } return [255, 255, 255]; };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const els = [...document.querySelectorAll('body *')].filter((el) => el.getClientRects().length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1));
  const bad = [];
  for (const el of els) {
    const st = getComputedStyle(el);
    const fg = parse(st.color); if (!fg) continue;
    const size = parseFloat(st.fontSize); const bold = parseInt(st.fontWeight, 10) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    const r = ratio(fg.rgb, bgOf(el));
    if (r < need) bad.push(Math.round(r * 100) / 100 + ': ' + (el.textContent || '').trim().slice(0, 40));
  }
  return bad;
};

(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.goto('file://' + path.join(root, 'index.html'));
  await page.waitForTimeout(2500);

  const nameless = await page.evaluate(NAMED);
  const lowContrast = await page.evaluate(CONTRAST);

  // the accept case: a control with no name and a word too pale to read are both caught by the same functions
  const injected = await page.evaluate(() => {
    const b = document.createElement('button'); b.id = 'zzNoName'; b.textContent = ''; document.body.appendChild(b);
    const s = document.createElement('span'); s.id = 'zzPale'; s.textContent = 'unreadable words'; s.style.color = 'rgb(250,250,250)'; s.style.background = 'rgb(255,255,255)'; document.body.appendChild(s);
    return true;
  });
  const caughtName = await page.evaluate(NAMED);
  const caughtContrast = await page.evaluate(CONTRAST);
  await browser.close();

  assert.ok(injected, 'the probe controls were added');
  assert.ok(caughtName.some((x) => x.toLowerCase().indexOf('zznoname') !== -1), 'a control with no name is caught: ' + JSON.stringify(caughtName.slice(0, 5)));
  assert.ok(caughtContrast.some((x) => x.indexOf('unreadable words') !== -1), 'a word too pale to read is caught: ' + JSON.stringify(caughtContrast.slice(0, 5)));

  assert.deepEqual(nameless, [], 'every control a person can reach has a name: ' + JSON.stringify(nameless.slice(0, 8)));
  assert.deepEqual(lowContrast, [], 'every word is readable against what is behind it: ' + JSON.stringify(lowContrast.slice(0, 8)));
  console.log('PASS every reachable control has a name and every word meets AA against its background');
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
