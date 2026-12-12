# Sweeps that compare two things which must agree

Some defects are not visible in one place. They are a control that says one
thing and does another, or a label and a state that drift apart. Reading the
paint functions one by one finds them slowly, and only if you already suspect
the file. Comparing the two things against each other, on the live page,
finds them in one pass.

Each sweep below runs inside a browser test with the usual harness
(`tests/round538-harness.cjs` or `tests/round445-harness.cjs`), so it sees the
page as it really is after all the script has run - which matters, because
most of these rows are built in script and are not in the HTML.

## 1. A chip's pressed state against its own words

Every chip whose text ends in "on" or "off" is a toggle, and a toggle says so
with `aria-pressed`. Compare the text with the attribute:

```js
const norm = (s) => String(s || '').trim();
document.querySelectorAll('button').forEach((b) => {
  const t = norm(b.textContent);
  if (!/:\s*(on|off)$/i.test(t)) return;
  const pressed = b.getAttribute('aria-pressed');
  const saysOn = /:\s*on$/i.test(t);
  if (pressed === null || (pressed === 'true') !== saysOn) report(b);
});
```

Round 8208 found exactly one mismatch this way - the queue's "Feed limit"
chip, which cycled off, 3, 5 and 10, lit up, and never told a screen reader
whether it was on. The sweep has been clean since.

## 2. A control's accessible name against the words on it

Voice control says what it sees. When a control has an `aria-label`, that
label has to contain the visible text. Two exclusions keep this from filling
up with noise: a visible glyph (a bare ✕, ½, 2×) is not a word, and the
"What's new" `New` badge plus the trailing arrow are decoration on a link,
not part of its name.

```js
const norm = (s) => String(s || '').toLowerCase()
  .replace(/new/g, ' ').replace(/[→·×½]/g, ' ')
  .replace(/[\s\u00a0]+/g, ' ').replace(/[^\p{L}\p{N} ]+/gu, ' ')
  .replace(/\s+/g, ' ').trim();
// then: every button, a[href] and [role=button] with both a label and
// visible text must have label.includes(visible), for visible.length >= 4
```

Result at round 8209: no mismatches.

## 3. A field with no name, and a picture with no alt

A control a person can reach has to have a name. Hidden `input type=file`
pickers do not: the visible chip beside them is the control.

```js
// input:not([type=hidden]):not([type=file]), select, textarea
//   -> needs aria-label, aria-labelledby, label[for=id], or a wrapping label
// img -> needs an alt attribute (empty is fine for decoration)
```

Result at round 8209: no unnamed fields, no images without alt.

## Why this shape works

Each of these asks a question whose answer is yes or no and whose two halves
are already on the page. That is what makes it a sweep rather than a review:
it does not need to know what any single control is for, so it covers every
control at once, including the ones added last week.
