'use strict';
const zones={
 start:['启动区 · 800 × 800 mm','发令前整机投影不能出线。完全驶离得启动分；完成回收后，只要接触本区并停车就满足返回标准。',4],
 road:['公共运行区','黄色通道双方均可进入。演示只显示一台机器人。正式比赛要主动避让，不能穿过对方专属区域。',3],
 bar:['障碍区 · 三条凸障','凸条高 12 mm，中心间距 240 mm。往返时通过本队障碍区，不可绕进对方场地。',5],
 plant:['种植区 · 每队五根','每根长 1,200 mm。只能夹取本队藤蔓，不得越过分界围栏干扰对方。根部魔术贴分离拉力 70～110 N。',6],
 bin:['放置区 · 只放藤蔓','垫台高 300 ± 10 mm。底盘留在通道上，卷取后的整根藤蔓须落在本队箱内、不压边且完全脱离机器人。',6],
 bot:['自主清园机器人','每队一机，全自动运行。赛前最大 800 mm 立方包络，赛中最大 1,200 mm 立方包络，整机不超过 45 kg。图中为教学构型。',7],
 other:['另一队的区域','仅展示场地原貌。不得进入另一队专属区、夹取对方藤蔓或越过分界围栏干扰作业。',3]
};
function createField(canvas,inspect){
 const T=THREE,V=T.Vector3,pi=Math.PI,scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,4000);
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 const world=new T.Group();scene.add(world);
 const sun=new T.DirectionalLight(0xfff5e6,2.1);sun.position.set(-300,800,340);
 scene.add(sun,new T.HemisphereLight(0xfffef7,0xcad4e0,1.8));
 const cube=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(.5,.5,1,14),leafGeo=new T.SphereGeometry(.5,8,5);
 const paints=new Map(),targets=[];
 const red=0xe35b46,blue=0x3989be,dark=0x263f40,metal=0xa0b6b1,warm=0xffc94c,white=0xfffdf0;
 function obj(parent,geo,color,x,y,z,w,h,d,area){
  if(!paints.has(color))paints.set(color,new T.MeshLambertMaterial({color}));
  const m=new T.Mesh(geo,paints.get(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);
  if(area){m.userData.id=area;targets.push(m)}
  return m;
 }
 const box=(parent,x,y,z,w,h,d,color,area)=>obj(parent,cube,color,x,y,z,w,h,d,area),cyl=(parent,x,y,z,r,h,color,area)=>obj(parent,cylinder,color,x,y,z,r*2,h,r*2,area);
 const block=(...args)=>box(world,...args);
 function rod(m,a,b){m.position.lerpVectors(a,b,.5);m.scale.y=Math.max(.01,a.distanceTo(b));m.quaternion.setFromUnitVectors(up,dir.subVectors(b,a).normalize())}
 const up=new V(0,1,0),dir=new V();
 function shadow(parent,x,y,z,w,d,alpha){
  const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({color:0x122819,transparent:true,opacity:alpha,depthWrite:false,side:T.DoubleSide}));
  m.rotation.x=-pi/2;m.position.set(x,y,z);parent.add(m)
 }
 shadow(world,355,-12,207,718,416,.15);
 block(350,-6,200,708,11,408,0x865636);
 block(350,-.5,200,700,1,400,0xf8d771,'road');
 for(const z of [-2,402])block(350,4,z,708,8,4,0x885938);
 for(const x of [-2,702])block(x,4,200,4,8,400,0x885938);
 const sides=[],rows=[];
 for(let k=0;k<2;k++){
  const z=n=>k?400-n:n,area=id=>k?'other':id;
  const tint=k?blue:red;
  const start=block(660,.2,z(360),80,.4,80,tint,area('start'));
  const bed=block(378.5,.25,z(247.5),435,.5,75,tint,area('plant'));
  const base=block(35,15,z(365),70,30,70,tint,area('bin'));
  for(const x of [622,698])block(x,.6,z(360),.9,.2,76,white);
  for(const a of [322,398])block(660,.6,z(a),76,.2,.9,white);
  shadow(world,40,.6,z(361),76,72,.16);
  block(35,31,z(365),42,2,57,0x173943,area('bin'));
  for(const x of [15,55])block(x,45,z(365),2,30,57,0x214e61,area('bin'));
  for(const a of [337.5,392.5])block(35,45,z(a),42,30,2,0x28627b,area('bin'));
  for(const x of [552,576,600]){
   block(x,.28,z(344.5),5.3,.55,111,0x706453,area('bar'));
   cyl(world,x,.25,z(344.5),1.2,111,0xb58f67,area('bar')).rotation.x=pi/2;
  }
  block(378.5,4,z(287),435,8,4,0x825231,area('plant'));
  for(const x of [204,559]){
   cyl(world,x,40,z(262),3,80,metal,area('plant'));
   block(x,81,z(262),10,8,10,white,area('plant'));
  }
  cyl(world,381.5,80,z(262),3,365,0xd1e3df,area('plant')).rotation.z=pi/2;
  sides.push([start,bed,base]);
  rows.push(X.map(x=>vine(x,z(262),k)));
 }
 block(378.5,4,200,435,8,20,0x794a2c,'plant');
 for(const x of [163,594])block(x,4,200,4,8,170,0x815332,'plant');
 function vine(x,z,k){
  const sign=k?-1:1;
  cyl(world,x,.9,z,6,.6,0x2b5931,k?'other':'plant');
  const root=new T.Group();world.add(root);
  const stems=[],leaves=[],base=[],pts=[];
  for(let n=0;n<=24;n++){
   const y=n<=16?1+n*5:n===17?84:84-(n-17)*4.6;
   base.push(new V(x+Math.sin(n*.9)*.85,y,z+(n<16?3.7:n===16?3:n===17?0:-4)*sign));
   pts.push(new V());
   if(!n)continue;
   stems.push(cyl(root,0,0,0,.78,1,0x32662e,k?'other':'plant'));
   if(n%3!==0){
    const leaf=obj(root,leafGeo,n%2?0x57a539:0x86bc40,0,0,0,16,4.7,7.4,k?'other':'plant');
    leaf.rotation.z=(n%2?1:-1)*.46;leaf.rotation.x=.6;
    leaves.push({n,leaf});
   }
  }
  function shape(lift,coil,center){
   const grip=center;
   // Feed the two free lengths onto the reel from the jaw, one segment at a time.
   function loop(n){
    const a=(n-17)*Math.PI/6+coil*4*Math.PI,r=7.8+n*.107;
    return new V(center.x+Math.sin(a)*r,center.y+(n-12)*.17,center.z+Math.cos(a)*r);
   }
   for(let n=0;n<=24;n++){

    const p=pts[n].copy(base[n]);
    if(lift>0){
     const trail=new V(grip.x,Math.max(3,grip.y-Math.abs(n-17)*4.7),grip.z+(n-17)*.44);
     p.lerp(trail,Math.min(1,lift*1.8));
    }
    if(coil>0){
     const edge=17+Math.sign(n-17)*Math.min(Math.abs(n-17),coil*17);
     const q=loop(edge);q.y-=Math.abs(n-edge)*4.7;
     p.lerp(q,Math.min(1,coil*9));
    }
    if(n)rod(stems[n-1],pts[n-1],p);
   }
   for(const {n,leaf} of leaves){
    leaf.position.copy(pts[n]);leaf.position.x+=(n%2?1:-1)*7*(1-coil);
    leaf.scale.set(16-10*coil,4.7-2.8*coil,7.4-4*coil);
   }
  }
  shape(0,0,new V());
  return {shape,base,root};
 }
 const bot=new T.Group();world.add(bot);
 shadow(bot,2,1,3,55,50,.21);
 const part=(...args)=>box(bot,...args,'bot');
 part(0,12,0,51,12,41,dark);
 const shell=part(0,22,0,52,10,44,red);
 part(0,28,0,48,3,40,white);

 for(const x of [-17,17])for(const z of [-23,23]){
  const wheel=cyl(bot,x,9,z,9,7,0x202f32,'bot');wheel.rotation.x=pi/2;
  cyl(bot,x,9,z*1.17,5,1.8,metal,'bot').rotation.x=pi/2;
 }
 part(0,37,4,37,16,29,dark);part(0,46,4,39,2,31,metal);
 for(const x of [-17,17])part(x,53,-15,3,52,3,dark);
 part(0,77,-15,38,6,6,warm);
 part(0,74,-19,13,5,4,dark);
 for(const x of [-4,4])part(x,74,-22,2.5,2.5,2,0x4ad5dd);
 cyl(bot,19,33,15,3,6,red,'bot');
 const arm=cyl(world,0,0,0,2.8,1,warm,'bot'),fore=cyl(world,0,0,0,2,1,metal,'bot');
 const wrist=cyl(world,0,0,0,1.55,1,dark,'bot');
 const head=block(0,0,0,13,5,7,dark,'bot');
 const fingers=[-1,1].map(()=>block(0,0,0,2.5,9,4,warm,'bot'));
 const spool=cyl(bot,0,60,4,10,4,warm,'bot');
 const routes=new T.Group();world.add(routes);
 const mat=new T.LineDashedMaterial({color:0x165c46,dashSize:8,gapSize:4});
 let route;
 function path(jobs){
  if(route){routes.remove(route);route.geometry.dispose()}
  const pts=jobs.map(j=>new V(j.to[0],2,j.to[1]));
  pts.unshift(new V(660,2,360));
  route=new T.Line(new T.BufferGeometry().setFromPoints(pts),mat);route.computeLineDistances();routes.add(route);
 }
 const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
 function pose(s){
  const [x,z]=s.pos,u=s.u;
  const bump=Math.max(0,...[552,576,600].flatMap(v=>[-17,17].map(dx=>1.2-Math.abs(x+dx-v)*.18)));
  bot.position.set(x,bump,z);
  const idle=new V(x,64+bump,z-18),storage=i=>new V(x,49+bump+i*4,z+4);
  const grip=idle.clone();
  let gap=4;
  for(let i=0;i<5;i++){
   const v=rows[0][i],rack=storage(i-s.batchStart),bin=new V(35,35+4*i,365);
   let lift=0,coil=0,p=rack;
   if(i<s.done){lift=coil=1;p=bin}
   else if(i===s.done&&s.kind==='drop'){
    lift=coil=1;
    const high=new V(35,83,365);
    p=storage(s.rolled-s.done-1).lerp(new V(x,83,z),smooth((u-.12)/.18)).lerp(high,smooth((u-.3)/.26)).lerp(bin,smooth((u-.56)/.24));
    grip.lerp(p,smooth(u/.12)).lerp(high,smooth((u-.80)/.1)).lerp(idle,smooth((u-.9)/.1));
    gap=3+5*smooth((u-.78)/.05);
   }else if(i<s.rolled){
    lift=coil=1;if(s.kind==='drop')p=storage(s.rolled-i-1);
   }else if(i===s.rolled&&s.kind==='roll'){
    lift=1;coil=smooth(u/.82);
    p=new V(x,92,292).lerp(rack,smooth(u/.82));
    grip.lerp(p,1-smooth((u-.82)/.18));gap=2+3*coil;
    spool.rotation.y=u*4*pi;
   }else if(i===s.taken&&s.kind==='pick'){
    lift=smooth((u-.4)/.6);
    p=new V(x,85,267).lerp(new V(x,103,270),smooth((u-.4)/.26)).lerp(new V(x,92,292),smooth((u-.66)/.34));
    grip.lerp(new V(x,96,267),smooth(u/.29)).lerp(p,smooth((u-.29)/.11));
    gap=7-5*smooth((u-.32)/.08);
   }
   const key=[lift,coil,...(lift||coil?p.toArray():[])].join();
   if(v.last!==key){v.shape(lift,coil,p);v.last=key}
  }
  const elbow=new V(x,Math.max(78,grip.y+7),z-15);
  rod(arm,new V(x,65,z-15),elbow);head.position.copy(grip).add(new V(0,7,0));
  const tip=head.position.clone();tip.y=Math.max(tip.y,elbow.y);
  rod(fore,elbow,tip);rod(wrist,tip,head.position);
  fingers.forEach((m,k)=>m.position.copy(grip).add(new V(k?gap:-gap,1,0)));
 }
 const labels=[['bin','放置区',35,80,365],['plant','种植区',380,110,262],['bar','障碍区',575,7,391],['start','启动区',660,105,360]].map(([id,name,x,y,z])=>{
  const b=document.createElement('button');b.textContent=name;b.onclick=()=>inspect(id);$('labels').append(b);
  return {b,p:new V(x,y,z)};
 });
 let yaw=-.28,pitch=.77,zoom=1,mode='orbit',blueSide=null,unit=1,W=0,H=0,req=0;
 const center=new V(350,23,200),offset=new V(),ray=new T.Raycaster();
 function render(){
  req=0;
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  if(W!==w||H!==h){
   W=w;H=h;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6,Math.sqrt(2100000/(w*h))));renderer.setSize(w,h,false);
  }
  const dx=Math.sin(yaw),dz=Math.cos(yaw),c=Math.cos(pitch),s=Math.sin(pitch);
  const centerAt=mode==='follow'?new V(bot.position.x,42,blueSide?400-bot.position.z:bot.position.z):center.clone();
  centerAt.add(offset);
  const span=Math.abs(dz)*716+Math.abs(dx)*416;
  const height=(Math.abs(dx)*716+Math.abs(dz)*416)*s+105*c;
  unit=(mode==='follow'?Math.max(340/w,280/h):Math.max(span/(w*.93),height/(h-94)))/zoom;
  cam.position.copy(centerAt).addScaledVector(new V(dx*c,s,dz*c),1800);cam.lookAt(centerAt);
  cam.right=w*unit/2;cam.left=-cam.right;cam.top=h*unit/2;cam.bottom=-cam.top;cam.updateProjectionMatrix();cam.updateMatrixWorld();
  renderer.render(scene,cam);
  for(const {p,b} of labels){
   const v=world.localToWorld(p.clone()).project(cam),x=(1+v.x)*w/2,y=(1-v.y)*h/2;
   b.hidden=mode==='follow'||x<25||x>w-25||y<61||y>h-55||w<500&&p.x===575;
   b.style.left=x+'px';b.style.top=y+'px';
  }
 }
 function schedule(){if(!req)req=requestAnimationFrame(render)}
 function setView(which){
  $('hint').textContent=which==='top'?'拖动平移 · 滚轮缩放 · 点击看规则':'拖动旋转 · 右键平移 · 滚轮缩放 · 点击看规则';
  mode=which;yaw=(mode==='top'?0:-.28)+(blueSide?pi:0);pitch=mode==='top'?pi/2-.0001:.77;zoom=1;offset.set(0,0,0);
  for(const el of $('views').children)el.classList.toggle('sel',el.dataset.view===which);
  schedule()
 }
 for(const b of $('views').children)b.onclick=()=>setView(b.dataset.view);
 function scale(f){zoom=Math.min(5,Math.max(.65,zoom*f));schedule()}
 $('plus').onclick=()=>scale(1.23);$('minus').onclick=()=>scale(1/1.23);
 $('home').onclick=()=>setView('orbit');
 canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0017))};
 canvas.oncontextmenu=e=>e.preventDefault();
 const pointers=new Map();let origin,hover;
 const gap=()=>{const [a,b]=pointers.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
 function hit(e){
  const r=canvas.getBoundingClientRect();
  ray.setFromCamera({x:(e.clientX-r.left)*2/r.width-1,y:1-(e.clientY-r.top)*2/r.height},cam);
  return ray.intersectObjects(targets,false)[0]?.object.userData.id;
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e);origin=pointers.size===1&&e.button===0?e:null};
 canvas.onpointermove=e=>{
  const before=pointers.get(e.pointerId);
  if(!before){
   if(!hover)hover=requestAnimationFrame(()=>{canvas.style.cursor=hit(e)?'pointer':'';hover=0});
   return;
  }
  const dist=pointers.size===2?gap():0;pointers.set(e.pointerId,e);
  const dx=e.clientX-before.clientX,dy=e.clientY-before.clientY;
  if(origin&&Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>4)origin=null;
  if(dist)scale(gap()/dist);
  else if(e.buttons===2||e.shiftKey||mode==='top'){
   const d=-unit*dy/Math.sin(pitch);
   offset.x+=-dx*unit*Math.cos(yaw)+d*Math.sin(yaw);offset.z+=dx*unit*Math.sin(yaw)+d*Math.cos(yaw);
  }else{yaw-=dx*.008;pitch=Math.max(.17,Math.min(pi/2-.01,pitch+dy*.008))}
  schedule();
 };
 canvas.onpointerup=e=>{pointers.delete(e.pointerId);if(origin){const id=hit(e);if(id)inspect(id)}origin=null};
 canvas.onpointercancel=e=>{pointers.delete(e.pointerId);origin=null};
 new ResizeObserver(schedule).observe(canvas);
 function draw(state,blue){
  if(blueSide!==blue){
   blueSide=blue;
   world.position.z=blue?400:0;world.scale.z=blue?-1:1;
   sides.forEach((list,k)=>list.forEach(m=>m.material=paints.get(k===+blue?red:0x3989be)));
   shell.material=sides[0][0].material;
   setView(mode);
  }
  pose(state);schedule();
 }
 return {draw,path,home:() =>setView('orbit'),routes:on=>{routes.visible=on;schedule()}};
}
