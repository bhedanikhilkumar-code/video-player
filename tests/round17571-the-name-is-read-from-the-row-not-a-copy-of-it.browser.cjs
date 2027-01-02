// Round 17571 (w13): nameOf() read a row's name by cloning the row's title span, deleting every `.lib-t-when` from the
// copy and reading the copy's text - a clone per row per pass. The same string is read from the row itself now.
// This guard holds the name still, byte for byte, in the three cases the name is built from - a normal name, a name the row
// cut and prefixed with "...", and a row carrying a `.lib-t-when` that must stay out of the name - and counts the clones
// the pass still makes for twenty added rows.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);
  const out = await p.evaluate(async () => {
    window.__cl = 0;
    const oc = Node.prototype.cloneNode;
    Node.prototype.cloneNode = function (d) {
      if (this.nodeType === 1 && this.matches && this.matches('.lib-t-split, .lib-open span, .lib-t-when')) window.__cl++;
      return oc.call(this, d);
    };
    const build = (html) => {
      const li = document.createElement('li');
      li.className = 'lib-item';
      li.innerHTML = html + '<input type="checkbox" class="sel-cb">';
      document.body.appendChild(li);
      return li.querySelector('.sel-cb');
    };
    const normal = build('<span class="lib-t-split">A normal row name</span>');
    const cut = build('<span class="lib-t-split">\u2026A name the row had to cut</span>');
    const when = build('<span class="lib-open"><span>Row with a when<span class="lib-t-when">2 days ago</span></span></span>');
    await new Promise((r) => setTimeout(r, 400));
    const names = {
      normal: normal.getAttribute('aria-label'),
      cut: cut.getAttribute('aria-label'),
      when: when.getAttribute('aria-label')
    };
    window.__cl = 0;
    for (let i = 0; i < 20; i++) {
      const li = document.createElement('li');
      li.className = 'lib-item';
      const t = document.createElement('span');
      t.className = 'lib-t-split';
      t.textContent = 'row added after boot ' + i;
      li.appendChild(t);
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.className = 'sel-cb';
      li.appendChild(cb);
      document.body.appendChild(li);
      await new Promise((r) => setTimeout(r, 30));
    }
    await new Promise((r) => setTimeout(r, 300));
    return { names, clones: window.__cl };
  });
  assert.equal(out.names.normal, 'A normal row name', 'a normal row names its checkbox exactly (' + JSON.stringify(out.names.normal) + ')');
  assert.equal(out.names.cut, 'A name the row had to cut', 'a name the row cut and prefixed with "..." loses the prefix and nothing else (' + JSON.stringify(out.names.cut) + ')');
  assert.equal(out.names.when, 'Row with a when', 'a row carrying a .lib-t-when keeps it out of the name (' + JSON.stringify(out.names.when) + ')');
  assert.ok(out.clones <= 2, 'naming the rows does not clone them (' + out.clones + ' clones for twenty added rows)');
  console.log('PASS the three names are byte-for-byte what they were (' + JSON.stringify(out.names) + ') and twenty added rows cost ' + out.clones + ' clones');
});
