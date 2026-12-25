#!/usr/bin/env python3
"""Round 13492 (w9): the lock-screen card is titled from the fetched metadata, and the guard says so with the fixture's constant.

pin-a-link asserted its own TITLE on the card. The fixture answers every oembed request itself (fake-player-iframe.cjs line
243 with OEMBED_TITLE, registered as a page route at 248-249), and a request log during playLink shows the app does fetch
oembed - twice - so the card is painted from what the fetch returned. The guard's own stub never answered, whatever order it
was registered in, because the fixture's route is the one that answers.

So the guard drops its dead stub and asserts the card carries the title the page actually received, which the fixture exports as
OEMBED_TITLE. That is the promise: the card is painted from the fetched metadata, not from the link's id.
"""
import sys

G = 'tests/pin-a-link-that-plays-tells-the-lock-screen-so.browser.cjs'
s = open(G, encoding='utf-8').read()

ROUTE = """  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: TITLE, author_name: 'Probe Channel' })
  }));
"""
if s.count(ROUTE) != 1:
    sys.exit('apply: the dead stub is not where this round expects it (%d)' % s.count(ROUTE))
s = s.replace(ROUTE, '', 1)

TITLE_LINE = "  const TITLE = 'Probe Title 13051';\n"
if s.count(TITLE_LINE) != 1:
    sys.exit('apply: the guard title constant is not where this round expects it (%d)' % s.count(TITLE_LINE))
s = s.replace(TITLE_LINE, '', 1)

OLD = """  assert.equal(card.title, TITLE, 'premise: the card must have been painted for this link, its title was "' + card.title + '"');"""
NEW = """  // Round 13492 (w9): the title the page actually received. The fixture answers every oembed request (fake-player-iframe.cjs
  // line 243, OEMBED_TITLE, page route at 248-249), and a request log during playLink shows the app asking - so this asserts
  // the card was painted from the fetched metadata rather than from the link's id. The guard's own stub never answered, in
  // any registration order, which is why it is gone rather than reordered.
  assert.equal(card.title, fake.OEMBED_TITLE, 'premise: the card must be titled from the fetched metadata, its title was "' + card.title + '"');"""
if s.count(OLD) != 1:
    sys.exit('apply: the card title assertion is not where this round expects it (%d)' % s.count(OLD))
open(G, 'w', encoding='utf-8').write(s.replace(OLD, NEW, 1))
print('apply: the guard asserts the fetched title the fixture answers')
