"use strict";
const isSkills=false;
const $=id=>document.getElementById(id);
const seats=['red-tr','red-br','blue-tr','blue-br'];
const seatName=id=>(id.startsWith('red')?'红队 ':'蓝队 ')+id.slice(-2).toUpperCase();
const types={human:'手动 · 玩家',bot:'自动 · 本地策略',model:'自动 · 模型 API',api:'自动 · 外部程序'};
const labels={kit:'两箱一顶',box:'一个大箱',boxes:'三个大箱',mix:'一箱两顶',cap:'一个塔顶',caps:'三个塔顶',
  stone:'取石补天',return:'送回传递区',retry:'申请重试',move:'行驶中',idle:'待命',deliver:'交接中',enter:'进入 L1',take:'接收中',build:'建塔中',flip:'翻顶中',placeStone:'放石',reset:'重试中'};
let session=JSON.parse(sessionStorage.getItem('rc-room')||'null');
let room,info,draw,lastRoster,lastEvent,polling=false,warningTimer,clickTimer,focusSide='red';
function save(){sessionStorage.setItem('rc-room',JSON.stringify(session));}
function message(text){
  $('message').textContent=text;
  $('message').hidden=false;
  clearTimeout(warningTimer);
  warningTimer=setTimeout(()=>$('message').hidden=true,4400);
}
function dialog(title){
  $('content').replaceChildren();
  const heading=document.createElement('h2');
  heading.textContent=title;
  $('content').append(heading);
  if(!$('info').open)$('info').showModal();
}
function paragraph(text){
  const p=document.createElement('p');p.textContent=text;$('content').append(p);
}
function button(label,action){
  const el=document.createElement('button');
  el.textContent=label;
  el.onclick=action;
  return el;
}
async function request(path,data,key){
  const headers={};
  if(key)headers.Authorization='Bearer '+key;
  if(data)headers['Content-Type']='application/json';
  const res=await fetch(path,{method:data?'POST':'GET',headers,body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(5000)});
  const result=await res.json();
  if(!res.ok)throw Error(result.error||'请求未成功');
  return result;
}
const endpoint=op=>'/v1/rooms/'+session.id+'/'+op;
function configChanged(){
  let training=false;
  for(const id of seats){
    const type=$(id).value;
    $(id+'-model').hidden=type!=='model';
    if(id.endsWith('br')){
      $(id+'-style').hidden=!['bot','model'].includes(type);
      if(type==='human') training=true;
    }
  }
  $('rules').classList.toggle('warn',training);
  $('rules').textContent=training?'训练模式 · 手动 BR 可直接选塔操作。竞技赛 §11.3 要求 BR 全自动，其他规则仍执行。':'竞技模式 · BR 独立运行。每位玩家只能操作自己的 TR。';
}
function preset(name){
  for(const id of seats){
    $(id).value=name==='four'||name==='two'&&id.endsWith('tr')||name==='one'&&id==='red-tr'?'human':'bot';
  }
  for(const el of $('presets').children) el.classList.toggle('active',el.dataset.preset===name);
  configChanged();
}
function initSetup(){
  for(const id of seats){
    const el=document.createElement('section');
    el.className='config';
    el.innerHTML=`<div class="seat-head"><strong class="${id.split('-')[0]}">${seatName(id)}</strong>
      <select aria-label="${seatName(id)}控制方式" id="${id}"></select></div>
      <div class="extra" id="${id}-model" hidden>
        <select aria-label="服务商" id="${id}-provider"><option value="openai">OpenAI</option><option value="deepseek">DeepSeek</option></select>
        <input id="${id}-name" placeholder="模型名称" aria-label="模型名称" autocomplete="off">
        <input id="${id}-key" type="password" placeholder="本席位 API Key" autocomplete="off" aria-label="模型密钥">
      </div>
      ${id.endsWith('br')?'<div id="'+id+'-style" class="extra"><select aria-label="BR 赛前策略"><option value="balanced">均衡 · 优先 L2</option><option value="near">近塔优先</option><option value="flip">积极翻顶</option></select></div>':''}`;
    $('configs').append(el);
    for(const [value,label] of Object.entries(types)) $(id).add(new Option(label,value));
    $(id).onchange=()=>{
      for(const el of $('presets').children) el.classList.remove('active');
      configChanged();
    };
  }
  for(const el of $('presets').children) el.onclick=()=>preset(el.dataset.preset);
  preset('one');
}
async function create(){
  const config={};
  for(const id of seats){
    const type=$(id).value;
    config[id]={type,style:$(id+'-style')?.querySelector('select').value};
    if(type==='model') Object.assign(config[id],{provider:$(id+'-provider').value,model:$(id+'-name').value,key:$(id+'-key').value});
  }
  $('create').disabled=true;
  try{
    session=await request('/v1/rooms',{seats:config});
    for(const id of seats)$(id+'-key').value='';
    save();await refresh();
  }catch(e){message(e.message);}finally{$('create').disabled=false;}
}
async function takeSeat(id){
  try{
    if(session.key) {await request(endpoint('leave'),{},session.key);delete session.key;delete session.seat;save();}
    if(id){
      const result=await request(endpoint('join'),{seat:id});
      session.key=result.key;session.seat=id;save();
    }
    lastRoster=null;await refresh();
  }catch(e){message(e.message);}
}
function lobby(){
  $('title').textContent='赛前设置';
  $('setup').hidden=!info.host;
  $('guest').hidden=info.host;
  $('join').hidden=false;
  $('waiting').hidden=true;
  for(const id of ['score','status','event','actions'])$(id).hidden=true;
  document.body.classList.remove('playing');
}
async function leave(){
  try{
    if(session.host)await request(endpoint('close'),{},session.host);
    else if(session.key&&room.game.phase==='lobby')await request(endpoint('leave'),{},session.key);
  }catch(e){message(e.message);}
  resetRoom();
}
function resetRoom(){
  session=null;room=null;lastRoster=null;lastEvent=null;save();
  $('info').close();$('tokens').replaceChildren();lobby();
  history.replaceState(null,'','/');
  renderPreview();
}
function roster(){
  const key=JSON.stringify([session.id,room.players,session.seat]);
  if(lastRoster===key)return;
  lastRoster=key;
  $('title').textContent='准备大厅';
  $('join').hidden=true;$('setup').hidden=true;$('waiting').hidden=false;
  $('room-code').textContent=session.id;
  $('addresses').replaceChildren();
  if(session.host){
    $('addresses').textContent='同一局域网的队友打开主机所在网段的地址';
    for(const url of info.urls){
      const a=document.createElement('a');
      a.href=url+'/?room='+session.id;a.textContent=a.href;
      a.target='_blank';a.rel='noopener';
      $('addresses').append(a);
    }
  }
  $('mode').classList.toggle('warn',room.training);
  $('mode').textContent=room.training?'训练模式 · 手动 BR 已启用，正式赛要求全自动 BR。':'竞技模式 · BR 全自动';
  $('players').replaceChildren();
  for(const id of seats){
    const p=room.players[id];
    const el=document.createElement('div');
    el.className='seat-row';
    const name=document.createElement('strong');name.className=id.split('-')[0];name.textContent=seatName(id);
    el.append(name);
    if(p.type==='human'&&(!p.occupied||session.seat===id)){
      el.append(button(session.seat===id?'已选 · 取消':'选这个席位',()=>takeSeat(session.seat===id?null:id)));
    }else el.append(p.type==='human'?'玩家已就位':types[p.type]);
    $('players').append(el);
  }
  $('tokens').replaceChildren();
  for(const [seat,key] of Object.entries(session.keys||{})){
    const field=document.createElement('input');field.type='password';field.readOnly=true;field.value=key;
    field.onclick=()=>{field.type='text';field.select();};
    field.onblur=()=>field.type='password';
    $('tokens').append(seatName(seat)+' 外部程序令牌 · 点击选中',field);
  }
  $('start').hidden=!session.host;
  $('start').disabled=!Object.values(room.players).every(p=>p.ready);
  $('start').textContent=$('start').disabled?'等待手动席位加入':'发令开赛';
  $('exit').textContent=session.host?'关闭房间并重新设置':'离开房间';
}
function renderPreview(){
  const robots=seats.map(id=>{
    const [team,role]=id.split('-');
    const [x,y]=role==='tr'?TR_START:BR_START;
    return {team,role,pos:[team==='red'?x:110-x,y],load:[]};
  });
  paint({robots,tiles:[],objects:[],scores:{red:{stock:12},blue:{stock:12}}});
}
const liveStage={duel:true};
const samples=[];
let epoch,animation,previousFrame,stationaryKey,lastMotion;
function display(state){
  draw({state,stage:liveStage,team:focusSide,isSkills:false});
}
function paint(game){
  const now=performance.now(),last=samples.at(-1);
  // An idle field needs no GPU work. Camera and pointer events redraw separately.
  const key=JSON.stringify([game.phase,focusSide,game.robots,game.objects,game.tiles,room?.self?.actions,room?.self?.canMove]);
  if(key===stationaryKey&&(game.phase!=="running"||game.time-lastMotion>.18))return;
  if(key!==stationaryKey)lastMotion=game.time;
  stationaryKey=key;
  if(game.phase!=='running'||!last||game.time<last.time||game.time-last.time>.35){
    samples.length=0;
    cancelAnimationFrame(animation);
    animation=0;
    display(game);
    if(game.phase!=='running')return;
    epoch=now-game.time*1000;
  }
  // Keep a short playout buffer independent of network delivery cadence.
  epoch=Math.min(epoch,now-game.time*1000);
  if(samples.at(-1)?.time===game.time)samples.pop();
  samples.push(game);
  if(samples.length>10)samples.shift();
  if(!animation)animation=requestAnimationFrame(animate);
}
function animate(now){
  const time=(now-epoch-95)/1000;
  while(samples.length>1&&samples[1].time<=time)samples.shift();
  const [a,b]=samples;
  animation=time<samples.at(-1).time?requestAnimationFrame(animate):0;
  if(!b||time<=a.time){
    if(previousFrame!==a)display(a);
    previousFrame=a;
    return;
  }
  const t=(time-a.time)/(b.time-a.time);
  const robots=a.robots.map((bot,i)=>{
    const next=b.robots[i].pos;
    if(Math.hypot(next[0]-bot.pos[0],next[1]-bot.pos[1])>2)return bot;
    return {...bot,pos:bot.pos.map((v,k)=>v+(next[k]-v)*t)};
  });
  const objects=a.objects.map((item,i)=>{
    const j=item.carrier;
    if(j!=null)return {...item,at:[item.at[0].map((v,k)=>v+robots[j].pos[k]-a.robots[j].pos[k]),item.at[1]]};
    if(item.settled&&item.piece.kind==='cap'){
      const next=b.objects[i];
      if(next?.settled&&next.piece.kind==='cap'&&next.at[0].every((v,k)=>v===item.at[0][k])){
        const end=next.piece.owner===item.piece.owner?next.rotation:1;
        return {...item,rotation:item.rotation+(end-item.rotation)*t};
      }
    }
    return item;
  });
  display({...a,robots,objects});
}
function setText(id,value){
  const el=$(id);
  if(el.textContent!==String(value))el.textContent=value;
}
function update(){
  const {game:g,self}=room;
  focusSide=self?.side||focusSide;
  paint(g);
  if(g.phase==='lobby'){roster();return;}
  document.body.classList.add('playing');
  for(const id of ['score','status','event'])$(id).hidden=false;
  setText('phase',g.phase==='finished'?'终场':room.training?'训练赛':'竞技赛');
  setText('clock',String(Math.floor(g.remaining/60)).padStart(2,'0')+':'+String(g.remaining%60).padStart(2,'0'));
  for(const side of ['red','blue']){
    setText(side+'Score',g.scores[side].total);
    setText(side+'Stone',g.stone===side?'已补天':g.qualification[side]?'已获资格':'未获资格');
  }
  setText('seat-label',self?seatName(session.seat):'观赛');
  if($('seat-label').className!==(self?.side||''))$('seat-label').className=self?.side||'';
  $('retry').hidden=!self||g.phase!=='running';
  setText('task',self?.flips.length?'翻顶 · '+self.flips.join(' → '):self?(labels[self.task]||self.task)+' · 载荷 '+self.load.length+'/'+(self.role==='tr'?3:2)+' · 传递区 '+(self.transfer?.length??'—')+'/4':'房间 '+session.id);
  if(g.events[0]?.id!==lastEvent){
    lastEvent=g.events[0]?.id;
    setText('event',g.events[0]?.text||'');
    if(self?.notice)message(self.notice);
  }
  if(g.phase==='finished'&&!session.result){
    session.result=true;save();details();
  }
}
async function refresh(){
  if(!session||polling)return;
  polling=true;
  const current=session;
  try{
    const result=await request(endpoint('state'),undefined,session.key);
    if(current!==session)return;
    if(result.self && result.self.sequence<room?.self?.sequence)return;
    room=result;update();
  }catch(e){
    if(current!==session)return;
    if(e.message.includes('房间不存在'))resetRoom();
    message(e.message);
  }finally{polling=false;}
}
let sending=Promise.resolve();
function issue(action){
  $('actions').hidden=true;
  if(!room?.self)return message('观赛席不能发出指令');
  const current=session;
  sending=sending.then(async()=>{
    if(session!==current)return;
    const result=await request(endpoint('action'),{action,sequence:room.self.sequence},current.key);
    if(session!==current)return;
    room.self.sequence=Math.max(result.sequence,room.self.sequence);
    void refresh();
  }).catch(e=>message(e.message));
  return sending;
}
let navigation;
function towerAt(point){
  return room?.game.towers.find(t=>Math.hypot(point[0]-t.point[0],point[1]-t.point[1])<3.7);
}
function hoverArea(area,point){
  if(room?.game.phase!=='running'||!room.self)return;
  const {self,game}=room,has=id=>self.actions.includes(id);
  const tower=towerAt(point);
  if(tower){
    const [x,z]=tower.point,h=tower.level===2?9:6;
    if(has('flip:'+tower.id))return [x,z,3,3,h+6.7,h+9.5];
    if(has('build:'+tower.id))return [x,z,5,5,h,h+tower.layers.length*3.5];
    return;
  }
  const red=self.side==='red',own=red?point[0]<55:point[0]>55;
  if(area==='storage')return own&&['kit','boxes','mix','box'].some(has)&&[red?10:100,5,20,10,0,7];
  if(area==='caps')return ['cap','caps','kit','mix'].some(has)&&[55,97.5,12,12,0,2];
  if(area==='stone')return has('stone')&&[55,15,10,10,0,7];
  if(area==='center')return has('placeStone')&&[55,55,3,3,9,17];
  if(area==='exchange'&&self.role==='tr'&&self.load.length)return has('return')&&own&&[red?20:90,68,10,10,6,6];
  if(self.canMove&&navigation.canStand(game,self,point)&&!game.robots.some(r=>
    (r.team!==self.side||r.role!==self.role)&&navigation.overlaps(point,r.pos)))return [...point,6.4,6.4];
}
function mapMenu(event,title,commands){
  const box=$('actions');box.replaceChildren();
  const label=document.createElement('strong');label.textContent=title;box.append(label);
  for(const command of commands)box.append(button(labels[command],()=>issue(command)));
  box.hidden=false;
  box.style.left=Math.max(5,Math.min(innerWidth-box.offsetWidth-8,event.clientX+8))+'px';
  box.style.top=Math.max(5,Math.min(innerHeight-box.offsetHeight-8,event.clientY+8))+'px';
}
function mapClick(area,point,event){
  if(room?.game.phase!=='running')return;
  const {self,game}=room;
  if(!self)return message('当前是观赛席。通过赛况按钮切换跟随队伍。');
  const own=self.side==='red'?point[0]<55:point[0]>55;
  const tower=towerAt(point);
  if(tower){
    if(self.role==='tr')return message('§3.2 TR 禁止进入 L1 和 L2，建塔和翻顶由 BR 执行。');
    if(tower.private&&tower.private!==self.side)return message('§6.2 对方专属塔位禁止进入和翻转');
    if(tower.layers.length===3){
      if(tower.layers[2]===self.side)return message('该塔顶已经是本队颜色');
      return issue('flip:'+tower.id);
    }
    return issue('build:'+tower.id);
  }
  if(area==='storage'){
    if(!own||self.role!=='tr')return message('§3.4 只有本队 TR 可以从这里取箱');
    return mapMenu(event,'选择这一趟的载荷',['kit','boxes','mix','box']);
  }
  if(area==='caps'){
    if(self.role!=='tr')return message('§3.4 塔顶须由 TR 运到传递区');
    return mapMenu(event,'南侧塔顶区',['cap','caps','kit','mix']);
  }
  if(area==='stone')return self.role==='tr'?issue('stone'):message('BR 只能在传递区接收五色石');
  if(area==='center')return self.role==='br'?issue('placeStone'):message('§3.2 TR 不得上 L2');
  if(area==='exchange'&&self.role==='tr'&&self.load.length)return own?issue('return'):message('请选择本队传递区');
  issue('move:'+point.map(n=>n.toFixed(2)).join(','));
}
function details(){
  const g=room.game;
  dialog(g.phase==='finished'?(g.winner?sideName(g.winner)+'获胜':'待裁定'):'赛况 · '+room.id);
  if(g.reason)paragraph(g.reason);
  for(const team of ['red','blue']){
    const s=g.scores[team];
    paragraph(sideName(team)+' '+s.total+' 分 · 搬运 '+s.transport+' / 塔身 '+s.build+' / 塔顶 '+s.top+' / 放石 '+s.stone);
  }
  if(!room.self)for(const team of ['red','blue'])$('content').append(button('跟随'+sideName(team),()=>{focusSide=team;paint(g);$('info').close();}));
  for(const [seat,p] of Object.entries(room.players))if(p.feedback)paragraph(seatName(seat)+' '+p.feedback);
  for(const event of g.events.slice(0,9))paragraph(event.time+' 秒　'+event.text);
  $('content').append(button(session.host?'关闭房间并返回':'返回大厅',()=>{
    if(!session.host||g.phase==='finished'||confirm('关闭后全体玩家都会退出本场，确定关闭？'))leave();
  }));
}
$('help').onclick=()=>{
  dialog('直接在场地上操作');
  paragraph('单击地面移动。左键拖动平移，右键拖动旋转，滚轮缩放。双击可把旋转中心移到点击处。触屏用双指平移和缩放。');
  paragraph('TR　点北侧储存区选一批货，点南侧棋盘取塔顶。系统自动沿合法路线运输并交接。满足保护法则后点北侧圆台取石。');
  paragraph('BR　手动训练时，点击绿格或未完工的塔自动取件建塔。点公共塔上对手颜色的塔顶，BR 会走过去翻转。点中央基座安放五色石。');
  paragraph('白色呼吸框提示当前可操作区域。可连续点击不同对方公共塔顶，BR 将按顺序翻顶，最后原地待命。比赛共 180 秒，途中申请重试会返回重试区。车辆占位时系统停车或重新寻路。');
  paragraph('四人分别用独立标签页或设备选择席位。手动 BR 属于训练模式。控制器仅能操作本席位。');
};
$('details').onclick=details;
$('dismiss').onclick=()=>$('info').close();
$('retry').onclick=()=>issue('retry');
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(session.id);message('房间码已复制');}catch{message('房间码 '+session.id);}};
$('create').onclick=create;
$('exit').onclick=leave;
$('join-form').onsubmit=async e=>{e.preventDefault();session={id:$('code').value};save();await refresh();};
$('start').onclick=async()=>{
  try{await request(endpoint('start'),{},session.host);await refresh();}catch(e){message(e.message);}
};
$('scene').addEventListener('pointerdown',()=>{$('actions').hidden=true;clearTimeout(clickTimer);});
$('scene').addEventListener('dblclick',()=>clearTimeout(clickTimer));
async function init(){
  initSetup();
  navigation=await import('/navigation.mjs');
  info=await request('/v1/info');
  lobby();
  draw=makeScene($('scene'),(area,point,event)=>{
    clearTimeout(clickTimer);
    if(towerAt(point)||['storage','caps','center','stone','exchange'].includes(area))return mapClick(area,point,event);
    clickTimer=setTimeout(()=>mapClick(area,point,event),200);
  },true,hoverArea);
  renderPreview();
  const id=new URLSearchParams(location.search).get('room');
  if(id&&/^\d{6}$/.test(id)&&id!==session?.id){session={id};save();}
  async function loop(){
    await refresh();
    setTimeout(loop,room?.game.phase==='running'?45:600);
  }
  loop();
}
init().catch(e=>message('初始化失败 · '+e.message));
