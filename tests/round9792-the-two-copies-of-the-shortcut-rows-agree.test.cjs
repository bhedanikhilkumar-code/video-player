const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
// Round 9792 (worker 5): the shortcut rows exist twice, and the copy a person reads is not the copy anyone edits.
//
// index.html carries the rows as <li id="scNN">; app-1.<hash>.js carries the same rows as a translation table and
// writes them into the page on boot, so its English entry is what the sheet actually shows. A lane that fixes a
// sentence in index.html changes nothing a person sees - which is exactly what happened when #sc8 was qualified to
// "? show or hide this list (with no video open)" and the page went on showing the unqualified sentence for months.
// This test compares the two copies row by row and fails in either direction: a row that only one side carries, and
// a row whose sentence differs. It names the row and both sentences, so nobody has to work out which copy wins.
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const text=h=>h.replace(/<[^>]+>/g,'').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/\s+/g,' ').trim();
const jsText=s=>text(s.replace(/\\(.)/g,(m,c)=>c==='n'?' ':c));

const page={};
for(const m of html.matchAll(/<li id="(sc\d+)"[^>]*>([\s\S]*?)<\/li>/g)) page[m[1]]=text(m[2]);
assert.ok(Object.keys(page).length>50,'premise: index.html carries the shortcut rows ('+Object.keys(page).length+' found)');

const names=[...new Set((html.match(/app-\d+\.[0-9a-f]{10}\.js/g)||[]))];
assert.ok(names.length>0,'premise: the page names its bundles');
const bundle={},where={};
for(const n of names){
  const s=fs.readFileSync(path.join(root,n),'utf8');
  for(const m of s.matchAll(/\["(#sc\d+)",\s*"((?:[^"\\]|\\.)*)"/g)){
    const id=m[1].slice(1);
    if(!(id in bundle)){bundle[id]=jsText(m[2]);where[id]=n;}
  }
}
assert.ok(Object.keys(bundle).length>50,'premise: a bundle carries the rows too ('+Object.keys(bundle).length+' found)');

const onlyPage=Object.keys(page).filter(k=>!(k in bundle));
const onlyBundle=Object.keys(bundle).filter(k=>!(k in page));
assert.deepEqual(onlyPage,[],'these rows are in index.html and in no bundle, so whether a person sees them depends on load order: '+onlyPage.join(', '));
assert.deepEqual(onlyBundle,[],'these rows are written by a bundle and are missing from index.html, so index.html does not document them: '+onlyBundle.join(', '));

const drift=Object.keys(page).filter(k=>page[k]!==bundle[k]);
if(drift.length){
  const detail=drift.map(k=>'  #'+k+'\n    index.html says: "'+page[k]+'"\n    '+where[k]+' says: "'+bundle[k]+'"').join('\n');
  assert.fail('the shortcut rows disagree between index.html and the bundle that rewrites them, so the sentence a person reads is not the sentence anyone edits:\n'+detail);
}
console.log('PASS round 9792: '+Object.keys(page).length+' shortcut rows carry the same sentence in index.html and in the bundle that writes them');
