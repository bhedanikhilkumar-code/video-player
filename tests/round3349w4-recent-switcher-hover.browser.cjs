const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{localStorage.setItem('vp-library.v1',JSON.stringify({queue:[],favs:[],later:[],playlists:[],
 hist:[{id:'dQw4w9WgXcQ',title:'First recent video',t:42,dur:212},{id:'9bZkp7q19f0',title:'Second recent video',t:0,dur:252},{id:'kJQP7kiw5Fk',title:'Third recent video',t:100,dur:279}]}));});
await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(400);
await p.evaluate(()=>document.getElementById('rswBtn506').click());
await p.waitForSelector('#rswList506');
await p.waitForTimeout(400);
const parse=c=>{let m=/^rgba?\(([^)]+)\)$/.exec(c);if(m){const a=m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);return [a[0],a[1],a[2],a.length>3?a[3]:1];}
 m=/^color\(srgb\s+([^)]+)\)$/.exec(c);if(m){const a=m[1].split(/[\s\/]+/).filter(Boolean).map(Number);return [a[0]*255,a[1]*255,a[2]*255,a.length>3?a[3]:1];}return null;};
const probe=()=>p.evaluate(()=>{
 const lis=[...document.querySelectorAll('#rswList506 li')];
 const row=lis.find(l=>l.getAttribute('aria-selected')!=='true');
 const card=document.getElementById('rswCard506');
 const g=e=>getComputedStyle(e).backgroundColor;
 return {rowBg:g(row),cardBg:g(card),selBg:g(lis.find(l=>l.getAttribute('aria-selected')==='true')),
  hovered:row.matches(':hover'),text:getComputedStyle(row.querySelector('.rsw-t')).color};
});
const before=await probe();
const box=await (await p.$('#rswList506 li:nth-child(2)')).boundingBox();
await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
await p.waitForTimeout(300);
const after=await probe();
const L=c=>{const f=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);};
const over=(t,b)=>t[3]>0.99?t:[0,1,2].map(i=>t[i]*t[3]+b[i]*(1-t[3])).concat([1]);
const ratio=(a,b)=>{const l1=L(a),l2=L(b);return Math.round(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05))*100)/100;};
const card=parse(before.cardBg);
const idle=ratio(over(parse(before.rowBg),card),card);
const hov=ratio(over(parse(after.rowBg),card),card);
assert.ok(after.hovered,'the row reports hover');
assert.ok(hov>=1.15,'hovering a recent video shows a hover ('+hov+':1, was '+idle+':1)');
assert.ok(ratio(parse(after.text),over(parse(after.rowBg),card))>=4.5,'the title stays readable while hovered ('+ratio(parse(after.text),over(parse(after.rowBg),card))+':1)');
assert.equal(after.selBg,before.selBg,'the selected row keeps its own look while another row is hovered');
assert.deepEqual(errors,[]);
console.log('PASS hovering a recent video shows feedback ('+idle+':1 -> '+hov+':1)');
});
