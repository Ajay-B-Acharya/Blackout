'use strict';
const salvage = [
 [1.24,9],[1.45,9],[2,8.62],[2,7.5],[2.26,7],[1,8.58],[1,9.65],
 ...items.map(o=>[o.x+(Number.isInteger(o.x)?0:.14),o.y+(Number.isInteger(o.x)?.14:0)]),
 ...venues.map(o=>[o.b.x+.055,o.b.y])
].map(([x,y],id)=>({x,y,id,amount:id>=items.length+7?4:1}));
function collectScrap(){
 if(ride||player.alt||player.hidden)return;
 for(const s of salvage){
   if(distance(player,s)>.075||game.salvaged.includes(s.id))continue;
   game.salvaged.push(s.id);
   game.scrap+=s.amount;
   toast('+'+s.amount+' scrap   /   K  Field kit');sound('pick');
 }
}
const recipes={hook:['Grapple hook',2]};
function fieldKit(){
 let html='<p>Walk over the orange salvage crates. Search marked buildings for larger caches. Tools are reusable.</p>';
 for(const [id,[name,cost]] of Object.entries(recipes)){
   html+=game[id]?info(name,'Equipped'):btn('make-'+id,'Build '+name+' · '+cost+' scrap','reload',game.scrap>=cost);
 }
 if(game.hook)html+=btn('rope',player.roof?'H   /   Rappel':'H   /   Grapple nearby roof','play');
 modal('kit','Workshop   /   '+game.scrap+' scrap','Field kit',html+'<div class="actions">'+btn('resume','Return','back')+'</div>');
}
function craft(id){
 const recipe=recipes[id];
 if(!recipe||game[id])return;
 if(game.scrap>=recipe[1]){game.scrap-=recipe[1];game[id]=true;sound('pick');fieldKit()}
 else $('panel').querySelector('p').textContent='Find '+(recipe[1]-game.scrap)+' more scrap. Look for orange crates on streets and inside marked buildings.';
}
function kitHUD(){
 const p=player;
 setText('kitButton','K  /  KIT &nbsp; '+game.scrap+' SCRAP');
 if(p.line)return p.line.down?'Descending':'Grappling';
 if(p.roof)return 'Roof   /   H rappel';
 return '';
}
function roofHeight(b){return b.h*.223+.57}
function wallAt(x,y,alt,r=.016){
 return parcelsAt(x,y).find(b=>Math.abs(x-b.x)<b.w+r && Math.abs(y-b.y)<b.l+r && alt<roofHeight(b)-.01);
}
function hookTarget(){
 let best=null;
 for(const b of blocks){
  if(b.x<0||b.x>10||b.y<0||b.y>10||b.h*.223<9)continue;
  const x=clamp(player.x,b.x-b.w,b.x+b.w),y=clamp(player.y,b.y-b.l,b.y+b.l);
  const d=distance({x,y},player);
  if(d>.48 || d<.001 || sightRange(player,(x-player.x)/d,(y-player.y)/d,d)<d-.002)continue;
  const direction=Math.atan2(y-player.y,x-player.x);
  const score=d-.21*Math.cos(direction-heading);
  if(best&&score>=best.score)continue;
  const edge={x:clamp(x,b.x-b.w+.052,b.x+b.w-.052),y:clamp(y,b.y-b.l+.052,b.y+b.l-.052)};
  best={b,edge,base:{x:player.x,y:player.y},score,direction};
 }
 return best;
}
function grapple(){
 const p=player;
 if(!game.hook)return toast('Craft the hook in your field kit  /  K');
 if(ride||p.inside||p.hidden||p.line||p.gliding)return toast('Use the hook outdoors on foot');
 const target=p.roof?p.anchor:hookTarget();
 if(!target)return toast('Move within 17 m of an intact building');
 p.line={...target,from:{x:p.x,y:p.y},down:!!p.roof,elapsed:0,duration:.83+roofHeight(target.b)/13};
 p.face=heading=target.direction;tilt=.14;p.duck=false;p.vz=0;
 p.moving=p.running=false;p.dx=p.dy=0;
 sound('zap');
}
function traverse(dt,x,y){
 const p=player;
 if(p.line){
  const a=p.line;
  a.elapsed+=dt;
  if(a.down&&a.elapsed<.64){
    const blend=a.elapsed/.64;
    p.x=a.from.x+(a.edge.x-a.from.x)*blend;
    p.y=a.from.y+(a.edge.y-a.from.y)*blend;return true;
  }
  const f=clamp((a.elapsed-(a.down?.64:.2))/a.duration,0,1);
  const t=a.down?1-f:f;
  const approach=Math.min(1,t*2.2),mantle=clamp((t-.84)/.16,0,1);
  for(const axis of ['x','y']){
    const b=a.b,dir=axis==='x'?Math.cos(a.direction):Math.sin(a.direction);
    const hold=clamp(a.base[axis],b[axis]-(axis==='x'?b.w:b.l),b[axis]+(axis==='x'?b.w:b.l))-dir*.049;
    p[axis]=(a.base[axis]+(hold-a.base[axis])*approach)*(1-mantle)+a.edge[axis]*mantle;
  }
  p.alt=roofHeight(a.b)*Math.min(1,t/.84)+Math.sin(mantle*PI)*.62;
  if(f>=1){
    p.line=null;p.roof=a.down?null:a.b;p.anchor=a.down?null:a;
    p.alt=p.roof?roofHeight(p.roof):0;p.vz=0;heading=p.face=a.direction+PI;tilt=.33;
    toast(p.roof?'Roof reached   /   H to rappel':'Back on the street');
  }
  return true;
 }
 if(!p.roof)return false;
 const b=p.roof;
 const k=.14*dt/Math.max(1,Math.hypot(x,y));
 const u=(-y*Math.cos(heading)-x*Math.sin(heading))*k,v=(-y*Math.sin(heading)+x*Math.cos(heading))*k;
 p.x=clamp(p.x+u,b.x-b.w+.025,b.x+b.w-.025);
 p.y=clamp(p.y+v,b.y-b.l+.025,b.y+b.l-.025);
 p.moving=!!(u||v);p.running=false;
 if(p.moving){p.walk+=k*90;p.face=Math.atan2(v,u)}
 return true;
}
let hookLine;
function drawKit(){
 const p=player;
 if(!hookLine)hookLine=box(scene,'!#ffce7a',0,0,0,.037,1,.037);
 hookLine.visible=!!p.line;
 if(p.line){
   const l=p.line,start=v3(p.y*BLOCK,1.53+p.alt,-p.x*BLOCK);
   const delta=v3(l.edge.y*BLOCK,roofHeight(l.b)+.25,-l.edge.x*BLOCK).sub(start);
   const t=Math.min(1,l.elapsed/.2);
   hookLine.position.copy(start).addScaledVector(delta,.5*t);hookLine.scale.y=delta.length()*t;
   hookLine.quaternion.setFromUnitVectors(v3(0,1,0),delta.normalize());
 }
 for(const o of salvage){
  const near=distance(p,o)<1.42&&!game.salvaged.includes(o.id);
  if(near&&!o.mesh){
    const m=o.mesh=position(group(scene),o);
    box(m,'#cb5b26',0,.26,0,.87,.51,.63);
    for(const s of [-1,1])box(m,'#2e3438',s*.29,.27,0,.085,.54,.67);
    box(m,'!#ffa342',0,.36,0,.94,.082,.68);
    bake(m,'steel');glow(m,0,.58,0,'#ffa331',1.43,.72);
  }
  if(o.mesh)o.mesh.visible=near;
 }
}
