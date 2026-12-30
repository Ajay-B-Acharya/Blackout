const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
const browser=await chromium.launch({channel:'chrome'});
try {
const page=await browser.newPage({offline:true,viewport:{width:1152,height:720}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto(pathToFileURL(process.cwd()+'/BLACKOUT.html').href);
await page.evaluate(()=>{ settings.movies=false; settings.audio=false;settings.graphics='Low';launch() });
await page.waitForFunction(()=>worldTime>.15);
await page.evaluate(()=>{
const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const b=blocks.find(b=>b.x>0&&b.x<1&&b.y>0&&b.y<1);
const r={x:b.x-b.w-.14,y:b.y};
check(!scannerClear(r,{x:b.x+b.w+.13,y:b.y},2*b.w+.27),'scan through wall');
check(scannerClear(r,{x:r.x+.1,y:r.y},.1),'street scan');
for(const road of avenues) for(const point of road) check(!blocked(point,.07),'avenue blocked');
for(const o of [...safe,...items,...towers,...cars])check(!blocked(o,.035),'objective blocked');
for(const d of venues){
 Object.assign(player,{x:d.x,y:d.y});interact();
 check(player.inside===d,'door '+d.name);
 const x=player.x;travel(.05,0,-1);
 check(player.x>x && roomWall(d.x,d.y,.01),'interior movement');
 drawCity(.01);interact();check(!player.inside&&!blocked(player,.014),'exit');
}
drawCity(.01);
});
await page.waitForTimeout(240);
if(errors.length)throw Error(errors.join(' ').slice(0,1000));
console.log('Feature checks passed');
}finally{await browser.close()}
})();