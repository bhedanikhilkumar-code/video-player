const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const h=require('./page-source.cjs')();
assert(!/(?:पर|में|बाद|से पहले|पहले|लिए) Play (?:दबाएं|दबाने|कुछ)/.test(h)&&!/Play (?:દબાવો|દબાવતાં|થોડી)/.test(h));
console.log('Round 348 Hindi/Gujarati hints name the Play button as shown.');
