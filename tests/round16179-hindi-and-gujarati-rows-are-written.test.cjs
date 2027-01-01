// GUARD-BUDGET: 120 s
// Round 16179 (w4): the sentences a Hindi or Gujarati reader meets are written in that language, not in English.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
console.log('tree ' + root);
const ROWS = {"(Remembered for this video.)": ["(इस वीडियो के लिए याद रखा।)", "(આ વીડિયો માટે યાદ રાખ્યું.)"], "1 folder did not fit - you can keep ": ["1 फ़ोल्डर में जगह नहीं बची - आप रख सकते हैं ", "1 ફોલ્ડર બાકી રહ્યું - તમે રાખી શકો છો "], "A playlist holds up to ": ["प्लेलिस्ट में अधिकतम ", "પ્લેલિસ્ટમાં વધુમાં વધુ "], "Added inside the video file, so one file holds both": ["वीडियो फ़ाइल के अंदर जोड़ा गया, इसलिए एक ही फ़ाइल में दोनों रहते हैं", "વીડિયો ફાઇલની અંદર ઉમેરાયું, એટલે એક જ ફાઇલમાં બંને રહે છે"], "Already in the queue, or the queue is full at ": ["पहले से क़तार में है, या क़तार भर गई है ", "પહેલેથી કતારમાં છે, અથવા કતાર ભરાઈ ગઈ છે "], "Balance": ["संतुलन", "સંતુલન"], "Cancel the download": ["डाउनलोड रद्द करें", "ડાઉનલોડ રદ કરો"], "Caption language": ["कैप्शन की भाषा", "કૅપ્શનની ભાષા"], "Captions in the saved file": ["सहेजी गई फ़ाइल में कैप्शन", "સાચવેલી ફાઇલમાં કૅપ્શન"], "Captions will be added to the video.": ["कैप्शन वीडियो में जोड़े जाएँगे।", "કૅપ્શન વીડિયોમાં ઉમેરાશે."], "Captions:": ["कैप्शन:", "કૅપ્શન:"], "Chapter {t} is past the end of this file, so it plays from the end.": ["चैप्टर {t} इस फ़ाइल के अंत से आगे है, इसलिए यह अंत से चलेगा।", "ચેપ્ટર {t} આ ફાઇલના અંતની આગળ છે, એટલે એ અંતથી ચાલશે."], "Container": ["कंटेनर", "કન્ટેનર"], "Container of the saved file": ["सहेजी गई फ़ाइल का कंटेनर", "સાચવેલી ફાઇલનું કન્ટેનર"], "Container set to {f}.": ["कंटेनर {f} पर सेट।", "કન્ટેનર {f} પર સેટ."], "Container:": ["कंटेनर:", "કન્ટેનર:"], "Converted on the server - it takes longer than the plain download": ["सर्वर पर बदला जाता है - सादे डाउनलोड से ज़्यादा समय लगता है", "સર્વર પર બદલાય છે - સાદા ડાઉનલોડ કરતાં વધુ સમય લે છે"], "Converting the file...": ["फ़ाइल बदली जा रही है...", "ફાઇલ બદલાઈ રહી છે..."], "Converting to {f}...": ["{f} में बदला जा रहा है...", "{f} માં બદલાઈ રહ્યું છે..."], "Copied 1 picked video": ["1 चुना वीडियो कॉपी किया", "1 પસંદ કરેલો વીડિયો કૉપી કર્યો"], "Copied {n} picked videos": ["{n} चुने वीडियो कॉपी किए", "{n} પસંદ કરેલા વીડિયો કૉપી કર્યા"], "Could not play": ["चला नहीं सका", "ચાલી શક્યું નહીં"], "Could not restore it: the playlist list is full at ": ["इसे बहाल नहीं कर सके: प्लेलिस्ट सूची भर गई है ", "એને પાછું લાવી શક્યા નહીં: પ્લેલિસ્ટ યાદી ભરાઈ ગઈ છે "], "Cue value": ["क्यू का मान", "ક્યૂનું મૂલ્ય"], "Every video in this playlist is the same one - there is no other order to shuffle into.": ["इस प्लेलिस्ट में हर वीडियो एक ही है - शफ़ल करने के लिए कोई दूसरा क्रम नहीं है।", "આ પ્લેલિસ્ટમાં દરેક વીડિયો એક જ છે - શફલ કરવા માટે બીજો કોઈ ક્રમ નથી."], "Exit full screen": ["फ़ुल स्क्रीन से बाहर", "ફુલ સ્ક્રીનમાંથી બહાર"], "Finishing the download you started before the page reloaded...": ["पेज रीलोड से पहले शुरू किया डाउनलोड पूरा किया जा रहा है...", "પેજ રીલોડ પહેલાં શરૂ કરેલું ડાઉનલોડ પૂરું કરાઈ રહ્યું છે..."], "Include subtitles": ["सबटाइटल शामिल करें", "સબટાઇટલ સામેલ કરો"], "It came as {n}p, not the {m}p you picked.": ["यह {n}p में आया, आपने {m}p चुना था।", "એ {n}p માં આવ્યું, તમે {m}p પસંદ કર્યું હતું."], "Keep as is": ["जैसा है वैसा रखें", "જેમ છે તેમ રાખો"], "Kept the picked videos and removed 1": ["चुने वीडियो रखे और 1 हटाया", "પસંદ કરેલા વીડિયો રાખ્યા અને 1 કાઢ્યો"], "Kept the picked videos and removed {n}": ["चुने वीडियो रखे और {n} हटाए", "પસંદ કરેલા વીડિયો રાખ્યા અને {n} કાઢ્યા"], "Locking pauses playback. Unlock, then press Play to continue.": ["लॉक करने पर प्लेबैक रुक जाता है। अनलॉक करें, फिर Play दबाएँ।", "લૉક કરવાથી પ્લેબૅક થંભે છે. અનલૉક કરો, પછી Play દબાવો."], "MP4 (smaller) caps the picture at {h}p.": ["MP4 (छोटा) तस्वीर को {h}p पर सीमित करता है।", "MP4 (નાનું) ચિત્રને {h}p પર મર્યાદિત કરે છે."], "MP4 plays everywhere - WebM and MKV suit a webm-only site": ["MP4 हर जगह चलता है - WebM और MKV सिर्फ़ webm वाली साइट के लिए ठीक हैं", "MP4 દરેક જગ્યાએ ચાલે છે - WebM અને MKV ફક્ત webm વાળી સાઇટ માટે યોગ્ય છે"], "Moment list is full (": ["मोमेंट सूची भर गई है (", "મોમેન્ટ યાદી ભરાઈ ગઈ છે ("], "Moved 1 video to the end of the queue.": ["1 वीडियो क़तार के अंत में भेजा।", "1 વીડિયો કતારના અંતે મોકલ્યો."], "Moved {n} videos to the end of the queue.": ["{n} वीडियो क़तार के अंत में भेजे।", "{n} વીડિયો કતારના અંતે મોકલ્યા."], "Normal speed": ["सामान्य गति", "સામાન્ય ગતિ"], "Not added because the most-watched lists are full: ": ["नहीं जोड़ा क्योंकि सबसे ज़्यादा देखी सूचियाँ भर गई हैं: ", "ઉમેર્યું નહીં કારણ કે સૌથી વધુ જોયેલી યાદીઓ ભરાઈ ગઈ છે: "], "Nothing playing from the queue - moved 1 video to the top.": ["क़तार से कुछ नहीं चल रहा था - 1 वीडियो सबसे ऊपर भेजा।", "કતારમાંથી કંઈ ચાલતું ન હતું - 1 વીડિયો સૌથી ઉપર મોકલ્યો."], "Nothing playing from the queue - moved {n} videos to the top.": ["क़तार से कुछ नहीं चल रहा था - {n} वीडियो सबसे ऊपर भेजे।", "કતારમાંથી કંઈ ચાલતું ન હતું - {n} વીડિયો સૌથી ઉપર મોકલ્યા."], "Older timer events are not shown: {n}.": ["पुराने टाइमर की घटनाएँ नहीं दिखाई गई हैं: {n}।", "જૂની ટાઇમરની ઘટનાઓ દેખાડી નથી: {n}."], "Picked 1 video plays next.": ["चुना 1 वीडियो अगला चलेगा।", "પસંદ કરેલો 1 વીડિયો આગળ ચાલશે."], "Picked {n} videos play next.": ["चुने {n} वीडियो अगले चलेंगे।", "પસંદ કરેલા {n} વીડિયો આગળ ચાલશે."]};
const ALLOW = ['YouTube', '<1%', 'Nightcore', 'BPM', 'RMS (dBFS)'];
let bundle = '';
for (const f of fs.readdirSync(root).filter((n) => /^app-.*\.js$/.test(n))) bundle += fs.readFileSync(path.join(root, f), 'utf8');
const ENTRY = /"((?:[^"\\]|\\.){3,200})"\s*:\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
const unq = (s) => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
const table = new Map();
for (const m of bundle.matchAll(ENTRY)) table.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
let page = '';
try { page = fs.readFileSync(path.join(root, 'index.html'), 'utf8'); } catch (e) {}
const tableAll = new Map(table);
const ENTRY2 = /TR_MSG\[\s*"((?:[^"\\]|\\.){3,200})"\s*\]\s*=\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/g;
for (const m of page.matchAll(ENTRY2)) tableAll.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
for (const m of bundle.matchAll(ENTRY2)) tableAll.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
for (const m of page.matchAll(ENTRY)) tableAll.set(unq(m[1]), [unq(m[2]), unq(m[3])]);
const holes = (s) => (s.match(/\{[a-z]+\}/g) || []).sort().join(',');
function problems(t, keys) {
  const out = [];
  for (const k of keys) {
    const row = t.get(k);
    if (!row) { out.push('no row: ' + k.slice(0, 50)); continue; }
    const [hi, gu] = row;
    if (!hi.trim()) out.push('empty hindi: ' + k.slice(0, 50));
    if (!gu.trim()) out.push('empty gujarati: ' + k.slice(0, 50));
    if (hi.trim() === k.trim()) out.push('hindi is the english line: ' + k.slice(0, 50));
    if (gu.trim() === k.trim()) out.push('gujarati is the english line: ' + k.slice(0, 50));
    if (holes(hi) !== holes(k)) out.push('hindi placeholders differ: ' + k.slice(0, 50));
    if (holes(gu) !== holes(k)) out.push('gujarati placeholders differ: ' + k.slice(0, 50));
  }
  return out;
}
// the accept case: rows written right pass, so a green run is not a checker that refuses everything
{
  const ok = new Map([['Chapter {t} is past the end', ['चैप्टर {t} अंत से आगे है', 'ચેપ્ટર {t} અંતની આગળ છે']]]);
  assert.deepEqual(problems(ok, ['Chapter {t} is past the end']), [], 'the checker accepts a row written right');
  const bad = new Map([['Could not play', ['Could not play', 'ચાલી શક્યું નહીં']]]);
  assert.ok(problems(bad, ['Could not play']).length > 0, 'the checker catches the english line copied into hindi');
}
const keys = Object.keys(ROWS);
const found = problems(tableAll, keys);
assert.deepEqual(found, [], 'every sentence this round writes is in its own language: ' + JSON.stringify(found.slice(0, 8)));
// and the table as a whole: no empty cell, and the only rows still in English are the ones that cannot be translated
const whole = [];
for (const [k, [hi, gu]] of table) {
  if (!hi.trim() || !gu.trim()) whole.push('empty cell: ' + k.slice(0, 40));
  if (ALLOW.indexOf(k.trim()) === -1) {
    if (hi.trim() === k.trim() && /[a-z]{3}/.test(k)) whole.push('hindi still english: ' + k.slice(0, 40));
    if (gu.trim() === k.trim() && /[a-z]{3}/.test(k)) whole.push('gujarati still english: ' + k.slice(0, 40));
  }
}
assert.deepEqual(whole, [], 'no row is left blank or in English: ' + JSON.stringify(whole.slice(0, 8)));
console.log('PASS ' + keys.length + ' sentence(s) carry Hindi and Gujarati, placeholders kept, and no row in the table is blank or English');
