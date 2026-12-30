'use strict';
// Shared city coordinates for the pavement, radar and collision lots.
const avenues = [
 [[2,9],[2.72,8.38],[3.35,7.72],[4.28,6.89],[4.6,5.61],[5,5],[6.5,3.5],[7.57,2.4],[8,1],[8,0]],
 [[0,3],[1.6,3.5],[2.38,4.45],[3.54,4.65],[5,5],[6.4,5.42],[7.5,6.47],[8.5,6.65],[10,6]],
 [[5,10],[5.48,8.47],[6.61,7.56],[7.5,6.47],[8.53,5.47],[9.52,3.51],[10,3]]
].map(points=>new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0))).getSpacedPoints(144));
const lots=new Map(),greens=[];
const keyOf=(x,y)=>Math.floor(x)*20+Math.floor(y);
const parcelsAt=(x,y)=>lots.get(keyOf(x,y)) || [];
function avenueGap(b){
 let gap=Infinity;
 for(const road of avenues)for(const p of road)gap=Math.min(gap,distance(p,b));
 return gap;
}
function planDistricts(){
 const rng=seeded(392),old=blocks.splice(0);
 function placeLot(b){
   blocks.push(b);
   const key=keyOf(b.x,b.y);
   if(!lots.has(key))lots.set(key,[]);
   lots.get(key).push(b);
 }
 for(const b of old){
   const i=Math.floor(b.x),j=Math.floor(b.y);
   if(i<0||j<0||i>=10||j>=10){placeLot(b);continue}
   const gap=avenueGap(b);
   if(gap<.51){
     const opts=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([u,v])=>({x:b.x+.185*u,y:b.y+.185*v})).sort((a,b)=>avenueGap(b)-avenueGap(a));
     if(avenueGap(opts[0])>.401 && b.seed%3){
       Object.assign(b,opts[0],{w:.134,l:.139,h:52+rng()*64});
       placeLot(b);
     }else greens.push(b);
     continue;
   }
   if(distance(b,towers[4])<2.2 || (i<3&&j<3)) b.h=128+rng()*248;
   else if(i>6&&j>5)b.h=40+rng()*92;
   else if(b.seed%7===1)b.h=64+rng()*212;
   if(b.seed%4===2 && gap>.79 && i!==0 && j!==0){
     placeLot({...b,x:b.x+.192,w:.124,h:50+rng()*110,seed:b.seed+500});
     b.x-=.192;b.w=.124;
   }else{
     b.x+=(rng()-.5)*.075;b.y+=(rng()-.5)*.08;
     b.l=Math.min(.322,b.l+(rng()-.5)*.125);
     b.w=Math.min(.325,b.w+(rng()-.5)*.121);
     if(gap<.7){b.l=Math.min(.205,b.l);b.w=Math.min(.205,b.w)}
   }
   placeLot(b);
 }
}
planDistricts();
function traceAvenues(c,scale,palette){
 c.lineJoin=c.lineCap='round';
 for(const road of avenues){
  c.beginPath();
  for(const p of road)c.lineTo(p.y*scale,-p.x*scale);
  for(const [w,color,dash] of palette){
   c.lineWidth=w*scale;c.strokeStyle=color;
   c.setLineDash(dash?[scale*.117,scale*.08]:[]);c.stroke();
  }
 }
 c.setLineDash([]);
}
function boulevardMap(){
 return texture(2048,2048,(c,w)=>{
   const scale=w/12;
   c.translate(scale,11*scale);
   traceAvenues(c,scale,[[.35,'#485058'],[.303,'#a9b1ae'],[.292,'#293640'],[.022,'#ad8a52'],[.008,'#3d4446'],[.009,'#eed28a',true]]);
   const rng=seeded(218);
   c.globalCompositeOperation='source-atop';
   for(let i=0;i<95000;i++){
     c.fillStyle=i%2?'#161c2655':'#99a09922';
     c.fillRect((rng()*11-.5)*scale,-(rng()*11-.5)*scale,1+rng()*4,1+rng()*2);
   }
 });
}
function cityLandmarks(){
 const rng=seeded(77);
 for(const b of greens){
  const park=position(group(scene),b);
  pieces.push(park);
  for(let k=0;k<10;k++){
   const dx=rng()*.62-.31,dy=rng()*.62-.31;
   if(avenueGap({x:b.x+dx,y:b.y+dy})<.208)continue;
   const x=dy*BLOCK,z=-dx*BLOCK,h=3+rng()*4;
   tube(park,'#463937',x,h*.49,z,.16,h);
   for(let i=0;i<4;i++){
    const a=rng()*PI*2;
    bar(park,'#4c4141',[x,h*.51,z],[x+Math.sin(a)*1.9,h+.6,z+Math.cos(a)*1.9],.117);
    box(park,i%2?'#425643':'#334e47',x+Math.sin(a),h+.25*rng(),z+Math.cos(a),2.2,1+rng()*1.3,2.1).rotation.y=a;
   }
   box(park,'#4a5147',x,.07,z,3.5,.16,3.4);
  }
  collectStatic(park,null);
 }
 for(const [i,road] of avenues.entries()){
   for(const idx of [9,66,116]){
    const b=road[idx],d=road[idx+1],arch=position(group(scene),b);
    arch.rotation.y=-Math.atan2(d.y-b.y,d.x-b.x);
    for(const s of [-1,1]){
     box(arch,'#434f55',s*6.42,3.48,0,.41,7,.41);
     bar(arch,'#8f6d4e',[s*6.42,5,0],[s*4.22,7,0],.23);
    }
    box(arch,'#293641',0,7,0,13.5,.43,.63);
    const name=['MERIDIAN','CANAL ROAD','FOUNDRY'][i];
    const sign=makeSign(name,'#75e3d9',6.8,'EXPRESS   /   0'+(i+1));
    at(arch,sign,0,7,.4);
    at(arch,sign.clone(),0,7,-.4).rotation.y=PI;
    pieces.push(arch);
    collectStatic(arch,null);
   }
 }
}
