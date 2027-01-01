# Round 10128 (worker 11): declarations for land.py - the round 10024 guard is repaired, no bundle change.
BASEFILE_0 = "tests/round10024-the-channel-feed-names-the-channel-or-leaves-no-slot.test.cjs 07f3cd04a0ec947cba39c05a6237858878e4c5070f8973a2ceda462aa8c19afb"
BASEFILE_1 = "docs/lane-notes/w11.md 5c74b353896dcc0059ec04d7610283b74cde65c4ed49fc4926e34dac70428b74"
REMOVED = r"""
assert.ok(a > 0 && b > a, 'the feed slice is where this test expects it');
const a = html.indexOf('var feedCount272 = 0, feedIds272 = {}, feedStopped272 = false;');
const b = html.indexOf(end, a);
const block = html.slice(a, b + end.length);
const end = '    if (okLib7437_4 !== false) toast(T("Next up from Watch later") + ": " + (it.title || it.id));\n    return true;\n  }';
"""
