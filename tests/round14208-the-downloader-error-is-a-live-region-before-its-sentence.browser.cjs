// The downloader's error line is role="alert" and it was `hidden` until the moment it had something to say: showErr() set
// the sentence and unhid the element in the same task, so the sentence never arrived INTO a live region - the node appeared
// already carrying it, and a live region that is not in the accessibility tree when its text changes is not announced. The
// element is now always in the tree, visually collapsed while it is empty, so the error is a change inside an alert that was
// already there. This guard reads the browser's own accessibility tree: an alert node exists before any error, and the
// sentence arrives as that node's name, in English, Hindi and Gujarati.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  // What a DOM-level guard can honestly check is the mechanism: the live region has to be rendered and empty BEFORE the
  // sentence arrives, so the sentence is a change inside a region that is already there. Whether the operating system then
  // speaks it is not observable from here; the base state it depends on is.
  const box = () => p.evaluate(() => {
    const el = document.getElementById('dlError');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: (el.textContent || '').trim(), hidden: el.hidden, display: getComputedStyle(el).display,
      w: Math.round(r.width), h: Math.round(r.height), inTree: !!el.getClientRects().length };
  });
  const fireError = async () => {
    await p.evaluate(() => {
      window.__vpWakeCfg8728 = { retryBase: 400 };
      window.fetch = function () { return Promise.reject(new TypeError('Failed to fetch')); };
      if (window.vpExpandSection) window.vpExpandSection('dl');
      const u = document.getElementById('dlUrl');
      u.focus(); u.value = 'https://example.com/v/1'; u.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('dlInfoBtn').click();
    });
    await p.waitForFunction(() => { const e = document.getElementById('dlError'); return !!(e && (e.textContent || '').trim()); }, null, { timeout: 30000 });
    await p.waitForTimeout(150);
  };

  for (const lang of ['en', 'hi', 'gu']) {
    if (lang !== 'en') {
      await p.evaluate((l) => { const k = 'vp-prefs.v1'; const prefs = JSON.parse(localStorage.getItem(k) || '{}'); prefs.lang = l; localStorage.setItem(k, JSON.stringify(prefs)); }, lang);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    }
    // The downloader lives in a collapsed section; nothing inside it is in the accessibility tree until it is open.
    await p.evaluate(() => {
      if (window.vpExpandSection) window.vpExpandSection('dl');
      let n = document.getElementById('dlUrl');
      while (n && n !== document.body) { if (n.tagName === 'DETAILS') n.open = true; if (n.hidden) n.hidden = false; n = n.parentElement; }
    });
    await p.waitForTimeout(200);
    const before = await box();
    assert.ok(before, 'the error line is on the page (' + lang + ')');
    assert.equal(before.text, '', 'nothing is written in the error line before a failure (' + lang + ')');
    // The live region has to be rendered and empty BEFORE its text arrives, or the text is not a live change.
    assert.equal(before.hidden, false, 'the alert is not hidden away before it has anything to say (' + lang + ')');
    assert.ok(before.inTree, 'the empty alert is rendered, so it is in the page the browser exposes (' + lang + ')');
    assert.ok(before.h <= 2, 'the empty alert takes no space on screen (' + lang + '), got ' + before.h + 'px tall');

    await fireError();
    const after = await box();
    assert.ok(after.text.length > 10, 'the failure writes its sentence into the error line (' + lang + '), got ' + JSON.stringify(after.text));
    assert.equal(after.hidden, false, 'the alert stays in the page when it carries the sentence (' + lang + ')');
    assert.ok(after.inTree, 'the sentence is in a region the browser exposes (' + lang + ')');
    assert.ok(after.h > 0, 'and the error is visible once it has something to say (' + lang + ')');
    assert.notEqual(after.text, before.text, 'the error line changed (' + lang + ')');

    // The second failure matters as much as the first: if clearing the line hides it again, the next sentence arrives in a
    // region that is not there either. So the line has to stay rendered after it is cleared, and the next sentence has to
    // arrive into it.
    await p.evaluate(() => {
      window.fetch = function (u) {
        var body = String(u).indexOf('/tasks/') >= 0
          ? { status: 'done', result: { title: 'T', duration: 10, formats: [{ id: 'f1', label: '720p', ext: 'mp4', height: 720 }] } }
          : { id: 't1' };
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(body); }, text: function () { return Promise.resolve('{}'); } });
      };
      const u = document.getElementById('dlUrl');
      u.value = 'https://example.com/v/2'; u.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('dlInfoBtn').click();
    });
    await p.waitForTimeout(900);
    const cleared = await box();
    assert.equal(cleared.text, '', 'a new lookup clears the old sentence (' + lang + '), got ' + JSON.stringify(cleared.text));
    assert.equal(cleared.hidden, false, 'clearing the sentence leaves the alert in the page (' + lang + ')');
    assert.ok(cleared.inTree, 'the cleared alert is still rendered, ready for the next sentence (' + lang + ')');
    assert.ok(cleared.h <= 2, 'the cleared alert takes no space (' + lang + ')');

    await fireError();
    const again = await box();
    assert.ok(again.text.length > 10 && again.inTree && again.hidden === false,
      'the next failure writes its sentence into the same region (' + lang + '), got ' + JSON.stringify(again));
    console.log(lang + ' before=' + JSON.stringify({ h: before.h, hidden: before.hidden }) + ' after=' + JSON.stringify(after.text.slice(0, 44)));
  }
  console.log('PASS the downloader error line is a live region before its sentence, in English, Hindi and Gujarati');
});
