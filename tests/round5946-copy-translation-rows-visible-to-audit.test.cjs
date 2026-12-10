/* The shortcut sheet's translation rows were added through a guarded wrapper
   ((window.vpTrAdd || function () {})({...})), which the key-coverage audit cannot read, so it
   reported rows that really existed as missing. The blocks call window.vpTrAdd directly now, and
   this test runs the audit's own extraction over the file to prove the rows are visible to it. */
const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const all=[...src.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const keys=new Set();
for (const m of all.matchAll(/vpTrAdd\(\s*(\{(?:[^{}]|\{[^{}]*\})*?\})\s*\)/g)) {
  try { Object.keys(eval('('+m[1]+')')).forEach(k=>keys.add(k)); } catch(e) {}
}
const want=['Copy the list','Copy the shortcut list','Copy the keyboard shortcut list as text','Copy the matching rows','Could not copy the list. Select it and copy it yourself.','There is no shortcut list to copy.','Showing {n} of {t} shortcuts.'];
const missing=want.filter(k=>!keys.has(k));
if(missing.length) throw new Error('rows the audit cannot see: '+missing.join(' | '));
if(/\(window\.vpTrAdd \|\| function \(\) \{\}\)\(/.test(all)) throw new Error('a block still uses the wrapper the audit cannot read');
console.log('PASS the shortcut copy translation rows are visible to the key audit');
