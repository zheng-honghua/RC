import {clearOfCars,canStand,findPath,overlaps} from './navigation.mjs';
// Server-authoritative simulation. One grid unit is 100 mm, north is negative Z.
export const sides = ['red','blue'];
const other = side => side === 'red' ? 'blue' : 'red';
export const names = {red:'红队',blue:'蓝队'};
const mirror = (side,[x,z]) => [side==='red'?x:110-x,z];
const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
const depot = [12,13], ramp = [[20,63],[20,28],[20,22]], stairs = [[20,88],[20,80],[20,73]];
const transfer = [18.25,68], station = [29,68];
const trStart=[3.5,106.5], brStart=[11.5,106.5];
const capTiles = [];
for(let r=0;r<5;r++) for(let c=0;c<5;c++) {
  if((r+c)%2===0 && !(r===2 && c===2)) capTiles.push([r,c]);
}
const capPoint = ([r,c])=>[51+2*c,93.5+2*r];
export const missions = {
  kit:'两箱一顶', boxes:'三个大箱', mix:'一箱两顶', caps:'收集塔顶',
  box:'补一个箱', cap:'补一个顶', stone:'搬运五色石', return:'送回传递区', retry:'申请重试'
};
const loads = {kit:[2,1],boxes:[3,0],mix:[1,2],caps:[0,3],box:[1,0],cap:[0,1]};
function bot(side,role,start) {
  return {side,role,pos:mirror(side,start),queue:[],load:[],atStart:true,delay:0,seq:0,memory:{},wait:0,notice:''};
}
export function createGame() {
  const game={elapsed:0,phase:'lobby',teams:{},towers:[],caps:capTiles.map(tile=>[...tile]),
    ball:'ground',events:[],winner:null,reason:'',serial:0};
  for (const side of sides) {
    game.teams[side]={tr:bot(side,'tr',trStart),br:bot(side,'br',brStart),stock:12,drop:[],
      qualified:false,capPoints:0,style:'balanced'};
    for(const [num,p] of [[1,[27.5,82.5]],[2,[27.5,27.5]],[3,[42.5,67.5]],[4,[42.5,42.5]]]) {
      game.towers.push({id:side[0]+num,point:mirror(side,p),level:num>2?2:1,private:num<=2?side:null,layers:[]});
    }
  }
  for(const [id,z] of [['south',82.4],['north',27.6]]) game.towers.push({id,point:[55,z],level:1,private:null,layers:[]});
  return game;
}
export function log(g,text) {
  g.events.unshift({id:++g.serial,time:Math.floor(g.elapsed),text});
  g.events.length=Math.min(18,g.events.length);
}
const walk = path => path.map(point=>({point}));
const action = (type,seconds,params={})=>({type,seconds,...params});
function enqueue(b,queue) {
  b.queue=queue;
  b.delay=0;
  b.wait=0;
  b.seq++;
}
export function startGame(g) {
  if(g.phase!=='lobby') throw Error('比赛已开始');
  g.phase='running';
  for(const side of sides) {
    const b=g.teams[side].br;
    enqueue(b,[...walk([...stairs,[20,68],station]),action('enter',.25)]);
  }
  log(g,'开赛 · BR 空载进入 L1，TR 可出发');
}
function summarize(g,side) {
  const team=g.teams[side];
  const tally={transport:team.capPoints,build:0,top:0,stone:0,full:0,l2:0,l1:0};
  for(const tower of g.towers){
    tower.layers.forEach((part,i)=>{
      if(part.owner!==side) return;
      if(i===2){ tally.top+=40*tower.level; tally.full++; }
      else {tally.build+=(i+1)*10*tower.level; tally.transport+=5;}
      tally[tower.level===2?'l2':'l1']++;
    });
  }
  for(const p of team.drop) if(p.kind!=='cap') tally.transport+=5;
  if(g.phase!=='finished') for(const p of team.br.load) if(p.kind!=='cap') tally.transport+=5;
  if(g.ball===side){tally.stone=250;tally.transport+=5;}
  tally.total=tally.transport+tally.build+tally.top+tally.stone;
  return tally;
}
function finish(g) {
  g.phase='finished';
  const a=summarize(g,'red'),b=summarize(g,'blue');
  for(const [field,reason] of [['total','总分'],['stone','安放五色石'],['full','同色有效塔顶'],['l2','L2 有效件'],['l1','L1 有效件']]){
    if(a[field]!==b[field]){
      g.winner=a[field]>b[field]?'red':'blue';
      g.reason=reason;
      break;
    }
  }
  if(!g.winner) g.reason='同分，须由裁判评估技术与体育精神';
  log(g,'终场核分 · '+(g.winner?names[g.winner]+'获胜 · ':'')+g.reason);
}
function warn(g,b,text) {
  b.notice=text;
  log(g,names[b.side]+' '+b.role.toUpperCase()+' · '+text);
}
function qualify(g,side) {
  const complete=g.towers.filter(t=>t.layers.length===3 && t.layers.every(p=>p.owner===side));
  if(!g.teams[side].qualified && complete.length>=2 && complete.some(t=>!t.private)){
    g.teams[side].qualified=true;
    log(g,names[side]+'满足保护法则 · 取石资格永久生效');
  }
}
function trOrders(g,side) {
  const team=g.teams[side],b=team.tr;
  if(b.queue.length) return ['retry'];
  if(b.load.length) return ['return','retry'];
  const choices=Object.entries(loads).filter(([, [boxes,caps]]) =>
    boxes<=team.stock && caps<=g.caps.length && team.drop.length+boxes+caps<=4).map(([id])=>id);
  if(team.qualified && g.ball==='ground' && team.drop.length<4) choices.push('stone');
  return [...choices,'retry'];
}
function routeTR(g,side,order) {
  const team=g.teams[side],b=team.tr;
  if(order==='retry'){
    if(!clearOfCars(g,b,mirror(side,trStart))) throw Error("重试区有车，请稍候");
    if(b.load.some(p=>p.kind==='stone')){g.ball='ground';b.load=[];}
    b.pos=mirror(side,trStart);
    b.atStart=true;
    enqueue(b,[action('reset',2)]);
    log(g,names[side]+'申请 TR 重试 · 模拟裁判准许，持石归位，箱顶保留');
    return;
  }
  if(b.queue.length) throw Error('TR 正在执行任务，请等待完成或申请重试');
  if(order==='stone'&&!team.qualified) throw Error('§4.5 需先用本队塔件完成两座全塔，其中一座在公共区');
  if(order==='stone'&&g.ball!=='ground') throw Error('五色石已被取走，禁止争抢持有物或移动已安放的石头');
  if(!trOrders(g,side).includes(order)) {
    if(b.load.length) throw Error('§4.4 已持有物品，请先送至传递区，五色石必须单独携带');
    if(order in loads) throw Error('当前物料不足或传递区空间不足，请换一批或等待 BR 取料');
    throw Error('§3.2、§11.3 人类仅能给 TR 下达地面搬运任务，BR 必须全自动');
  }
  const north=b.atStart?[[9,91],[10,22]]:ramp;
  const queue=[];
  if(order==='stone'){
    queue.push(...walk([...north,[29,17],[50.5,15]]),action('stone',1.4),
      ...walk([[29,17],...ramp.slice().reverse(),transfer]));
  } else if(order==='return'){
    queue.push(...walk([[9,93],...stairs,transfer]));
  } else {
    const [boxes,caps]=loads[order];
    if(boxes) queue.push(...walk([...north,depot]),action('box',1.1*boxes,{count:boxes}));
    if(caps){
      const approach=boxes?[[10,23],[10,86],[24,90]]:b.atStart?[[9,100],[24,94]]:stairs.slice().reverse();
      queue.push(...walk([...approach,[47.5,97.5]]),action('cap',1.15*caps,{count:caps}),
        ...walk([...stairs,transfer]));
    } else queue.push(...walk([...ramp.slice().reverse(),transfer]));
  }
  enqueue(b,[...queue,action('deliver',1.2)]);
}
function approach(side,t) {
  const [x,z]=mirror(side,t.point);
  if(t.level===2){
    const y=z>55?66:44;
    if(x>55) return [[34,55],[48,55],[48,y],[62,y]];
    return [[34,55],[48,55],[48,y]];
  }
  if(!t.private) return z>55?[[35,76],[49.5,80]]:[[33,57],[33,35],[49.5,30]];
  return z>55?[[33,72],[33,79]]:[[33,57],[33,30]];
}
function brOrders(g,side) {
  const team=g.teams[side],b=team.br;
  const pending=b.queue.filter(j=>j.type==='flip');
  if(b.atStart || (b.queue.length&&!pending.length&&!b.freeMove)) return [];
  const options=g.towers.filter(t=>!b.load.length&&!t.private&&t.layers.length===3&&
    t.layers[2].owner!==side&&!pending.some(j=>j.id===t.id)).map(t=>'flip:'+t.id);
  if(b.queue.length) return options;
  const available=b.load.length?b.load:team.drop;
  if(available.some(p=>p.kind==='stone')) return ['placeStone',...options];
  for(const t of g.towers){
    if(t.private && t.private!==side) continue;
    if(t.layers.length===3) continue;
    const need=t.layers.length===2?'cap':'box';
    if(available.some(p=>p.kind===need)) options.push('build:'+t.id);
  }
  return options;
}
function routeBR(g,side,order) {
  const team=g.teams[side],b=team.br;
  if(!brOrders(g,side).includes(order)) throw Error('§3.5 目标不在可用范围、物料不足或塔位已变化，禁止越界和干扰已放好的塔件');
  const [type,id]=order.split(':');
  const site=g.towers.find(t=>t.id===id);
  const path=site?approach(side,site):[[34,55],[50,55]];
  const jobs=[];
  if(!b.load.length){
    const need=type==='placeStone'?['stone']:site.layers.length===0?['box','box']:site.layers.length===1?['box','cap']:['cap'];
    jobs.push(action('take',.9,{need}));
  }
  jobs.push(...walk(path),action(type,1.4,{id}),...walk([...path.slice(0,-1).reverse(),station]));
  enqueue(b,jobs);
}
// Plan each leg at departure so newly occupied positions are respected.
function flipLeg(g,b,tower){
  const goal=mirror(b.side,approach(b.side,tower).at(-1));
  const path=findPath(g,b,goal)||findPath(g,b,goal,false);
  return path && [...walk(path.map(p=>mirror(b.side,p))),action('flip',2,{id:tower.id})];
}
function continueFlips(g,b){
  while(b.queue.length){
    const job=b.queue.shift();
    const tower=g.towers.find(t=>t.id===job.id);
    const leg=tower.layers[2]?.owner===other(b.side)&&flipLeg(g,b,tower);
    if(leg){b.queue.unshift(...leg);return;}
    warn(g,b,'跳过 '+job.id+'，塔顶已变化或无法到达');
  }
}
export function orderBot(g,side,role,order) {
  if(g.phase!=='running') throw Error('仅在比赛进行中可以操作');
  if(!sides.includes(side)||!['tr','br'].includes(role)||typeof order!=='string') throw Error('指令格式错误');
  const b=g.teams[side][role];
  if(role==='br' && order.startsWith('flip:')){
    const id=order.slice(5);
    if(b.queue.some(j=>j.type==='flip'&&j.id===id)) throw Error('该塔已在翻顶队列中');
    if(!brOrders(g,side).includes(order)) throw Error('请在 BR 空载且可操作时选择对方已完成的公共塔');
    if(b.queue.some(j=>j.type==='flip')){
      b.queue.push(action('flip',2,{id}));
      b.seq++;
    }else{
      const leg=flipLeg(g,b,g.towers.find(t=>t.id===id));
      if(!leg) throw Error('没有可通行的翻顶路线');
      enqueue(b,leg);
      b.anchor=mirror(side,station);
      b.freeMove=false;
    }
    b.notice='';
    return;
  }
  if(role==='br' && b.queue.length && order!=='retry' && !b.freeMove) throw Error('BR 正在执行任务，请等待完成或申请重试');
  if(order.startsWith('move:')){
    if(b.queue.length&&!b.freeMove) throw Error('动作正在执行，请在完成后移动');
    const target=order.slice(5).split(',').map(Number);
    if(target.length!==2||!target.every(Number.isFinite)||!canStand(g,b,target)) throw Error('§4.3 目标越界或空间不足，请选择本机可通行处');
    if(!clearOfCars(g,b,target)) throw Error('§6.6 目标已被车辆占用，请换一个位置');
    const path=findPath(g,b,target);
    if(!path) throw Error('找不到无碰撞路线，请换一个目标');
    if(!b.anchor) b.anchor=b.pos;
    b.freeMove=true;
    enqueue(b,walk(path.map(p=>mirror(side,p))));
    b.notice='';
    return;
  }
  let lead=[];
  if(b.anchor && order!=='retry'){
    const path=findPath(g,b,b.anchor,false);
    if(!path) throw Error('原路线被占用，请申请重试');
    lead=walk(path.map(p=>mirror(side,p)));
  }
  if(role==='br' && order==='retry'){
    if(!clearOfCars(g,b,mirror(side,b.atStart?brStart:[36.2,28.5]))) throw Error("重试区有车，请稍候");
    if(b.load.some(p=>p.kind==='stone')){g.ball='ground';b.load=[];}
    b.pos=mirror(side,b.atStart?brStart:[36.2,28.5]);
    const path=b.atStart?[...stairs,[20,68],station]:[[33,37],[33,61],station];
    enqueue(b,[action('reset',2),...walk(path),action('enter',.25)]);
    log(g,names[side]+'申请 BR 重试 · 模拟裁判准许，持石归位，箱顶保留');
  } else if(role==='tr') routeTR(g,side,order);
  else routeBR(g,side,order);
  b.queue.unshift(...lead);
  b.anchor=null;
  b.freeMove=false;
  b.notice='';
}
function execute(g,b,job) {
  const team=g.teams[b.side], side=b.side;
  const rival=g.teams[other(side)];
  const t=g.towers.find(item=>item.id===job.id);
  const say=text=>log(g,names[side]+' · '+text);
  switch(job.type){
    case 'enter': b.atStart=false; break;
    case 'reset': say(b.role.toUpperCase()+' 已获准重新启动');break;
    case 'box':
      for(let i=0;i<job.count && team.stock>0 && b.load.length<3;i++) b.load.push({kind:'box',index:--team.stock,owner:side});
      break;
    case 'cap': {
      g.caps.sort((a,c)=>distance(b.pos,capPoint(a))-distance(b.pos,capPoint(c)));
      for(let i=0;i<job.count && g.caps.length && b.load.length<3;i++){
        const tile=g.caps.shift();
        b.load.push({kind:'cap',tile,index:capTiles.findIndex(([r,c])=>r===tile[0]&&c===tile[1]),owner:side});
      }
      if(!b.load.some(p=>p.kind==='cap')) warn(g,b,'塔顶已被取走，返回传递区');
      break;
    }
    case 'stone':
      if(team.qualified&&g.ball==='ground'&&!b.load.length){
        b.load.push({kind:'stone',owner:side});g.ball='held';say('已取石');
      }else warn(g,b,'五色石已被对方取走，退出公共区');
      break;
    case 'deliver': {
      b.atStart=false;
      if(!b.load.length) break;
      if(team.drop.length+b.load.length>4){warn(g,b,'传递区拥挤，保留载荷');break;}
      team.capPoints+=5*b.load.filter(p=>p.kind==='cap').length;
      say('传递 '+b.load.length+' 件，搬运 +'+b.load.length*5);
      team.drop.push(...b.load);b.load=[];
      break;
    }
    case 'take':
      for(const kind of job.need){
        const i=team.drop.findIndex(p=>p.kind===kind);
        if(i<0) break;
        b.load.push(...team.drop.splice(i,1));
      }
      break;
    case 'build': {
      const need=t.layers.length===2?'cap':'box';
      const i=b.load.findIndex(p=>p.kind===need);
      if(i<0||t.layers.length===3||(need==='cap'&&t.level===2&&!onUpper(b.pos))){
        warn(g,b,'§3.5 塔位变化，保留物料返回');break;
      }
      t.layers.push(...b.load.splice(i,1));
      say(t.id+' 放置'+['塔基','中段','塔顶'][t.layers.length-1]+' +'+[10,20,40][t.layers.length-1]*t.level);
      qualify(g,side);
      if(b.load.length&&t.layers.length<3) b.queue.unshift(action('build',1.4,{id:t.id}));
      break;
    }
    case 'flip':
      if(!t.private && t.layers.length===3 && t.layers[2].owner!==side &&
        (t.level===1||onUpper(b.pos)) && distance(rival.br.pos,t.point)>8){
        t.layers[2].owner=side;
        say('翻转 '+t.id+'，分差改变 '+80*t.level);
        qualify(g,side);
      }else warn(g,b,'§6.6 对方正在操作或塔顶已变化，取消翻顶');
      continueFlips(g,b);
      break;
    case 'placeStone':
      if(team.qualified&&b.load.length===1&&b.load[0].kind==='stone'&&onUpper(b.pos)){
        b.load=[];g.ball=side;say('安放五色石 +250');
      }
      break;
  }
}
function onUpper([x,z]) {return x>=43.2 && x<=66.8 && z>=43.2 && z<=66.8;}
function advanceBot(g,b,dt) {
  const job=b.queue[0];
  if(!job) return;
  if(!job.point){
    b.delay+=dt;
    if(b.delay>=job.seconds){
      b.delay=0;b.queue.shift();execute(g,b,job);
    }
    return;
  }
  const goal=mirror(b.side,job.point);
  const length=distance(goal,b.pos);
  const [x,z]=mirror(b.side,b.pos);
  const transition=(x>=15&&x<=25&&z>27&&z<83)||(x>=36&&x<=42&&z>=50&&z<=60);
  const speed=transition?7:b.role==='tr'?15:12;
  const t=Math.min(1,speed*dt/(length||1));
  const next=b.pos.map((v,i)=>v+(goal[i]-v)*t);
  const obstacle=b.role==='br'&&!b.atStart&&g.towers.some(t=>t.layers.length&&overlaps(next,t.point,5));
  if(obstacle||!clearOfCars(g,b,next)){
    b.wait+=dt;
    if(b.wait>.55 && !b.notice) warn(g,b,'§6.6 路线被占用，正在让行或绕行');
    if(b.wait>1.1){
      b.wait=0;
      const route=findPath(g,b,goal);
      if(route) b.queue.splice(0,1,...walk(route.map(p=>mirror(b.side,p))));
      else if(b.role==='br'&&!b.atStart){
        const back=findPath(g,b,mirror(b.side,station));
        if(back) enqueue(b,walk(back.map(p=>mirror(b.side,p))));
      }
    }
    return;
  }
  b.wait=0;
  b.pos=next;
  if(length<=speed*dt) b.queue.shift();
}
export function tick(g,dt){
  if(g.phase!=='running') return;
  g.elapsed=Math.min(180,g.elapsed+dt);
  for(const side of g.first==='blue'?['blue','red']:sides){
    advanceBot(g,g.teams[side].br,dt);
    advanceBot(g,g.teams[side].tr,dt);
  }
  if(g.elapsed>=180) finish(g);
}

export function available(g,side,role) {
  if(g.phase!=='running') return [];
  return role==='tr'?trOrders(g,side):[...brOrders(g,side),'retry'];
}
const roundPoint=p=>p.map(v=>Math.round(v*10)/10);
function report(g){
  return {remaining:Math.max(0,Math.ceil(180-g.elapsed)),phase:g.phase,
    scores:Object.fromEntries(sides.map(s=>[s,summarize(g,s)])),
    qualification:Object.fromEntries(sides.map(s=>[s,g.teams[s].qualified]))};
}
function describeTower(t){
  return {id:t.id,point:t.point,level:t.level,private:t.private,layers:t.layers.map(p=>p.owner)};
}
// The operator can look across the field. Autonomous BR receives only its own
// measurements plus arena broadcasts and its last visual sightings.
export function observe(g,side,role) {
  const team=g.teams[side],b=team[role];
  const near=p=>role==='tr'||distance(b.pos,p)<=58;
  const nearby=[];
  for(const color of sides) for(const kind of ['tr','br']){
    const robot=g.teams[color][kind];
    if(b!==robot && near(robot.pos)) nearby.push({team:color,role:kind,position:roundPoint(robot.pos)});
  }
  const towers=g.towers.map(t=>{
    const visible=near(t.point);
    if(visible) b.memory[t.id]={layers:t.layers.map(p=>p.owner),seen:Math.floor(g.elapsed)};
    return {id:t.id,point:t.point,level:t.level,private:t.private,...b.memory[t.id],visible};
  });
  const view={...report(g),side,role,sequence:b.seq,position:roundPoint(b.pos),
    flips:b.queue.filter(j=>j.type==='flip').map(j=>j.id),canMove:!b.queue.length||!!b.freeMove,
    load:b.load.map(p=>p.kind),busy:!!b.queue.length,notice:b.notice,task:b.queue[0]?.type||(b.queue.length?"move":"idle"),
    transfer:near(mirror(side,transfer))?team.drop.map(p=>p.kind):null,
    towers,nearby,style:team.style};
  if(role==='tr') Object.assign(view,{stock:team.stock,caps:g.caps.length,stone:g.ball});
  view.actions=available(g,side,role);
  return view;
}
export function choose(view) {
  const {actions,role,side,style}=view;
  if(view.busy) return;
  if(role==='tr'){
    if(actions.includes('return')) return 'return';
    if(actions.includes('stone')) return 'stone';
    const tops=view.transfer?.filter(k=>k==='cap').length??0;
    const order=tops>=2?['boxes','box']:tops?['box','kit','cap']:['kit','mix','box','cap'];
    return order.find(id=>actions.includes(id));
  }
  if(actions.includes('placeStone')) return 'placeStone';
  const rank=id=>{
    const [kind,name]=id.split(':');
    const t=view.towers.find(t=>t.id===name);
    const own=side==='red'?t.point[0]<55:t.point[0]>55;
    if(kind==='flip') return (style==='flip'||view.remaining<30?90:5)+t.level*5;
    const layers=t.layers||[];
    const foreign=layers.some(owner=>owner!==side);
    return layers.length*26+(t.level===2?18:0)+(own?18:0)+(t.private?6:0)
      +(style==='near'&&t.level===1?20:0)-(foreign&&layers.length<2?40:0)
      -distance(t.point,view.position)/5;
  };
  return actions.filter(a=>a.startsWith('build:')||a.startsWith('flip:')).sort((a,b)=>rank(b)-rank(a))[0];
}

export function publicGame(g){
  const robots=[],objects=[],scores={};
  const add=(piece,point,height,settled=false)=>{
    objects.push({piece,at:[point,height],settled,rotation:0});
  };
  for(const side of sides){
    const team=g.teams[side];
    scores[side]={...summarize(g,side),stock:team.stock};
    for(const role of ['tr','br']){
      const bot=team[role];
      robots.push({team:side,role,pos:bot.pos.slice(),load:bot.load.map(p=>p.kind)});
      bot.load.forEach((p,i)=>{
        const [x,z]=bot.pos;
        const shift=bot.load.length===3?(i===2?1.8:-1.8):0;
        add(p,[x+shift,z],4.55+(i===1?(bot.load[0].kind==='box'?3.5:2):0));
        objects.at(-1).carrier=robots.length-1;
      });
    }
    team.drop.forEach((p,i)=>{
      add(p,mirror(side,[23.2,i<2?65.7:70.25]),i%2?(team.drop[i-1].kind==='box'?3.5:2):0);
    });
  }
  for(const t of g.towers) t.layers.forEach((p,i)=>{
    add(p,t.point,i*3.5+.07,true);
    if(i===2){
      const br=g.teams[other(p.owner)].br;
      const job=br.queue[0];
      if(job?.type==='flip'&&job.id===t.id && distance(g.teams[p.owner].br.pos,t.point)>8){
        objects.at(-1).rotation=br.delay/job.seconds;
      }
    }
  });
  if(sides.includes(g.ball)) add({kind:'stone',owner:g.ball},[55,55],8,true);
  return {...report(g),time:g.elapsed,scores,robots,objects,tiles:capTiles.filter(tile=>!g.caps.some(t=>t[0]===tile[0]&&t[1]===tile[1])),
    towers:g.towers.map(describeTower),stone:g.ball,events:g.events,winner:g.winner,reason:g.reason};
}
