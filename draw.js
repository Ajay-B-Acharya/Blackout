'use strict';
const $=id=>document.getElementById(id);
const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const PI=Math.PI;
let arc,renderer,scene,camera,sky,ambient,sun,pool,asphalt,hero,rain,worldTime=0;
const pieces=[],bots=[],runners=[],fleet=[],landmarks=[],powerLights=[],dropModels=[],pings=[],materials=new Map();
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,12,9),cyl=new T.CylinderGeometry(1,1,1,12);
const paint=new T.MeshLambertMaterial({vertexColors:true}),lit=new T.MeshBasicMaterial({vertexColors:true});
const moveTo=(obj,x,y,z)=>{obj.position.set(x,y,z);return obj};
function at(parent,obj,x=0,y=0,z=0){parent.add(obj);return moveTo(obj,x,y,z)}
const group=(p,x,y,z)=>at(p,new T.Group(),x,y,z);
const position=(obj,o,h=0)=>moveTo(obj,o.y*BLOCK,h,-o.x*BLOCK);
function material(color){
 if(typeof color==='object')return color;
 if(!materials.has(color))materials.set(color,color[0]==='!'?new T.MeshBasicMaterial({color:color.slice(1)}):new T.MeshLambertMaterial({color}));
 return materials.get(color)
}
function shape(parent,geo,col,x,y,z,w,h,d){
 const mesh=at(parent,new T.Mesh(geo,material(col)),x,y,z);
 mesh.scale.set(w,h,d);return mesh
}
const box=(p,...a)=>shape(p,cube,...a);
const oval=(p,...a)=>shape(p,ball,...a);
const tube=(p,col,x,y,z,r,h)=>shape(p,cyl,col,x,y,z,r,h,r);
function bar(p,col,a,b,width,depth=width){
 const d=v3(...b).sub(v3(...a)),mid=v3(...a).lerp(v3(...b),.5);
 const mesh=box(p,col,mid.x,mid.y,mid.z,width,d.length(),depth);
 mesh.quaternion.setFromUnitVectors(v3(0,1,0),d.normalize());return mesh
}
// Bake rigid parts into two draw calls, retaining separate pivots for joints.
function bake(p){
 for(const bright of [false,true]){
  const parts=p.children.filter(m=>m.isMesh&&m.geometry.index&&!m.material.map&&!m.material.transparent&&!m.material.vertexColors&&!!m.material.isMeshBasicMaterial===bright);
  if(!parts.length)continue;
  const geos=parts.map(m=>{
   m.updateMatrix();const geo=m.geometry.clone().applyMatrix4(m.matrix);
   const col=new Float32Array(geo.attributes.position.count*3);
   for(let i=0;i<col.length;i+=3)m.material.color.toArray(col,i);
   geo.setAttribute('color',new T.Float32BufferAttribute(col,3));return geo
  });
  p.remove(...parts);const merged=T.mergeGeometries(geos);p.add(new T.Mesh(merged,bright?lit:paint));
  geos.forEach(g=>g.dispose())
 }
 return p
}
function texture(w,h,draw){
 const el=document.createElement('canvas');el.width=w;el.height=h;
 draw(el.getContext('2d'),w,h);
 const t=new T.CanvasTexture(el);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
function gradient(black){
 return texture(128,128,c=>{
 const g=c.createRadialGradient(64,64,0,64,64,64),rgb=black?'0,5,10':'255,255,255';
 for(const [n,a] of [[0,1],[.18,black?.98:.65],[.58,black?.69:.13],[1,0]])g.addColorStop(n,'rgba('+rgb+','+a+')');
 c.fillStyle=g;c.fillRect(0,0,128,128)
 })
}
const flare=gradient(false),shade=gradient(true);
function glow(p,x,y,z,color,size,alpha=.75,ratio=1){
 const s=at(p,new T.Sprite(new T.SpriteMaterial({map:flare,color,opacity:alpha,depthWrite:false,blending:T.AdditiveBlending,transparent:true})),x,y,z);
 s.scale.set(size,size*ratio,1);return s
}
const flat=new T.PlaneGeometry(1,1);
function stain(p,x,z,w,l,color=null,a=.88){
 const m=new T.MeshBasicMaterial({map:color?flare:shade,color:color||'#ffffff',transparent:true,opacity:a,depthWrite:false});
 if(color)m.blending=T.AdditiveBlending;
 const s=shape(p,flat,m,x,.022,z,w,l,1);s.rotation.x=-PI/2;return s
}
function makeSign(text,col,width,sub=''){
 const map=texture(512,160,c=>{
  c.fillStyle='#0b1a20';c.fillRect(0,0,512,160);
  c.fillStyle=col;c.fillRect(0,0,8,160);c.fillRect(502,0,10,160);
  c.font='bold 74px Barlow, sans-serif';c.textAlign='center';c.fillText(text,256,sub?87:106,450);
  if(sub){c.font='26px Plex, monospace';c.fillText(sub,256,131,454)}
 });
 return shape(new T.Group(),flat,new T.MeshBasicMaterial({map}),0,0,0,width,width*.3125,1)
}
function roadTexture(){
 const r=seeded(991);
 return texture(1024,1024,(c,w,h)=>{
 c.fillStyle='#3b4854';c.fillRect(0,0,w,h);
 for(let i=0;i<245;i++){
   c.beginPath();c.moveTo(r()*w,r()*h);
   const x=r()*w,y=r()*h;
   c.beginPath();c.moveTo(x,y);
   for(let j=0;j<10;j++)c.lineTo(x+j*7+r()*10,y+r()*26+j*1.5);
   c.lineWidth=r()*2;c.strokeStyle='#0c1827a8';c.stroke()
 }
 c.translate(512,512);
 for(let a=0;a<4;a++){
  c.fillStyle='#cfad64';c.fillRect(199,-5,315,2);c.fillRect(199,3,315,2);
  c.fillStyle='#9eaaaa';c.fillRect(203,-140,315,3);
  for(let i=0;i<13;i++)c.fillRect(152,i*21-131,33,11);
  c.fillRect(195,-128,5,114);
  for(let i=0;i<3;i++){c.fillRect(255+i*91,-79,48,2);c.fillRect(255+i*91,79,48,2)}
  c.rotate(PI/2)
 }
 const img=c.getImageData(0,0,w,h),d=img.data;
 for(let i=0;i<d.length;i+=4){
  const a=r()*.79+.56;
  for(let k=0;k<3;k++)d[i+k]*=a;
 }
 c.putImageData(img,0,0)
 })
}
function makePavement(){
 const shader=T.Reflector.ReflectorShader;
 const ground=new T.Reflector(new T.PlaneGeometry(864,864),{
  textureWidth:640,textureHeight:360,multisample:0,clipBias:.002,
  shader:{
   ...shader,uniforms:{...shader.uniforms,asphalt:{value:null},night:{value:0}},
   vertexShader:shader.vertexShader.replace('void main()', 'varying vec2 world; void main()').replace('vUv =','world = position.xy; vUv ='),
   fragmentShader:`uniform sampler2D asphalt,tDiffuse;uniform float night;
   varying vec4 vUv;varying vec2 world;
   void main(){
    vec2 uv=world/36.+.5;
    vec3 road=texture2D(asphalt,uv).rgb;
    float rough=clamp(texture2D(asphalt,uv*1.31).b-.088,-.05,.055);
    float sheen=sin(uv.y*46.+sin(uv.x*62.))*sin(uv.x*25.+uv.y*13.);
    vec2 reflectUV=vUv.xy/vUv.w;
    reflectUV+=vec2(rough*.052,rough*.29+.003*sheen);
    vec3 reflected=texture2D(tDiffuse,reflectUV).rgb;
    float weight=clamp(.255+rough*1.4+.108*sheen,.095,.55);
    vec3 base=mix(road*(.63-night*.5),reflected,weight);
    base+=vec3(.0,.007,.012)*(1.-night);
    gl_FragColor=vec4(base,1.);
    #include <colorspace_fragment>
   }`
  }
 });
 ground.rotation.x=-PI/2;scene.add(ground);asphalt=ground.material.uniforms;
 const tex=roadTexture();tex.wrapS=tex.wrapT=T.RepeatWrapping;asphalt.asphalt.value=tex;
}
function facade(n){
 const r=seeded(156+n);
 const tex=texture(768,1024,(c,w,h)=>{
  c.fillStyle=['#50606b','#365465','#594e49','#485a56','#374456'][n];c.fillRect(0,0,w,h);
  for(let j=0;j<8;j++)for(let i=0;i<6;i++){
   const x=i*128,y=j*128;
   c.fillStyle='#141f2699';c.fillRect(x,y+121,128,7);
   c.fillStyle='#a0b3bb77';c.fillRect(x,y+117,128,4);
   c.fillStyle='#0a141d';c.fillRect(x+10,y+10,108,79);
   c.fillStyle=r()<.08?'#ae8e69':r()<.48?'#253c48':'#182b37';c.fillRect(x+16,y+19,98,66);
   c.fillStyle='#000c14';c.fillRect(x+62,y+10,5,78);c.fillRect(x+10,y+34,108,4);
   for(let k=0;k<3;k++){
    c.fillStyle='#08182440';c.fillRect(x+10+r()*94,y+85,r()*10,30+r()*40)
   }
   if(r()<.26){
    c.beginPath();c.moveTo(x+12,y+85);for(let k=0;k<9;k++)c.lineTo(x+12+k*12,y+28+r()*56);
    c.lineTo(x+110,y+85);c.fillStyle='#08131c';c.fill()
   }
  }
  for(let i=0;i<45000;i++){c.fillStyle=r()<.5?'#00071222':'#b2ccd315';c.fillRect(r()*w,r()*h,1+r()*3,2+r()*8)}
 });
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 return new T.MeshLambertMaterial({map:tex})
}
const signs=['TRANSIT','OPTICAL','FOUNDRY','POWER','NEXUS'];
function buildings(){
 const faces=districts.map((_,i)=>facade(i)),r=seeded(117);
 const adverts=districts.map((s,i)=>makeSign(s.toUpperCase(),i%2?'#ff9963':'#8de8f4',5.4,'D I S T R I C T   /   0'+(i+1)));
 const shutterTex=texture(512,512,c=>{
   const dust=seeded(45);
   c.fillStyle='#4e5d6a';c.fillRect(0,0,512,512);
   for(let y=0;y<512;y+=13){c.fillStyle='#242d34';c.fillRect(0,y,512,4);c.fillStyle='#819291';c.fillRect(0,y+4,512,1)}
   for(let i=0;i<8000;i++){c.fillStyle='#180f0a28';c.fillRect(dust()*512,dust()*512,dust()*8,dust()*32)}
   c.fillStyle='#151f29';c.fillRect(0,402,512,40);c.fillStyle='#c38140';
   for(let x=0;x<530;x+=53){c.beginPath();c.moveTo(x,404);c.lineTo(x+22,404);c.lineTo(x-10,440);c.lineTo(x-32,440);c.fill()}
 });
 const shutter=new T.MeshLambertMaterial({map:shutterTex});
 const panel=signs.map((s,i)=>makeSign(s,'#dbba84',6,'SECTOR   /   0'+(i+1)));
 for(const b of blocks){
  const root=position(group(scene),b);
  pieces.push(root);
  const n=centers.indexOf(nearest(b,centers)),w=b.l*72,l=b.w*72,h=b.h*.223,ruin=h<9;
  box(root,'#485660',0,.07,0,w+2.2,.18,l+2.2);
  box(root,'#24313a',0,2.2,0,w,4.3,l);
  if(!ruin){
   const wall=cube.clone(),uv=wall.attributes.uv;
   for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*(h-4)/26);
   shape(root,wall,faces[n],0,2+h*.5,0,w,h-4,l);
   box(root,'#263741',0,h+.26,0,w+.45,.55,l+.45);
   box(root,'#394851',1,h+1.74,-1,5,3,6);
   if(r()<.75){
     const ht=6+r()*11;
     tube(root,'#27313c',2,h+ht*.5,-2,.1,ht);
     box(root,'!#ff4931',2,h+ht,-2,.24,.4,.24)
   }
   if(n===2||n===3)for(let k=-1;k<=1;k++){
    tube(root,'#443a38',k*3,h+4.5,4,.89,10);tube(root,'#b87757',k*3,h+7.5,4,.91,1);
   }
  }
  for(let j=0;j<4;j++){
   const side=group(root);side.rotation.y=j*PI/2;
   const a=j%2?l:w,d=(j%2?w:l)/2;
   box(side,'#111f27',0,1.7,d+.01,a-.8,2.99,.16);
   box(side,'#4a5a60',0,3.7,d+.24,a+.27,.46,.71);
   for(let k=-3;k<=3;k++){
    box(side,'#32414b',k*a/7,1.7,d+.15,.19,3.4,.3);
    if(r()<.44)box(side,'#43515b',k*a/7,1.5,d+.08,a/7-.08,2.8,.16)
   }
   if((j+b.seed)%3!==0){
     shape(side,flat,shutter,-a*.192,1.746,d+.313,a*.323,3.15,1);
     box(side,'#151e28',-a*.19,3.312,d+.48,a*.351,.146,.49)
   }
   if((b.seed+j)%3===1&&!ruin){
      const led=group(side,a*.381,7.33,d+.68);
      led.rotation.z=PI/2;box(led,'#142029',0,0,0,5.87,1.93,.22);
      at(led,adverts[n].clone(),0,0,.132);
      box(led,n%2?'!#ff844a':'!#60dbe5',0,.869,.134,5.71,.081,.09)
   }
   if((j+b.seed)%4===0){
     at(side,panel[n].clone(),0,3.52,d+.65)
   }
   if(!ruin){
    for(const x of [-a/2+.24,a/2-.24])box(side,'#384852',x,h/2,d,.48,h,.41);
    for(let y=4.3;y<h-1;y+=9.6)box(side,'#25323b',0,y,d+.17,a,.23,.34);
   }
   for(let i=0;i<(ruin?17:5);i++){
    const s=r()*(ruin?1.45:.62)+.09;
    const debris=box(side,r()>.5?'#34434b':'#53616a',(r()-.5)*a,s*.39,d+r()*1.36,s*1.6,s,s*.92);
    debris.rotation.set(r()*.6,r()*4,r()*.6)
   }
   bake(side)
  }
  if(ruin){
   for(let k=0;k<28;k++){
    const ht=r()*7+2,x=(r()-.5)*w,z=(r()-.5)*l;
    box(root,'#43535b',x,3+ht*.5,z,.46,ht,.5);
    bar(root,'#1c2a33',[x,ht+3,z],[x+r(),ht+4.7,z+r()],.056)
   }
  }
  bake(root)
 }
}
function streetFurniture(){
 const cable=[];
 for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){
  const a=group(scene,j*BLOCK+5.64,0,-i*BLOCK+5.8);
  pieces.push(a);
  const pole='#283842';
  tube(a,pole,0,3.62,0,.086,7.25);tube(a,'#44545e',0,.45,0,.19,.9);
  bar(a,pole,[0,6,0],[-1.03,7.14,0],.094);box(a,pole,-1.34,7.1,0,2.7,.16,.16);
  box(a,pole,-2.38,7.06,0,1.08,.23,.43);
  if((i+j)%3){
   const lamps=group(a);box(lamps,'!#e1faff',-2.4,6.94,0,.97,.06,.34);glow(lamps,-2.4,6.82,0,'#bbecff',3,.6);
   stain(lamps,-2.4,0,9,9,'#b2edff',.175);powerLights.push(lamps)
  }
  if(i%3===1){
    box(a,'#1d292e',-1.71,5.38,.14,3.5,.073,.093);
    box(a,'#162328',-2.86,4.89,.18,.52,1.13,.46);
    for(let k=0;k<3;k++)tube(a,k?'#263541':'!#f63d24',-2.86,5.24-k*.35,.42,.126,.062).rotation.x=PI/2;
    glow(a,-2.86,5.24,.5,'#ff4026',1.56,.72);
  }
  if(j<10){
   for(let k=0;k<2;k++)for(let s=0;s<12;s++)for(const u of [s/12,(s+1)/12]){
    cable.push(a.position.x+36*u,6.76-k*.19-Math.sin(PI*u)*(1.2+k*.26),a.position.z+k*.29)
   }
  }
  if((i*4+j)%5===0){
   box(a,'#364c57',0,1.2,-1.32,1.6,2.4,.78);
   for(let k=-2;k<3;k++)box(a,'#18222b',0,1.62+k*.108,-.915,1.21,.06,.025)
  }
  bake(a)
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(cable,3));
 scene.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:'#0e2029'})));
 const border=group(scene);
 for(let j=0;j<4;j++){
   const wall=group(border,180,0,-180);wall.rotation.y=j*PI/2;
   box(wall,'#36404b',0,1,187,377,2,.48);
   for(let k=-18;k<=18;k++){
    box(wall,'#54606b',k*10,2,187,.4,4,.69);
    box(wall,'!#ff552c',k*10,3.89,187,.41,.19,.71)
   }
   bake(wall)
 }
}
function character(hostile=false){
 const root=group(scene),hips=group(root,0,.91,0),chest=group(hips),head=group(chest,0,.78,0);
 const coat=hostile?'#8829b9':'#e55913',accent=hostile?'#e169ff':'#ff862b',dark='#17212a',ink='#0c141c',metal='#44515b';
 const arms=[],legs=[];
 stain(root,0,0,1.65,1.04);
 oval(hips,dark,0,.013,0,.216,.2,.153);
 oval(chest,coat,0,.38,0,.272,.375,.18);
 oval(chest,accent,0,.524,0,.32,.148,.21);
 oval(head,coat,0,.029,.034,.208,.254,.217);
 oval(head,ink,0,.017,-.108,.176,.18,.141);
 box(head,'!#80fdff',0,.047,-.246,.174,.025,.012);
 oval(head,coat,0,.165,-.051,.19,.103,.195);
 oval(chest,coat,0,.61,.09,.228,.112,.19);
 // Faceted storm cape, with a short split and a reinforced hem.
 const cape=group(chest,0,.46,.114);
 for(const i of [-1,1]){
  const flap=shape(cape,new T.CylinderGeometry(.64,1,1,8),coat,i*.117,-.31,.058,.19,.74,.082);
  flap.rotation.set(-.14,0,i*.165);
  const lineColor=hostile?'#532464':'#943310';
  bar(head,lineColor,[i*.045,.275,.053],[i*.123,.132,.208],.016);
  bar(head,lineColor,[i*.123,.132,.208],[i*.137,-.071,.18],.016);
  box(chest,metal,i*.164,.353,.332,.043,.33,.034);
  for(let k=0;k<3;k++)box(chest,ink,i*.154,.263+k*.087,.355,.08,.027,.027);
  box(chest,ink,i*.241,.117,.109,.08,.119,.145);
  const strap=box(chest,ink,.148*i,.39,.132,.061,.427,.124);strap.rotation.z=-i*.11;
  const arm=group(chest,.284*i,.475,0),elbow=group(arm,.043*i,-.284,0);
  arms.push({arm,elbow,i});
  oval(arm,coat,0,-.108,0,.106,.207,.108);
  tube(arm,ink,.023*i,-.162,0,.11,.053);
  box(arm,metal,i*.095,-.118,0,.041,.102,.116);
  if(!hostile&&i>0){
   box(elbow,ink,0,-.404,-.061,.104,.255,.124);
   box(elbow,metal,0,-.494,-.06,.116,.079,.137);
   box(elbow,'!#42fff1',0,-.533,-.06,.075,.034,.084)
  }
  tube(arm,dark,.033*i,-.239,0,.092,.085);
  oval(elbow,dark,0,-.13,0,.082,.192,.088);
  tube(elbow,metal,0,-.185,0,.086,.083);
  oval(elbow,ink,0,-.322,0,.073,.105,.072);
  if(i<0)box(elbow,'!#44fbdc',-.073,-.18,-.031,.04,.049,.047);
  const leg=group(hips,.127*i,0,0),knee=group(leg,0,-.417,0);
  legs.push({leg,knee,i});
  oval(leg,dark,0,-.196,0,.123,.283,.128);
  tube(leg,ink,0,-.231,0,.131,.068);
  box(leg,metal,.096*i,-.253,.01,.072,.139,.118);
  oval(knee,metal,0,0,-.054,.093,.13,.078);
  oval(knee,'#202c34',0,-.165,.013,.097,.221,.114);
  tube(knee,ink,0,-.277,0,.106,.12);
  box(knee,ink,0,-.407,-.066,.187,.156,.332);
  box(knee,metal,0,-.447,-.06,.193,.06,.347);
  for(const part of [arm,elbow,leg,knee])bake(part)
 }
 box(chest,ink,0,.347,.242,.346,.426,.183);
 box(chest,metal,0,.437,.339,.303,.176,.042);
 box(chest,dark,0,.424,.364,.274,.12,.021);
 box(chest,'!#44ffeb',0,.422,.381,.03,.137,.014);
 box(chest,metal,0,.218,.341,.254,.09,.037);
 box(chest,ink,-.118,.598,.27,.032,.296,.032);
 glow(chest,0,.422,.39,'#00ebff',.36,.47);
 for(const part of [head,chest,cape,hips])bake(part);
 return {root,step(p,dt){
  position(root,p,p.alt||0);
  const striding=hostile?this.last!==p.walk:p.moving;
  if(hostile&&this.x!==undefined&&striding)p.face=Math.atan2(p.y-this.y,p.x-this.x);
  this.x=p.x;this.y=p.y;this.last=p.walk;
  root.rotation.y=-(p.face||0);const air=p.alt>0,run=p.running||hostile;
  const phase=hostile?p.walk*4.3:p.walk,bend=p.duck?.27:0;
  const power=air?.34:striding?run?.79:.48:.035,swing=air?.51:Math.sin(phase)*power;
  hips.position.y=.91-bend+Math.abs(swing)*.074;
  chest.rotation.x=-(p.duck?.46:run&&striding?.28:.073)+.014*Math.sin(worldTime*3);
  chest.rotation.y=swing*.19;cape.rotation.x=-(.09+Math.abs(swing)*.42);
  for(const {leg,knee,i} of legs){
   leg.rotation.x=swing*i+bend*2.95+(air?.45:0);
   knee.rotation.x=-(air?.95:bend*5+Math.max(.04,-Math.cos(phase)*i*power*1.24));
  }
  for(const {arm,elbow,i} of arms){
    arm.rotation.x=(!hostile&&firing&&i>0?1.31:-swing*i-.27);arm.rotation.z=i*(.09+(air?.65:0));elbow.rotation.x=(!hostile&&firing&&i>0?.3:run&&striding?1.29:.53)
  }
 }}
}
function mech(){
 const root=group(scene),hull=group(root,0,8,0);
 const dark='#101c26',iron='#344451',steel='#63727a',rust='#b95b31';
 stain(root,0,0,12,7);
 box(hull,dark,0,0,0,6,2.06,3.85);
 box(hull,iron,0,.9,0,4.85,1.14,3.39);
 box(hull,steel,0,1.48,0,3.22,.19,2.4);
 box(hull,dark,0,.12,-1.86,4,1.21,.8);
 box(hull,'!#fb290e',0,.04,-2.32,2.9,.34,.18);
 box(hull,'!#fff3b2',0,.04,-2.43,2.18,.111,.07);
 glow(hull,0,.04,-2.49,'#ff2413',8,1.12,.62);
 glow(hull,0,.04,-2.48,'#ff3615',13,.87,.04);
 const legs=[];
 for(let s of [-1,1]){
  const armor=box(hull,iron,s*3.19,.22,0,2.14,2,4.6);armor.rotation.z=-s*.27;
  box(hull,steel,s*3.36,1.17,0,1.93,.19,4.63).rotation.z=-s*.27;
  box(hull,dark,s*3.61,.05,-2.26,1.33,.79,.24);
  tube(hull,dark,s*2.65,2,1,.055,3.61);
  box(hull,'!#ff3820',s*2.65,3.82,1,.13,.15,.13);
  for(let j=0;j<6;j++)box(hull,j%2?steel:rust,s*(3.04+.216*j),.14,-2.41,.117,.53,.093).rotation.z=-.26;
  for(let j=0;j<6;j++)box(hull,dark,s*4.19,.25,j*.52-1.43,.22,.76,.22);
  const claw=group(hull,s*3.9,-.05,0);
  bar(claw,dark,[0,0,0],[s*1.2,-2.4,-.2],.51);bar(claw,steel,[s*.33,0,0],[s*1.6,-2.34,-.2],.18);
  bar(claw,iron,[s*1.24,-2.2,-.2],[s*1.53,-4.37,-.92],.83);
  for(const i of [-1,1])bar(claw,dark,[s*1.53+i*.34,-4.2,-.92],[s*1.61+i*.23,-5.31,-1.25],.2);
  const hip=group(root,s*1.82,6.95,0),joint=group(hip,s*.7,-3.05,-.86);
  bar(hip,dark,[0,.25,0],[s*.7,-3.05,-.86],1.21,1.45);
  bar(hip,iron,[s*.51,-.32,0],[s*1.05,-2.66,-.76],.92,1.5);
  bar(hip,steel,[0,0,.82],[s*.75,-3,.32],.27);
  tube(joint,iron,0,0,0,.75,1.8).rotation.z=PI/2;
  box(joint,rust,0,0,-.76,1.36,.23,.123);
  bar(joint,dark,[0,0,0],[0,-3.7,.93],.76);
  for(const j of [-1,1])bar(joint,steel,[j*.44,0,0],[j*.44,-3.52,.88],.157);
  box(joint,iron,0,-2.42,.65,1.09,1.63,1.31).rotation.x=-.23;
  box(joint,dark,0,-3.59,.61,1.55,.77,2.48);
  legs.push({hip,joint,claw,s});
  for(const part of [claw,hip,joint])bake(part)
 }
 bake(hull);
 const sparks=glow(hull,0,.9,0,'#4cffff',15,1);
 const beam=shape(root,new T.ConeGeometry(1,1,28,1,true),new T.MeshBasicMaterial({color:0xff2110,transparent:true,opacity:.035,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),0,4,-19,17,35,4.4);
 beam.rotation.x=1.34;
 const sector=shape(root,new T.CylinderGeometry(1,1,.009,32,1,false,PI-.493,.986),new T.MeshBasicMaterial({color:0xff331e,transparent:true,opacity:.117,depthWrite:false,blending:T.AdditiveBlending}),0,.045,0,49,1,49);
 return {root,step(o){
   position(root,o);root.rotation.y=-o.angle;
   const stride=Math.sin(o.walk*.596);
   hull.position.y=8+.23*Math.abs(stride);hull.rotation.z=stride*.039;
   sparks.visible=o.stun>0;sparks.material.opacity=.73+.27*Math.sin(worldTime*40);
   hull.rotation.x=o.stun>0?-.29:0;
   beam.visible=sector.visible=game.stage<2&&!(o.stun>0);
   for(const {hip,joint,claw,s} of legs){
    hip.rotation.x=stride*s*.31;joint.rotation.x=-s*stride*.22;
    hip.position.y=6.85+Math.max(0,s*Math.cos(o.walk*.596))*.68;
    claw.rotation.x=-s*stride*.22
   }
 }}
}
function automobile(i){
 const root=group(scene),body=group(root),tires=[];
 const shell=['#d76a24','#637b80','#a0a7a6','#9a3824'][i%4],rubber='#10141b',chrome='#879299',glass='#132936';
 stain(root,0,0,3.3,6.15);
 box(body,rubber,0,.45,0,2.01,.3,4.62);
 box(body,shell,0,.765,0,2.14,.47,4.67);
 box(body,shell,0,1.003,-1.37,2.08,.13,1.77).rotation.x=-.059;
 box(body,glass,0,1.227,.264,1.898,.618,2.07);
 box(body,glass,0,1.266,-.786,1.908,.79,.19).rotation.x=.873;
 box(body,glass,0,1.259,1.33,1.917,.81,.19).rotation.x=-.96;
 box(body,shell,0,1.562,.25,1.955,.122,1.687);
 box(body,rubber,0,1.118,2.069,2.157,.068,.286);
 for(let j=-1;j<2;j++)box(body,chrome,j*.793,1.031,2.068,.056,.173,.112);
 for(let j=0;j<6;j++)box(body,'#33495b',0,1.066+j*.073,1.756-j*.105,1.684,.012,.029);
 box(body,rubber,0,.74,-2.353,1.31,.32,.09);
 box(body,rubber,0,.763,2.349,2.1,.278,.07);
 box(body,chrome,0,.45,2.37,1.8,.061,.079);
 box(body,'!#ffe3c4',0,.65,2.407,.474,.135,.014);
 for(const s of [-1,1]){
   box(body,rubber,s*.977,1.32,.18,.046,.48,.117);
   bar(body,shell,[s*.958,1.005,-1.14],[s*.94,1.546,-.54],.104);
   bar(body,shell,[s*.961,1.01,1.74],[s*.942,1.55,1.043],.156);
   box(body,rubber,s*1.068,.73,0,.044,.14,4.49);
   box(body,rubber,s*1.09,1.18,-.68,.254,.124,.2);
   box(body,rubber,s*.166,1.632,.25,.242,.024,1.693);
   box(body,rubber,s*.166,1.073,-1.4,.242,.022,1.79).rotation.x=-.059;
   box(body,'!#ff3622',s*.621,.773,2.398,.748,.126,.048);
   box(body,'!#cefbff',s*.789,.804,-2.381,.467,.17,.034);
   glow(body,s*.617,.77,2.456,'#ff3110',1.8,.85,.6);
   glow(body,s*.789,.81,-2.421,'#b3e7ff',2,.92,.66);
   stain(body,s*.69,-4,2.6,7,'#bbf8ff',.3);
   for(const z of [-1.51,1.51]){
    const hub=group(root,s*1.014,.419,z);
    tube(hub,rubber,0,0,0,.432,.28).rotation.z=PI/2;
    tube(hub,chrome,0,0,0,.267,.29).rotation.z=PI/2;
    tube(hub,rubber,0,0,0,.207,.307).rotation.z=PI/2;
    for(let j=0;j<5;j++)box(hub,chrome,s*.165,0,0,.035,.437,.04).rotation.x=j*PI/5;
    tires.push(bake(hub))
   }
 }
 bake(body);
 return {root,step(car){
  position(root,car);root.rotation.y=-car.angle;
  body.rotation.z=car===ride?car.steer*car.speed*.063:0;
  for(const t of tires){t.rotation.x=car===ride?-flywheel:0;t.rotation.y=car===ride&&t.position.z<0?-car.steer*.46:0}
 }}
}
function landmark(o,n,type){
 const root=position(group(scene),o),shell='#1e2d39',metal='#596873',litGroup=group(root);
 const color=type==='tower'?'#ff5924':'#48fede';
 if(type==='tower'){
   for(const s of [-1,1])for(const t of [-1,1]){
    bar(root,shell,[s*2,0,t*2],[s*.34,29,t*.34],.31);
    for(let j=0;j<6;j++){
     const a=2-j*.262;
     bar(root,metal,[s*a,j*4.5,t*a],[-s*(a-.262),j*4.5+4.5,t*(a-.262)],.105)
    }
   }
   for(let i=1;i<7;i++){
    const w=5-i*.506;
    box(root,shell,0,i*4.5,0,w,.72,w);
    box(litGroup,'!'+color,0,i*4.5,0,w+.12,.114,w+.12);
   }
   tube(root,shell,0,30,0,.175,13);
   tube(litGroup,'!'+color,0,36,0,.224,2);
   glow(litGroup,0,37,0,color,12);
   for(let i=0;i<4;i++){
    const sign=group(root);sign.rotation.y=i*PI/2;
    at(sign,makeSign('RELAY 0'+(n+1),color,4,o.name.toUpperCase()),0,4.5,2.47)
   }
 }else{
   const w=type==='gate'?10:4.5;
   for(const s of [-1,1]){
    box(root,shell,s*w*.5,1.83,0,.72,3.66,1.13);
    for(const d of [-1,1])box(litGroup,'!'+color,s*w*.5,1.85,d*.582,.17,3.49,.068);
    glow(litGroup,s*w*.5,2,.686,color,3,.67)
   }
   box(root,shell,0,3.65,0,w+1.28,.63,1.41);
   for(const s of [-1,1]){
    const sign=at(root,makeSign(type==='gate'?'EXIT  /  SW':'SHELTER',color,3.3),0,3.7,s*.735);sign.rotation.y=s>0?0:PI
   }
 }
 stain(litGroup,0,0,10,9,color,.48);
 const ring=shape(litGroup,new T.TorusGeometry(1,.018,4,48),'!'+color,0,.053,0,2.65,2.65,2.65);ring.rotation.x=PI/2;
 landmarks.push({root,litGroup,o,n,type})
}
function pickup(){
 const root=group(scene);
 const gem=shape(root,new T.IcosahedronGeometry(.31,0),new T.MeshBasicMaterial({color:0xffffff}),0,1,0,1,1,1);
 const glowGem=glow(root,0,1,0,'#ffffff',2.4);
 const foot=stain(root,0,0,3,3,'#ffffff',.51);
 const ring=shape(root,new T.TorusGeometry(.68,.028,5,24),gem.material,0,.033,0,1,1,1);ring.rotation.x=-PI/2;
 return {root,step(o){
  const color=game.stashes.includes(o)?'#e177ff':o.kind==='cell'?'#60ebff':o.kind==='decoy'?'#a593ff':'#ffd151';
  position(root,o);gem.material.color.set(color);glowGem.material.color.set(color);foot.material.color.set(color);
  gem.rotation.y=worldTime;gem.position.y=1.05+Math.sin(worldTime*2.3)*.13;
 }}
}
function makeSky(){
 const map=texture(2048,512,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#172e47');grad.addColorStop(.31,'#53788e');grad.addColorStop(.47,'#c8dce3');grad.addColorStop(.52,'#8aaab9');grad.addColorStop(1,'#151b24');
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  const r=seeded(71);
  for(let i=0;i<560;i++){
    const x=r()*w,y=100+r()*134;
    const cloud=c.createRadialGradient(x,y,0,x,y,20+r()*98);
    cloud.addColorStop(0,r()<.44?'#e2f1fd21':'#0e253716');cloud.addColorStop(1,'#7a909700');
    c.fillStyle=cloud;c.fillRect(x-120,y-120,240,240)
  }
 });
 sky=new T.Mesh(new T.SphereGeometry(375,36,26),new T.MeshBasicMaterial({map,side:T.DoubleSide,fog:false}));scene.add(sky)
}
function initWorld(){
 renderer=new T.WebGLRenderer({canvas:$('world'),antialias:true,alpha:false,powerPreference:'high-performance'});
 scene=new T.Scene();camera=new T.PerspectiveCamera(60,1,.075,440);
 scene.fog=new T.FogExp2('#93b0c0',.0139);
 ambient=at(scene,new T.HemisphereLight(0xc4e5ff,0x68707e,1.65));
 sun=at(scene,new T.DirectionalLight(0xffe2ba,1.7),-42,69,-35);
 pool=at(scene,new T.PointLight(0xdaf3ff,10,16,1.45));
 makeSky();makePavement();buildings();streetFurniture();
 towers.forEach((o,n)=>landmark(o,n,'tower'));safe.forEach((o,n)=>landmark(o,n,'safe'));landmark(gate,0,'gate');
 hero=character();
 for(let i=0;i<8;i++)runners.push(character(true));
 for(let i=0;i<parked.length;i++)fleet.push(automobile(i));
 for(let i=0;i<22;i++)bots.push(mech());
 const r=seeded(19),lines=[];
 for(let i=0;i<1450;i++){
  const x=r()*42-21,y=r()*24-12,z=r()*42-21;
  lines.push(x,y,z,x-.067,y+.46,z+.03)
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(lines,3));
 rain=at(scene,new T.LineSegments(geo,new T.LineBasicMaterial({color:'#d4f7ff',transparent:true,opacity:.25,depthWrite:false})));
}
function cameraRig(dt){
 const a=heading,u=Math.sin(a),v=Math.cos(a);
 const arm=(ride?8.25:4.68)+camOffset,shoulder=ride?0:.57;
 const height=(ride?1.77:player.duck?1.025:1.31)+(player.alt||0)*.64;
 const x=player.y*BLOCK,z=-player.x*BLOCK,co=Math.cos(tilt);
 const dx=-u*arm*co+v*shoulder,dz=v*arm*co+u*shoulder;
 let scale=1;
 for(let i=1;i<25;i++){
  const k=i/24;
  if(blocked({x:-(z+dz*k)/BLOCK,y:(x+dx*k)/BLOCK},.011)){scale=Math.max(.07,(i-1.5)/24);break}
 }
 const h=Math.max(.32,height+Math.sin(tilt)*arm*scale);
 camera.position.set(x+dx*scale,h,z+dz*scale);
 camera.rotation.order='YXZ';camera.rotation.y=-a;camera.rotation.x=-tilt+.081;
 if(h<.35)camera.rotation.x=Math.min(camera.rotation.x,.26);
 camera.rotation.z=ride&&!settings.reduced?ride.steer*ride.speed*.053:0;
 const fov=(innerWidth<innerHeight?74:57)+(settings.reduced?0:ride?Math.abs(ride.speed)*14:player.running?5:0);
 camera.fov+=(fov-camera.fov)*(1-Math.exp(-dt*6));
 camera.updateProjectionMatrix();camera.updateMatrixWorld();
 hero.root.visible=!ride&&!player.hidden&&scale>.32;
 sky.position.copy(camera.position);
 pool.position.set(x+u*2.44,2.85,z-v*2.44)
}
function updateMarkers(){
 const p=player,a=heading,dx=objective.x-p.x,dy=objective.y-p.y;
 const relative=wrapAngle(Math.atan2(dy,dx)-a);
 const label=objective.name||itemNames[objective.kind];
 const projected=v3(objective.y*BLOCK,2.25,-objective.x*BLOCK).project(camera);
 const bearing=$('bearing');
 const visible=projected.z<1&&projected.z>0&&Math.abs(projected.x)<.79&&Math.abs(projected.y)<.55;
 bearing.style.left=(visible?50+projected.x*50:clamp(50+relative*35,16,84))+'%';
 bearing.style.top=(visible?50-projected.y*50:32)+'%';
 bearing.hidden=distance(objective,p)<(objective.name?.142:.064);
 setText('bearing','<span>'+(visible?'':relative<0?'◀ ':'')+label+' · '+Math.round(distance(objective,p)*BLOCK)+' m'+(!visible&&relative>=0?' ▶':'')+'</span>'+(visible?'<i></i>':''));
 $('radar').hidden=game.stage!==0;
 if(game.stage)return;
 const c=$('radar').getContext('2d');
 c.clearRect(0,0,320,320);c.save();c.translate(160,160);
 c.beginPath();c.arc(0,0,155,0,2*PI);c.clip();
 c.fillStyle='#0b1821e0';c.fillRect(-160,-160,320,320);
 c.rotate(-a);const sc=44;
 c.translate(-p.y*sc,p.x*sc);
 c.fillStyle='#344854';c.fillRect(-7,-447,454,454);
 for(const b of blocks){
   c.fillStyle='#101e28';c.fillRect((b.y-b.l)*sc,-(b.x+b.w)*sc,b.l*sc*2,b.w*sc*2)
 }
 function dot(o,col,r){c.beginPath();c.arc(o.y*sc,-o.x*sc,r,0,PI*2);c.fillStyle=col;c.fill()}
 for(const r of robots)dot(r,'#ff5647',5);
 for(const s of safe)if(online(s))dot(s,'#42ffcf',5);
 for(const car of cars)if(car!==ride&&car.wear<4)dot(car,'#b9cddd',3);
 dot(towers[0],'#ff6d2e',8);dot(objective,'#ffca77',6);
 c.restore();c.fillStyle='#fff';c.beginPath();c.moveTo(160,146);c.lineTo(169,171);c.lineTo(160,166);c.lineTo(151,171);c.fill();
 c.strokeStyle='#a7bdc980';c.lineWidth=3;c.beginPath();c.arc(160,160,155,0,PI*2);c.stroke()
}
function drawCity(dt){
 if(!renderer)initWorld();
 worldTime+=dt;
 const res=Math.min(devicePixelRatio,1.5,1680/innerWidth,1050/innerHeight);
 const w=Math.floor(innerWidth*res),h=Math.floor(innerHeight*res);
 if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false);
 camera.aspect=innerWidth/innerHeight;
 cameraRig(dt);
 const night=game.stage>=2;
 scene.fog.color.set(night?'#0b1b31':'#91bbcd');scene.fog.density=night?.023:.0159;
 sky.material.color.set(night?'#263c5a':'#ffffff');
 ambient.intensity=night?.48:1.51;sun.intensity=night?.19:2.04;pool.intensity=night?39:7;
 asphalt.night.value=night?1:0;
 for(const l of powerLights)l.visible=!night;
 for(const m of pieces)m.visible=m.position.distanceToSquared(camera.position)<16500;
 for(const m of landmarks){
  m.root.visible=distance(player,m.o)<4.2;
  m.litGroup.visible=m.type==='safe'?!!(online(m.o)&&reserve(m.o)):m.type==='gate'?game.stage===5:m.n>=game.stage;
 }
 hero.step(player,dt);
 for(const [models,actors,limit] of [[bots,robots,3.7],[fleet,cars,2.6],[runners,thieves,2.18]]){
  models.forEach((m,i)=>{
   const o=actors[i];
   m.root.visible=!!o&&distance(player,o)<limit&&!(actors===thieves&&i===7&&game.stage<3);
   if(m.root.visible)m.step(o,dt)
  })
 }
 const drops=[...items.filter(it=>!game.taken.includes(it.id)),...game.stashes].filter(it=>distance(it,player)<2.22);
 while(dropModels.length<drops.length)dropModels.push(pickup());
 dropModels.forEach((m,i)=>{m.root.visible=i<drops.length;if(m.root.visible)m.step(drops[i])});
 const signals=[...trails,...lures];
 while(pings.length<signals.length)pings.push(glow(scene,0,0,0,'#ff6322',1));
 pings.forEach((s,i)=>{
  const o=signals[i];s.visible=!!o;
  if(!o)return;
  const lure=i>=trails.length;
  position(s,o,lure?.63:.11);
  s.material.color.set(lure?'#778aff':'#ff5e21');s.scale.setScalar(lure?4+Math.sin(worldTime*8):1.4);
  s.material.opacity=lure?.9:o.life*.36
 });
 rain.visible=!settings.reduced;
 rain.position.copy(camera.position);rain.position.y+=6-(worldTime*12)%10;
 if(!arc)arc=box(scene,'!#77fff7',0,0,0,1,1,1);
 arc.visible=!!firing;
 if(firing){
   const a=v3(player.y*BLOCK+Math.sin(heading)*.82+Math.cos(heading)*.3,1.42+player.alt,-player.x*BLOCK-Math.cos(heading)*.82+Math.sin(heading)*.3);
   const b=v3(firing.bot.y*BLOCK,7.5,-firing.bot.x*BLOCK);
   arc.position.lerpVectors(a,b,.5);
   arc.scale.set(firing.ttl*.119,a.distanceTo(b),firing.ttl*.119);
   arc.quaternion.setFromUnitVectors(v3(0,1,0),b.sub(a).normalize())
 }
 renderer.render(scene,camera);updateMarkers()
}
