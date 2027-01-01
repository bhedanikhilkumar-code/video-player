# Lane notes: rows that are offered, formatters, offers on the wrong surface

## A key that does nothing where nothing needs doing is not a dead key

Pressing every key the shortcut list documents, with a file open, and calling the ones with no visible change dead
named four. Three were working exactly as they should on that fixture: `\` sets the speed back to 1x and it was
already 1x, `F8` zeroes the subtitle timing and it was already zero, and `]` moves forward thirty seconds on a
two-second fixture whose end is the end. Only the fourth was worth looking at.

Before calling a key dead, ask what it would have changed and whether that thing was already in the state the key
produces. The shortcut list names the state each key sets; the fixture decides whether pressing it can show
anything. A short fixture, a speed that is already default and a timing that is already zero are three ways to make
a working key look broken.

## When two formatters disagree, find out whether the difference is the point

Sweeping every duration formatter with the same values found five that printed minutes and seconds with no hour
field, and two that disagree on purpose: `fmtWatch` rounds to the nearest minute and `fmtWatchFloor8528` floors. The
goal line uses both in one sentence - "Today's goal: 59 min / 1 hr" - and reads right, because the progress should
not claim an hour it has not reached while the target should be the round number the person chose.

So a difference between two formatters is a defect only when both print the same kind of thing. Rounding a
progress figure and flooring a target are different jobs that happen to take a duration; a position and a length
are the same job and must agree at the same boundary. Before unifying two formatters, name what each one prints and
who reads it. If the answer differs, the difference is the point and belongs in a note rather than in a patch.

The guard from that sweep carries the same idea: it flags a formatter that divides by 60 and builds a clock string
without handling hours, and it exempts three shapes on purpose - one that divides seconds into hours itself, one
that asks the shared hour-aware clock, and one that builds its hour field from the minutes. An exemption with a
reason is not a hole in the guard; an exemption without one is.

## Read the attribute, not the label; and a queue moves a pointer, it does not pop

Round 9568 measured M and N with the echo in the stub, found both honest, and nearly wrote up two defects that were
not there. Both are worth a line because the next person will read the same two things and reach the same wrong
conclusion.

The file player's mute chip keeps the label "Mute or unmute" after M. Read as text it looks like a control that never
says its state, while the YouTube chip beside it flips between "Mute" and "Unmute". It is a state-free accessible name
with `aria-pressed` carrying the state, which is the correct shape for a toggle and is what a screen reader announces.
I was reading `textContent` and calling the absence of a state word a defect. The YouTube chip is the other legal
shape - a name that changes with the state. Both report the state; only one does it in words.

After N the queue still held two items, which reads like N failing to advance. The queue is a list with a position
pointer (`qPos`), not a stack that pops: the played item stays in the list and the pointer moves. The things a person
actually sees - the frame's id, the up-next card, the info card - all moved, and the up-next card hid itself when
nothing followed. Length was the one number that could not move.

So: a toggle's state lives in the attribute when its name is state-free; and before calling a list "not advanced",
find out whether it pops or moves a pointer, and measure what a person sees rather than the array's length.

## The stub's own two traps, found building the echo

Round 9567 taught the stub to answer the app. Two things broke the measurement first, both in the stub, and both would
have produced a confident wrong finding:

- The app rebuilds the iframe when it loads another video, and a rebuilt frame is a new element with a real
  `contentWindow` again. The app's guard is `e.source !== iframe.contentWindow`, so every reply was dropped in silence
  and the app kept showing the previous video's length. A stub that shadows `contentWindow` has to re-shadow the
  element that is on the page now, every time the app loads something.
- Once the echo answered commands, the app's own `onReady` handshake sent `setVolume`, the echo answered it, and that
  answer carried the stub's old length and overwrote the one just reported - the app showed 3:20 for a video answered
  as 5:21. The stub's state has to be the new video's state before it echoes anything.

Both looked like app defects for a few minutes each. A measurement harness that answers can also answer wrong, and the
first suspicion should be the thing that was just changed.

## The palette was never empty - my probe was

I had a note against the Ctrl+K palette: it opens and the list draws, but a query for `[data-sel]` returned nothing,
which looked like rows that exist on screen and nowhere in the DOM. It was my selector. The palette's rows are
`.vp-pal-item`, built in `render()`; there is no `data-sel` attribute anywhere in `index.html`. Measured on the real
page in Hindi (harness, fresh prefs, `lang: "hi"`), pressing Ctrl+K gives 1888 rows, and everything a reader meets is
translated: the title reads खोजें, the close chip बंद करें, the placeholder and the spelled-out hint are Hindi, and the
group captions go through `T(it.group)` so they read सेक्शन / एक्शन / प्लेयर / फ़ीचर / कार्ड rather than English. Typing
"theme" narrows it to 13 rows and the live region says "13 परिणाम".

Two things that made this worth writing down rather than just fixing:

- The group captions are the one translation surface round 373 cannot see: `T(it.group)` hands `T()` a variable, not a
  literal, so a group name with no row would read English in all three languages and no guard would say so. All eight
  names ("Pinned", "Recently used", "Your videos", "Sections", "Actions", "Player", "Cards", "Features") do have rows
  today - checked directly - but a new group added to `buildItems()` is invisible to every existing check.
- The palette's "Copy the shortcut list" chip and its finder row read the sheet from the live DOM (`#scBox ul li`), not
  from a hand-typed copy, so the sheet and the copy cannot drift apart. That is the pattern the rest of this lane keeps
  having to be talked into.

A probe that finds nothing is only worth a note when the probe itself was the suspect; here it was, twice over.

## The translation hole, in numbers, and how a guard of mine hid half of it

`T()` has 8,802 call sites in `index.html`. 7,768 hand it a string literal, and round 373 covers those. The other
1,034 hand it something else, and that is the hole, written down once so nobody has to rediscover it: 356 index into
a list, 309 are conditionals, 199 hand over a plain variable, 88 a property, 28 a function call, and the rest are
compound expressions or nothing at all. Four guards now cover three of those shapes - conditionals (round 9580),
iterated pair tables (round 9581) and plain variables (round 9582) - and each is driven from the code it reads rather
than from a list.

The lesson that cost two rounds: a scan is only as wide as its pattern, and this file writes the same table two ways.
A row is `"key": [...]` or `'key': [...]`, and `TR_MSG["key"] = [...]` or `TR_MSG['key'] = [...]`. Round 9578's
duplicate guard read only the double-quoted pair, and the three scans built on it inherited that. So rounds 9580 and
9581 reported 29 and 59 strings with "no row" when 69 of them had rows written single-quoted further down the file -
the rows they added were dead text, and the later wording is what the app shows. Round 9583 deleted them and widened
all four guards to the four shapes.

The second lesson is about the guard itself. A guard that reports a leak is unverified until it has been pointed at a
file it should pass. Mine was pointed at the file it should fail on, which only proves it can shout. The check that
would have caught this in one minute is the other direction: does the same scan, run against the current tree, agree
with what the app actually shows?

The exact split, measured against the tree each round landed on, with a key counted as existing if it appears anywhere
in either quoting style: round 9580 added 29 rows, 27 of whose keys already existed, 2 real ("pinned video was
cleared too", "pinned videos were cleared too"). Round 9581 added 59 rows and every one of those keys already
existed: 0 real. Of the 88, 69 conflicted (different words, later row wins) and 19 did not - 2 new and 17 exact
duplicates. So the honest summary of those two rounds is a duplicate-row cleanup and a wider guard, plus two
translation rows, not 88 translations.

## Glossary for the workbench descriptions (batch 1)

The 42 untranslated `data-ws` descriptions in the joint-profile workbench are not a new kind of text: 47 sibling
descriptions in the same card are already translated, so the vocabulary exists and is taken from them rather than
invented. Batch 1 fixes these terms; later batches reuse them, and a new term is added here in the batch that needs it.

| English | Hindi | Gujarati |
| --- | --- | --- |
| histogram | हिस्टोग्राम | હિસ્ટોગ્રામ |
| bin | बिन | બિન |
| occupied (bin) | भरा | ભરેલો |
| support (of a bin) | सपोर्ट | સપોર્ટ |
| opposite channel | विपरीत चैनल | સામેની ચૅનલ |
| positive counts | सकारात्मक गिनती | હકારાત્મક ગણતરી |
| sample weight / mass | सैंपल भार | સૅમ્પલ વજન |
| strict inclusion | सख्त समावेशन | ચુસ્ત સમવણી |
| subset | उपसमुच्चय | ઉપસમૂહ |
| interval | अंतराल | અંતરાલ |
| profile | प्रोफाइल | પ્રોફાઇલ |
| chain | श्रृंखला | શૃંખલા |
| diamond | डायमंड | ડાયમંડ |
| route | मार्ग | માર્ગ |
| component | घटक | ઘટક |
| interior (support) | आंतरिक | આંતરિક |
| endpoint | सिरा | છેડો |
| playback | प्लेबैक | પ્લેબૅક |
| upload | अपलोड | અપલોડ |

Two rules that came out of the first batch. Numbers and units are copied, never translated: "64 by 64" becomes
"64 गुणा 64" / "64 ગુણ્યા 64" - the digits stay, the word between them is translated. And an HTML entity is a
character, not a number: "bin&#39;s" holds an apostrophe, so round 8137's digit check now strips entities before it
counts, or a correct Hindi sentence fails for not reproducing a 39.

Terms added in batch 4 (atoms and the interval-shape checks). Same rule: taken from the card's translated siblings
where they exist, transliterated where Hindi has no settled word, and reused from here on.

| English | Hindi | Gujarati |
| --- | --- | --- |
| atom | एटम | એટમ |
| coatom | कोएटम | કોએટમ |
| immediate successor | तुरंत उत्तराधिकारी | તાત્કાલિક અનુગામી |
| immediate predecessor | तुरंत पूर्ववर्ती | તાત્કાલિક પૂર્વગામી |
| union | संघ | સંઘ |
| intersection | प्रतिच्छेदन | છેદ |
| matching | मिलान | મેચિંગ |
| layer | परत | સ્તર |
| deficit | घाटा | ખાધ |
| vertex copy | शीर्ष प्रति | શિરોબિંદુ નકલ |
| edge | किनारा | કિનાર |
| bipartite graph | द्विपक्षीय ग्राफ़ | દ્વિપક્ષીય ગ્રાફ |
| width | चौड़ाई | પહોળાઈ |
| antichain | एंटीचेन | એન્ટિચેઇન |
| Sperner | स्पर्नर | સ્પર્નર |
| incomparable | अतुलनीय | અતુલનીય |
| isolated | अलग | એકલું |

Terms added in batch 5 (the atom-coatom incidence graph). Transliterated where Hindi has no settled word.

| English | Hindi | Gujarati |
| --- | --- | --- |
| bridge | ब्रिज | બ્રિજ |
| nonbridge edge | गैर-ब्रिज किनारा | બિન-બ્રિજ કિનાર |
| articulation | आर्टिक्युलेशन | આર્ટિક્યુલેશન |
| cut copy | कट प्रति | કટ નકલ |
| incident edges | आपतित किनारे | આપત કિનાર |
| cycle rank | चक्र रैंक | ચક્ર રેન્ક |
| cyclic / acyclic | चक्रीय / अचक्रीय | ચક્રીય / અચક્રીય |
| forest | फ़ॉरेस्ट | ફોરેસ્ટ |
| loop | लूप | લૂપ |
| perfect match | पूरा मिलान | પૂરી મેચિંગ |
| shortfall | कमी | ઘટ |
| balanced / imbalance | संतुलित / असंतुलन | સંતુલિત / અસંતુલન |

Terms added in batch 6 (trees, distances and girth).

| English | Hindi | Gujarati |
| --- | --- | --- |
| spanning tree | स्पैनिंग ट्री | સ્પેનિંગ ટ્રી |
| tree / forest | ट्री / फ़ॉरेस्ट | ટ્રી / ફોરેસ્ટ |
| Laplacian | लाप्लासियन | લાપ્લેશિયન |
| determinant | सारणिक | નિશ્ચાયક |
| eccentricity | उत्केंद्रता | ઉત્કેન્દ્રતા |
| diameter / radius | व्यास / त्रिज्या | વ્યાસ / ત્રિજ્યા |
| reachable / unreachable pair | पहुँचने योग्य / अपहुँच जोड़ी | પહોંચી શકાય તેવી / અપહોંચ જોડી |
| shortest-path distance | सबसे छोटे मार्ग की दूरी | સૌથી ટૂંકા માર્ગનું અંતર |
| girth | गर्थ | ગર્થ |
| simple cycle | सरल चक्र | સાદું ચક્ર |
| parallel edges | समांतर किनारे | સમાંતર કિનાર |
| bucket | बकेट | બકેટ |
| walk | वॉक | વૉક |
| Wiener polarity index | वीनर पोलैरिटी इंडेक्स | વીનર પોલેરિટી ઇન્ડેક્સ |

Terms added in batch 7 (rectangles, six-cycles, degree indices).

| English | Hindi | Gujarati |
| --- | --- | --- |
| rectangle (four-cycle) | आयत | લંબચોરસ |
| chord | कॉर्ड | કૉર્ડ |
| induced cycle | प्रेरित चक्र | પ્રેરિત ચક્ર |
| rotation / reversal | घुमाव / उलटाव | પરિભ્રમણ / ઉલટાવ |
| inclusion-exclusion | समावेशन-बहिष्करण | સમાવેશ-બાહ્યકરણ |
| closed walk | बंद वॉक | બંધ વૉક |
| degree | डिग्री | ડિગ્રી |
| Zagreb index | ज़ाग्रेब इंडेक्स | ઝાગ્રેબ ઇન્ડેક્સ |
| biregular | द्वि-नियमित | દ્વિ-નિયમિત |
| complete bipartite | पूरा द्विपक्षीय | પૂરો દ્વિપક્ષીય |
| star | स्टार | સ્ટાર |
| degree spread | डिग्री फैलाव | ડિગ્રી ફેલાવો |

Formulas stay byte-identical: d(v)^2, H=F+2*M2, S=F-2*M2, M1=16 and the rest are copied, never translated. The
prose around them is translated; the symbols are not touched.

Terms added in batch 8 (rooted forests, blocks, cores).

| English | Hindi | Gujarati |
| --- | --- | --- |
| rooted forest | जड़ वाला फ़ॉरेस्ट | મૂળવાળું ફોરેસ્ટ |
| matrix-forest theorem | मैट्रिक्स-फ़ॉरेस्ट प्रमेय | મૅટ્રિક્સ-ફોરેસ્ટ પ્રમેય |
| root | जड़ | મૂળ |
| biconnected block | द्वि-संयोजित ब्लॉक | દ્વિ-જોડાયેલ બ્લોક |
| block | ब्लॉक | બ્લોક |
| two-core / k-core | दो-कोर / k-कोर | બે-કોર / k-કોર |
| peel round | छीलने का दौर | છોલવાનો રાઉન્ડ |
| degeneracy | अपक्षय | અપક્ષય |
| shell number | शेल संख्या | શેલ સંખ્યા |
| induced subgraph | प्रेरित उपग्राफ़ | પ્રેરિત ઉપગ્રાફ |
| clique number | क्लिक संख्या | ક્લિક સંખ્યા |

Terms added in batch 9 (atom/coatom intervals, finite distance indices, GF(2) rank).

| English | Hindi | Gujarati |
| --- | --- | --- |
| strict interval | सख्त अंतराल | ચુસ્ત અંતરાલ |
| atom / coatom | एटम / कोएटम | એટમ / કોએટમ |
| support | सपोर्ट | સપોર્ટ |
| copy | प्रति | નકલ |
| transmission | ट्रांसमिशन | ટ્રાન્સમિશન |
| hyper-Wiener index | हाइपर-वीनर इंडेक्स | હાઇપર-વીનર ઇન્ડેક્સ |
| degree distance | डिग्री दूरी | ડિગ્રી અંતર |
| eccentric distance | उत्केंद्र दूरी | ઉત્કેન્દ્ર અંતર |
| eccentricity | उत्केंद्रता | ઉત્કેન્દ્રતા |
| connected component | जुड़ा घटक | જોડાયેલ ઘટક |
| biadjacency matrix | द्वि-आसन्नता मैट्रिक्स | દ્વિ-આસન્નતા મેટ્રિક્સ |
| rank over GF(2) | GF(2) पर रैंक | GF(2) પર રેન્ક |
| row elimination | पंक्ति विलोपन | હરોળ વિલોપન |
| nullity | शून्यता | શૂન્યતા |
| linear dependence | रैखिक निर्भरता | રેખીય નિર્ભરતા |
| edgeless | बिना किनारे वाला | કિનાર વગરનું |
| incidence side | आपतन तरफ़ | આપતન બાજુ |

Batch 9 keeps the two interval conventions apart in both languages: the finite-component distance sums are

named `परिमित`/`પરિમિત`, and the infinite-distance convention for disconnected graphs is named

`अनंत-दूरी`/`અનંત-અંતર`, so the sentence that says one is not the other still reads as a contrast.

Terms added in batch 10 (deletion impact, strict neighborhood inclusion, eccentric indices, line graphs).

| English | Hindi | Gujarati |
| --- | --- | --- |
| impact | प्रभाव | અસર |
| articulation copy | जोड़ प्रति | જોડ નકલ |
| fragment | टुकड़ा | ટુકડો |
| leaf deletion | पत्ती विलोपन | પાન વિલોપન |
| strict neighborhood inclusion | सख्त पड़ोस समावेशन | ચુસ્ત પડોશ સમાવેશ |
| twin | जुड़वाँ | જોડિયું |
| dominance | प्रभुत्व | પ્રભુત્વ |
| line graph | लाइन ग्राफ़ | લાઇન ગ્રાફ |
| line vertex / line degree | लाइन शीर्ष / लाइन डिग्री | લાઇન શિરોબિંદુ / લાઇન ડિગ્રી |
| line triangle | लाइन त्रिभुज | લાઇન ત્રિકોણ |
| eccentric connectivity index | उत्केंद्र कनेक्टिविटी इंडेक्स | ઉત્કેન્દ્ર કનેક્ટિવિટી ઇન્ડેક્સ |
| eccentric Zagreb index | उत्केंद्र ज़ाग्रेब इंडेक्स | ઉત્કેન્દ્ર ઝાગ્રેબ ઇન્ડેક્સ |
| cover relation | कवर संबंध | કવર સંબંધ |
| self loop | स्व-लूप | સ્વ-લૂપ |

Batch 10 repeats the batch 9 convention split: `परिमित`/`પરિમિત` for the finite component-local indices and

`अनंत`/`અનંત` for the infinite-distance convention the text says these are not. `impact` is translated as

`प्रभाव`/`અસર` everywhere, never as a quality word, because the paragraph uses it for lost surviving-pair

connectivity and says so twice. `choose(degree(v),3)` and `n*(n-1)/2` stay byte-identical.

Terms added in batch 11 (twin classes, the simple complement).

| English | Hindi | Gujarati |
| --- | --- | --- |
| twin class | जुड़वाँ वर्ग | જોડિયા વર્ગ |
| open-neighborhood false twins | खुले-पड़ोस वाले झूठे जुड़वाँ | ખુલ્લા-પડોશવાળા ખોટા જોડિયા |
| nonsingleton class | एक-से-अधिक आकार वाला वर्ग | એકથી વધુ કદવાળો વર્ગ |
| diamond interval | हीरा अंतराल | હીરો અંતરાલ |
| simple complement | सरल पूरक | સાદું પૂરક |
| complement degree | पूरक डिग्री | પૂરક ડિગ્રી |
| complement triangle | पूरक त्रिभुज | પૂરક ત્રિકોણ |
| complement cycle rank | पूरक चक्र रैंक | પૂરક ચક્ર રેન્ક |
| clique component | क्लिक घटक | ક્લિક ઘटक |
| mixed triple | मिश्रित त्रिक | મિશ્ર ત્રિક |

Batch 11 is the last of the 42. `K3,3` and `Kpq` stay in Latin letters, `m(m-1)/2` and `E-V+C` stay

byte-identical, and `twin` keeps the batch 10 wording (`जुड़वाँ`/`જોડિયું`) so the two batches read as one

text rather than two.


The property guard (round 9586) went red-then-green as agreed. Against the tree before batch 1

(f6cdd4d) it reports 35 dataset strings with no row; against this tree it reports 0, over 43 dataset

properties and 12 functions that feed T(). The 42 workbench paragraphs are read from `data-ws` and handed

to T() as a variable, which is why the property guard rather than a call-site scan is what covers them:

a call-site scan sees `T(el.dataset.ws)` and nothing to check.

Round 9599 widened the table guard (round 9581) without finding a hole.

The guard read only `.forEach(function (name)` and skipped every other callback shape. This file walks pair
tables with `.map(function (name)` in three places, so those were outside the guard's sight. It now reads
forEach and map, with function and arrow callbacks, and the callback body is still bounded at the next table on
the same line so one table's T() cannot be read as another's.

Nothing changed in the product: 186 tables and 2849 labels before and after, every label with a row. The proof
that the widening does what it claims is a mutation test on a copy of the page - a `.map` table carrying one
untranslated label. The old guard passes that copy; the widened guard fails it and names the label.

What the index family looks like from the end: 3375 labels handed to T() from inline pair tables (forEach and
map), 0 without a row; the named-list producers (NAMES, names, labels, TIPS, LOOKS, PALS534, POS, FONTS359,
SUB_SIZES and the local `actions` list behind the practice panel's Try again line) hand T() only machine values
(element ids, css filters, hex colours, note names) or sentences that already have rows. A guard over those
lists needs scope-aware reading, because NAMES and names are each defined several times in different functions
with different element types; a name-only scan would report false gaps. That is the next piece of coverage, not
a translation gap.

Round 9600: a guard over the named lists, scope-aware rather than name-aware.

The lists (NAMES, names, labels, TIPS, LOOKS, PALS534, POS, FONTS359, SUB_SIZES) hand T() a label through
`T(NAME[i])` or `T(NAME[i][1])`. Round 373 sees only a quoted argument inside T(; round 9581 reads inline
arrays. So a sentence added to one of those lists had no guard on it.

What made this worth doing carefully: NAMES is declared three times, names four, and `o`, `x`, `w`, `pr`, `r`
are usually callback parameters, not lists. A name-only scan would read the wrong binding and report gaps that
are not there. So the guard resolves each call site by walking outward from the enclosing function to the top
of the script and taking the first scope that declares the name exactly once. A scope that declares it twice is
ambiguous, so the site is left alone instead of guessed at; a parameter or property has no list to read, so
there is nothing to check. 230 of the 356 sites resolve; the other 126 are outside the guard's reach, which the
guard says out loud in its own output and guards with a floor, not an exception list.

The element index matters here and the guard reads it: LOOKS holds ["vivid", "Vivid", "saturate(1.55)
contrast(1.08)"], so T(LOOKS[i][1]) is the label and a scan that read every string in the list would demand a
row for a css filter. A pair table read with a variable index cannot be resolved and is left alone.

Result: 95 sentence labels from named lists, 0 without a row. Proof it reads what it claims, on a copy of the
page: a fourth entry added to `labels` with no row makes the guard fail and name it at each of the four sites
that read that list. On the tree it is green.

Round 9601: the translated workbench descriptions, measured at 320 px in all three languages.

Method: the page at a 320 px viewport, the WAV samples workbench opened the way a person opens it (the
details summary), the section unhidden the way a scan unhides it, then the paragraph's own box measured -
clientWidth against scrollWidth for horizontal overflow, clientHeight against scrollHeight for clipping.
A screenshot of each language scrolled to the longest paragraph confirms the numbers by eye.

The longest paragraph (wsAtomComplement715, 2472 English characters) in a 210 px box inside a 240 px section:

| language | rendered chars | lines | height | clientWidth/scrollWidth | clientHeight/scrollHeight |
| --- | --- | --- | --- | --- | --- |
| English | 2472 | 76 | 1629 px | 210/210 | 1629/1629 |
| Hindi | 1888 | 47 | 1008 px | 210/210 | 1008/1008 |
| Gujarati | 1776 | 45 | 965 px | 210/210 | 965/965 |

Across all 409 data-ws paragraphs on the page: 0 with horizontal overflow, 0 clipped, page width 320/320, in
English, Hindi and Gujarati. The tallest in Hindi and Gujarati is wsAtomTwin704 at 1029 px (48 lines); the
tallest in English is wsAtomComplement715 at 1629 px (76 lines). The translations run shorter here, not longer:
English fits about 32 characters to the line in this box and Devanagari about 40, so the same content needs
fewer lines. Nothing was sized by eye against the English in a way the longer script now breaks.

15 of the 409 stayed hidden at the point of the sweep - their section is only revealed once a scan produces
that result - and were measured with the section forced visible instead: same result, no overflow, no clipping.

One thing outside my lane, noticed while measuring and not caused by the translations: inside the player card,
six range inputs (lpGain, lpZoom, lpEqB, lpEqM, lpEqT, lpBal) are 268 px wide and put 4 px of content past the
268 px body, which clips them at overflow:hidden. Identical in all three languages, so it predates this work and
belongs to whoever owns the volume and EQ controls.

Round 9602: the two measurement attempts I threw away, so the next person does not repeat them.

The 320 px measurement above took three passes. The first two produced real numbers and both were wrong, which
is why they are written down rather than quietly replaced.

1. Forced `hidden` only, on the paragraph's ancestors, and measured. The paragraphs live inside a `<details>`
   workbench, so their content had no rendered box: the elements were laid out at y = 21,453 on a page 6,405 px
   tall, stacked past the end of the document, unreachable and unpainted. Every number looked plausible - real
   widths, real line counts, zero overflow - because a box nobody can scroll to still has a layout.
2. Opened the details but not the section. The section that holds each description stays `hidden` until a scan
   produces that result, so every paragraph measured 0 x 0 and the guard-shaped question "does it overflow"
   answered no for the worst possible reason.
3. What the numbers come from: open the workbench, unhide the section, scroll it into view, and check with
   `elementFromPoint` that the paragraph is the element painted at that point, before reading clientWidth and
   scrollWidth. The painted check is the part that separates pass 3 from passes 1 and 2; without it a measurement
   cannot tell a box a person reads from a box that merely has a size.

The same rule already in these notes for guards applies to layout probes: a probe that reports is unverified
until it has been pointed at a state where the answer is known. Here the known answer was "this element is the
thing under the cursor at 320 px", and only the third pass could state it.

Round 9603: tonight's other surfaces measured at 320 px, in en / hi / gu. Clean.

Same third-pass method as the workbench measurement: make the surface show the way a person makes it show, then
read the box. Where a surface needs a loaded file or a video before it exists, the container was forced visible
and that is said here rather than glossed.

Toast - the least room and the most variable content. Four composites, fired through the real toast():

| message | width | margins | height | clientW/scrollW | clientH/scrollH |
| --- | --- | --- | --- | --- | --- |
| Skipped 3 YouTube link(s) (not downloadable). | 277 px | 22 px each side | 62 px | 292/292 | 64/64 |
| Added 3 to the queue. Skipped 2 YouTube link(s) ... | 277 px | 22 px each side | 74 px | 292/292 | 77/77 |
| Try again. This shortcut is for: Fullscreen toggle | 277 px | 22 px each side | 62 px | 292/292 | 64/64 |
| Already in the queue - nothing new was added. | 269 px | 25 px each side | 62 px | 284/284 | 64/64 |

Hindi and Gujarati are the same box with the same numbers; white-space normal, so the two-sentence composite
wraps to three lines and still fits. Nothing is clipped and nothing leaves the viewport.

Why-disabled lines (the disabled-reason sentences): 12 declared, 7 visible at boot and 5 forced - the lyric,
note and moments cards only exist once a video is loaded. All 12 are 268 px or 234 px wide, one line of 21 px,
white-space normal, text-overflow clip, no line clamp, and a clone with every clamp removed needs exactly the
height they get. So none of them is silently ellipsised, which is what a height comparison alone would miss.

The balance row that renders T("Left")/T("Right") + n + "%": 61 px in English, 56 px in Hindi, 56 px in
Gujarati, with a 268 px hint of three lines and a night-sound button of 144 / 128 / 134 px. Everything fits;
the translations are narrower than the English here too.

Whole-page sweep of visible text elements: exactly one reports scrollWidth past clientWidth, `#toTop` (42 against
45 px), and its overflow is visible so nothing is clipped. Same in all three languages, so it is not translation.

Result: no overflow, no clipping and no line running past its box on any surface tonight's work touched, in any
of the three languages. Nothing to land as a fix.

Seen while measuring and not a layout fault: the queue toast in Hindi reads "जोड़े गए 3 कतार में." because the
number is spliced between two translated fragments (T("Added ") + n + T(" to the queue.")). The words are
translated and they fit, but the order is English order in a Hindi sentence. A whole-sentence row with the count
as a placeholder is the fix, and it is a code change in the queue path rather than a row, so it wants routing.

Round 9608: the clause-joining sweep - 58 assembled sentences rendered, one wrong.

Method: every expression on the page that joins two T() fragments with a literal " - " or ". " was reduced to
the fragments plus their literal separators (variables replaced by a middle dot) and evaluated in the page, so
what was judged was the assembled sentence, not the fragments - the defect only shows in the join.

58 expressions, rendered in English, Hindi and Gujarati:
- 41 are the settings label-and-description pattern, "Label - one sentence about it.". The dash reads as a
  separator in both scripts and the description is a whole sentence on its own. Left alone.
- 15 are two full sentences joined with ". " ("Blank screen while listening. The black screen saves battery on
  OLED phones."). Both halves are complete sentences in both scripts. Left alone.
- 1 is the channel-speed label with two dashes in one line, which is how the English is written too. Reads.
- 1 was wrong: the touch-lock veil's label was T("Touch locked") + ". " + T("hold to unlock"), and the second
  fragment starts lowercase, so a screen reader heard "Touch locked. hold to unlock". The sentence already
  exists as one row, "Touch locked. Hold the lock to unlock.", and the veil now uses it. Verified on the element
  with touch lock engaged: "Touch locked. Hold the lock to unlock." / "टच लॉक हुआ. खोलने के लिए लॉक को दबाकर
  रखें." / "ટચ લૉક થયું. ખોલવા લૉકને દબાવી રાખો."

So the family is one site, not eighteen: the count splices were the defect, and the dash and full-stop joins
were written as joins that already read as one sentence in both languages.

Round 9609: swept for English written straight into the DOM, without T(). Clean.

The guards only cover strings handed to T(). A label assigned as a literal never reaches them, so a Hindi
screen would show English and no test would say so. Four shapes checked, prose only (a space, lowercase letters,
8 to 140 characters, no CSS punctuation, no escapes):

| shape | raw literal assignments | prose-like | real defect |
| --- | --- | --- | --- |
| textContent / innerText / placeholder / title | 286 | 1 | 0 |
| createTextNode | 0 | 0 | 0 |
| setAttribute("aria-label", "...") | 0 | 0 | 0 |
| innerHTML | 0 | 0 | 0 |

The single prose-like hit was `textContent = "Clear link"` at line 74865, inside a comment describing the write
guard - not code. The real assignment is T("Clear link") at 89163.

Static markup is a different route: 965 prose text nodes and 73 text attributes sit in the HTML itself. The page
translates them at runtime, checked rather than assumed - "Simple mode: off" reads "सिंपल मोड: बंद" in Hindi and
"સિમ્પલ મોડ: બંધ" in Gujarati, "Clear link" reads "लिंक हटाएं" / "લિંક કાઢો", and the app title stays English
because it is a name.

So there is no untranslated-literal class left that I can find: everything a person reads either goes through T(),
or is static markup the runtime walker rewrites.

Round 9611: notes - scans read comments, and three subtitle measurements.

Scans read comments. The literal-assignment sweep reported one prose hit, `textContent = "Clear link"`, and it
was a comment describing the write guard, not code; round 373's scan had the same shape earlier when a comment
of mine was read as a call site. Every scan in this lane strips nothing, so a sentence in a comment is a
candidate. When a hit looks like prose nobody could see, read the line before believing it - and when writing a
comment, do not put a whole English sentence in a form the scan is looking for unless you mean it as a fixture.

The three subtitle cases, measured at 320 px with a local video loaded so the length is known:

1. A cue whose end comes before its start. Before this round the reader said "2 lines" for a three-cue file and
   nothing else - the cue was dropped silently. Round 9610 makes the parser count what it drops and the card's
   notice line say it. Fixed and verified in all three languages.
2. A cue that runs past the end of the video. A 2-second video with a cue at 10 to 40 seconds: the line is listed
   like any other and the card says nothing. The card's mismatch notice (round 9508) covers only the case where
   the first line starts after the length, so a later cue beyond the end is invisible. Not fixed here - the honest
   fix needs a decision about what to say for a file that is simply longer than the video, which can be a wrong
   video choice rather than a bad file.
3. A second-file offset large enough to push cues before zero. Two cues at 5 s and 20 s with an offset of -30 land
   at -25 s and -10 s, and every row reads "No overlapping second line." That answer is true, but nothing says the
   offset is what removed the overlap, so a person who mistyped the offset cannot tell it from a file that does not
   match at all. Not fixed here either, for the same reason: it wants a sentence that names the offset.

Case 3 landed in round 9613, and its neighbour in 9614:

- 9613: when the second file's last line, after the offset, still ends before the first file's first line starts,
  the card's own line names the offset instead of leaving every row reading "No overlapping second line." The
  English is "The offset of -30 seconds moves every line in the second file before the first file starts, so no
  line has a partner to overlap with." The count goes in as one row with {o}, so Hindi and Gujarati put it where
  their own word order does. The card stays silent at offset 0, because there is no offset to describe.
- 9614: the offset field takes -600 to 600 and the only way back to zero was typing it. A "Reset offset" chip now
  sits beside Apply and shows only while the offset is not zero, so it is never a control that changes nothing.
  Measured at 320 px with an offset of -30: no overflow in any language (card scrollWidth - clientWidth 0, body
  0), the chip is 44 px tall and one line at 108 / 130 / 129 px wide (en / hi / gu). At 320 px it wraps under
  Apply in all three, since Apply plus Reset do not fit in 266 px together.

9615: the parallel card's status line did two jobs. "No transcript lines" and "no second file" shared one arm, so with
both files open a search that matched nothing emptied the list and printed "Open both subtitle files to compare." -
advice for a problem the person did not have. The card now asks for the second file only when it is missing, and
otherwise says "No matching lines.", the transcript card's own row, so both cards answer a dead search alike.
Measured with both files open in en / hi / gu: dead search prints "No matching lines." / "कोई मेल खाती पंक्ति नहीं." /
"કોઈ મેળ ખાતી પંક્તિ નથી.", and a matching search brings the counter back ("1 line · page 1 of 1").

9616: the overrun line pinned its number to the wrong thing. "The last line ends at {l}" took {l} from the furthest
cue end across the whole file, so a file whose third cue ran 0:00.800 to 0:10.000 with a last cue ending at 0:01.500
produced "The last line ends at 0:10" - the number right, the line named wrong. The sentence now names the end by the
time the card prints for it and says nothing about which line it is: "A line ends at {l}, after this video ends at
{e}. If this is the wrong video, change the playback target." True whether one line overruns or several. Measured at
320 px on both fixtures in en / hi / gu: no overflow, the notice is 64 / 86 / 64 px tall. Note for next time: the
mismatch sentence wins over the overrun sentence, so a fixture whose FIRST line starts past the video never reaches
this line - the overrun fixture has to start inside the video.

The end time this sentence names is not printed anywhere on the card: rows show start times only, so "A line ends at
0:10" points at a fact the person has to work out from the row above or below. That is accepted on purpose, because
the end is the number that is wrong, and naming the start would have pointed at two rows at once on any file whose
cues start inside the same second. Do not "fix" it back to the start time: that trades one ambiguity for another,
and the earlier attempt at it printed "The line at 0:00 ends at 0:10" on a file where two rows read 0:00.

Also: the mismatch sentence wins over the overrun sentence, so a fixture whose first line starts past the video can
never reach the overrun line. A test can assert that branch confidently and a person never sees it - the overrun
fixture has to start inside the video.

9617: the second file's unusable lines vanished without a word. The parser drops a cue whose end comes before its
start, whose times cannot be read or whose text is empty; round 9610 made the transcript card count those, and the
parallel card reads the same parser and ignored the count, so a second file could pair as if it were shorter than it
is. The count now gets its own line under the file name rather than sharing the status line, because the status line
already carries the pairing counter and the offset sentence, and a skip notice in that slot would hide both. The
wording is the transcript card's own rows, so the two cards say the same thing and no new translation was needed.
Measured at 320 px with a one-bad-cue second file in en / hi / gu: no overflow (card scrollWidth - clientWidth 0), the
note is 43 px tall and wraps to two lines in all three.

9618: the offset sentence covered one direction only. 9613 named the offset when it pushed every line of the second
file before the first file starts; a large positive offset pushes them all past the end of the transcript and the card
went back to a bare counter over rows reading "No overlapping second line." - the same answer a person reads as a
verdict on the file. The card now names the offset whichever way it moved the lines: "The offset of {o} seconds moves
every line in the second file after the first file ends, so no line has a partner to overlap with." Measured at 320 px
with the two fixtures in en / hi / gu: no overflow, the line is 86 / 86 / 64 px tall. A partial overlap still shows the
counter, which the test pins in both directions.

The 320 px sweep, whole page with every card open, en / hi / gu: document scrollWidth minus clientWidth is 0 in all
three, so nothing is pushed off the screen. The boxes that do report internal overflow are the ones that scroll on
purpose (the site header row at 320 px, the range inputs), the frame's bloom decoration, and the 2 px the summary
lines carry for their ellipsis. Recorded so a later sweep does not file those as defects.

Three of my tests were named .test.cjs while requiring the browser harness, so the static suite counted them as node
tests and read 123/124 on main (worker 5's static run caught it). Renamed to .browser.cjs in round 9619:
round9615-parallel-search-no-match, round9617-second-file-skipped-lines, round9618-offset-past-the-end. Each one runs
green on the tree it landed on and still fails on the tree it was written against.

The naming check itself was not the problem: scripts/ci-static.test.cjs fails on main with exactly those three files
named, and the moment they were renamed the suite went back to 124/124. It did not catch them before the merge because
nothing in my flow ran it - the pre-push gate checks the base, the changed set, removal authorship and that the inline
scripts parse, and it runs no test suite at all. The rule from here: `node --test scripts/ci-static.test.cjs` is part
of the round, next to the translation guards, and it is the cheap one (about five seconds).

The gate now runs the static checks (scripts/prepush-check.sh, rule 5), because the naming hole was not this lane's
alone: three of my tests sat under the wrong suffix for a morning, and the check that catches them existed the whole
time and was simply never in any lane's landing path. It costs what it costs, measured on this box: 4.3 to 4.7 s for
scripts/ci-static.test.cjs alone (4.5 s on a fresh clone, so the first run is not the slow one), and the whole gate goes
from 1.5 s to about 6 s. It needs no browser and no dependencies, it names the offending test file in its failure
output, and PREPUSH_SKIP_STATIC=1 skips it for one run when a lane is mid-edit and knows why.

9621: the calibration card needs two anchors and explained the shortfall with the sentence written for an empty
transcript, so a person who had just opened a one-line file read "No subtitle lines yet. Open a file in the transcript
reader above" and was sent to open a file that was already open. Three states now, one sentence each: empty keeps its
row, one line says a line is open and that calibration compares two, two lines say nothing. Measured at 320 px in
en / hi / gu: no overflow, the line is 86 px and three lines tall in all three.

When a control is correctly disabled, the sentence explaining why is still worth reading against the state it is in.
Three times in one day the app's behaviour was right and the words around it were not: a dead search that printed
advice for a missing file, a second file that paired short and said nothing, and a calibration card that told a person
with one line open that there were no lines. The disabled button is not evidence that the sentence above it is true.

9622: round 9610 counted a cue whose own timing or text could not be used, and stopped one level too low. A block with
text and no timing line was still dropped in silence, so a stray paragraph in the middle of a file - or the second half
of a caption that had a blank line in it, which is a real SRT habit - vanished and the count said nothing. Such a block
counts now. Not counted, and each for a reason: an empty block (a file that ends with a blank line), a NOTE/STYLE/REGION
block (skipped by design), and the WEBVTT header (no timing line by design). The notice reuses the 9610 rows, so no new
translation, and the parallel card's own note picks the count up because it reads the same parser.

9623: the caption reader deleted everything between a "<" and a ">". The markup strip was /<[^>]{0,200}>/g - any run
between two angle brackets - so "The value is 5 < 10 and 20 > 15 today." loaded as "The value is 5  15 today." with
nothing said, and the export then wrote the truncated text. The pattern now names the markup it removes: the WebVTT and
SRT tags that mean something (<b>, <i>, <u>, <s>, <em>, <strong>, <ruby>, <rt>, <rp>, <c.class>, <v Name>, <lang xx>,
<font ...>) and inline cue timestamps. The lesson worth keeping: a strip pattern that says "anything between two
delimiters" is a pattern that eats text the file meant literally. The same pattern was in the subtitle loader for local
videos, so both were fixed, and the loader's own tests (9229, 9234) still pass.

9624: the reader decoded six named entities and left the rest as text, so "Wait&hellip; really?" read that way on the card
and the export wrote it back. The decode now goes through a textarea, which knows every character reference the browser
does, with "<" escaped first so a caption containing "</textarea>" cannot end the element early. Two other parsers in
this lane had their own narrow tables - the local-video subtitle loader decoded nothing, and the subtitle search decoded
four - and both use the same decode now. Proven in the browser on the reader and on the subtitle search (a word behind an
angle bracket is found; the entity name itself matches nothing).

9625: round 9519 was failing on main, twice in a row, with "page.reload: Timeout 8000ms exceeded" - and it was the test's
timeout, not the app. The harness sets an 8-second default on every action; a reload is a full page boot and this page
needs about 8.2 seconds to reach domcontentloaded on this box (measured: 8154 ms on the same steps the test takes). 201
reload calls across 172 browser tests were running on that default, so any of them could fail on a slow minute and look
like a bug in whatever it was testing. The harness now gives reload the same 60 seconds its own boot() gives the same
navigation, once, instead of 172 files each needing to know. Lesson: when a test fails before its first assertion, read
what it was waiting for and how long it was allowed to wait - a flaky-looking failure is usually a number.

Re-run of this lane's own recent tests on ba1f7c5, one at a time, because the browser suite is not run wholesale by
anything: 9614, 9615, 9616, 9617, 9618, 9621, 9622, 9623, 9624 all PASS, and so do the older ones this lane's rounds
touched - 9509, 9510, 9512, 9519, 9520, 9521, 9522, 9523 - plus the loader's 9229 and 9234. 9519 was the one red test,
and it was red for a timeout rather than a behaviour (round 9625).

Two measurements from the same pass that found no defect and are worth keeping as numbers: with a 2100-line file the
reader caps at 2000 and says so both at load and at save ("Saved: big-edited.vtt - Only the first 2000 subtitle lines
were loaded."), and every checkbox in Settings survives a reload; the boxes that do not are per-card options (handout
join, clip audio, mix skip), which is what they are.

9626: round 9614's rule, one card over. The companion-caption card for a local video has the other -600 to 600 offset
field in the app, and its Reset chip was on screen and enabled at an offset of zero - a control that changes nothing -
with the bare word "Reset" beside a number field. It now says "Reset offset" (the 9614 row, no new translation) and
shows only while there is an offset to clear. Measured at 320 px in en and hi: hidden and unpainted at zero, visible and
painted after -2, card overflow 0 once the click ripple has finished. That ripple is the reason the first version of the
test failed: it measured the card 700 ms after the click, while the shared ripple span was still inside the chip.

9627: the third offset surface, and the last one carrying the shape 9614 and 9626 fixed. The subtitle sync row beside the
local player steps a subtitle's timing by 0.5 s or 5 s up to a minute each way, and its Reset chip - the only one-tap way
back to zero - was shown whenever a file was loaded, so at zero it was a chip that changes nothing. It shows exactly when
there is a shift to undo now. The test reads the chip's own hidden flag rather than its painted box: in this harness
state the row sits inside a container that is not displayed (offsetParent null with the video loaded and the message
updated), so a box check would measure the container.

Three probes that came back clean, so no round was written for them:
- Typing "sem?" into the reader's search, the parallel card's search, the workbench's text field and the offset field
  fires no single-key shortcut: playback rate, mute and the page hash all unchanged, and each field keeps what was typed
  (the number field rejects letters, as it should).
- Split and merge in the Cue split and merge card: splitting a 4-second line at word 1 put the two cues at 0:00.5 and
  0:01.17 with the text split at the word, and the card said "Cue changes applied."
- Undo in the workbench: enabled after an edit, restores the original line, and disables itself afterwards, so a second
  press cannot happen.

9629: the cloze builder answered four faults with one sentence - "Pick a line under 301 characters and enter a phrase
that occurs in it." - for no file, an empty phrase, a phrase not in the line, and a line over 300 characters. So a person
who had typed nothing was told about a character limit, and a misspelled phrase was answered with advice about line
length. Each case names itself now from one function, the same shape rounds 9534, 9539 and 9540 gave the workbench, the
split card and the calibration card. This card was simply missed by those rounds; worth checking the rest of the deck for
the same lumped-sentence shape when there is time.

9630: the cloze preview was silent for a screen reader. Pressing Preview fills the box under the card with the question
and the answer; sighted that is the whole result, and with a screen reader there was nothing to hear because the box was
not a live region. It is aria-live="polite" now - the pattern this deck already uses for the sentence a person builds
(the word order lab's built line) and the same level the app's status lines use through role="status". The card is not
restructured around it: one attribute, and the same button still fills and clears the region.

9631: the playback-profile card answered three faults with one sentence - "Choose a new name. Up to 6 profiles can be
saved." - for an empty name, a name already saved, and the six-profile cap. A person who had typed nothing was told about
a limit; a person whose name was taken was told to choose a new one without being told the old one was the problem. Each
case names itself now (empty name, duplicate, cap) from one function. Second card in this lane with that shape after the
cloze builder in 9629 - the sweep for the rest is worth finishing.

Testing note that cost two runs: the toast keeps its last text and stays on screen for a few seconds, so a test that
reads it after a click can read the previous message. The helper waits for the toast to lose its "show" class before
clicking, then reads the first text that appears.

9632: the transcript handout answered five conditions with one sentence - "Choose a valid first and last line from the
loaded transcript." - for an empty box, a first line below 1, a last line before the first, and a last line past the end.
A person asking for line 40 of a 2-line file was told their choice was not valid, with no number to check it against.
Each case names itself now, and the past-the-end case gives the count: "This file has 2 lines, so the last line cannot be
past that." That is the cap-told-as-an-instruction shape you asked me to look for, in the third card of this deck (after
9629 and 9631).

Two implementation notes: the count sentence keeps {n} as its key and paint() fills it, because composing the English
before T() produced an untranslated sentence in Hindi and Gujarati - caught by rendering all three, not by the guards;
and the first version of the test pressed Preview with no file loaded, so it measured the "load a file" case for every
assertion.

"Guard passed, render wrong" is a class, not an accident. Round 9632 composed its English sentence with the number
already substituted and handed the result to T(): the translation guards passed because the key existed with rows, and
Hindi and Gujarati showed the English sentence. The rule from here: a sentence with a number keeps {n} in the key and
paint fills it, so the key stays the sentence every language is written against. When a guard says a string is
translated, that means a row exists - not that the row is the one being printed.

The same shape in a test: a fixture that leaves the page in the wrong state makes every assertion measure the wrong
thing. Round 9632's first test pressed Preview with no file loaded, so all four assertions measured the "load a file"
case and the file's own subject never ran.

9633: the deck exchange counted zero and one wrongly in one line - "skipped 0 invalid, duplicate or over-limit rows" when
nothing was skipped, and "skipped 1 ... rows" when one was. Round 9604 fixed the same two shapes in the month recap.
Three shapes now: "Ready to add {a}.", the singular, and the plural.

On your instruction not to build the three-reason split yet, I measured it: a TSV with one invalid row and two good ones
reads "Ready to add 2; skipped 1 invalid, duplicate or over-limit rows." The total is exactly right, and the three reasons
are a menu rather than a claim - nothing in the sentence says which reason applied, so it cannot mislead about the count
or about a reason it did not give. A person who wants to know why has the file in front of them; a person who wants to
know how many got in has the number. Left as one count, as you said, and this note is the "say so" part.

A measurement of the reader with a 2000-line file, and a correction to my own numbers. Wall times through the harness:
load and settle 2197 ms with five selects each holding 2000 options; typing four characters into the reader's search
3255 ms; a Next page click 405-480 ms. All three looked like a responsiveness defect until they were measured inside the
page: the reader's own input handler takes 6-25 ms per keystroke, a Next page click takes 5 ms, and the rest is
Playwright's actionability check per keystroke and per click. So there is no performance defect here, and the earlier
numbers were measuring the harness. Anyone tempted to "make the deck faster" should time it in the page first - the deck
is already fast, and the only cost worth knowing is the 2000-option selects built once per file load.
