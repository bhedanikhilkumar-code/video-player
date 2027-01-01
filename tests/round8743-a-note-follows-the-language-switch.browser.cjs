// Round 8743: a note that is on screen when the language changes keeps the words it was raised with.
// GUARD-BUDGET: 105 s - measured 30.0 s alone at 54bb5427 on a quiet box, which is the default it inherited to the tenth of a second: any load at all put it over. The declaration is the measurement plus room for the sample. Raised to 105 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
//
// Measured twice, same result: boot in English with a local file playing, wait for the Low-end-mode offer to be on
// screen in English, switch to Hindi, then sample the note at 500 ms, 1 s, 2 s, 4 s, 7 s and 10 s. It reads English
// at every sample up to 7 s and Hindi only at 10 s - when that note expires and the next one is raised. The note's
// own life is about ten seconds, so a person who switches language with a note on screen reads that one sentence in
// the old language for the rest of its life.
//
// The cause is that a note's words are translated when it is raised and stored as text, so nothing can write them
// again. The fix records the key on the span that holds the words and writes that span again through T() when the
// language changes, without touching the queue or round 9062's preemption and restore.
//
// Asserted: with the offer on screen in English, a switch to hi and then to gu leaves the note reading in the
// reader's language within a moment; and, as a control, the same note raised in a page booted in that language reads
// in it from its first paint - so a fix cannot pass by blanking the note or by never raising it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const VIDEO = process.env.VP_VIDEO || '/tmp/fix8737.mp4';

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

// the note's own words, from the span that holds them - not the whole box, which also holds the dismiss button
const NOTE = () => {
  const t = document.getElementById('vpToast');
  if (!t) return { showing: false, text: '' };
  const span = t.querySelector('.vp-toast-text3391');
  return { showing: t.classList.contains('show') && !!span, text: span ? (span.textContent || '').trim() : '' };
};

const boot = async (browser, origin, lang, playing) => {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.addInitScript((l) => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} }, lang);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  if (playing && fs.existsSync(VIDEO)) {
    await p.setInputFiles('#lpFile', VIDEO);
    await p.waitForTimeout(1200);
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.currentTime = 0.3; return v.play().catch(() => {}); } });
    await p.waitForTimeout(800);
  }
  return { ctx, p };
};

// wait for a note to be on screen (the Low-end offer fires on a timer at boot)
const waitNote = (p) => p.waitForFunction(() => {
  const t = document.getElementById('vpToast');
  const s = t && t.querySelector('.vp-toast-text3391');
  return !!(t && t.classList.contains('show') && s && (s.textContent || '').trim().length > 12);
}, null, { timeout: 15000 }).catch((e) => { throw new Error('round8743: no note was on screen for the language switch, so the wording read below is not the one that followed it: ' + e.message); });

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
  const out = {};

  for (const lang of ['hi', 'gu']) {
    // 1. the note on screen through a switch
    {
      const { ctx, p } = await boot(browser, origin, 'en', true);
      await waitNote(p);
      out[lang + '|before'] = await p.evaluate(NOTE);
      for (let i = 0; i < 3; i++) {
        if ((await p.evaluate(() => document.documentElement.lang)) === lang) break;
        await p.click('#langBtn');
        await p.waitForTimeout(1500);
      }
      await p.waitForTimeout(1200);
      out[lang + '|switched'] = await p.evaluate(NOTE);
      out[lang + '|switchedlang'] = await p.evaluate(() => document.documentElement.lang);
      await ctx.close();
    }
    // 2. control: the same note raised in a page that starts in that language
    {
      const { ctx, p } = await boot(browser, origin, lang, true);
      await waitNote(p);
      out[lang + '|control'] = await p.evaluate(NOTE);
      out[lang + '|controllang'] = await p.evaluate(() => document.documentElement.lang);
      await ctx.close();
    }
  }
  srv.close();

  const indic = { hi: /[\u0900-\u097F]/, gu: /[\u0A80-\u0AFF]/ };
  const latin = (t) => (t || '').replace(/YouTube/g, '').match(/[A-Za-z][A-Za-z'’\-]+/g) || [];

  check('a note was on screen in English before the switch', () => {
    for (const lang of ['hi', 'gu']) {
      const r = out[lang + '|before'];
      assert.ok(r.showing && latin(r.text).length >= 2, lang + ': expected an English note on screen, got ' + JSON.stringify(r));
    }
  });

  for (const lang of ['hi', 'gu']) {
    check(lang + ': the note on screen follows the language switch', () => {
      assert.equal(out[lang + '|switchedlang'], lang, 'the page did not switch to ' + lang);
      const r = out[lang + '|switched'];
      assert.ok(r.showing, 'the note went away during the switch: ' + JSON.stringify(r));
      assert.deepEqual(latin(r.text), [], 'the note still reads English: ' + JSON.stringify(r.text));
      assert.ok(indic[lang].test(r.text), 'the note is not in the reader\'s script: ' + JSON.stringify(r.text));
    });
    check(lang + ': a note raised in ' + lang + ' reads in it from its first paint', () => {
      assert.equal(out[lang + '|controllang'], lang, 'the page is not in ' + lang);
      const r = out[lang + '|control'];
      assert.ok(r.showing, 'no note was raised: ' + JSON.stringify(r));
      assert.deepEqual(latin(r.text), [], 'the new note reads English: ' + JSON.stringify(r.text));
      assert.ok(indic[lang].test(r.text), 'the new note is not in the reader\'s script: ' + JSON.stringify(r.text));
    });
  }

  await browser.close();
  if (failed) { console.log('round 8743: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8743: PASS');
})().catch(e => { console.log('round 8743: harness error ' + e.message); process.exit(2); });
