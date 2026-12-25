// Round 9804: the three "find in all" boxes answer on screen and nowhere else.
//
// Find in all moments, Find in all notes and Find everywhere all print their answer - "No moments match.",
// "Showing 8 of 10", "Nothing saved matches anywhere." - into the same container they print the result chips
// in. That container is a plain div, so the sentence appears for a sighted reader and a screen reader hears
// nothing: the count that tells a person whether to keep typing is the one thing the search cannot say.
//
// The app's own pattern for a search count is a status line beside the box (the shortcut sheet's
// #scFindCount, the library's #libSearchMsg, the FAQ's #faqSearchMsg, the queue filter's #qFilterMsg297), so
// the answer belongs on a line of the finder's own - not on the results container, which would read every
// chip aloud on every keystroke.
//
// What this asserts, per finder: the line exists and carries role=status, the browser's own accessibility
// tree exposes it as a live status region, a query that matches nothing says so on that line, a query that
// matches more than the cap says how many of how many, an emptied box clears it, and the results container
// is still not a live region.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';
const ID2 = 'M7lc1UVf-VE';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(([a, b]) => {
    const marks = {}, notes = {}, tnotes = {};
    // Eleven characters, the shape the app validates a video id against - a store of look-alike keys is dropped
    // at load, and a seed the app throws away would make this test pass on an empty library.
    const vid = (i) => 'vid' + String(i).padStart(8, '0');
    for (let i = 1; i <= 10; i++) marks[vid(i)] = [{ t: i, name: 'chorus ' + i }];
    for (let i = 1; i <= 10; i++) notes[vid(i)] = 'chorus note ' + i;
    for (let i = 1; i <= 10; i++) tnotes[vid(i)] = [{ t: i, x: 'chorus timed note ' + i }];
    localStorage.setItem('vp-marks.v1', JSON.stringify(marks));
    localStorage.setItem('vp-notes.v1', JSON.stringify(notes));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify(tnotes));
  }, [ID, ID2]);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const client = await p.context().newCDPSession(p);
  const { root } = await client.send('DOM.getDocument', { depth: -1 });
  const axRole = async (sel) => {
    const { nodeId } = await client.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
    assert.ok(nodeId, 'the page has ' + sel);
    const { nodes } = await client.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
    const n = nodes && nodes[0];
    assert.ok(n, sel + ' is in the accessibility tree');
    return { role: n.role && n.role.value, ignored: !!n.ignored, name: (n.name && n.name.value) || '' };
  };

  // The finders live in the controls panel, which a person reaches by loading a video (#controls is shown when
  // the player mounts). Mount it, then open every fold the way a person would before typing.
  await p.evaluate(() => {
    const panel = document.getElementById('controls');
    if (panel) panel.hidden = false;
    [...document.querySelectorAll('details')].forEach((d) => { d.open = true; });
    ['ctl-marks', 'ctl-notes'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && el.closest('details')) el.closest('details').open = true;
    });
  });

  const find = (sel, word, wait) => p.evaluate(([s, w, ms]) => new Promise((res) => {
    const inp = document.querySelector(s);
    inp.value = w;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => res(), ms);
  }), [sel, word, wait || 800]);

  const text = (sel) => p.evaluate((s) => {
    const el = document.querySelector(s);
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
  }, sel);

  const cases = [
    { name: 'moments', inp: '#markFindIn', out: '#markFindOut', msg: '#markFindMsg', none: 'No moments match.', capped: /^Showing 8 of 10$/ },
    { name: 'notes', inp: '#noteFindIn', out: '#noteFindOut', msg: '#noteFindMsg', none: 'No notes match.', capped: /^Showing 8 of 10$/ },
    { name: 'timed notes', inp: '#tnoteFindIn383', out: '#tnoteFindOut383', msg: '#tnoteFindMsg383', none: 'No timed notes match.', capped: /^Showing 8 of 10$/ },
    { name: 'everywhere', inp: '#findAllIn388', out: '#findAllOut388', msg: '#findAllMsg388', none: 'Nothing saved matches anywhere.', capped: /^Showing \d+ of \d+$/ },
  ];

  for (const c of cases) {
    // The line exists, is a live status region, and is quiet until the box is used.
    const ax = await axRole(c.msg);
    assert.equal(ax.role, 'status', c.name + ': the finder owns a status line (' + c.msg + ' is ' + ax.role + ')');
    assert.equal(ax.ignored, false, c.name + ': and the browser does not hide it from a screen reader');
    assert.equal(await text(c.msg), '', c.name + ': the line is quiet before anything is typed');

    // The results container is not the live region: chips must not be read on every keystroke.
    const outRole = await p.evaluate((s) => {
      const el = document.querySelector(s);
      return { role: el.getAttribute('role') || '', live: el.getAttribute('aria-live') || '' };
    }, c.out);
    assert.equal(outRole.role, '', c.name + ': the results list is not a status line (' + outRole.role + ')');
    assert.equal(outRole.live, '', c.name + ': and carries no aria-live (' + outRole.live + ')');

    // A query that matches nothing says so on the line.
    await find(c.inp, 'zzzznothing', 900);
    assert.equal(await text(c.msg), c.none, c.name + ': a search with no match says so out loud');

    // More matches than the finder shows: the line carries how many of how many.
    await find(c.inp, 'chorus', 900);
    const capped = await text(c.msg);
    assert.ok(c.capped.test(capped), c.name + ': the cap is said out loud (' + JSON.stringify(capped) + ')');

    // Emptying the box clears the answer with the results.
    await find(c.inp, '', 500);
    assert.equal(await text(c.msg), '', c.name + ': emptying the box clears the line');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the three find-in-all boxes say their answer on a status line of their own');
}).catch((e) => { console.error(e); process.exitCode = 1; });
