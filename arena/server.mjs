import http from 'node:http';
import os from 'node:os';
import {randomBytes,randomInt} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createGame,startGame,tick,observe,orderBot,publicGame,choose,sides,log,names} from './game.mjs';
const port=Number(process.env.RC_PORT||8787);
const rooms=new Map();
const seats=['red-tr','red-br','blue-tr','blue-br'];
const providers={
  openai:'https://api.openai.com/v1/chat/completions',
  deepseek:'https://api.deepseek.com/chat/completions'
};
const addresses=Object.values(os.networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal &&
  /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address)).map(n=>n.address);
const token=()=>randomBytes(24).toString('hex');
const hostOnly=req=>['127.0.0.1','::1'].includes(req.socket.remoteAddress);
const files={
  '/':'index.html','/navigation.mjs':'navigation.mjs','/app.js':'app.js','/app.css':'app.css','/api':'api.html',
  '/three.min.js':'../rules-assets/three.min.js','/scene.js':'../rules-assets/scene.js',
  '/field.js':'../rules-assets/field.js','/duel.js':'../rules-assets/duel.js','/strategy.js':'../rules-assets/strategy.js'
};
function requireThat(ok,message){if(!ok) throw Error(message);}
function makeRoom(data,local){
  requireThat(local,'请在主机 localhost 页面创建房间，其他设备使用房间码加入');
  requireThat(rooms.size<48,'房间数量已达上限');
  const host=token();
  let id;
  do id=String(randomInt(100000,1000000)); while(rooms.has(id));
  const room={id,host,game:createGame(),players:{},last:Date.now(),clock:0};
  const keys={};
  for(const seat of seats){
    const cfg=data.seats?.[seat];
    const [side,role]=seat.split('-');
    requireThat(['human','bot','model','api'].includes(cfg?.type),'请选择每个席位的控制方式');
    if(cfg.type==='model'){
      requireThat(Object.hasOwn(providers,cfg.provider)&&typeof cfg.model==='string'&&cfg.model.trim()&&cfg.model.length<120,'请填写模型名并选择服务商');
      requireThat(typeof cfg.key==='string'&&cfg.key.trim()&&cfg.key.length<1024,'请填写模型 API Key');
    }
    const player={side,role,type:cfg.type,ready:cfg.type!=='human',next:0,pending:false,feedback:''};
    if(cfg.type==='model') player.model={provider:cfg.provider,name:cfg.model.trim(),key:cfg.key.trim()};
    if(cfg.type==='api') keys[seat]=player.key=token();
    room.players[seat]=player;
    if(role==='br' && ['near','balanced','flip'].includes(cfg.style)) room.game.teams[side].style=cfg.style;
  }
  room.training=seats.some(s=>s.endsWith('br')&&room.players[s].type==='human');
  rooms.set(id,room);
  return {id,host,keys};
}
function publicRoom(room){
  const players={};
  for (const [id,p] of Object.entries(room.players)){
    players[id]={type:p.type,ready:p.ready,occupied:!!p.key,feedback:p.feedback};
  }
  return {id:room.id,players,training:room.training,game:publicGame(room.game)};
}
const prompt=[
 '你在女娲补天竞技赛中独立控制一个机器人。单局180秒，总分优先，同分先比安放五色石。每次从actions中选一个动作，只返回JSON {"action":"动作"}。禁止两机通信。',
 'TR负责搬运，kit两箱一顶，boxes三箱，mix一箱两顶，box一箱，cap一顶，caps三顶。return送回持有物。先送两批kit，观察传递区容量4，按需补料。满两座纯本队塔且含公共塔后优先stone，单独取石。retry只用于故障。',
 'BR全自动，build:id按顺序放箱、箱、顶，单趟至多两件，优先完成近侧L2和本队专属塔。flip:id翻公共塔顶。placeStone优先。L1建塔10/20/40，L2双倍，单件搬运5，安放五色石250。坐标单位100mm。'
].join(' ');
async function ask(room,player,view) {
  const {game}=room;
  const {side,role,model}=player;
  const bot=game.teams[side][role];
  player.pending=true;
  player.feedback='模型决策中';
  try{
    const response=await fetch(providers[model.provider],{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+model.key,'Content-Type':'application/json'},
      body:JSON.stringify({model:model.name,messages:[{role:'system',content:prompt},{role:'user',content:JSON.stringify(view)}]})
    });
    if(!response.ok) throw Error('服务返回 '+response.status);
    const content=(await response.json()).choices?.[0]?.message?.content;
    const parsed=JSON.parse(content.replace(/^```(?:json)?\s*|\s*```$/g,''));
    if(game.phase!=='running'||bot.seq!==view.sequence) return;
    requireThat(view.actions.includes(parsed.action),'动作不在允许列表');
    orderBot(game,side,role,parsed.action);
    player.feedback='模型响应正常';
    player.failures=0;
  }catch(error){
    if(game.phase!=='running') return;
    const reason=/^服务返回 \d+$/.test(error.message)?error.message:'超时、输出无效或场地已变化';
    player.failures=(player.failures||0)+1;
    if(player.failures>=3) player.disabled=true;
    player.feedback=reason+(player.disabled?' · 本局切换本地策略':' · 本次用本地策略');
    log(game,names[side]+role.toUpperCase()+' '+player.feedback);
    const backup=choose(observe(game,side,role));
    if(backup) orderBot(game,side,role,backup);
  }finally{player.pending=false;}
}
function drive(room) {
  const g=room.game;
  for (const p of Object.values(room.players)){
    if(p.type==='human'||p.type==='api'||p.pending||p.next>g.elapsed) continue;
    p.next=g.elapsed+.4;
    const view=observe(g,p.side,p.role);
    const selected=choose(view);
    if(!selected) continue;
    if(p.type==='model'&&!p.disabled) void ask(room,p,view).catch(()=>{p.feedback='决策失败，稍后重试';});
    else orderBot(g,p.side,p.role,selected);
  }
}
function sync(room){
  if(room.game.phase!=='running') return;
  const now=performance.now();
  while(now-room.clock>=50 && room.game.phase==='running'){
    room.clock+=50;
    tick(room.game,.05);
    if(room.game.phase==='running') drive(room);
  }
  if(room.game.phase==='finished'){
    for(const p of Object.values(room.players)) delete p.model;
  }
}
setInterval(()=>{
  for(const [id,room] of rooms) {
    try{sync(room);}catch{room.game.phase='error';log(room.game,'裁判进程异常，本场已停止');}
    if(Date.now()-room.last>1800000) rooms.delete(id);
  }
},50);
async function body(req){
  let text='';
  for await(const chunk of req){
    text+=chunk;
    requireThat(text.length<24000,'请求过大');
  }
  try{return JSON.parse(text||'{}');}catch{throw Error('无效 JSON');}
}
async function handle(req,res){
  const send=(status,data)=>{
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});
    res.end(JSON.stringify(data));
  };
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
  try{
    const host=req.headers.host;
    requireThat(['localhost','127.0.0.1',...addresses].map(h=>h+':'+port).includes(host),'请用主机地址或局域网 IP 访问');
    requireThat(!req.headers.origin||req.headers.origin==='http://'+host,'仅支持同源请求');
    const path=new URL(req.url,'http://localhost').pathname;
    if(path==='/favicon.ico'){res.writeHead(204);res.end();return;}
    if(req.method==='GET'&&Object.hasOwn(files,path)){
      const file=files[path];
      const buf=await readFile(new URL(file,import.meta.url));
      const mime=file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html';
      res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});res.end(buf);return;
    }
    if(path==='/v1/info') return send(200,{host:hostOnly(req),urls:hostOnly(req)?addresses.map(a=>'http://'+a+':'+port):[]});
    const post=req.method==='POST';
    if(post) requireThat(req.headers['content-type']?.startsWith('application/json'),'请发送 JSON 请求');
    const data=post?await body(req):{};
    if(path==='/v1/rooms'&&post) return send(200,makeRoom(data,hostOnly(req)));
    const match=path.match(/^\/v1\/rooms\/(\d{6})\/(join|state|start|observe|action|leave|close)$/);
    if(!match) return send(404,{error:'接口不存在'});
    const room=rooms.get(match[1]);
    requireThat(room,'房间不存在或已关闭');
    const op=match[2];
    const key=req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    const p=Object.values(room.players).find(item=>item.key && item.key===key);
    const admin=key===room.host && hostOnly(req);
    const g=room.game;
    sync(room);
    room.last=Date.now();
    if(op==='join'&&post){
      const player=seats.includes(data.seat)&&room.players[data.seat];
      requireThat(g.phase==='lobby'&&player&&player.type==='human'&&!player.key,'席位已被占用、非手动或已开赛');
      player.key=token();player.ready=true;
      return send(200,{key:player.key});
    }
    if(op==='state'&&!post) {
      requireThat(!p||p.type!=='api','自动控制请使用 observe');
      return send(200,{...publicRoom(room),self:p?observe(g,p.side,p.role):null});
    }
    if(op==='start'&&post){
      requireThat(admin,'仅房主能发令');
      requireThat(Object.values(room.players).every(user=>user.ready),'请等待所有手动席位加入');
      g.first=randomInt(2)?'red':'blue';
      startGame(g);room.clock=performance.now();return send(200,{ok:true});
    }
    if(op==='close'&&post){
      requireThat(admin,'仅房主能关闭房间');
      g.phase='closed';rooms.delete(room.id);return send(200,{ok:true});
    }
    requireThat(p,'请先选择席位或检查密钥');
    if(op==='leave'&&post){
      requireThat(g.phase==='lobby'&&p.type==='human','开赛后不能换位');
      delete p.key;p.ready=false;return send(200,{ok:true});
    }
    if(op==='observe'&&!post) return send(200,observe(g,p.side,p.role));
    if(op==='action'&&post){
      const robot=g.teams[p.side][p.role];
      requireThat(data.sequence===robot.seq,'动作已更新，请刷新观测后重试');
      requireThat(!data.role||data.role===p.role,'§11.10 不能代替其他机器人发令');
      orderBot(g,p.side,p.role,data.action);
      return send(200,{ok:true,sequence:robot.seq});
    }
    return send(405,{error:'请求方式错误'});
  }catch(error){send(400,{error:error.message});}
}
http.createServer(handle).listen(port,'0.0.0.0',()=>{
  console.log('主机 http://127.0.0.1:'+port);
  console.log('局域网',addresses.map(ip=>'http://'+ip+':'+port).join(' '));
});
