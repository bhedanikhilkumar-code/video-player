# Term consistency in the Hindi and Gujarati strings

## The decision, and why

One word per term, decided by Main, with the reason beside it so the next person does not re-derive it:

- **volume = वॉल्यूम / વોલ્યુમ**, and **sound = आवाज़ / અવાજ**. This is the direction that matters: the two controls
  stop sharing a word. वॉल्यूम is what Hindi Android and Google's own Hindi interface use for a volume control,
  and आवाज़ is the ordinary word for sound in general. Gujarati the same way, and સાઉન્ડ must not carry "mono".
- **speed = गति / ગતિ.** गति was already the majority (68 of 107 labels) and is the ordinary word. स्पीड stays only
  where the string names a speed value in a technical readout and गति would be wrong; 22 such keys are listed at
  the end of this section.
- **balance = संतुलन / સંતુલન.** બૅલેન્સ is a transliteration with nothing to recommend it over the Hindi word.

### What the round changed, in counts

Measured on the 11,890-key table before and after the change, counting words replaced in short labels (English of
four words or fewer) plus, for speed, the sentences too:

| term | language | words replaced | entries touched |
| --- | --- | --- | --- |
| volume (आवाज़ -> वॉल्यूम, અવાજ -> વોલ્યુમ) | hi / gu | 39 / 37 | 76 |
| volume spelling (વૉલ્યુમ -> વોલ્યુમ) | gu | 2 | 2 |
| speed (स्पीड -> गति, સ્પીડ -> ગતિ) | hi / gu | 82 / 77 | see below |
| balance (बैलेंस -> संतुलन, બૅલેન્સ -> સંતુલન) | hi / gu | 4 / 4 | 8 |
| mono (साउंड -> आवाज़, સાઉન્ડ -> અવાજ) | hi / gu | 3 / 3 | 6 |

125 entries in the table changed in total. The guards that own the table pass after the change: the key-coverage
guard (4,892 literal keys) and the English-phrases guard (12,010 rows).

### What was deliberately left, and where it is listed

- Sentences longer than four English words keep आवाज़ for volume, because inside a sentence आवाज़ is often the
  sound being described rather than the control ("ripples follow the volume you set"), and a word-for-word
  replacement there would be wrong. Those are the second pass, and they need a reader of the language, not a count.
  The rule to carry forward: **the word changes where it names a control, not where it describes a sound.**
- The two Hindi chips for "Volume up" and "Volume down" stay at three lines rather than reverting to आवाज़. The
  Gujarati chips in that row were already three lines, so the row is that tall either way, and putting आवाज़ back
  in two chips would restore exactly the split this round removed. Consistency costs two extra lines once; a split
  costs a reader a moment of doubt every time.
- The 22 speed keys that name a value keep स्पीड / સ્પીડ, as decided: `Speed {n}x`, `{n}x speed`, `Speed back to {n}x`,
  `Playlist speed: {n}x`, `Rush speed set to {n}x`, `Start speed: {m}` and their neighbours.
- At 320 px with a 19 px root font the two Hindi chips for "Volume up" and "Volume down" grew from two lines to
  three, because वॉल्यूम is longer than आवाज़. The same row in Gujarati already had a three-line chip before the
  change, and no element in either language overflows its row at that size.


Built mechanically from the translation table, not by reading the translations. Every English key in the
table was paired with its Hindi and Gujarati rows; the table was read out of the source at commit
`73d1e69` and holds 11890 keys.

## Before trusting a count from this document

A round whose count comes from a matcher is only as complete as the matcher's shape. The first version of this
document counted 125 entries and was right about each one, and still missed 549 Hindi and 550 Gujarati rows that the
app keeps in a different shape. The last step of a round like this is to ask what shape the matcher did not read.

## Method, and what it does not prove

- Only short labels are used: English keys of at most three words. Long sentences are excluded, because
  word order decides which part of a sentence belongs to which word and a count over sentences measures
  the sentence, not the term.
- For one English noun, every Hindi word in its labels is counted with the share of that noun's labels it
  appears in. A noun is listed when two or more words each appear in at least 20% of its labels and at
  least three times.
- The count is a count of words in the labels, not a claim that a given word is the translation of the
  noun. Hindi puts the verb and the postposition in the same field as the noun, which is why the example
  labels are printed beside every count.
- This says nothing about whether a translation is good. It reports that one English term is rendered
  more than one way, and one rendering covers more than one English term.

## Hindi: one English term, more than one word

| English | labels | word | count | share | example labels |
| --- | --- | --- | --- | --- | --- |
| speed | 107 | गति | 68 | 64% | `at normal speed` -> `सामान्य गति पर`<br>`Speed memory` -> `गति मेमरी` |
| speed | 107 | करें | 66 | 62% | `Set speed {n}x` -> `स्पीड {n}x करें`<br>`Speed up button` -> `थोड़ी तेज़ करें बटन` |
| speed | 107 | बटन | 66 | 62% | `Normal speed button` -> `सामान्य गति बटन`<br>`Speed up button` -> `थोड़ी तेज़ करें बटन` |
| speed | 107 | स्पीड | 36 | 34% | `Speed per file` -> `हर फ़ाइल की स्पीड`<br>`Speed step chips` -> `स्पीड स्टेप चिप्स` |
| queue | 83 | कतार | 78 | 94% | `➕ Queue unwatched` -> `➕ अनदेखे कतार में डालें`<br>`Download queue copied` -> `डाउनलोड कतार कॉपी हुई` |
| queue | 83 | में | 32 | 39% | `➕ Queue unwatched` -> `➕ अनदेखे कतार में डालें`<br>`Queue unfinished` -> `अधूरे कतार में डालें` |
| frame | 80 | फ़्रेम | 80 | 100% | `🌈 Live frame` -> `🌈 लाइव फ़्रेम`<br>`Live frame on` -> `लाइव फ़्रेम चालू` |
| frame | 80 | सेव | 20 | 25% | `Save frame` -> `फ़्रेम सेव करें`<br>`Frame saved.` -> `फ़्रेम सेव हुआ.` |
| watch | 51 | देखें | 21 | 41% | `Watch next?` -> `आगे क्या देखें?`<br>`Mix watch-later order` -> `बाद में देखें क्रम मिलाएं` |
| watch | 51 | में | 18 | 35% | `Mix watch-later order` -> `बाद में देखें क्रम मिलाएं`<br>`Reverse watch-later order` -> `बाद में देखें क्रम उलटें` |
| watch | 51 | बाद | 18 | 35% | `Mix watch-later order` -> `बाद में देखें क्रम मिलाएं`<br>`Reverse watch-later order` -> `बाद में देखें क्रम उलटें` |
| watch | 51 | देखने | 17 | 33% | `Watch badges` -> `देखने के बैज`<br>`Today's watch goal` -> `आज के देखने का लक्ष्य` |
| favourites | 48 | पसंदीदा | 48 | 100% | `Remove from favourites` -> `पसंदीदा से हटाएं`<br>`Rated favourites copied` -> `रेटेड पसंदीदा कॉपी हुए` |
| favourites | 48 | में | 10 | 21% | `Queue unwatched favourites` -> `न देखे पसंदीदा कतार में डालें`<br>`Queue favourites` -> `पसंदीदा कतार में` |
| copy | 46 | कॉपी | 46 | 100% | `Copy the list` -> `सूची कॉपी करें`<br>`Copy report` -> `रिपोर्ट कॉपी` |
| copy | 46 | करें | 37 | 80% | `Copy the list` -> `सूची कॉपी करें`<br>`Copy this line` -> `यह पंक्ति कॉपी करें` |
| search | 39 | खोज | 20 | 51% | `Search feed` -> `खोज फ़ीड`<br>`Pick search matches` -> `खोज के मिलान चुनें` |
| search | 39 | खोजें | 17 | 44% | `Search all lists` -> `सभी सूचियों में खोजें`<br>`Search again for` -> `फिर से खोजें:` |
| volume | 38 | आवाज़ | 22 | 58% | `Night volume` -> `रात की आवाज़`<br>`Night volume off.` -> `रात की आवाज़ बंद.` |
| volume | 38 | वॉल्यूम | 17 | 45% | `Volume per file` -> `हर फ़ाइल की वॉल्यूम`<br>`Volume waves on` -> `वॉल्यूम वेव्स चालू` |
| volume | 38 | की | 8 | 21% | `Night volume` -> `रात की आवाज़`<br>`Night volume off.` -> `रात की आवाज़ बंद.` |
| skip | 38 | छोड़ें | 17 | 45% | `Skip break` -> `ब्रेक छोड़ें`<br>`⏭ Skip intro` -> `⏭ इंट्रो छोड़ें` |
| skip | 38 | स्किप | 15 | 39% | `⏪ Skip ripple` -> `⏪ स्किप रिपल`<br>`Skip ripple on` -> `स्किप रिपल चालू` |
| sort | 36 | क्रम | 32 | 89% | `Sort: Oldest` -> `क्रम: सबसे पुराने`<br>`Sort Oldest first` -> `सबसे पुराने पहले क्रम से लगाएं` |
| sort | 36 | सबसे | 9 | 25% | `Sort: Oldest` -> `क्रम: सबसे पुराने`<br>`Sort Oldest first` -> `सबसे पुराने पहले क्रम से लगाएं` |
| sort | 36 | से | 9 | 25% | `Sort Oldest first` -> `सबसे पुराने पहले क्रम से लगाएं`<br>`Sort by length` -> `लंबाई से क्रम में` |
| history | 36 | हिस्ट्री | 19 | 53% | `Kept in history` -> `हिस्ट्री में रोका गया`<br>`Showing all history.` -> `पूरी हिस्ट्री दिख रही है.` |
| history | 36 | इतिहास | 15 | 42% | `History sort` -> `इतिहास का क्रम`<br>`History sort mode` -> `इतिहास क्रम मोड` |
| sound | 33 | साउंड | 17 | 52% | `Night sound on` -> `नाइट साउंड चालू`<br>`Night sound off` -> `नाइट साउंड बंद` |
| sound | 33 | आवाज़ | 16 | 48% | `Sound is back.` -> `आवाज़ वापस आ गई.`<br>`No sound` -> `आवाज़ नहीं है` |
| export | 24 | एक्सपोर्ट | 9 | 38% | `Export this list` -> `यह लिस्ट एक्सपोर्ट करें`<br>`Export {list}` -> `{list} एक्सपोर्ट करें` |
| export | 24 | निकालें | 6 | 25% | `Export media playlists` -> `मीडिया प्लेलिस्ट निकालें`<br>`Export circuit file` -> `सर्किट फ़ाइल निकालें` |
| export | 24 | निर्यात | 5 | 21% | `Study sheet export` -> `पढ़ाई शीट निर्यात`<br>`Export fade curve` -> `निर्यात फ़ेड वक्र` |
| export | 24 | करें | 5 | 21% | `Export this list` -> `यह लिस्ट एक्सपोर्ट करें`<br>`Export {list}` -> `{list} एक्सपोर्ट करें` |
| quality | 21 | क्वालिटी | 21 | 100% | `Quality lock` -> `क्वालिटी लॉक`<br>`Quality lock on` -> `क्वालिटी लॉक चालू` |
| quality | 21 | वीडियो | 6 | 29% | `Per-video quality memory` -> `हर वीडियो की क्वालिटी याद`<br>`Per-video quality` -> `प्रति-वीडियो क्वालिटी` |
| subtitle | 20 | सबटाइटल | 19 | 95% | `Subtitle background` -> `सबटाइटल का बैकग्राउंड`<br>`Subtitle background style` -> `सबटाइटल बैकग्राउंड स्टाइल` |
| subtitle | 20 | फ़ाइल | 4 | 20% | `Choose subtitle file` -> `सबटाइटल फ़ाइल चुनें`<br>`Own subtitle file` -> `अपनी सबटाइटल फ़ाइल` |
| step | 18 | स्टेप | 6 | 33% | `Trim step:` -> `ट्रिम स्टेप:`<br>`Speed step chips` -> `स्पीड स्टेप चिप्स` |
| step | 18 | कदम | 6 | 33% | `Subtitle five-second step` -> `सबटाइटल पाँच सेकंड का कदम`<br>`Half-step draft earlier` -> `मसौदा आधा कदम पहले` |
| chapter | 17 | अध्याय | 15 | 88% | `Chapter: {c}` -> `अध्याय: {c}`<br>`Add a chapter` -> `अध्याय जोड़ें` |
| chapter | 17 | लूप | 5 | 29% | `Loop chapter` -> `अध्याय लूप करें`<br>`Loop a chapter` -> `अध्याय लूप करें` |
| reset | 17 | रीसेट | 16 | 94% | `Reset to default` -> `डिफ़ॉल्ट पर रीसेट करें`<br>`Reset subtitle timing` -> `उपशीर्षक समय रीसेट करें` |
| reset | 17 | करें | 7 | 41% | `Reset to default` -> `डिफ़ॉल्ट पर रीसेट करें`<br>`Reset subtitle timing` -> `उपशीर्षक समय रीसेट करें` |
| reset | 17 | साउंड | 4 | 24% | `Sound reset` -> `साउंड रीसेट`<br>`↺ Sound reset` -> `↺ साउंड रीसेट` |
| timer | 17 | टाइमर | 17 | 100% | `Toast timer line` -> `टोस्ट टाइमर लाइन`<br>`Auto sleep timer` -> `ऑटो स्लीप टाइमर` |
| timer | 17 | स्लीप | 8 | 47% | `Auto sleep timer` -> `ऑटो स्लीप टाइमर`<br>`Shorter sleep timer` -> `छोटा स्लीप टाइमर` |
| stats | 16 | आंकड़े | 15 | 94% | `My watch stats` -> `मेरे वॉच आंकड़े`<br>`Stats copied` -> `आंकड़े कॉपी हुए` |
| stats | 16 | देखने | 6 | 38% | `Show watch stats` -> `देखने के आंकड़े देखें`<br>`Watch stats included.` -> `देखने के आंकड़े शामिल.` |
| stats | 16 | के | 6 | 38% | `Show watch stats` -> `देखने के आंकड़े देखें`<br>`Watch stats included.` -> `देखने के आंकड़े शामिल.` |
| preset | 15 | प्रीसेट | 15 | 100% | `Picture preset name` -> `तस्वीर प्रीसेट का नाम`<br>`Save tuning preset` -> `समायोजन प्रीसेट सेव करें` |
| preset | 15 | सर्किट | 6 | 40% | `Circuit preset name` -> `सर्किट प्रीसेट का नाम`<br>`Save circuit preset` -> `सर्किट प्रीसेट सेव करें` |
| preset | 15 | सेव | 4 | 27% | `Save tuning preset` -> `समायोजन प्रीसेट सेव करें`<br>`Preset saved.` -> `प्रीसेट सेव हुआ.` |
| preset | 15 | तस्वीर | 3 | 20% | `Picture preset name` -> `तस्वीर प्रीसेट का नाम`<br>`Picture preset removed.` -> `तस्वीर प्रीसेट हटाया.` |
| preset | 15 | करें | 3 | 20% | `Save tuning preset` -> `समायोजन प्रीसेट सेव करें`<br>`Save circuit preset` -> `सर्किट प्रीसेट सेव करें` |
| library | 15 | लाइब्रेरी | 15 | 100% | `Saved moments library` -> `सेव किए पल लाइब्रेरी`<br>`Saved lyrics library` -> `सेव लिरिक्स लाइब्रेरी` |
| library | 15 | खोज | 3 | 20% | `Library search` -> `लाइब्रेरी खोज`<br>`Library search builder` -> `लाइब्रेरी खोज बनाएं` |
| library | 15 | नोट | 3 | 20% | `Timestamped notes library` -> `टाइम वाले नोट लाइब्रेरी`<br>`Voice notes library` -> `वॉइस नोट लाइब्रेरी` |
| backup | 15 | बैकअप | 15 | 100% | `Copy this backup` -> `यह बैकअप कॉपी करें`<br>`Lock a backup` -> `बैकअप लॉक करें` |
| backup | 15 | करें | 4 | 27% | `Copy this backup` -> `यह बैकअप कॉपी करें`<br>`Lock a backup` -> `बैकअप लॉक करें` |
| pin | 14 | पिन | 13 | 93% | `Pin` -> `पिन करें`<br>`Pin removed` -> `पिन हटा दिया` |
| pin | 14 | करें | 6 | 43% | `Pin` -> `पिन करें`<br>`Pin a playlist` -> `प्लेलिस्ट पिन करें` |
| download | 13 | डाउनलोड | 13 | 100% | `Download queue copied` -> `डाउनलोड कतार कॉपी हुई`<br>`Download list copied.` -> `डाउनलोड सूची कॉपी हो गई।` |
| download | 13 | कतार | 3 | 23% | `Download queue copied` -> `डाउनलोड कतार कॉपी हुई`<br>`Download queue cleared` -> `डाउनलोड कतार साफ़ हुई` |
| download | 13 | करें | 3 | 23% | `Download paired PNG` -> `दो फ़्रेम की PNG डाउनलोड करें`<br>`Download difference PNG` -> `अंतर की PNG डाउनलोड करें` |
| size | 13 | आकार | 8 | 62% | `Loop size:` -> `लूप का आकार:`<br>`Size` -> `आकार` |
| size | 13 | साइज़ | 5 | 38% | `Sort by size` -> `साइज़ से क्रमाएं`<br>`App data size` -> `ऐप डेटा साइज़` |
| size | 13 | का | 4 | 31% | `Loop size:` -> `लूप का आकार:`<br>`Mini player size` -> `मिनी प्लेयर का आकार` |
| clip | 13 | क्लिप | 13 | 100% | `Save clip` -> `क्लिप सेव करें`<br>`Save a clip` -> `क्लिप सेव करें` |
| clip | 13 | करें | 3 | 23% | `Save clip` -> `क्लिप सेव करें`<br>`Save a clip` -> `क्लिप सेव करें` |
| clip | 13 | सेव | 3 | 23% | `Save clip` -> `क्लिप सेव करें`<br>`Save a clip` -> `क्लिप सेव करें` |
| share | 13 | शेयर | 7 | 54% | `Share and save` -> `शेयर और सेव`<br>`Share on WhatsApp` -> `WhatsApp पर शेयर करें` |
| share | 13 | अंश | 5 | 38% | `Rectangle-cell pair share` -> `आयत सेल जोड़ी अंश`<br>`Equal-degree edge share` -> `समान डिग्री किनारा अंश` |
| share | 13 | करें | 4 | 31% | `Share on WhatsApp` -> `WhatsApp पर शेयर करें`<br>`Share Watch later` -> `बाद में देखे शेयर करें` |
| share | 13 | भार | 3 | 23% | `Minimum sample-mass share` -> `न्यूनतम सैंपल भार अंश`<br>`Equal-strength observed-pair share` -> `समान भार शक्ति देखी जोड़ी अंश` |
| voice | 13 | आवाज़ | 8 | 62% | `Voice pitch` -> `आवाज़ का पिच`<br>`Voice pitch: {m}` -> `आवाज़ का पिच: {m}` |
| voice | 13 | वॉइस | 5 | 38% | `Gujarati voice commands` -> `गुजराती वॉइस कमांड`<br>`Voice note` -> `वॉइस नोट` |
| voice | 13 | नोट | 3 | 23% | `Voice note` -> `वॉइस नोट`<br>`Voice note deleted.` -> `वॉइस नोट हटाया गया.` |
| voice | 13 | कट | 3 | 23% | `Voice cut` -> `आवाज़ कट`<br>`Voice cut on` -> `आवाज़ कट चालू` |
| undo | 12 | लें | 4 | 33% | `Undo a removal` -> `हटाना वापस लें`<br>`Undo last import` -> `पिछला इम्पोर्ट वापस लें` |
| undo | 12 | वापस | 4 | 33% | `Undo a removal` -> `हटाना वापस लें`<br>`Undo last import` -> `पिछला इम्पोर्ट वापस लें` |
| undo | 12 | करें | 3 | 25% | `Undo` -> `पहले जैसा करें`<br>`Undo (Alt+Z)` -> `पहले जैसा करें (Alt+Z)` |
| undo | 12 | हटाएं | 3 | 25% | `Undo last` -> `पिछली लाइन हटाएं`<br>`Undo frame edit` -> `पिछला फ़्रेम बदलाव हटाएं` |
| undo | 12 | पिछला | 3 | 25% | `Undo last import` -> `पिछला इम्पोर्ट वापस लें`<br>`Undo frame edit` -> `पिछला फ़्रेम बदलाव हटाएं` |
| sheet | 12 | शीट | 8 | 67% | `Study sheet saved` -> `पढ़ाई शीट सेव हुई`<br>`Study sheet export` -> `पढ़ाई शीट निर्यात` |
| sheet | 12 | कॉन्टैक्ट | 5 | 42% | `Video contact sheet` -> `वीडियो कॉन्टैक्ट शीट`<br>`Build contact sheet` -> `कॉन्टैक्ट शीट बनाएं` |
| sheet | 12 | सूची | 4 | 33% | `Session run sheet` -> `सत्र की समय सूची`<br>`Copy run sheet` -> `समय सूची कॉपी करें` |
| sheet | 12 | समय | 4 | 33% | `Session run sheet` -> `सत्र की समय सूची`<br>`Copy run sheet` -> `समय सूची कॉपी करें` |
| shuffle | 11 | शफ़ल | 8 | 73% | `Shuffle play: ` -> `शफ़ल: `<br>`Shuffle play everything` -> `सब कुछ शफ़ल कर चलाएं` |
| shuffle | 11 | चलाएं | 4 | 36% | `Shuffle play everything` -> `सब कुछ शफ़ल कर चलाएं`<br>`Shuffle play favourites` -> `पसंदीदा मिलाकर चलाएं` |
| lock | 11 | लॉक | 11 | 100% | `Quality lock` -> `क्वालिटी लॉक`<br>`Quality lock on` -> `क्वालिटी लॉक चालू` |
| lock | 11 | क्वालिटी | 3 | 27% | `Quality lock` -> `क्वालिटी लॉक`<br>`Quality lock on` -> `क्वालिटी लॉक चालू` |
| lock | 11 | करें | 3 | 27% | `🔓 Lock` -> `🔓 लॉक करें`<br>`Lock a backup` -> `बैकअप लॉक करें` |
| timing | 10 | समय | 9 | 90% | `Reset subtitle timing` -> `उपशीर्षक समय रीसेट करें`<br>`Two-point timing calibration` -> `दो बिंदुओं से समय मिलाएं` |
| timing | 10 | मिलान | 4 | 40% | `Apply timing calibration` -> `समय मिलान लागू करें`<br>`Clear timing calibration` -> `समय मिलान हटाएं` |
| timing | 10 | करें | 3 | 30% | `Set the timing` -> `टाइमिंग सेट करें`<br>`Reset subtitle timing` -> `उपशीर्षक समय रीसेट करें` |
| boost | 9 | बूस्ट | 9 | 100% | `Volume boost down` -> `वॉल्यूम बूस्ट कम`<br>`Volume boost up` -> `वॉल्यूम बूस्ट ज़्यादा` |
| boost | 9 | वॉल्यूम | 3 | 33% | `Volume boost down` -> `वॉल्यूम बूस्ट कम`<br>`Volume boost up` -> `वॉल्यूम बूस्ट ज़्यादा` |
| boost | 9 | डायलॉग | 3 | 33% | `Dialogue boost` -> `डायलॉग बूस्ट`<br>`Dialogue boost on` -> `डायलॉग बूस्ट चालू` |
| seek | 9 | सीक | 8 | 89% | `Double-tap seek` -> `डबल-टैप से सीक`<br>`Seek comet on` -> `सीक कॉमेट चालू` |
| seek | 9 | कॉमेट | 3 | 33% | `Seek comet on` -> `सीक कॉमेट चालू`<br>`Seek comet off` -> `सीक कॉमेट बंद` |
| balance | 7 | बैलेंस | 4 | 57% | `Balance: ` -> `बैलेंस: `<br>`Left-right balance` -> `बायां-दायां बैलेंस` |
| balance | 7 | संतुलन | 3 | 43% | `Excerpt stereo balance` -> `अंश का स्टीरियो संतुलन`<br>`Keep stereo balance` -> `स्टीरियो संतुलन रखें` |
| balance | 7 | स्टीरियो | 3 | 43% | `Excerpt stereo balance` -> `अंश का स्टीरियो संतुलन`<br>`Keep stereo balance` -> `स्टीरियो संतुलन रखें` |
| title | 7 | टाइटल | 4 | 57% | `Title card` -> `टाइटल कार्ड`<br>`Title card on` -> `टाइटल कार्ड चालू` |
| title | 7 | कार्ड | 3 | 43% | `Title card` -> `टाइटल कार्ड`<br>`Title card on` -> `टाइटल कार्ड चालू` |
| gallery | 6 | गैलरी | 6 | 100% | `Frame gallery` -> `फ़्रेम गैलरी`<br>`Gallery cleared.` -> `गैलरी खाली हो गई.` |
| gallery | 6 | व्यू | 3 | 50% | `Gallery view: off` -> `गैलरी व्यू: बंद`<br>`Gallery view: on` -> `गैलरी व्यू: चालू` |
| recap | 6 | सार | 6 | 100% | `Today's recap` -> `आज का सार`<br>`Copy recap` -> `सार कॉपी करें` |
| recap | 6 | का | 4 | 67% | `Today's recap` -> `आज का सार`<br>`This week's recap` -> `इस हफ़्ते का सार` |

## Gujarati: one English term, more than one word

| English | labels | word | count | share | example labels |
| --- | --- | --- | --- | --- | --- |
| speed | 107 | ઝડપ | 70 | 65% | `Speed memory` -> `ઝડપ મેમરી`<br>`Channel speed` -> `ચેનલની ઝડપ` |
| speed | 107 | બટન | 66 | 62% | `Normal speed button` -> `સામાન્ય ઝડપ બટન`<br>`Speed up button` -> `થોડી ઝડપ વધારો બટન` |
| speed | 107 | કરો | 65 | 61% | `Set speed {n}x` -> `સ્પીડ {n}x કરો`<br>`Copy speed button` -> `ચલાવવાની ઝડપ કૉપિ કરો બટન` |
| speed | 107 | સ્પીડ | 35 | 33% | `Speed per file` -> `દરેક ફાઇલની સ્પીડ`<br>`Speed step chips` -> `સ્પીડ સ્ટેપ ચિપ્સ` |
| queue | 83 | કતારમાં | 32 | 39% | `➕ Queue unwatched` -> `➕ ન જોયેલા કતારમાં નાખો`<br>`Queue unfinished` -> `અધૂરા કતારમાં નાખો` |
| queue | 83 | કતાર | 31 | 37% | `Download queue copied` -> `ડાઉનલોડ કતાર કૉપી થઈ`<br>`Upcoming queue cleared` -> `આગળની કતાર સાફ થઈ` |
| file | 53 | ફાઇલ | 43 | 81% | `Repeat file: on` -> `ફાઇલ ફરીથી: ચાલુ`<br>`Repeat file: off` -> `ફાઇલ ફરીથી: બંધ` |
| file | 53 | કરો | 13 | 25% | `Choose file` -> `ફાઇલ પસંદ કરો`<br>`Save calendar file` -> `કેલેન્ડર ફાઇલ સેવ કરો` |
| watch | 51 | પછી | 18 | 35% | `Mix watch-later order` -> `પછી જુઓ ક્રમ ભળાવો`<br>`Reverse watch-later order` -> `પછી જુઓ ક્રમ ઊથલાવો` |
| watch | 51 | જુઓ | 17 | 33% | `Mix watch-later order` -> `પછી જુઓ ક્રમ ભળાવો`<br>`Reverse watch-later order` -> `પછી જુઓ ક્રમ ઊથલાવો` |
| copy | 46 | કરો | 39 | 85% | `Copy the list` -> `યાદી કૉપી કરો`<br>`Copy report` -> `રિપોર્ટ કોપી કરો` |
| copy | 46 | કૉપી | 24 | 52% | `Copy the list` -> `યાદી કૉપી કરો`<br>`Copy this line` -> `આ લાઇન કૉપી કરો` |
| copy | 46 | કોપી | 13 | 28% | `Copy report` -> `રિપોર્ટ કોપી કરો`<br>`Copy ratings` -> `રેટિંગ કોપી કરો` |
| search | 39 | શોધ | 19 | 49% | `Search feed` -> `શોધ ફીડ`<br>`Queue search matches` -> `શોધ મેળ કતારમાં નાખો` |
| search | 39 | શોધો | 17 | 44% | `Search all lists` -> `બધી યાદીઓમાં શોધો`<br>`Search again for` -> `ફરી શોધો:` |
| volume | 38 | અવાજ | 20 | 53% | `Night volume` -> `રાતની અવાજ`<br>`Night volume off.` -> `રાતની અવાજ બંધ.` |
| volume | 38 | વોલ્યુમ | 11 | 29% | `Volume per file` -> `દરેક ફાઇલનો વોલ્યુમ`<br>`Volume waves on` -> `વોલ્યુમ વેવ્ઝ ચાલુ` |
| skip | 38 | સ્કિપ | 20 | 53% | `⏭ Skip intro` -> `⏭ ઇન્ટ્રો સ્કિપ કરો`<br>`Skip intro ▶` -> `ઇન્ટ્રો સ્કિપ કરો ▶` |
| skip | 38 | છોડો | 12 | 32% | `Skip break` -> `બ્રેક છોડો`<br>`Skip watched` -> `જોયેલા છોડો` |
| skip | 38 | કરો | 9 | 24% | `⏭ Skip intro` -> `⏭ ઇન્ટ્રો સ્કિપ કરો`<br>`Skip intro ▶` -> `ઇન્ટ્રો સ્કિપ કરો ▶` |
| sort | 36 | ક્રમ | 23 | 64% | `Sort: Oldest` -> `ક્રમ: સૌથી જૂના`<br>`Sort: longest first` -> `ક્રમ: સૌથી લાંબો પહેલા` |
| sort | 36 | સૌથી | 8 | 22% | `Sort: Oldest` -> `ક્રમ: સૌથી જૂના`<br>`Sort Oldest first` -> `સૌથી જૂના પહેલાં ગોઠવો` |
| history | 36 | હિસ્ટ્રી | 17 | 47% | `Showing all history.` -> `આખી હિસ્ટ્રી દેખાય છે.`<br>`History list copied` -> `હિસ્ટ્રી યાદી કોપી થઈ` |
| history | 36 | ઇતિહાસ | 11 | 31% | `History sort mode` -> `ઇતિહાસ ક્રમ મોડ`<br>`Copy error history` -> `ભૂલ ઇતિહાસ કોપી કરો` |
| sound | 33 | સાઉન્ડ | 17 | 52% | `Night sound on` -> `નાઇટ સાઉન્ડ ચાલુ`<br>`Night sound off` -> `નાઇટ સાઉન્ડ બંધ` |
| sound | 33 | અવાજ | 16 | 48% | `Sound is back.` -> `અવાજ પાછો આવી ગયો.`<br>`No sound` -> `અવાજ નથી` |
| export | 24 | એક્સપોર્ટ | 13 | 54% | `Export this list` -> `આ યાદી એક્સપોર્ટ કરો`<br>`Export {list}` -> `{list} એક્સપોર્ટ કરો` |
| export | 24 | કરો | 11 | 46% | `Export this list` -> `આ યાદી એક્સપોર્ટ કરો`<br>`Export {list}` -> `{list} એક્સપોર્ટ કરો` |
| export | 24 | નિકાસ | 6 | 25% | `Study sheet export` -> `અભ્યાસ શીટ નિકાસ`<br>`Export media playlists` -> `મીડિયા પ્લેલિસ્ટ નિકાસ કરો` |
| quality | 21 | ક્વૉલિટી | 10 | 48% | `Per-video quality memory` -> `દરેક વીડિયોની ક્વૉલિટી યાદ`<br>`Playlist default quality` -> `પ્લેલિસ્ટ ડિફૉલ્ટ ક્વૉલિટી` |
| quality | 21 | ક્વાલિટી | 7 | 33% | `🎞 Channel quality` -> `🎞 ચેનલ ક્વાલિટી`<br>`Channel quality memory` -> `ચેનલ ક્વાલિટી મેમરી` |
| subtitle | 20 | સબટાઇટલ | 17 | 85% | `Reset subtitle timing` -> `સબટાઇટલ સમય રીસેટ કરો`<br>`Subtitle background style` -> `સબટાઇટલ બેકગ્રાઉન્ડ સ્ટાઇલ` |
| subtitle | 20 | કરો | 5 | 25% | `Reset subtitle timing` -> `સબટાઇટલ સમય રીસેટ કરો`<br>`Choose subtitle file` -> `સબટાઇટલ ફાઇલ પસંદ કરો` |
| subtitle | 20 | ફાઇલ | 4 | 20% | `Choose subtitle file` -> `સબટાઇટલ ફાઇલ પસંદ કરો`<br>`Own subtitle file` -> `પોતાની સબટાઇટલ ફાઇલ` |
| step | 18 | સ્ટેપ | 7 | 39% | `Trim step:` -> `ટ્રિમ સ્ટેપ:`<br>`Speed step chips` -> `સ્પીડ સ્ટેપ ચિપ્સ` |
| step | 18 | પગલું | 4 | 22% | `Half-step draft earlier` -> `ડ્રાફ્ટ અડધું પગલું વહેલું`<br>`Half-step draft later` -> `ડ્રાફ્ટ અડધું પગલું મોડું` |
| chapter | 17 | પ્રકરણ | 7 | 41% | `Chapter: {c}` -> `પ્રકરણ: {c}`<br>`Add a chapter` -> `પ્રકરણ ઉમેરો` |
| chapter | 17 | લૂપ | 5 | 29% | `Loop chapter` -> `પ્રકરણ લૂપ કરો`<br>`Loop a chapter` -> `પ્રકરણ લૂપ કરો` |
| chapter | 17 | ચેપ્ટર | 5 | 29% | `Chapter list copied.` -> `ચેપ્ટર યાદી કૉપી થઈ.`<br>`Chapter loop off.` -> `ચેપ્ટર લૂપ બંધ.` |
| reset | 17 | રીસેટ | 16 | 94% | `Reset to default` -> `ડિફોલ્ટ પર રીસેટ કરો`<br>`Reset subtitle timing` -> `સબટાઇટલ સમય રીસેટ કરો` |
| reset | 17 | કરો | 7 | 41% | `Reset to default` -> `ડિફોલ્ટ પર રીસેટ કરો`<br>`Reset subtitle timing` -> `સબટાઇટલ સમય રીસેટ કરો` |
| reset | 17 | સાઉન્ડ | 4 | 24% | `Sound reset` -> `સાઉન્ડ રીસેટ`<br>`↺ Sound reset` -> `↺ સાઉન્ડ રીસેટ` |
| timer | 17 | ટાઇમર | 11 | 65% | `Toast timer line` -> `ટોસ્ટ ટાઇમર લાઈન`<br>`Sleep timer` -> `સ્લીપ ટાઇમર` |
| timer | 17 | સ્લીપ | 8 | 47% | `Auto sleep timer` -> `ઓટો સ્લીપ ટાઈમર`<br>`Shorter sleep timer` -> `ટૂંકું સ્લીપ ટાઈમર` |
| timer | 17 | ટાઈમર | 6 | 35% | `Auto sleep timer` -> `ઓટો સ્લીપ ટાઈમર`<br>`Shorter sleep timer` -> `ટૂંકું સ્લીપ ટાઈમર` |
| stats | 16 | આંકડા | 15 | 94% | `My watch stats` -> `મારા વૉચ આંકડા`<br>`Stats copied` -> `આંકડા કૉપી થયા` |
| stats | 16 | જોવાના | 6 | 38% | `Show watch stats` -> `જોવાના આંકડા જુઓ`<br>`Watch stats included.` -> `જોવાના આંકડા સામેલ.` |
| preset | 15 | પ્રીસેટ | 13 | 87% | `Save tuning preset` -> `ગોઠવણી પ્રીસેટ સાચવો`<br>`Picture preset removed.` -> `ચિત્ર પ્રીસેટ દૂર કર્યો.` |
| preset | 15 | સર્કિટ | 6 | 40% | `Circuit preset name` -> `સર્કિટ પ્રીસેટનું નામ`<br>`Save circuit preset` -> `સર્કિટ પ્રીસેટ સાચવો` |
| preset | 15 | ચિત્ર | 3 | 20% | `Picture preset name` -> `ચિત્ર પ્રીસેટનું નામ`<br>`Picture preset removed.` -> `ચિત્ર પ્રીસેટ દૂર કર્યો.` |
| library | 15 | લાઇબ્રેરી | 14 | 93% | `Saved moments library` -> `સાચવેલી ક્ષણો લાઇબ્રેરી`<br>`Saved lyrics library` -> `સાચવેલી લિરિક્સ લાઇબ્રેરી` |
| library | 15 | શોધ | 3 | 20% | `Library search` -> `લાઇબ્રેરી શોધ`<br>`Library search builder` -> `લાઇબ્રેરી શોધ બનાવો` |
| library | 15 | નોંધ | 3 | 20% | `Timestamped notes library` -> `સમયવાળી નોંધ લાઇબ્રેરી`<br>`Notes library` -> `નોંધ લાઇબ્રેરી` |
| backup | 15 | બેકઅપ | 10 | 67% | `Copy this backup` -> `આ બેકઅપ કોપી કરો`<br>`Lock a backup` -> `બેકઅપ લૉક કરો` |
| backup | 15 | બૅકઅપ | 5 | 33% | `Backup reminder` -> `બૅકઅપ રિમાઇન્ડર`<br>`Last backup` -> `છેલ્લું બૅકઅપ` |
| backup | 15 | કરો | 4 | 27% | `Copy this backup` -> `આ બેકઅપ કોપી કરો`<br>`Lock a backup` -> `બેકઅપ લૉક કરો` |
| pin | 14 | પિન | 13 | 93% | `Pin` -> `પિન કરો`<br>`Pin removed` -> `પિન દૂર કરી` |
| pin | 14 | કરો | 5 | 36% | `Pin` -> `પિન કરો`<br>`Pin a playlist` -> `પ્લેલિસ્ટ પિન કરો` |
| download | 13 | ડાઉનલોડ | 13 | 100% | `Download queue copied` -> `ડાઉનલોડ કતાર કૉપી થઈ`<br>`Download list copied.` -> `ડાઉનલોડ યાદી કૉપી થઈ.` |
| download | 13 | કતાર | 3 | 23% | `Download queue copied` -> `ડાઉનલોડ કતાર કૉપી થઈ`<br>`Download queue cleared` -> `ડાઉનલોડ કતાર સાફ થઈ` |
| download | 13 | કરો | 3 | 23% | `Download paired PNG` -> `બે ફ્રેમની PNG ડાઉનલોડ કરો`<br>`Download difference PNG` -> `તફાવતની PNG ડાઉનલોડ કરો` |
| size | 13 | સાઇઝ | 5 | 38% | `App data size` -> `એપ ડેટા સાઇઝ`<br>`Clip size` -> `ક્લિપ સાઇઝ` |
| size | 13 | કદ | 5 | 38% | `Size` -> `કદ`<br>`Mini player size` -> `મિનિ પ્લેયરનું કદ` |
| share | 13 | શેર | 6 | 46% | `Share and save` -> `શેર અને સેવ`<br>`Share on WhatsApp` -> `WhatsApp પર શેર કરો` |
| share | 13 | કરો | 4 | 31% | `Share on WhatsApp` -> `WhatsApp પર શેર કરો`<br>`Share Watch later` -> `પછી જુઓ શેર કરો` |
| share | 13 | હિસ્સો | 4 | 31% | `Rectangle-cell pair share` -> `લંબચોરસ કોષ જોડાંનો હિસ્સો`<br>`Equal-degree edge share` -> `સમાન ઘાતની કિનારીનો હિસ્સો` |
| voice | 13 | વૉઇસ | 5 | 38% | `Gujarati voice commands` -> `ગુજરાતી વૉઇસ કમાન્ડ`<br>`Voice note` -> `વૉઇસ નોટ` |
| voice | 13 | અવાજ | 4 | 31% | `Test voice` -> `ટેસ્ટ અવાજ`<br>`Voice cut` -> `અવાજ કટ` |
| voice | 13 | નોટ | 3 | 23% | `Voice note` -> `વૉઇસ નોટ`<br>`Voice note deleted.` -> `વૉઇસ નોટ કાઢી નાખ્યો.` |
| voice | 13 | કટ | 3 | 23% | `Voice cut` -> `અવાજ કટ`<br>`Voice cut on` -> `અવાજ કટ ચાલુ` |
| undo | 12 | પાછું | 4 | 33% | `Undo` -> `પાછું લાવો`<br>`Undo (Alt+Z)` -> `પાછું લાવો (Alt+Z)` |
| undo | 12 | લો | 4 | 33% | `Undo a removal` -> `કાઢવું પાછું લો`<br>`Undo last import` -> `છેલ્લું ઇમ્પોર્ટ પાછું લો` |
| undo | 12 | કરો | 3 | 25% | `Undo a skip` -> `સ્કિપ અનડુ કરો`<br>`Undo frame edit` -> `છેલ્લો ફ્રેમ ફેરફાર દૂર કરો` |
| undo | 12 | પાછો | 3 | 25% | `Undo queue edit` -> `કતારનો ફેરફાર પાછો લો`<br>`Passport undo reviewed` -> `પાસપોર્ટ પાછો લેવાની તપાસ થઈ` |
| sheet | 12 | શીટ | 8 | 67% | `Study sheet saved` -> `અભ્યાસ શીટ સાચવી`<br>`Study sheet export` -> `અભ્યાસ શીટ નિકાસ` |
| sheet | 12 | કોન્ટેક્ટ | 5 | 42% | `Video contact sheet` -> `વીડિયો કોન્ટેક્ટ શીટ`<br>`Build contact sheet` -> `કોન્ટેક્ટ શીટ બનાવો` |
| sheet | 12 | યાદી | 4 | 33% | `Session run sheet` -> `સત્રની સમય યાદી`<br>`Copy run sheet` -> `સમય યાદી કૉપી કરો` |
| sheet | 12 | સમય | 4 | 33% | `Session run sheet` -> `સત્રની સમય યાદી`<br>`Copy run sheet` -> `સમય યાદી કૉપી કરો` |
| shuffle | 11 | શફલ | 8 | 73% | `Shuffle play: ` -> `શફલ: `<br>`Shuffle play everything` -> `બધું શફલ કરી ચલાવો` |
| shuffle | 11 | ચલાવો | 4 | 36% | `Shuffle play everything` -> `બધું શફલ કરી ચલાવો`<br>`Shuffle play favourites` -> `મનપસંદ ફેરવીને ચલાવો` |
| mute | 11 | મ્યૂટ | 8 | 73% | `Mute pop` -> `મ્યૂટ પૉપ`<br>`Mute for` -> `થોડી વાર મ્યૂટ` |
| mute | 11 | મ્યુટ | 3 | 27% | `Mute` -> `મ્યુટ`<br>`Mute: off` -> `મ્યુટ: બંધ` |
| lock | 11 | લૉક | 10 | 91% | `Quality lock` -> `ક્વોલિટી લૉક`<br>`Quality lock on` -> `ક્વોલિટી લૉક ચાલુ` |
| lock | 11 | ક્વોલિટી | 3 | 27% | `Quality lock` -> `ક્વોલિટી લૉક`<br>`Quality lock on` -> `ક્વોલિટી લૉક ચાલુ` |
| lock | 11 | કરો | 3 | 27% | `🔓 Lock` -> `🔓 લૉક કરો`<br>`Lock a backup` -> `બેકઅપ લૉક કરો` |
| timing | 10 | સમય | 9 | 90% | `Reset subtitle timing` -> `સબટાઇટલ સમય રીસેટ કરો`<br>`Two-point timing calibration` -> `બે બિંદુઓથી સમય મેળવો` |
| timing | 10 | કરો | 4 | 40% | `Set the timing` -> `ટાઇમિંગ સેટ કરો`<br>`Reset subtitle timing` -> `સબટાઇટલ સમય રીસેટ કરો` |
| timing | 10 | મેળ | 4 | 40% | `Apply timing calibration` -> `સમય મેળ લાગુ કરો`<br>`Clear timing calibration` -> `સમય મેળ સાફ કરો` |
| audio | 10 | ઑડિયો | 6 | 60% | `Audio track` -> `ઑડિયો ટ્રેક`<br>`Audio sync delay` -> `ઑડિયો સિંક વિલંબ` |
| audio | 10 | ઓડિયો | 4 | 40% | `Fetching the audio...` -> `ઓડિયો લાવવામાં આવી રહ્યું છે...`<br>`Fetching the audio... ` -> `ઓડિયો લાવવામાં આવી રહ્યું છે... ` |
| boost | 9 | બૂસ્ટ | 9 | 100% | `Volume boost down` -> `વોલ્યુમ બૂસ્ટ ઓછું`<br>`Volume boost up` -> `વોલ્યુમ બૂસ્ટ વધુ` |
| boost | 9 | ડાયલૉગ | 3 | 33% | `Dialogue boost` -> `ડાયલૉગ બૂસ્ટ`<br>`Dialogue boost on` -> `ડાયલૉગ બૂસ્ટ ચાલુ` |
| seek | 9 | સીક | 8 | 89% | `Double-tap seek` -> `ડબલ-ટૅપથી સીક`<br>`Seek comet on` -> `સીક કોમેટ ચાલુ` |
| seek | 9 | કોમેટ | 3 | 33% | `Seek comet on` -> `સીક કોમેટ ચાલુ`<br>`Seek comet off` -> `સીક કોમેટ બંધ` |
| balance | 7 | સંતુલન | 3 | 43% | `Excerpt stereo balance` -> `અંશનું સ્ટીરિયો સંતુલન`<br>`Keep stereo balance` -> `સ્ટીરિયો સંતુલન રાખો` |
| balance | 7 | સ્ટીરિયો | 3 | 43% | `Excerpt stereo balance` -> `અંશનું સ્ટીરિયો સંતુલન`<br>`Keep stereo balance` -> `સ્ટીરિયો સંતુલન રાખો` |
| crop | 7 | કરો | 4 | 57% | `Centre the crop` -> `ક્રોપ વચ્ચે કરો`<br>`Select export crop` -> `સાચવવાનો ભાગ પસંદ કરો` |
| crop | 7 | ભાગ | 4 | 57% | `Select export crop` -> `સાચવવાનો ભાગ પસંદ કરો`<br>`Frame export crop` -> `ફ્રેમ સાચવવાનો ભાગ` |
| crop | 7 | પસંદ | 3 | 43% | `Select export crop` -> `સાચવવાનો ભાગ પસંદ કરો`<br>`Use crop coordinates` -> `આ ભાગ પસંદ કરો` |
| title | 7 | ટાઇટલ | 4 | 57% | `Title card` -> `ટાઇટલ કાર્ડ`<br>`Title card on` -> `ટાઇટલ કાર્ડ ચાલુ` |
| title | 7 | કાર્ડ | 3 | 43% | `Title card` -> `ટાઇટલ કાર્ડ`<br>`Title card on` -> `ટાઇટલ કાર્ડ ચાલુ` |
| gallery | 6 | ગૅલરી | 5 | 83% | `Frame gallery` -> `ફ્રેમ ગૅલરી`<br>`Gallery cleared.` -> `ગૅલરી ખાલી થઈ.` |
| gallery | 6 | વ્યુ | 3 | 50% | `Gallery view: off` -> `ગૅલરી વ્યુ: બંધ`<br>`Gallery view: on` -> `ગૅલરી વ્યુ: ચાલુ` |

## One rendering standing for more than one English term

A word is listed when it covers at least 40% of the labels of two or more different English nouns.

### Hindi

- `करें`: speed (66/107), copy (37/46), reset (7/17), pin (6/14)
- `आवाज़`: volume (22/38), sound (16/33), voice (8/13)
- `सबटाइटल`: subtitles (22/22), subtitle (19/20)
- `साउंड`: sound (17/33), mono (3/4)
- `कार्ड`: card (19/19), title (3/7)

### Gujarati

- `કરો`: speed (65/107), copy (39/46), export (11/24), reset (7/17), timing (4/10), crop (4/7)
- `સબટાઇટલ`: subtitles (22/22), subtitle (17/20)
- `અવાજ`: volume (20/38), sound (16/33)
- `સાઉન્ડ`: sound (17/33), mono (3/4)
- `કાર્ડ`: card (19/19), title (3/7)


### Sentences the next person should decide

English that names the volume control changed to वॉल्यूम / વોલ્યુમ; English that describes how loud something sounds
kept आवाज़ / અવાજ. These are the ones where the English does not say which it is, so they were left alone and are
listed here rather than guessed at. 13 of them:

- `When on, the volume you pick is remembered for each video and comes back the next time you play it. Songs can stay loud and lectures quiet.`
- `Per-video volume on - each video keeps its own volume on this device.`
- `Per-video volume off - one volume for every video.`
- `Volume {v}% remembered for {c}.`
- `Remember a volume for this channel and it applies by itself when one of its videos plays. A volume saved for the video itself wins.`
- `Swipe up or down: volume`
- `Swipe up or down on the left third of the gesture pad to change picture brightness. The rest of the pad still changes volume.`
- `Alarm volume follows the current volume.`
- `Listen to device audio through a 300-3400 Hz band to audition it with less bass and treble. This does not isolate voices, remove noise or simulate a t`
- `Gesture pad. Left-handed layout: double-tap the left side to go forward {a} seconds, the right side to go back {b} seconds on the swapped pad. Swipe u`
- `Gesture pad. Double-tap the left side to go back {a} seconds, the right side to go forward {b} seconds. Swipe up or down to change the volume.`
- ` seconds on the swapped pad. Swipe up or down to change the volume.`
- ` seconds. Swipe up or down to change the volume.`
