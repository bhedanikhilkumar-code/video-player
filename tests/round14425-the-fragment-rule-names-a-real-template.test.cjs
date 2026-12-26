// Round 14425 (w11): the fragment rule is true of this app, and section 79 says it.
//
// Section 79 of docs/guard-discipline.md tells the next lane that a sentence built with `+` is never a literal, so a red
// proof has to grep a fragment before it trusts a replace. A rule about this app that the app no longer matches is worse
// than no rule, so this guard holds both halves: the concatenated refusal it names is still built from parts in the
// assembled page, and the section still carries the rule with its two example fragments.
const assert = require('node:assert');
const fs = require('node:fs');
const page = require('./page-source.cjs')();

const template = 'Watch later is full (" + LATER_CAP + " videos). Remove one first.';
assert.ok(page.includes(template),
  'the sentence section 79 is about is still concatenated in the page, so the rule names a real shape: ' + template);
assert.ok(!/toast\(\s*T\("Watch later is full \(50 videos\)/.test(page),
  'the refusal is still not written as a rendered literal at its call site - if it becomes one, section 79 needs a new example');

const doc = fs.readFileSync(require('node:path').join(__dirname, '..', 'docs', 'guard-discipline.md'), 'utf8');
const start = doc.indexOf('## 79. A sentence built with `+`');
assert.ok(start >= 0, 'guard-discipline carries section 79');
const section = doc.slice(start, doc.indexOf('\n## ', start + 5) < 0 ? doc.length : doc.indexOf('\n## ', start + 5));
assert.ok(/grep a fragment of the sentence, not the rendered text/.test(section),
  'the section states the rule itself, not only the story behind it');
assert.ok(section.includes('Remove one first') && section.includes('is full ('),
  'the section names the fragments a lane can actually grep');
assert.ok(/no-store `fetch`/.test(section),
  'the section says how the edit was proven to reach the page, because the file changing on disk was not enough');
