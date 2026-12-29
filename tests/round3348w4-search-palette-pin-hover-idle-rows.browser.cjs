const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
// hovering the pin on an ordinary (not highlighted) row must show a hover, in both themes
const probe=()=>p.evaluate(()=>{
 const pin=document.querySelector('#vpPalList .vp-pal-item:not(.is-act) .vp-pal-pin');
 const row=pin.closest('.vp-pal-item');
 const parse=c=>{let m=/^rgba?\(([^)]+)\)$/.exec(c);if(m){const a=m[1].split(/[,\s\/]+/).filter(Boolean).map(Number);return [a[0],a[1],a[2],a.length>3?a[3]:1];}
  m=/^color\(srgb\s+([^)]+)\)$/.exec(c);if(m){const a=m[1].split(/[\s\/]+/).filter(Boolean).map(Number);return [a[0]*255,a[1]*255,a[2]*255,a.length>3?a[3]:1];}return null;};
 const over=(t,b)=>t[3]>0.99?t:[0,1,2].map(i=>t[i]*t[3]+b[i]*(1-t[3])).concat([1]);
 const L=c=>{const f=v=>{v/=255;return v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4);};return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);};
 const ratio=(a,b)=>{const l1=L(a),l2=L(b);return Math.round(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05))*100)/100;};
 const backdrop=el=>{let e=el;while(e){const c=parse(getComputedStyle(e).backgroundColor);if(c&&c[3]>0.99)return c;e=e.parentElement;}return [255,255,255,1];};
 const card=backdrop(row);
 const pinBg=parse(getComputedStyle(pin).backgroundColor);
 const glyph=parse(getComputedStyle(pin).color);
 const painted=over(pinBg,card);
 return {pinRaw:getComputedStyle(pin).backgroundColor,card:'rgb('+card.slice(0,3).map(Math.round).join(',')+')',
  feedback:ratio(painted,card),glyph:ratio(glyph,painted),hovered:pin.matches(':hover')};
});
const out={};
for(const theme of ['dark','light']){
 await p.evaluate(t=>{localStorage.setItem('vp-prefs.v1',JSON.stringify({lang:'en',theme:t,langPick360:true,lowFxHinted:true}));},theme);
 await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__vpMainOk325);await p.waitForTimeout(400);
 await p.keyboard.press('Control+k');await p.waitForSelector('#vpPal[open]');await p.waitForTimeout(600);
 const box=await (await p.$('#vpPalList .vp-pal-item:not(.is-act) .vp-pal-pin')).boundingBox();
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2);
 await p.waitForTimeout(320);
 const r=await probe();
 assert.ok(r.hovered,'the pin reports hover in '+theme);
 assert.ok(r.feedback>=1.15,'the pin hover is visible on an ordinary row in '+theme+' ('+r.feedback+':1, '+r.pinRaw+' on '+r.card+')');
 assert.ok(r.glyph>=4.5,'and the glyph stays readable while hovered in '+theme+' ('+r.glyph+':1)');
 out[theme]=r;
 await p.keyboard.press('Escape');await p.waitForTimeout(200);
}
assert.deepEqual(errors,[]);
console.log('PASS the pin hover shows on ordinary rows in both themes ('+JSON.stringify(out)+')');
});
