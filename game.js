"use strict";

const $=id=>document.getElementById(id), img={}, bg=$('hall').getContext('2d',{alpha:false}), frontLayer=$('front').getContext('2d'), interfaceLayer=$('ui').getContext('2d');
let c=frontLayer;
const {sin,cos,sqrt,abs,min,max,exp,PI}=Math,clamp=(x,a,b)=>max(a,min(b,x)), scale=y=>1800/(1992-.978*y);
function foot(x,y){let k=scale(y);return [800+x*k,450+(250+.208*y)*k,k]}
let panX=0,panY=0,time=0,draft=0,windSpeed=0;
const bed=$('petals'),N=24400,points=new Float32Array(N*8),speed=new Float32Array(N*7);
const ember=new Float32Array(N).fill(-1),caught=new Uint8Array(N),petalRadius=new Float32Array(N);
// Keep a single visible copy of a lifted petal, depth sorted around the actors.
function liftPetal(i){
 if(points[i*8+3])petalRadius[i]=points[i*8+3];
 points[i*8+3]=0;active.add(i)
}
let waves=[],active=new Set(),walk=0,march=0,seed=51234,needsDraw=true;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let deposit=0,rain=0,sprayStart=-1,fireBed=null,litAge=null;
function fall(dt){
 rain+=dt*11;
 while(rain>=1){
   rain--;
   const i=23000+(deposit++%1400),j=i*8,h=i*7;
   ember[i]=-1;const y=42+rand()*988;
   points.set([rand()*1710-892,y,612+y*.36,6+rand()*4,rand()*6.28,.45,rand()*.8,.65+rand()*.36],j);
   speed.set([28+rand()*68,rand()*58-29,-90,rand()*6+2,rand()*1.2,0,0],h);
   active.add(i)
 }
}
function seedBed(){
 fireBed=litAge=null;bed.style.opacity='';
 caught.fill(0);ember.fill(-1);petalRadius.fill(0);sprayStart=-1;deposit=0;rain=0;points.fill(0);
 seed=51234;active.clear();waves=[];speed.fill(0);walk=march=0;needsDraw=true;
 for(let i=0;i<23000;i++){
  let x=(rand()-.5)*1690,y=11+rand()*1022;
  if(i>12500&&i<19200){let d=rand()**1.85*248+36*(1+sin(x*.019));y=i%2?15+d:1026-d}
  if(i>=19200){let a=(i%14)*.9;x=clamp(694*cos(a)+(rand()+rand()-1)*214,-845,845);y=clamp(456+323*sin(a*2.6)+(rand()+rand()-1)*255,12,1033)}
  points.set([x,y,0,(7.5+rand()*6.8)*(.88+y*.00026),rand()*6.283,rand()*.12,rand()**2,.68+rand()*.66],i*8);
 }
}
// One point sprite per simulated petal. A second rendering path keeps software-only browsers playable.
function petalRenderer(){
 let gl=bed.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:true});
 if(!gl){
   let paint=bed.getContext('2d');
   const coals=Array.from({length:12},(_,n)=>{
    const a=document.createElement('canvas');a.width=a.height=32;
    let ctx=a.getContext('2d');ctx.drawImage(img.Petals,962,767,121,125,0,0,32,32);
    ctx.globalCompositeOperation='source-in';ctx.fillStyle='rgb('+min(255,64+n*23)+','+(22+n*13)+',25)';
    ctx.fillRect(0,0,32,32);return a
   });
   return ()=>{paint.clearRect(0,0,1660,900);for(let i=0;i<min(N,23000+deposit);i++){
    let j=i*8,r=points[j+3];if(!r)continue;
    let x=830+points[j],y=561+points[j+1]*.342-points[j+2]*.94,tone=points[j+6];
    if(tone<0){
     let ry=r*(.34+.63*abs(sin(points[j+5])));
     paint.translate(x,y);paint.rotate(points[j+4]);
     paint.drawImage(coals[Math.round((-tone-1)*11)],-r,-ry,2*r,2*ry);
     paint.setTransform(1,0,0,1,0,0)
    }else {
     if(fireBed)paint.globalAlpha=.35;
     paint.drawImage(img.Petals,962,767,121,125,x-r,y-r*.45,r*2,r*.9);
     paint.globalAlpha=1
    }
   }}
 }
 let prog=gl.createProgram();
 for(let [type,source] of [[gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec4 p;layout(location=1) in vec4 attr;
 out vec4 rot;flat out int part;
 void main(){
 vec2 xy=vec2(p.x,111.+p.y*.342-p.z*.94);
 gl_Position=vec4(xy.x/830.,-xy.y/450.,0.,1.);
 if(p.w<=0.)gl_Position.x=3.;
 gl_PointSize=2.5*p.w*(gl_VertexID<23000?1.:1.+min(.14,p.z*.0003));
 rot=vec4(cos(attr.x),sin(attr.x),.345+abs(sin(attr.y))*.63,attr.z);
 part=gl_VertexID%3;
 }`],[gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 in vec4 rot;flat in int part;uniform sampler2D tex;out vec4 color;
 void main(){
 vec2 local=(gl_PointCoord-.5)*1.25;
 local.y/=rot.z;
 vec2 uv=mat2(rot.x,-rot.y,rot.y,rot.x)*local+.5;
 if(any(greaterThan(abs(uv-.5),vec2(.5))))discard;
 vec4 rect=part==0?vec4(962,767,121,125):(part==1?vec4(1759,802,91,97):vec4(1424,589,77,66));
 vec4 t=texture(tex,(rect.xy+uv*rect.zw)/vec2(1920,1080));
 vec3 tint=mix(vec3(1.,1.,.99),vec3(1.,.82,.88),fract(rot.w));
 if(rot.w<0.){
   float h=-1.-rot.w;
   tint=vec3(.19+1.16*h,.062+.69*h*h,.047+.19*h*h);
   color=vec4(mix(t.rgb,vec3(1.),.49)*tint*t.a,t.a);
 }else {
   vec3 base=mix(t.rgb,vec3(1.,.96,.96),.24)*tint;
   if(rot.w>=2.)base=.31*base+.69*vec3(.078,.055,.137);
   color=vec4(base*t.a,t.a);
 }
 }`]]){
   let sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(prog,sh);
 }
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 for(let i=0;i<2;i++){gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);gl.enableVertexAttribArray(i)}
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img.Petals);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
 return ()=>{gl.clear(gl.COLOR_BUFFER_BIT);gl.bufferData(gl.ARRAY_BUFFER,points,gl.DYNAMIC_DRAW);gl.drawArrays(gl.POINTS,0,min(N,23000+deposit))};
}
let spray;
function wave(kind,x,y,dir,radius,power){
 let [a,b]=foot(x,y),sweep=[3,4,7].includes(kind);
 waves.push({x:a-800+(sweep?112:kind===8?58:0)*dir,y:(b-564)/.342,radius,power,kind,dir,sweep,age:0});
}
function burst(e){
 let k=e.kind;
 if(k===4&&e.damage===5){
   const [x,y]=foot(e.x,e.y);
   sprayStart=deposit;
   for(let n=0;n<236;n++){
     let i=23000+(deposit++%1400),a=n*2.4+rand()*.37,r=425+840*rand();
     ember[i]=-1;
     points.set([x-800+174*e.dir+34*cos(a),(y-564)/.342+42*sin(a),248+28*sin(a),5+4*rand(),a,.41,.95,.68+rand()*.66],i*8);
     speed.set([r*cos(a)+172*e.dir,375*sin(n*3.7),290+r*.79*sin(a),12+13*rand(),2.4*cos(a),.38,0],i*7);
     active.add(i)
   }
 }
 if(k===8&&e.damage===5){wave(8,e.x,e.y,e.dir,194,.33);return}
 const blast=k===4&&e.damage===5||k===8&&e.damage===4||k===6&&e.damage===-2;
 wave(k,e.x,e.y,e.dir,blast?668:[0,148,207,270,425,212,510,473,498][k],blast?1.88:[0,.31,.48,.56,.88,.42,1,.87,1][k]);
 let power=[0,620,980,730,1610,900,2240,1820,2680][k];windSpeed=min(1380,windSpeed+power*.32);
 flags.forEach((f,i)=>{let dx=(i?741:-741)-e.x;f.force+=Math.sign(dx)*power*2.8/(1+(dx/630)**2+((280+e.y)/660)**2)});
}
function petals(dt,g){
 if(g.move===18&&g.span-g.timer>1.46){
   if(!fireBed){
     fireBed=new Float32Array(wasm.memory.buffer,wasm.bedBuffer(),N*16);
     // A lifted sprite may still belong to the charge's front pass.
     for(let i of active)if(!points[i*8+3]&&petalRadius[i])points[i*8+3]=petalRadius[i];
     fireBed.set(points);fireBed.set(speed,8*N);litAge=fireBed.subarray(15*N);litAge.fill(-1);
     bed.style.opacity='0';active.clear();waves.length=0;
   }
   wasm.firestorm(panX,panY,dt);
   points.set(fireBed.subarray(0,8*N));speed.set(fireBed.subarray(8*N,15*N));
   // Keep the physical radius in the solver, curl only the rendered edges.
   for(let i=0;i<N;i++){
     let age=litAge[i],j=8*i;
     if(age>=0){
       let f=min(1,age/.31);
       points[j+3]*=1-f*f*(3-2*f)*(.49+.29*(1+points[j+6]))
     }else points[j+6]+=2
   }
   spray();return
 }
 if(dt>0){
 if(g.t>0&&!g.result)fall(dt);
 {
   let [cx,cy]=foot(g.bx,g.by);
   let u=(g.span-g.timer)/(g.span-.41);
   for(let i=0;i<23000;i+=17){
     if(!caught[i]&&(g.move!==2||!points[i*8+3]||points[i*8+2]>32||ember[i]>=0))continue;
     let j=i*8,h=i*7,ptr=wasm.swirl(i,points[j]-cx+800,points[j+1]-(cy-564)/.342,points[j+2],dt,speed[h],speed[h+1],speed[h+2]);
     if(ptr){
       speed.set(new Float32Array(wasm.memory.buffer,ptr,3),h);caught[i]=1;liftPetal(i);
       speed[h+3]=g.look*(11+i%15);speed[h+4]=0;speed[h+5]=.44;
       if(ember[i]<0&&u>.57&&points[j+2]>195+(i%11)*12)ember[i]=0;
     }else if(caught[i]){
       if(ember[i]<0)points[j+3]=petalRadius[i];
       caught[i]=0;speed[h]=g.look*(653+i%29*34);speed[h+1]*=.31;speed[h+2]+=163;speed[h+4]=g.look*1.35
     }
   }
 }
 if(g.burnAge<5&&!g.result){
  for(let i=0;i<min(N,23000+deposit);i+=13){
    if(ember[i]>=0||caught[i]||!points[i*8+3])continue;
    let j=i*8,h=i*7;
    if(points[j+2]>68||!wasm.ignites(points[j],points[j+1]))continue;
    ember[i]=0;liftPetal(i);
    speed[h]+=(rand()-.37)*388;speed[h+1]+=260*rand()-130;speed[h+2]+=434+485*rand();
    speed[h+3]=9+rand()*15;speed[h+4]=4*g.burnDir;speed[h+5]=.55;active.add(i)
  }
 }
 walk-=dt;march-=dt;
 if((g.walking||g.dash)&&walk<=0){walk=g.dash?.04:.125;wave(0,g.x,g.y,g.face,g.dash?146:70,g.dash?.35:.09)}
 let rush=g.move===2&&g.timer<=.41;
 if((g.chasing||rush)&&march<=0){march=rush?.042:.18;wave(0,g.bx,g.by,g.look,rush?212:114,rush?.56:.14)}
 for(let w of waves){
   let duration=w.kind===8?.19:w.kind?.15:.04,inner=w.age/duration*w.radius;
   w.age+=dt;let outer=min(1,w.age/duration)*w.radius;
   for(let i=0;i<min(N,23000+deposit);i++){
    let j=i*8,h=i*7,dx=points[j]-w.x,dy=points[j+1]-w.y,z=points[j+2],d2=dx*dx+dy*dy+z*z;
    if(!points[j+3]||d2<inner*inner||d2>=outer*outer)continue;
    let u=sqrt(d2)/w.radius,k=w.power*(1-u*u);if(k<.04)continue;
    let d=sqrt(dx*dx+dy*dy)||1,nx=dx/d,ny=dy/d,turn=w.dir*(w.kind===6?-1:1);
    let crest=.5+.5*sin(5*Math.atan2(dy,dx)+u*7+w.dir),plume=w.kind&&rand()<(.053+.20*crest)*w.power;
    let scale=k*(.57+rand()*.7)/sqrt(points[j+7]),swirl=(100+260*crest)*turn;
    speed[h]=clamp(speed[h]+scale*(nx*335-ny*swirl+(w.sweep?345:w.kind===5?-256:0)*w.dir),-880,880);
    speed[h+1]=clamp(speed[h+1]+scale*(ny*335+nx*swirl),-880,880);
    speed[h+2]=max(speed[h+2],plume?(530+540*rand())*sqrt(k):scale*(65+290*crest));
    speed[h+3]=turn*(5+14*rand())*(.55+k);speed[h+4]=turn*(plume?3.9:2.6)*(.6+crest);
    if(plume)speed[h+5]=.64+.58*k;active.add(i);
   }
 }
 waves=waves.filter(w=>w.age<(w.kind===8?.19:w.kind?.15:.04));
 if(active.size)needsDraw=true;
 for(let i of active){
   if(ember[i]>=0&&(ember[i]+=dt)>=.52){caught[i]=0;active.delete(i);continue}
   let j=i*8,h=i*7,m=points[j+7],vx=speed[h],vy=speed[h+1],vz=speed[h+2],spin=speed[h+3],turn=speed[h+4];
   let drag=1/(1+dt*(.74+.0023*sqrt(vx*vx+vy*vy+vz*vz))/m);
   vx*=drag;vy*=drag;vz*=drag;
   let hang=speed[h+5]>0;speed[h+5]-=dt;
   if(i>=23000&&points[j+2]>0&&vz<0){
    vz=max(vz,-105-29*cos(points[j+4]));vx+=dt*(35+122*sin(points[j+4]*1.7));
    speed[h+6]=Math.min(1,points[j+2]/520)
   }
   vz-=dt*m*(hang?(abs(vz)<135?183:535):674);
   if(points[j+2]>1){
    vx+=dt*(52+158*sin(points[j+5]*2)-vy*turn);vy+=dt*(143*cos(points[j+4]*3)+vx*turn);
    turn*=exp(-dt*1.18);spin*=exp(-dt*.73);
   }
   points[j]+=vx*dt;points[j+1]+=vy*dt;points[j+2]+=vz*dt;points[j+4]+=spin*dt;points[j+5]+=dt*(spin*.82+3);
   if(points[j+2]<=0){
    points[j+2]=0;speed[h+5]=0;vz=vz< -70?-vz*.26:0;
    let f=exp(-dt*13);vx*=f;vy*=f;spin*=f;points[j+5]*=.33;
    if(!caught[i]&&ember[i]<0&&vx*vx+vy*vy+vz*vz<32){active.delete(i);vx=vy=vz=spin=turn=0;points[j+5]=.085*sin(points[j+4])}
   }
   if(abs(points[j])>850){points[j]=clamp(points[j],-850,850);vx*=-.32}
   if(points[j+1]<10||points[j+1]>1040){points[j+1]=clamp(points[j+1],10,1040);vy*=-.31}
   speed[h]=vx;speed[h+1]=vy;speed[h+2]=vz;speed[h+3]=spin;speed[h+4]=turn;
 }
 }
 if(needsDraw){spray();needsDraw=false}
 bed.style.transform='translate('+panX/16.6+'%,'+panY/9+'%)';
}
class Banner{
 constructor(i){this.i=i;this.force=0;this.p=Array.from({length:29},(_,j)=>({x:0,y:13*j,z:0,vx:0,vy:0,vz:0}))}
 draw(t,dt){
   let p=this.p,steps=Math.ceil(dt*120),s=this.i;
   for(let n=0;n<steps;n++){
    let h=dt/steps;
    for(let j=1;j<p.length;j++){
     let a=p[j],v=j/28,phase=t*4.3-j*.29+s*1.67,kick=this.force*(.18+1.6*v*v);
     a.vx+=h*(146+236*sin(phase*.63)+kick-13*a.x-3*a.vx);
     a.vy+=h*(1040-abs(kick)*.67-3*a.vy);
     a.vz+=h*(365*sin(phase)-abs(kick)-12*a.z-3*a.vz);
     a.x+=a.vx*h;a.y+=a.vy*h;a.z+=a.vz*h;
    }
    for(let pass=0;pass<5;pass++)for(let j=1;j<p.length;j++){
     let a=p[j-1],b=p[j],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
     let w=1-13/(sqrt(dx*dx+dy*dy+dz*dz)||1),f=j===1?1:.5;
     b.x-=dx*w*f;b.y-=dy*w*f;b.z-=dz*w*f;
     a.x+=dx*w*(1-f);a.y+=dy*w*(1-f);a.z+=dz*w*(1-f);
     b.z=min(b.z,51-sqrt(max(0,49.8**2-b.x*b.x))); // pillar cross-section
     b.y=clamp(b.y,7*j,13*j);
    }
    this.force*=exp(-h*8);
   }
   bg.save();bg.translate(s?1543:57,107);
   for(let j=0;j<28;j++){
    let a=p[j],b=p[j+1],height=max(1,b.y-a.y),w=104+4*cos(t*4-j*.47);
    bg.save();bg.translate(a.x,a.y);bg.transform(s?-1:1,0,(b.x-a.x)/height,1,0,0);
    if(j>22){
     bg.beginPath();bg.moveTo(-55,-1);bg.lineTo(55,-1);
     let trim=[23,58,31,68,34,59,30,22,12,0,9,48,33];
     for(let l=12;l>=0;l--)bg.lineTo(w*(l/12-.5),p[28].y-a.y-trim[l]);
     bg.closePath();bg.clip();
    }
    bg.drawImage(img.Drapery,106,83+j*655/28,255,655/28+1,-w/2,0,w,height+1);
    bg.fillStyle='rgba(7,14,20,'+(.12+.1*sin(a.z*.23+j*.4))+')';bg.fillRect(-w/2,0,w,height+.6);bg.restore();
   }bg.restore();
 }
}
let flags=[];
function resetStage(){time=panX=panY=draft=windSpeed=0;flags=[new Banner(0),new Banner(1)];seedBed()}
function scenery(dt,g){
 wasm.breeze(dt);
 let t=time,wind=.57+.26*sin(1.45*t)+.18*sin(2.33*t+.7);
 panX+=(-g.x*.036-panX)*dt*4.7;panY+=(-g.y*.027-panY)*dt*4.7;
 windSpeed-=(draft*44+windSpeed*6.3)*dt;draft+=windSpeed*dt;
 bg.fillStyle='#ded5c4';bg.fillRect(0,0,1600,900);bg.drawImage(img.Vista,-30,-164,1660,936);
 for(let i=0;i<2;i++){
  let pitch=i?1610:1010;bg.globalAlpha=i?.58:.52;
  for(let j=-2;j<2;j++)bg.drawImage(img[i?'06_clouds_fg_mist':'02_clouds_upper_slow'],(t*(i?20.5:5.1)+pitch*.48)%pitch+j*pitch,i?56:-146,i?1920:2030,i?929:826)
 }
 bg.globalAlpha=1;bg.save();bg.translate(panX+g.shake*.42*sin(196*t),panY+g.shake*.25*cos(171*t));
 bg.drawImage(img.Arcade,-36,-21);flags.forEach(f=>f.draw(t,dt));
 const patch=[[455,18,272,1220],[775,13,444,490],[734,746,489,474]];
 function vine(i,k,x,y,w,h,lean){
   let side=x>800?1:0,flex=lean+sin(t*1.85+i*.72)*5.5+wind*3+flags[side].p[25].x*.29;
   bg.save();bg.translate(x,y+(k===2?h:0));
   bg.transform(i%2?-1:1,0,(k===2?-1:1)*flex/h,1,0,0);
   bg.drawImage(img.Drapery,...patch[k],-w/2,k===2?-h:0,w,h);bg.restore();
 }
 [200,435,678,995,1238,1473].forEach((x,i)=>{
  vine(i,0,x-36+(i%2?-17:18),203,88,269+i%3*22,0);
  vine(i,1,x-36,-49,156+13*(i%3),179,0);
  vine(i,2,x-36,444,124,117,0);
 });
 atlas.vines.forEach(([k,x,y,w,h,l],i)=>vine(i,k,x-36,y-21,w,h,l));
 bg.fillStyle='rgba(17,21,32,.1)';bg.fillRect(-40,-22,1680,945);
 bg.globalCompositeOperation='screen';
 for(let i=0;i<12;i++){
  bg.save();bg.translate((i<7?216:925)+i%7*19,45);bg.transform(1,0,.55+.037*sin(t*.47),1,0,0);
  let w=(i%3===0?110:22+i%4*8),length=568+i%5*35;
  bg.scale(w,length*.56);let grad=bg.createRadialGradient(0,.85,0,0,.85,1);
  grad.addColorStop(0,'rgba(255,227,165,'+((i<7?.18:.11)*(.72+.28*sin(t*1.32+i*.84)))+')');grad.addColorStop(1,'rgba(255,220,150,0)');
  bg.fillStyle=grad;bg.fillRect(-1,-.15,2,2);bg.restore();
 }
 bg.restore();petals(dt,g);
}

// Rasterize the same simulated cloth mesh as Unreal. Keep the viewport local
// to the cel so that the 2D camera, depth order and hit flashes stay intact.
function makeFabric(){
 const plane=document.createElement('canvas'),guide=document.createElement('canvas');
 plane.width=704;plane.height=560;guide.width=guide.height=256;
 const read=guide.getContext('2d',{willReadFrequently:true}),gl=plane.getContext('webgl2',{antialias:false,premultipliedAlpha:true,alpha:true});
 if(!gl)return null;
 const program=gl.createProgram(),textures=new Map(),guides=new Map();
 for(const [stage,code] of [[gl.VERTEX_SHADER,`#version 300 es
 layout(location=0) in vec2 p;layout(location=1) in vec2 tex;layout(location=2) in float light;
 out vec2 uv;out float tint;
 void main(){gl_Position=vec4(p.x/352.-1.,1.-p.y/280.,0.,1.);uv=tex;tint=light;}`],
 [gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;in vec2 uv;in float tint;uniform sampler2D atlas;out vec4 color;
 void main(){color=texture(atlas,uv);color.rgb*=tint;}`]]){
  const shader=gl.createShader(stage);gl.shaderSource(shader,code);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))return null;
  gl.attachShader(program,shader)
 }
 gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
 gl.useProgram(program);
 const ix=[];
 for(let j=0;j<24;j++)for(let i=0;i<32;i++){let n=i+33*j;ix.push(n,n+33,n+1,n+1,n+33,n+34)}
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 for(let i=0;i<3;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?1:2,gl.FLOAT,false,20,i*8)}
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
 const mask=new Uint8Array(wasm.memory.buffer,wasm.guidePixels(),256*256*4);
 let lastSheet='';
 return (sheet,king,l,top,r,b,pivot,foot)=>{
   if(gl.isContextLost())return false;
   const pic=img[sheet];
   if(!textures.has(sheet)){
     const tex=gl.createTexture();textures.set(sheet,tex);gl.bindTexture(gl.TEXTURE_2D,tex);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,pic);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
     for(let a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
     read.clearRect(0,0,256,256);read.drawImage(pic,0,0,256,256);
     guides.set(sheet,read.getImageData(0,0,256,256).data)
   }
   if(sheet!==lastSheet){gl.bindTexture(gl.TEXTURE_2D,textures.get(sheet));mask.set(guides.get(sheet));lastSheet=sheet}
   let ptr=wasm.cloth(+king,pic.width,pic.height,l,top,r,b,pivot,foot,+(sheet==='Fleet'||sheet==='Fast'));
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(wasm.memory.buffer,ptr,33*25*5),gl.DYNAMIC_DRAW);
   gl.clear(gl.COLOR_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,ix.length,gl.UNSIGNED_SHORT,0);
   c.drawImage(plane,l-pivot-64,top-foot-85);
   return true
 }
}
let fabric=null;

function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function line(x,y,x2,y2,color,w=2){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()}
function text(str,x,y,size,color='#fff4d7',anchor='center',font='sans-serif'){
 c.save();c.fillStyle=color;c.font='bold '+size+'px "Malgun Gothic", '+font;c.textAlign=anchor;c.textBaseline='middle';c.shadowBlur=5;c.shadowColor='#0a0e13';c.shadowOffsetY=2;c.fillText(str,x,y);c.restore()
}
function glow(x,y,w,h,color){
 c.save();c.translate(x,y);c.scale(w,h);let r=c.createRadialGradient(0,0,0,0,0,1);
 r.addColorStop(0,color);r.addColorStop(1,color.slice(0,7)+'00');c.fillStyle=r;c.fillRect(-1,-1,2,2);c.restore()
}
function sprite(sheet,frame,x,y,d,k,angle=0,old=-1,king=false){
 let [l,t,r,b,p]=frame;
 c.save();c.translate(x,y);c.scale(d*k,k);
 if(angle&&(['Leap','Somersault','Regent','Cast'].includes(sheet))){
   let cy=(t-b)*.41;c.translate(0,cy);c.rotate(angle);c.translate(0,-cy)
 }else c.rotate(angle);
 const kingCloth=king||['King','KingArts','KingRun','Leap','Regent'].includes(sheet)||(sheet==='Cast'&&atlas.special[2].indexOf(frame)>=0&&atlas.special[2].indexOf(frame)<8);
 const free=sheet!=='Reel'&&sheet!=='Ascend'&&sheet!=='Kneel'&&sheet!=='Resolve'&&sheet!=='Landing'&&sheet!=='Tumble'&&sheet!=='Roll'&&sheet!=='Somersault'&&!(sheet==='Cast'&&(frame[0]===667||atlas.special[2].indexOf(frame)>=6));
 function draw(left,top,right,bottom){
  if(free&&fabric&&fabric(sheet,kingCloth,left,top,right,bottom,p,b))return;
  c.drawImage(img[sheet],left,top,right-left,bottom-top,left-p,top-b,right-left,bottom-top)}
 if(sheet==='Cast'&&frame===atlas.special[2][6]){
  draw(848,t,r,554);draw(l,554,r,b)
 }else if(old===4||old===5){
  let cut=king?596:590;
  if(old===4){draw(l,t,r,cut);draw(l,cut,king?812:807,b)}
  else{draw(king?951:916,t,r,cut);draw(l,cut,r,b)}
 }else if(king&&old===1){draw(400,0,817,250);draw(400,250,831,310);draw(400,310,800,379)}
 else if(king&&old===2){draw(826,0,1254,255);draw(838,255,1254,380)}
 else if(king&&old===3){draw(0,390,334,721);draw(0,721,350,775)}
 else draw(l,t,r,b);
 c.restore()
}
const light=document.createElement('canvas'),lc=light.getContext('2d');
let lightPixels;
function prepareLight(){
 light.width=400;light.height=225;
 lc.drawImage(img.Arcade,-9,-5.25,418,235.25);
 lightPixels=new ImageData(new Uint8ClampedArray(wasm.memory.buffer,wasm.pixels(),360000),400,225);
 lightPixels.data.set(lc.getImageData(0,0,400,225).data);
 wasm.makeMaps()
}
let showBreakdowns=true;
function special(g,boss){
 const [page,index,offset,lift,facing,required]=g.extra[+boss];
 if(page>=0&&(showBreakdowns||required)){
   const [l,t,r,b,p,heel,zoom]=atlas.extra[page][index];
   const [sx,sy,z]=boss?foot(g.bx,g.by):foot(g.poseX,g.poseY);
   sprite(atlas.sheets[page],[l,t,r,b,p],sx+offset*facing*z,sy+((b-heel)*zoom-lift)*z,facing,zoom*z,0,-1,boss);
   return true
 }
 let [sheet,n,dx,up,size,dir]=g.poses[+boss];if(!sheet)return false;
 let [x,y,k]=boss?foot(g.bx,g.by):foot(g.poseX,g.poseY);
 let a=x+dx*dir*k,b=y+(6-up)*k,f=sheet===22?atlas.reelFrames[n]:sheet===21?atlas.kneelFrames[n]:sheet===20?atlas.ascendFrames[n]:sheet===19?atlas.resolveFrames[n]:sheet===18?atlas.landingFrames[n]:sheet===17?atlas.flipFrames[n]:sheet===16?atlas.kingRunFrames[n]:atlas.special[sheet-9][n];
 let angle=g.poses[+boss][6];
 if(sheet===19&&n===2&&g.stageBeat===1){f=f.slice();f[2]=1244}
 if(sheet===17){
   let [l,t,r,bt,px]=f;
   c.save();c.translate(a,b);c.scale(dir*size*k,size*k);c.rotate(angle*PI/180);
   const piece=(x0,y0,x1,y1)=>c.drawImage(img.Backflip,x0,y0,x1-x0,y1-y0,x0-px,y0-atlas.flipCenters[n],x1-x0,y1-y0);
   if(n===1){piece(l,t,830,270);piece(l,270,r,bt)}
   else if(n===2){piece(l,t,r,270);piece(877,270,r,bt)}
   else piece(l,t,r,bt);
   c.restore();
   return true
 }
 sprite(sheet===22?'Reel':sheet===21?'Kneel':sheet===20?'Ascend':sheet===19?'Resolve':sheet===18?'Landing':sheet===16?'KingRun':['Leap','Valor','Cast','Somersault','Regent'][sheet-9],f,a,b,dir,size*k,angle*PI/180);
 if(boss&&g.move===8&&n<=1){
  let h=a+dir*(n===0?118:158)*size*k,v=b-(n===0?251:226)*size*k;
  c.save();c.globalCompositeOperation='lighter';
  glow(h,v,105,94,'#ff0015');glow(h,v,59,58,'#fe0010');
  for(let i=0;i<12;i++){let u=g.t*6+i*2.4,r=29+12*sin(i+g.t*16);line(h+cos(u)*r,v+sin(u)*r,h+cos(u+.44)*r,v+sin(u+.44)*r,'#ff3726',4)}
  c.restore()
 }
 return true
}
function blades(g){
 for(let [a,b,dx,dy,back] of g.blades){
  const [x,y,k]=foot(a,b),[x2,y2]=foot(a+8*dx,b+8*dy);
  const d=dx<0?-1:1;
  glow(x,y,66,12,'#33212bae');
  c.save();c.translate(x,y-86*k);c.scale(d*k,k);c.rotate(Math.atan2(y2-y,abs(x2-x)));
  glow(-35,0,141,32,back?'#2fbfff':'#ffa92d');glow(-35,0,114,8,back?'#dbffff':'#fff0af');
  if(back){glow(-92,-8,105,4,'#75ecff');glow(-83,8,88,4,'#b2f9ff')}
  sprite('Cast',[667,443,824,479,765],0,0,1,.84);c.restore()
 }
}
function boss(g){
 if(special(g,true))return;
 let [x,y,z]=foot(g.bx,g.by),d=g.look,k=z*1.027,u=g.progress,n=0;
 function pose(i,offset=0,dir=d){
  let f=atlas.kingArts[i],a=x+dir*offset*k,b=y+[7,7,9,8,9,11,7,8,8][i]*k;
  sprite('KingArts',f,a,b,dir,k);
  if(g.move!==3||g.result||i<6)return;
  let [x1,y1,x2,y2]=[[282,999,283,1168],[676,905,684,1056],[1152,1036,1150,1192]][i-6];
  let ax=a+dir*(x1-f[4])*k,ay=b+(y1-f[3])*k,bx=a+dir*(x2-f[4])*k,by=b+(y2-f[3])*k;
  glow((ax+bx)*.5,(ay+by)*.5,75*k,170*k,'#ff001c');
  for(let j=0;j<16;j++){
   let q=j/15,r=(g.t*2.3+j*.618)%1,h=ax+(bx-ax)*q,v=ay+(by-ay)*q;
   glow(h,v,(30+u*15)*k,28*k,'#f40016b0');
   let sx=h+sin(j*8+r*4)*(10+25*r)*k,sy=v-65*r*k;
   line(sx,sy,sx+dir*3,sy-8,'rgba(255,42,25,'+(1-r)+')',2)
  }
  line(ax,ay,bx,by,'#ff0016',12*k);line(ax,ay,bx,by,'#ffbe95',3*k);
  glow(ax,ay,60,60,'#ff0000');glow(ax,ay,55,5,'#fff1bd');
 }
 if(!g.life)n=8;
 else if(g.contact&&g.recoil){
  let dist=abs(g.x-g.bx);return pose(dist<204?3:5,clamp(dist-(dist<204?165:323),-65,27),g.lastLook)
 }else if(g.contact){
  if(g.lastSwing===1)n=5;
  else return pose(g.lastSwing===4?8:g.lastSwing===0?2:5,g.contact?12:12-u*26,g.lastLook)
 }else if(g.stun||g.move===6)n=7;
 else if(g.move===3)return pose(u<.3?6:u<.935?7:8,u<.3||u>=.935?0:-8);
 else if(g.move===2){let v=min(1,(g.span-g.timer)/(g.span-.41));return pose(v<.36?3:v<.95?4:5,-21*sin(v*PI))}
 else if(g.move===1){
  if(g.swing===1){
    if(g.timer<.065)return pose(3,-28+34*u);
    n=u<.54?3:6;x+=d*k*(26*u-14)
  }else return pose(g.swing===2?(u<.62?4:3):(u<.37||g.timer<.07?0:1),-19*sin(u*PI)+14*u**6)
 }else if(g.move===5)n=7;
 sprite('King',atlas.frames[1][n],x,y+k*[10,10,11,16,12,11,32,15,15][n],d,k,0,n,true)
}
function knight(g){
 if(special(g,false))return;
 let [x,y,z]=foot(g.x,g.y),d=g.face,n=0;
 if(!g.hp)n=8;
 else if(g.hurt)n=7;
 else if(g.cooldown){
   let u=clamp((.46-g.cooldown)/.46,0,1),beat=u*13,j=min(12,Math.floor(beat));
   let lift=[2,2,3,6,8,8,9,9,7,3,2,2,2][j]+4*sin(PI*u);
   return sprite('Roll',atlas.rollFrames[(j+11)%12],x,y-lift,Math.sign(g.rx)||d,z*.666,(beat-j-.5)*(j>=3&&j<=8?.26:.05))
 }else if(g.atk){
   let u=1-g.atk/g.duration;
   n=u<(g.strong?.36:.28)?(g.chain===2?5:3):u<.7?4:g.chain===2?3:5
 }else if(g.guard||g.recoil){
   let a=g.recoil?.205-g.recoil:.55-g.guard;
   let j=g.recoil?(a<.03?3:a<.085?4:a<.13?5:a<.17?6:7):(a<.032?0:a<.072?1:a<.19?2:a<.31?1:a<.43?6:7);
   return sprite('Parry',atlas.parryFrames[j],x+(g.recoil?sin(a/.205*PI)*8*d:0),y+[9,9,9,8,8,8,9,8][j]*.678*z,d,.678*z)
 }else if(g.walking){
   let step=Math.floor(g.stride)%8;
   const size=z*atlas.runScale[step];
   return sprite('Run',atlas.runFrames[step],x,y+(step===1?4:5)*size,d,size)
 }
 c.save();if(g.grace)c.globalAlpha=.8+.18*cos(time*57);
 sprite('Knight',atlas.frames[0][n],x,y+z*.63*[7,19,15,7,7,12,21,7,17][n],d,z*.63,0,n);
 c.restore()
}
function crimson(g){
 const ptr=wasm.crimson(),cmd=new Float32Array(wasm.memory.buffer,ptr,8192);
 const [x,y,k]=foot(g.bx,g.by);
 c.save();c.translate(x,y);c.scale(g.face*k,k);
 for(let i=1;i<cmd[0];i+=7){
   const w=cmd[i+4],color='#'+cmd[i+5].toString(16).padStart(6,'0');
   c.globalAlpha=cmd[i+6];
   line(cmd[i],cmd[i+1],cmd[i+2],cmd[i+3],color,w);
 }
 c.restore()
}
function effects(g){
 for(let e of fx){
   let a=g.t-e.time,[x,y,k]=foot(e.x,e.y),id=e.kind;
   if(id===4&&e.damage===-3)continue;
   if(id===6&&g.perfect>0)a+=(.68-g.focus)*.88;
   c.save();
   if(id===8&&e.damage===4&&a<.74){
     y-=184*k;let f=1-a/.74;
     c.globalAlpha=f*f;c.globalCompositeOperation='lighter';
     c.save();c.translate(x,y);c.rotate(-.37*e.dir);glow(0,0,459,35,'#fffceb');c.restore();
     glow(x,y,245,246,'#56ccff');c.globalAlpha=f;
     for(let j=0;j<79;j++){
       let r=22+a*(321+j*37%940),u=j*2.404+sin(j*17)*.21;
       let h=x+cos(u)*r,v=y+sin(u)*r*.79-161*a+550*a*a;
       let dx=cos(u+a*7)*(8+j%27)*f,dy=sin(u+a*7)*(8+j%27)*f;
       line(h,v,h-dx,v-dy,j%3?'#d6faff':'#ffcc60',(2+j%5)*f);
       line(h,v,h-dx+dy*.22,v-dy-dx*.22,'#fff',2)
     }
   }else if(id===8&&a<.56){
     let tap=e.damage===5,high=tap||e.damage===1||e.damage===-2;
     const side=e.damage<0?-1:1,q=clamp(a/.14,0,1),sweep=q*q*(3-2*q);
     x+=((high?8:55)+side*80*sweep)*k*e.dir;y-=((high?212:221)+52*sweep)*k;
     let power=tap?.42:1,fade=max(0,1-a/(tap?.23:.21)),core=max(0,1-a/(tap?.087:.086));
     c.globalAlpha=.74*fade;glow(x,y,158*power,123*power,'#ff6510');
     c.globalCompositeOperation='lighter';c.globalAlpha=core;
     glow(x,y,82*power,62*power,'#ffed80');
     for(let angle of [-9,61,-57,4]){
       c.save();c.translate(x,y);c.rotate(angle*PI/180*e.dir*side);
       glow(0,0,(angle===-9?490:258)*power,9*power,'#fff9ce');c.restore()
     }
     c.globalCompositeOperation='source-over';
     for(let i=0;i<(tap?30:102);i++){
       let u=i*2.4+sin(i*17+e.time*5)*.25,life=tap?.14+.018*(i%6):.24+.051*(i%7),f=1-a/life;
       if(f<=0)continue;
       let r=power*(34+i*47%172+(1-f*f)*(100+i*39%404)),l=(10+i*13%76)*f*f*power;
       let vx=cos(u)+side*e.dir*.37,vy=sin(u)*.72-.12;
       let h=x+vx*r+e.dir*a*44,b=y+vy*r+a*a*685;
       let sx=h-vx*l,sy=b-vy*l;
       c.globalAlpha=f;
       if(i%3===0){c.save();c.translate((sx+h)/2,(sy+b)/2);c.rotate(u);glow(0,0,69*f*power,7*f,'#ff5503df');c.restore()}
       line(sx,sy,h,b,i%3?'#ffa72b':'#fff6c6',(1+i%3)*f);
       if(i%4===0)glow(h,b,12,12,'#ffda71')
     }
     c.globalAlpha=core;c.globalCompositeOperation='lighter';glow(x,y,80*power,74*power,'#fff9bc')
   }else if(id===1||id===2){
     if(id===1&&e.damage===220&&g.move===14){
       if(a>.09){c.globalAlpha=min(1,(.78-a)*3);text('220',x+e.dir*(136+a*63),y-262-a*113,36,'#ffedbd')}
       c.restore();continue
     }
     y-=id===1?163:115;
     if(a<.26){
       glow(x,y,102,86,'#ffbd56');c.globalAlpha=1-a/.26;
       for(let i=0;i<18;i++){
         let r=a*(310+i%5*128),h=cos(i*2.4)*r,v=sin(i*2.4)*r*.85;
         line(x+h*.5,y+v*.5,x+h,y+v,i%2?'#ffe4ae':'#fff',3)
       }
     }
     c.globalAlpha=min(1,(.78-a)*3);text(e.damage,x+e.dir*(29+a*51),y-94-a*107,a<.12?51:36,id===1?'#ffefbb':'#ff6e61')
   }else if(id===6&&e.damage<0&&a<.43){
     c.globalAlpha=1-a/.43;c.globalCompositeOperation='lighter';
     glow(x,y,305,41,'#ffd685');
     for(let j=0;j<25;j++){
       let dx=sin(j*13.4)*(38+a*774),dy=(35+j%7*29)*sin(a*7.3);
       line(x+dx,y-dy,x+dx*.92,y-dy*.85,'#ffe6a6',2)
     }
   }else if(id===4&&e.damage===5){
     if(e.damage===5&&sprayStart>=0){
       c.globalAlpha=min(1,(.78-a)*3);
       for(let i=0;i<102;i++){
         let j=(23000+(sprayStart+i)%1400)*8,z=points[j+2],r=points[j+3]*(1+min(.5,z*.001));
         c.save();c.translate(800+points[j]+panX,564+points[j+1]*.342-z*.94+panY);
         c.rotate(points[j+4]);c.scale(1,.38+.62*abs(sin(points[j+5])));
         c.drawImage(img.Petals,962,767,121,125,-r,-r,2*r,2*r);c.restore()
       }
     }
   }else if(id===4&&e.damage===4&&a>=.405&&a<.67){
     x+=e.dir*118*k;y-=144*k;
     glow(x,y,47,30,'#ff760ada');glow(x,y,34,4,'#ffeeb8')
   }else if(id===4&&(e.damage===6||e.damage===4)&&a<.405){
     let cut=e.damage===6,sec=cut?a:a+g.pierceHold-min(g.pierceHold,g.freeze);
     let fade=t=>{let u=clamp(sec/t,0,1);return 1-u*u*(3-2*u)};
     let f=fade(.51),core=fade(.235);
     c.translate(x+e.dir*(cut?128:114)*k,y-(cut?196:154)*k);c.scale(e.dir*k,k);
     if(!cut){
       const glint=(1-fade(.059))*fade(.39);
       c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.82*glint;
       glow(0,0,275,167,'#85eaff');glow(0,0,121,106,'#fffdf3');
       c.rotate(-3*PI/180);glow(0,0,520,14,'#ffffff');
       c.rotate(-71*PI/180);glow(0,0,166,6,'#ebffff');c.restore()
     }
     c.globalAlpha=.73*f;glow(0,0,209,146,cut?'#10afbf':'#f36d22');
     c.globalAlpha=f;
     for(let j=0;j<(cut?64:36);j++){
       let theta=sin(j*2.375)*.89+(j%4===0?PI:0)+(cut?-1.18:0);
       let dist=21+j*31%80+(240+j*97%960)*sec*(1-.85*sec);
       let h=cos(theta)*dist,b=sin(theta)*dist+490*sec*sec,l=(9+j*23%53)*f;
       line(h,b,h-cos(theta)*l,b-sin(theta)*l,j%3===0?'#fff':cut?'#afffff':'#ffbd55',(1+j%3)*f)
     }
     c.globalCompositeOperation='lighter';c.globalAlpha=core;glow(0,0,98,87,'#fff9ba');
     c.rotate((cut?-61:-2)*PI/180);glow(0,0,356,10,'#fffde9');
     c.rotate((cut?83:-55)*PI/180);glow(0,0,121,7,'#ffffed')
   }else if(id===6&&a<.43){
     c.globalAlpha=1-a/.43;let r=(.61+a)*g.radius*k;
     glow(x,y,1.45*r,r*.52,'#ff3615');
     for(let i=-9;i<=9;i++){
       let h=(165+88*sin(i*17.24)+127*cos(i*.13))*(.15+.85*sin(a*7.2)),b=y-h*.31+sin(3.22*i)*21;
       glow(x+i*r*.095,b,52,h*.82,'#cb1132');glow(x+i*r*.095,b,14,h*.66,'#ffbb50')
     }
   }else if(id===5&&a<.24){c.globalAlpha=1-a/.24;glow(x,y,74+a*170,22,'#ffefcc')}
   else if([3,4,7].includes(id)&&a<.215){
    let r=id===7?302:id===4?325:194;y-=id===7?147:107;c.globalAlpha=1-a/.215;
    c.shadowBlur=20;c.shadowColor=id===7?'#fce0ab':'#39ffff';
    for(let i=0;i<2;i++){
     c.beginPath();
     for(let j=0;j<=34;j++){
       let u=(j/34-.65+a*2.65)*2.82;c.lineTo(x+cos(u)*e.dir*r,y+sin(u)*r*(e.damage===2?-.42:.42))
     }
     c.lineWidth=i?4:15;c.strokeStyle=i?'#fffbe0':id===7?'#ffdeac80':'#29e6eb90';c.stroke()
    }
   }
   c.restore()
 }
}
const fireColors=new Map();
function inferno(g,front){
 if(g.move!==18&&!g.focus&&g.move!==2&&!g.rushTail&&g.burnAge>=4)return;
 const commands=new Float32Array(wasm.memory.buffer,wasm.inferno(front),1+9*3072);
 c.save();
 for(let i=1;i<1+commands[0]*9;i+=9){
  let kind=commands[i],x=commands[i+1],y=commands[i+2],w=commands[i+3],h=commands[i+4],a=commands[i+5],
      rgb=commands[i+6],cell=commands[i+8];
  c.globalAlpha=commands[i+7];
  if(!fireColors.has(rgb))fireColors.set(rgb,'#'+rgb.toString(16).padStart(6,'0'));
  let color=fireColors.get(rgb);
  if(kind===0){rect(-48,-48,1696,996,color);continue}
  if(kind===1){
    if(!a)glow(x,y,w*.5,h*.5,color);
    else {c.save();c.translate(x,y);c.rotate(a);glow(0,0,w*.5,h*.5,color);c.restore()}
    continue
  }
  if(kind===7){
    c.save();c.beginPath();c.arc(x,y,w,0,2*PI);c.clip();
    c.drawImage(img.EmberHall,panX-36,panY-21,1672,941);c.restore();
    if(fireBed)c.drawImage(bed,panX-30,panY);
    continue
  }
  if(kind===6){
    let [l,t,r,b,pivot]=cell?atlas.special[1][8]:atlas.frames[0][0];
    let key='veil'+cell;
    if(!fireColors.has(key)){
      let plane=document.createElement('canvas');plane.width=r-l;plane.height=b-t;
      let ctx=plane.getContext('2d');
      ctx.drawImage(cell?img.Valor:img.Knight,l,t,r-l,b-t,0,0,r-l,b-t);
      ctx.globalCompositeOperation='source-atop';ctx.globalAlpha=.72;
      ctx.fillStyle=color;ctx.fillRect(0,0,r-l,b-t);fireColors.set(key,plane)
    }
    let z=w*(cell?.78:.63);
    c.save();c.translate(x,y);c.scale(h*z,z);
    c.drawImage(fireColors.get(key),l-pivot,t-b+(cell?9:7));c.restore();continue
  }
  if(kind===4){line(x,y,x+sin(a)*h,y-cos(a)*h,color,w);continue}
  if(kind===5){line(x,y,w,h,color,a);continue}
  c.save();c.translate(x,y);c.rotate(a);
  if(kind===2)c.drawImage(img.Flame,cell%8*104,(cell>>3)*148,104,148,-w/2,-h,w,h);
  else{
    let key=rgb+':smoke';
    if(!fireColors.has(key)){
      let l=document.createElement('canvas');l.width=l.height=384;
      let ctx=l.getContext('2d');ctx.drawImage(img.Haze,0,0);ctx.globalCompositeOperation='source-in';
      ctx.fillStyle=color;ctx.fillRect(0,0,384,384);fireColors.set(key,l)
    }
    c.drawImage(fireColors.get(key),cell%2*192,(cell>>1)*192,192,192,-w/2,-h/2,w,h)
  }
  c.restore()
 }
 c.restore()
}
const petalRects=[[962,767,121,125],[1759,802,91,97],[1424,589,77,66]];
const singed=[];
function cinders(g,front){
 const plane=(foot(g.bx,g.by)[1]-564)/.342;
 if(fireBed){
   for(let i=0;i<N;i+=13){
     let j=8*i,h=-1-points[j+6],r=points[j+3];
     if(!r||h<.32||points[j+2]<18||(points[j+1]>=plane)!==front)continue;
     let x=800+points[j]+panX,y=564+points[j+1]*.342-points[j+2]*.94+panY;
     let cell=(i+Math.floor(litAge[i]*34))&31,w=r*1.16,l=r*(1.22+1.29*h);
     c.save();c.globalAlpha=.57*h;glow(x,y,r*1.7,r*1.7,'#ff5809');
     c.globalAlpha=.87*h;c.translate(x,y);c.rotate(clamp(-speed[i*7]*.002094,-1.19,1.19));
     c.drawImage(img.Flame,cell%8*104,(cell>>3)*148,104,148,-w/2,-l,w,l);c.restore()
   }
   return
 }
 const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 for(let i of active){
   let j=i*8,age=ember[i];
   if((!caught[i]&&age<0)||(points[j+1]>=plane)!==front)continue;
   let x=800+points[j]+panX,y=564+points[j+1]*.342-points[j+2]*.94+panY;
   let ash=ease((age-.105)/.31),heat=ease(age/.095),r=petalRadius[i]*(1-.83*ash);
   let ry=r*(.32+.66*abs(sin(points[j+5]))),part=i%3;
   c.save();c.translate(x,y);
   c.save();c.rotate(points[j+4]);
   let opacity=1-ease((age-.33)/.19),cut=1-ease((age-.055)/.35)*.76;
   let [u,v,w,h]=petalRects[part];
   c.globalAlpha=opacity;
   c.drawImage(img.Petals,u,v,w*cut,h,-r,-ry,2*r*cut,2*ry);
   if(age>0){
     const tone=Math.round(ash*10),key=3*tone+part;
     if(!singed[key]){
       let a=document.createElement('canvas');a.width=a.height=48;
       let ctx=a.getContext('2d');ctx.drawImage(img.Petals,...petalRects[part],0,0,48,48);
       ctx.globalCompositeOperation='source-in';
       ctx.fillStyle='rgb('+(255-22*tone)+','+(128-11*tone)+',15)';
       ctx.fillRect(0,0,48,48);singed[key]=a
     }
     c.globalAlpha=heat*opacity;c.drawImage(singed[key],0,0,48*cut,48,-r,-ry,2*r*cut,2*ry);
     c.globalAlpha=heat*(1-ash);
     let edge=r*(2*cut-1.26);glow(edge,0,r*1.3,r*1.3,'#ff8309c4');glow(edge,0,r*.47,r*.47,'#ffec75')
   }
   c.restore();
   if(age>0&&age<.31&&i%4===0){
     let fire=heat*(1-ease((age-.14)/.19)),cell=(i+Math.floor(age*46))&31;
     let w=r*1.1,h=r*(.85+fire*1.15);
     c.rotate(clamp(-speed[i*7]*.000716,-1.17,1.17));c.globalAlpha=fire;
     c.drawImage(img.Flame,cell%8*104,(cell>>3)*148,104,148,-w/2,-h,w,h)
   }
   c.restore()
 }
}
function painting(g){
 let z=g.zoom;
 $('world').style.transform=z===1?'none':'translate('+((800-(800+g.camX)*z)/16)+'%,'+((450-(450+g.camY)*z)/9)+'%) scale('+z+')';
 c.clearRect(0,0,1600,900);c.save();c.translate(g.shake*sin(time*196),g.shake*.6*cos(time*171));
 if(g.t&&wasm.illuminate(panX,panY)){
  lc.putImageData(lightPixels,0,0);c.drawImage(light,panX,panY,1600,900)
 }
 if(g.move===14){
   c.globalAlpha=g.finishFocus*(.23+.12*min(1,g.freeze/.15));
   rect(0,0,1600,900,'#081329');c.globalAlpha=1
 }
 for(let [x,y,r] of [[g.poseX,g.poseY,99],[g.bx,g.by,145]]){
  let [a,b,k]=foot(x,y);glow(a,b-6,r*k*1.48,r*k*.35,'#140d19ed');glow(a,b-5,r*k,r*k*.16,'#150d1ae5')
 }
 inferno(g,0);cinders(g,false);
 if(g.move===9){knight(g);boss(g)}else if(g.by<=g.y){boss(g);knight(g)}else{knight(g);boss(g)}
 inferno(g,1);cinders(g,true);blades(g);effects(g);if(g.move===14)crimson(g);c.restore();
 if(g.move!==18||g.span-g.timer<1.46)c.drawImage(img.Lilies,-55+sin(time*.8)*7+panX*1.86,84+cos(time)*3+panY*1.4,1710,962);
 c=interfaceLayer;c.clearRect(0,0,1600,900);
 if(g.move===18&&!paused){
   let age=g.span-g.timer,band=49*clamp(age/.5,0,1),show=clamp((age-2.45)/.81,0,1);
   rect(0,0,1600,band,'black');rect(0,900-band,1600,band,'black');
   c.save();c.globalAlpha=show;
   for(let d of [-1,1]){
     line(800+d*122,128,800+d*(122+136*show),128,'#ffd191',1.6);
     c.save();c.translate(800+d*122,128);c.rotate(PI/4);rect(-4,-4,8,8,'#ffd191');c.restore()
   }
   text('II   불타는 왕',800,128,42,'#ffe5bc');c.restore();
   if(g.result)text(activePad?'A    처음부터':touch?'터치해서 처음부터':'R    처음부터',800,875,21,'#efd3ad')
 }else if(g.move===14&&!paused){
   let band=54*(z-1);rect(0,0,1600,band,'black');rect(0,900-band,1600,band,'black')
 }else hud(g);
 c=frontLayer
}
function hud(g){
 let gold='#e6c78b',light='#fff3d8',dark='#0b151bea';
 let shadow=c.createLinearGradient(0,0,0,166);shadow.addColorStop(0,'#040913d9');shadow.addColorStop(1,'#04091300');rect(0,0,1600,166,shadow);
 function gem(x,y,r){
   c.save();c.translate(x,y);c.rotate(PI/4);c.strokeStyle=gold;c.lineWidth=2;c.strokeRect(-r,-r,r*2,r*2);c.restore()
 }
 function bar(x,w,v,lag,color,n){
   rect(x-3,70,w+6,22,gold);rect(x-2,71,w+4,20,dark);rect(x,73,w*lag,16,'#efb872');rect(x,73,w*v,16,color);
   rect(x,73,w*v,4,'#ffffd94a');for(let i=1;i<n;i++)rect(x+i*w/n-1,73,2,16,dark);
   gem(x-10,81,6);gem(x+w+10,81,6)
 }
 bar(68,362,g.hp/g.playerMax,g.red/g.playerMax,'#26a399',5);bar(889,640,g.life/g.bossMax,g.trail/g.bossMax,g.rage?'#e23825':'#ac2836',10);
 text('이셀   /   ISEL',66,43,26,light,'left');text(g.hp+'  /  '+g.playerMax,430,47,21,light,'right');
 rect(66,96,366,11,dark);rect(68,98,g.stamina*3.62,7,g.stamina<28?'#f69154':'#b4db73');
 text(g.rage?'I   격노':'I   봉인',888,46,21,gold,'left');text('몰락한 왕   ·   모르칸',1532,43,27,light,'right');
 text('은방울꽃 회랑',659,42,24);line(538,68,780,68,gold,1);gem(659,68,6);
 rect(887,96,644,13,dark);rect(889,98,640*g.posture/100,9,g.move===6?'#ffefaa':'#f4b643');
 for(let i=1;i<5;i++)rect(889+128*i,98,2,9,dark);
 text('체간',875,103,16,gold,'right');
 if(g.move===6&&!g.result){
  rect(630,166,340,51,dark);text(g.canFinish?(activePad?'그로기    RB  일격':touch?'그로기    공격으로 일격':'그로기    J  일격'):'그로기    가까이 다가가기',800,191,23);
  rect(630,216,340*g.timer/3.15,3,gold);
 }else if(g.perfect>0)text('저스트 회피   ·   강공격',800,190,25,'#abffff');
 if(touch)$('keys').lastElementChild.textContent=g.canFinish?'일격':'공격';
 if(!ready){
  let grad=c.createLinearGradient(0,668,0,900);grad.addColorStop(0,'#07101700');grad.addColorStop(1,'#071017e8');rect(0,668,1600,232,grad);
  rect(632,735,336,63,dark);c.strokeStyle=gold;c.lineWidth=1.7;c.strokeRect(636,739,328,55);
  text(preview?'엔딩 미리보기   ▶':activePad?'START   전투 시작':touch?'터치하여 시작':'전투 시작   ↵',800,767,26);gem(622,766,6);gem(978,766,6);
  text('검격은 타마다 패링',670,705,22);text('붉은 빛은 구르기',930,705,22,'#ffb4a5')
 }
 if(!touch||activePad){
  let x=233;
  for(let [key,action,w,cd,lock] of [[activePad?'L / D-pad':'WASD / ↑↓←→','이동',260],[activePad?'RB / X':'J',g.canFinish?'일격':'공격',150],[activePad?'LB':'K','패링',155,g.guard,.55],[activePad?'A / B':'Space / Shift','구르기',250,g.cooldown,.46],[activePad?'Start':'P','일시정지',168],[activePad?'Back':'R','재시작',149]]){
    rect(x,834,w-7,42,dark);rect(x,874,(w-7)*(cd?1-cd/lock:1),2,cd?'#5edecd':gold);
    text(key,x+15,854,19,gold,'left');text(cd?cd.toFixed(1):action,x+w-21,854,19,light,'right');x+=w
  }
 }
 if(paused||g.result){
  rect(0,0,1600,900,'#07102177');rect(0,330,1600,236,'#0f1822db');
  for(let y of [330,566]){line(270,y,1330,y,gold);gem(800,y,8)}
  text(paused?'일시정지':g.result>0?'회랑의 해방':'쓰러졌습니다',800,411,52);
  text(paused?(activePad?'START  계속하기':'화면을 눌러 계속하기'):'패링 '+g.parries+'회     ·     '+(activePad?'A  다시 도전':touch?'터치로 다시 도전':'R  다시 도전'),800,493,24,gold)
 }
}

const touch=matchMedia('(any-pointer:coarse)').matches,scene=$('scene'),held=new Set();
let wasm,g,fx=[],ready=false,paused=false,muted=false,actions=0,stickX=0,stickY=0,stick=null;
let music,fury,scoreBus,orchestral=false,audio,gain,buffers=[],last=0,carry=0;
const fields='x y bx by face look hp life result parries t dash cooldown grace hurt stun atk duration guard freeze shake flash timer span stride march trail red stamina posture walking chasing strong rage recoil contact swing lastSwing lastLook move chain rx ry progress impact beat blows radius overhead perfect thrown canFinish execs autoGuard zoom camX camY rushTail burnAge burnDir focus rate poseX poseY playerMax bossMax pierceHold finishFocus stageBeat'.split(' ');
function bytes(b64){return Uint8Array.from(atob(b64),v=>v.charCodeAt(0))}
function sound(id,when=0){
 if(!audio||!buffers[id]||muted&&id!==6&&id!==14)return;
 const s=audio.createBufferSource(),v=audio.createGain();s.buffer=buffers[id];
 v.gain.value=id===6?.45:id===14?0:id>=7&&id<=9?.92*1.2:[20,21,38].includes(id)?.87*1.2:id===36?1:id>=15?.87:.63;s.loop=id===6||id===14;
 if(id===14)fury=v.gain;
 s.connect(v);v.connect(s.loop?scoreBus:gain);s.start(when);return s
}
function audioOn(){
 if(audio){audio.resume();if(!music){let at=audio.currentTime+.02;music=sound(6,at);sound(14,at)}}
}
function sync(){
 const ptr=wasm.snapshot(),view=new Float32Array(wasm.memory.buffer,ptr,2048);
 g={};let i=0;for(let f of fields)g[f]=view[i++];
 g.poses=[view.slice(i,i+7),view.slice(i+7,i+14)];i+=14;
 g.extra=[view.slice(i,i+6),view.slice(i+6,i+12)];i+=12;
 g.blades=[];
 for(let left=view[i++];left>0;left--,i+=6)if(view[i])g.blades.push(view.slice(i+1,i+6));
 if(fury&&orchestral!==Boolean(g.rage&&!g.result)){
  orchestral=Boolean(g.rage&&!g.result);
  fury.cancelScheduledValues(audio.currentTime);
  fury.setValueAtTime(fury.value,audio.currentTime);
  fury.linearRampToValueAtTime(orchestral?.40:0,audio.currentTime+.8)
 }
 if(scoreBus){
   const x=clamp((.29-g.focus)/.29,0,1);
   const mix=g.move===14?1-.74*g.finishFocus:1-.83*(1-x*x*(3-2*x));
   scoreBus.gain.setTargetAtTime(mix,audio.currentTime,.012)
 }
 let cues=view[i++];while(cues-->0)sound(view[i++]);
 let count=view[i++];while(count-->0){
   let e={kind:view[i++],x:view[i++],y:view[i++],damage:view[i++],time:view[i++],dir:view[i++]};
   fx.push(e);burst(e)
 }
 g.fire=[];
 let nb=view[i++];while(nb-->0){
   g.fire.push({x:view[i++],y:view[i++],heat:view[i++],col:view[i++],row:view[i++]})
 }
 fx=fx.filter(e=>g.t-e.time<.78);
 if(g.result)scene.classList.remove('play')
}
function clearInput(){
 held.clear();actions=stickX=stickY=0;stick=null;$('pad').firstElementChild.style.transform='';
 document.querySelectorAll('.held').forEach(b=>b.classList.remove('held'))
}
function reset(){
 clearInput();wasm.reset(crypto.getRandomValues(new Uint32Array(1))[0]);resetStage();fx=[];sync();ready=paused=false;carry=0;
 $('pause').textContent='Ⅱ';scene.classList.remove('play','ending');last=performance.now()
}
let preview=new URLSearchParams(location.search).get('ending')==='1';
function start(){
 audioOn();
 if(preview){preview=false;wasm.previewEnding();sync()}
 ready=true;scene.classList.add('play')
}
function pause(){
 if(!ready||g.result)return;
 paused=!paused;clearInput();$('pause').textContent=paused?'▶':'Ⅱ';
 if(audio){if(paused)audio.suspend();else audioOn()}
 scene.classList.toggle('play',!paused);last=performance.now()
}
function toggle(){muted=!muted;if(gain)gain.gain.value=muted?0:.85;$('sound').textContent=muted?'소리 끔':'소리 켬'}
function fullscreen(){
 if(document.fullscreenElement)document.exitFullscreen();
 else document.documentElement.requestFullscreen?.().catch(()=>{})
}
function action(mask){if(paused||g.result)return;if(!ready)start();actions|=mask}
function input(){
 const keys={KeyJ:1,KeyZ:1,KeyK:2,KeyX:2,Space:4,KeyL:4,ShiftLeft:4,ShiftRight:4};
 const move=['KeyA','KeyD','KeyS','KeyW','ArrowRight','ArrowLeft','ArrowDown','ArrowUp'];
 window.addEventListener('keydown',e=>{
  activePad=false;let k=e.code;
  if(e.ctrlKey||e.altKey||e.metaKey||(!move.includes(k)&&!keys[k]&&!['KeyP','KeyR','KeyM','KeyF','F4','Enter','Escape'].includes(k)))return;
  e.preventDefault();if(e.repeat)return;
  if(k==='KeyP'||k==='Escape')pause();
  else if(k==='KeyR')reset();
  else if(k==='F4')showBreakdowns=!showBreakdowns;
  else if(k==='KeyF')fullscreen();
  else if(k==='KeyM')toggle();
  else if(k==='Enter'){if(paused)pause();else if(g.result)reset();else if(!ready)start()}
  else if(!paused&&!g.result){held.add(k);action(keys[k]||0)}
 });
 window.addEventListener('keyup',e=>held.delete(e.code));
 window.addEventListener('blur',()=>{clearInput();if(ready&&!paused&&!g.result)pause()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready&&!paused&&!g.result)pause()});
 scene.oncontextmenu=e=>e.preventDefault();
 $('full').onclick=fullscreen;$('sound').onclick=toggle;$('pause').onclick=pause;$('reset').onclick=reset;
 scene.onpointerdown=e=>{
  if(audio&&audio.state==='suspended'&&!paused)audioOn();
  if(e.target.closest('nav, #pad, #keys'))return;
  if(paused)return pause();
  if(g.result)return reset();
  if(!ready)return start();
  if(e.pointerType!=='touch')action(e.button===2?2:1)
 };
 for(let b of document.querySelectorAll('[data-action]')){
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);b.classList.add('held');action(+b.dataset.action)};
  b.onlostpointercapture=()=>b.classList.remove('held')
 }
 let pad=$('pad');
 pad.onpointerdown=e=>{stick=e.pointerId;pad.setPointerCapture(stick);pad.onpointermove(e)};
 pad.onpointermove=e=>{
   if(e.pointerId!==stick)return;let b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
   let mag=max(Math.hypot(x,y),b.width*.28);stickX=abs(x/mag)>.32?Math.sign(x):0;stickY=abs(y/mag)>.32?Math.sign(y):0;
   pad.firstElementChild.style.transform='translate('+x/mag*65+'%,'+y/mag*65+'%)'
 };
 pad.onlostpointercapture=()=>{stick=null;stickX=stickY=0;pad.firstElementChild.style.transform=''}
}
let activePad=false,padX=0,padY=0,previousButtons=0;
function controller(){
 let pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected);
 padX=padY=0;
 if(!pad){previousButtons=0;activePad=false;return}
 if(document.hidden||!document.hasFocus()){previousButtons=0;return}
 let buttons=0;pad.buttons.forEach((b,i)=>{if(b.pressed||b.value>.55)buttons|=1<<i});
 const held=i=>!!(buttons&(1<<i)),edge=i=>held(i)&&!(previousButtons&(1<<i));
 const axis=i=>abs(pad.axes[i]||0)>.34?Math.sign(pad.axes[i]):0;
 padX=Number(held(15))-Number(held(14))||axis(0);
 padY=Number(held(13))-Number(held(12))||axis(1);
 if(buttons||padX||padY)activePad=true;
 if(edge(8)||(g.result&&edge(0)))reset();
 else if(edge(9)){if(!ready)start();else pause()}
 else if(!paused&&!g.result){
   let mask=(edge(2)||edge(5)?1:0)|(edge(4)||edge(6)?2:0)|(edge(0)||edge(1)?4:0);
   if(mask||padX||padY)action(mask)
 }
 previousButtons=buttons
}
function frame(now){
 controller();
 let dt=clamp((now-last)/1000,0,.067);last=now;
 if(!paused){
  const sceneDt=dt*g.rate;
  time+=sceneDt;
  if(ready){
    carry+=dt;
    const key=(a,b)=>Number(held.has(a)||held.has(b));
    let x=padX||stickX||key('KeyD','ArrowRight')-key('KeyA','ArrowLeft'),y=padY||stickY||key('KeyS','ArrowDown')-key('KeyW','ArrowUp');
    while(carry>=1/120){wasm.step(x,y,actions);actions=0;carry-=1/120}
    sync()
  }
  scene.classList.toggle('ending',g.move===18);
  scenery(sceneDt,g)
 }
 painting(g);requestAnimationFrame(frame)
}
async function boot(){
 const mod=await WebAssembly.instantiate(bytes(binary));wasm=mod.instance.exports;
 if(wasm.trials()<=0)throw Error('전투 판정 테스트 실패');
 await Promise.all(Object.entries(pictures).map(async([name,src])=>{
  let pic=img[name]=new Image();pic.src='data:image/png;base64,'+src;await pic.decode();
  if(name==='Resolve'){
    const sheet=document.createElement('canvas');sheet.width=pic.width;sheet.height=pic.height;
    const ctx=sheet.getContext('2d');ctx.drawImage(pic,0,0);
    const pixels=ctx.getImageData(0,0,sheet.width,sheet.height);
    for(let j=3;j<pixels.data.length;j+=4)pixels.data[j]=(pixels.data[j]-137)*3;
    ctx.putImageData(pixels,0,0);img[name]=sheet
  }
 }));
 try{
   audio=new AudioContext({latencyHint:'interactive'});gain=audio.createGain();gain.gain.value=.85;
   scoreBus=audio.createGain();scoreBus.connect(gain);
   let limit=audio.createDynamicsCompressor();limit.threshold.value=-5;limit.ratio.value=6;gain.connect(limit);limit.connect(audio.destination);
   buffers=await Promise.all(audioData.map(b=>audio.decodeAudioData(bytes(b).buffer)))
 }catch(err){console.warn(err);$('sound').textContent='음소거';audio=null}
 prepareLight();spray=petalRenderer();fabric=makeFabric();reset();input();$('loading').remove();requestAnimationFrame(frame)
}
boot().catch(err=>{$('loading').textContent='실행 오류 · '+err.message;console.error(err)});

