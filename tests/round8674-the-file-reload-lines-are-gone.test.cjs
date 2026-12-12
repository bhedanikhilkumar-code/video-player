const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
// Round 8674: rounds 5739 and 5841 gave a failed reload of a picked file two sentences of its own. Round 8673
// measured that a picked File is a snapshot, so no file can start a retry at all any more - and both sentences became
// unreachable copy in a 74,000-line document, which the next reader takes for live behaviour. The pin that they never
// reappear on screen is in tests/round8673-retry-cannot-reload-a-snapshot.browser.cjs; this file is the other half,
// so the strings themselves are gone rather than merely unreached.
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const COPY='The reload failed. This source is still not playable. Choose the file again once the copy has finished writing.';
const NOTMEDIA='The reload failed. This file is not a video or audio file. Choose a media file.';
const LINK='The reload failed. This source is still not playable.';
const count=s=>html.split(s).length-1;
assert.equal(count(COPY),0,'the half-written-copy sentence is gone from the document');
assert.equal(count(NOTMEDIA),0,'and so is the not-media reload sentence');
assert.ok(count(LINK)>=1,'the link sentence stays');
assert.match(html,/var RELOADFAIL5739 = "The reload failed\. This source is still not playable\.";/,'and it is still the constant the card uses');
assert.doesNotMatch(html,/RELOADFAIL_FILE5739|RELOADFAIL_NOTMEDIA5841/,'the two constants are gone');
assert.match(html,/function reloadFailLine5739\(\) \{ return RELOADFAIL5739; \}/,'the reload line no longer branches on a file');
const pin=fs.readFileSync(path.join(__dirname,'round8673-retry-cannot-reload-a-snapshot.browser.cjs'),'utf8');
assert.match(pin,/does not report a failed reload/,'the screen-level pin that re-opening a file never says "The reload failed" is still there');
console.log('round 8674 ok: the file reload sentences are gone and the link one stays');
