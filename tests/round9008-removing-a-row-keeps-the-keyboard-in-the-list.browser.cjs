// Round 9008: removing a row threw focus to the top of the page - after the click, document.activeElement
// was BODY. A person working down a long list with the keyboard lost their place and had to tab back in
// from the start, which is the difference between an annoyance and a trap. Focus now goes to the row that
// took the removed row's place (the last row, if the last one went), and to the list's own empty line when
// the list runs out.
const assert = require("node:assert/strict");
require("./round538-harness.cjs")(async ({ p, boot }) => {
  const seed = (favs) => p.evaluate((f) => {
    localStorage.clear();
    localStorage.setItem("vp-tour.v1", "1");
    localStorage.setItem("vp-prefs.v1", JSON.stringify({ lang: "en" }));
    localStorage.setItem("vp-library.v1", JSON.stringify({ queue: [], later: [], hist: [], favs: f }));
  }, favs);
  const row = (id, t) => ({ id, title: t, dur: 900, ts: 1 });
  const pressRemove = (index) => p.evaluate((i) => {
    const rows = [...document.querySelectorAll("#favList .lib-item")];
    const btn = [...rows[i].querySelectorAll("button")].find((b) => /Remove/.test(b.textContent));
    btn.focus();
    btn.click();
    return true;
  }, index);
  const focusNow = () => p.evaluate(() => {
    const a = document.activeElement;
    const row = a && a.closest ? a.closest(".lib-item") : null;
    return {
      tag: a ? a.tagName : "",
      inList: !!(a && a.closest && a.closest("#favList")),
      rowTitle: row ? row.textContent.replace(/\s+/g, " ").trim().slice(0, 12) : "",
      isEmpty: !!(a && a.classList && a.classList.contains("lib-empty"))
    };
  });

  await seed([row("dQw4w9WgXcQ", "alpha one"), row("dQw4w9WgXc2", "bravo two"), row("dQw4w9WgXc3", "charlie three")]);
  await boot();

  // Removing the middle row: focus stays in the list, on the row that moved up into its place.
  await pressRemove(1);
  await p.waitForTimeout(600);
  let f = await focusNow();
  assert.equal(f.inList, true, "focus stays inside the list after a removal (" + JSON.stringify(f) + ")");
  assert.match(f.rowTitle, /charlie/, "and it is on the row that took the removed row's place (" + JSON.stringify(f) + ")");

  // Removing the last row: focus goes to the new last row, not out of the list.
  await pressRemove(1);
  await p.waitForTimeout(600);
  f = await focusNow();
  assert.equal(f.inList, true, "focus stays inside the list when the last row goes (" + JSON.stringify(f) + ")");
  assert.match(f.rowTitle, /alpha/, "on the row that is now last (" + JSON.stringify(f) + ")");

  // Removing the only row: the list's own empty line takes focus rather than the page.
  await pressRemove(0);
  await p.waitForTimeout(600);
  f = await focusNow();
  assert.equal(f.isEmpty, true, "and with the list empty the empty line takes focus, not the page (" + JSON.stringify(f) + ")");
  assert.notEqual(f.tag, "BODY", "focus is never left on the page body (" + JSON.stringify(f) + ")");
  console.log("PASS removing a row keeps the keyboard in the list, and the empty line takes focus when it runs out");
}).catch((e) => { console.error(e); process.exitCode = 1; });
