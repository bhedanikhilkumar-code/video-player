// Round 13439 (w13): the file-selection hint was written with the English word "Play" in both languages while the button is
// labelled "चलाएं" / "ચલાવો", so this check had been red on main since that row landed. The hint names the button's own label
// now, and this file is unchanged in what it asserts.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const h=require('./page-source.cjs')();
assert(!/(?:पर|में|बाद|से पहले|पहले|लिए) Play (?:दबाएं|दबाने|कुछ)/.test(h)&&!/Play (?:દબાવો|દબાવતાં|થોડી)/.test(h));
console.log('Round 348 Hindi/Gujarati hints name the Play button as shown.');
