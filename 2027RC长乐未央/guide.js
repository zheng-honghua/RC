'use strict';
const $=id=>document.getElementById(id), link=p=>'规则原文.pdf#page='+p;
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
const X=[531,461,391,321,251], start=[660,360],dock=[104,343];
function plan(cap){
 const jobs=[];let batchStart=0,pos=start,sec=0,meters=0,done=0,taken=0,rolled=0;
 function add(kind,title,desc,rule,page,duration,to=pos){
  const dist=Math.hypot(to[0]-pos[0],to[1]-pos[1]);
  meters+=dist/100;
  jobs.push({batchStart,kind,title,desc,rule,page,from:pos,to,begin:sec,end:sec+=duration||dist/55,done,taken,rolled});
  pos=to;
 }
 add('move','驶离启动区','发令后自主启动。整车完全离开 800 × 800 mm 启动区才得 5 分，车头越线还不够。','4.5.1',9,0,[593,334]);
 add('move','通过三条凸障','沿本队通道越过三条高 12 mm 的凸条。机身保持在黄色通道内，避开种植区围栏。','2.3',5,2.7,[547,334]);
 while(done<5){
  batchStart=done;
  const limit=Math.min(done+cap,5);
  for(let i=done;i<limit;i++){
   add('move','对准第 '+(i+1)+' 根','沿横杆从右向左识别本队藤蔓，间距 700 mm。底盘停在围栏外，夹具对准主茎。','2.4',5,0,[X[i],326]);
   add('pick','夹取第 '+(i+1)+' 根','夹住主茎，分离根部魔术贴并将整根提离横杆。由机器人持有后计 5 分，不能勾拽、剪断或吸附。','4.3.3',8,4);
   taken++;
   add('roll','卷取第 '+(i+1)+' 根','机器人自身的卷筒将主茎卷成圈，脱离地面和横杆，暂计 8 分。仅提起或拖行不得卷取分。','4.3.4',8,4);
   rolled++;
  }
  add('move','运送 '+(rolled-done)+' 根藤蔓','沿本队一侧的公共通道接近左端回收箱。整根保持收纳，避免拖地，底盘停在垫台外。','4.3.5',8,0,dock);
  while(done<rolled){
   add('drop','放入第 '+(done+1)+' 根','将卷好的藤蔓降到箱内再松开，整根不压线且完全脱离机器人，计 7 分。不得抛投。','4.5.1',9,3);
   done++;
  }
 }
 add('move','返程越障','五根均已放入，沿通道原路返回，经过本队三条凸障。提前完成还须回到启动区。','4.3.7',8,9,[547,334]);
 add('move','通过返程凸障','减速通过本队障碍区，保持各机构收拢，向启动区靠近。','2.3.3',5,2.7,[590,334]);
 add('return','接触启动区并停车','返回只要求与本队启动区接触。接触后立即停止，成功返回得 5 分。','4.3.7',8,1,[594,350]);
 add('stop','清园完成','五根完整回收共 100 分，启动和返回各 5 分。技术报告另计，未包含在场上分中。','4.5',9,0.001);
 return {cap,jobs,sec,meters};
}
const plans=[5,3,1].map(plan);
let choice=0,t=0,playing=false,last=0,raf=0,index=-1,state,blue=false;
let field;
try{field=createField($('scene'),showTip)}
catch(error){
 console.error(error);
 $('hint').textContent='三维场地需要 WebGL，请开启浏览器硬件加速。仍可使用时间线与计分器。';
 $('hint').style.display='block';
 field={draw(){},path(){},routes(){},home(){}};
}
function showTip(id){
 const [title,body,page]=zones[id];
 pause();$('tip').hidden=false;$('tip').querySelector('b').textContent=title;$('tip').querySelector('p').textContent=body;
 const a=$('tip').querySelector('a');a.href=link(page);a.textContent='原文第 '+page+' 页 ↗';
}
$('close').onclick=()=>$('tip').hidden=true;
function paint(){
 const {jobs,sec}=plans[choice];
 const n=jobs.findIndex(j=>t<j.end),i=n<0?jobs.length-1:n,j=jobs[i];
 const u=Math.min(1,Math.max(0,(t-j.begin)/(j.end-j.begin)));
 const pos=j.from.map((v,k)=>v+(j.to[k]-v)*u);
 const out=+(i>0||pos[0]<594),back=+(j.kind==='stop');
 const released=+(j.kind==='drop'&&u>=.86);
 const A=out*5+j.taken*5+j.rolled*8+(j.done+released)*7+back*5;
 state={...j,pos,u,out,back,A,recovered:j.done+released};
 field.draw(state,blue);
 $('seek').value=t;$('clock').textContent=clock(t);
 if(index===i&&$('count').textContent===state.recovered+'/5'){$('points').textContent=A;return;}
 index=i;
 $('points').textContent=A;$('count').textContent=state.recovered+'/5';
 $('vines').innerHTML=X.map((_,k)=>'<i class="'+(k<state.recovered?'done':k<j.taken?'held':'')+'"></i>').join('');
 $('step').textContent='步骤 '+(i+1)+' / '+jobs.length;
 $('ref').textContent='§ '+j.rule+' ↗';$('ref').href=link(j.page);
 $('caption').textContent=$('task').textContent=j.title;$('explain').textContent=j.desc;
 const items=$('steps');items.querySelector('.active')?.classList.remove('active');
 const btn=items.children[i];btn.className='active';
 items.scrollTop=btn.offsetTop-items.firstChild.offsetTop-items.clientHeight/2+20;
 $('prev').disabled=i===0;$('next').disabled=i===jobs.length-1;
}
function pause(){
 playing=false;cancelAnimationFrame(raf);$('play').textContent=t>=plans[choice].sec?'↺ 重播':'▶ 播放';
}
function jump(time){t=Math.min(time,plans[choice].sec);pause();paint()}
function frame(now){
 t=Math.min(plans[choice].sec,t+Math.min(.12,(now-last)/1000)*parseFloat($('speed').value));last=now;paint();
 if(t>=plans[choice].sec)pause();else raf=requestAnimationFrame(frame);
}
$('play').onclick=()=>{
 if(playing)return pause();
 if(t>=plans[choice].sec)t=0;
 playing=true;last=performance.now();$('play').textContent='Ⅱ 暂停';raf=requestAnimationFrame(frame);
};
$('seek').oninput=e=>jump(+e.target.value);
$('prev').onclick=()=>jump(plans[choice].jobs[index-1].begin);
$('next').onclick=()=>jump(plans[choice].jobs[index+1].begin);
$('reset').onclick=()=>jump(0);
$('side').onchange=e=>{blue=!!e.target.selectedIndex;field.home();paint()};
$('route').onclick=e=>{const on=e.target.getAttribute('aria-pressed')!=='true';e.target.setAttribute('aria-pressed',on);field.routes(on)};
$('full').onclick=()=>{const big=$('player').classList.toggle('big');document.body.style.overflow=big?'hidden':''};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('player').classList.contains('big'))$('full').click();$('tip').hidden=true}});
function select(k){
 $('tip').hidden=true;choice=k;index=-1;const {jobs,sec,meters}=plans[k];
 $('seek').max=Math.ceil(sec*100)/100;$('end').textContent=clock(sec);
 $('steps').replaceChildren(...jobs.map(j=>{
 const b=document.createElement('button');b.innerHTML='<span>'+clock(j.begin)+'</span>'+j.title+'<small>›</small>';b.onclick=()=>jump(j.begin);return b;
 }));
 Array.from($('plans').children).forEach((b,i)=>b.className=i===k?'chosen':'');
 $('analysis').textContent=['一次收齐走得最短。前提是能稳定收纳五根，途中如重试，未放入的整批都会失分。','先送三根再取两根。首批入箱后即使重试也保留这三根的有效分。','单根机构的载荷最小，但重复往返最多，适合观察一次完整回收的每一步。'][k]+' 比逐根方案少走 '+(plans[2].meters-meters).toFixed(1)+' m，预计剩余 '+clock(300-sec)+'。';
 field.path(jobs);jump(0);
}
plans.forEach((p,i)=>{
 const b=document.createElement('button');b.innerHTML=['一次收齐 · 5 根','分两趟 · 3 ＋ 2 根','逐根往返 · 5 趟'][i]+'<small>'+p.meters.toFixed(1)+' m　/　约 '+clock(p.sec)+'</small>';b.onclick=()=>select(i);$('plans').append(b)
});
$('basis').textContent='教学估算采用全向底盘，按折线路径累计车心路程。普通行驶约 0.55 m/s，每次过障 2.7 秒，末次返程到障碍前 9 秒，最后接触启动区 1 秒。每根夹取和卷取各 4 秒，放置 3 秒。假设无阻挡、无重试，采用相同动作速度。模型简化了卷仓、叶片和夹具交接，未计算拉力与滑移。路线用时不代表实车成绩或全局最优解。';
select(0);

const rules=[
 ['§2.1–2.3　场地、启动与越障',3,
 '木质场地 7,000 × 4,000 mm，外围栏内高 80 mm、厚 40 mm。红蓝为各队专属，黄色为公共通道。运行区包括启动区、障碍区、种植区和三者之间的公共区，其他区域禁止驶入。不能翻越分界栏或伸过机构干扰对方。',
 '每队启动区 800 × 800 mm。往返须通过本队障碍区，三条凸障各高 12 mm。不能抄近路绕入对方运行区。尺寸图见第 4～5 页。'],
 ['§2.4–2.6　藤蔓、横杆和回收箱',5,
 '工作人员按图 2 在双方横杆上各布置 5 根，不能自行调整。横杆长 3,650 mm，图 4 标注支架高 800 mm。藤蔓上部自然垂挂，不缠杆；根部压紧在地面。',
 '每根长 1,200 mm，主茎为直径 5 mm 的柔性 PVC 管。根部魔术贴直径 120 mm、厚 5 mm，分离拉力 70～110 N，每根实测值赛前公布。自然掉叶不扣分，主茎须完整。',
 '放置区在 300 ± 10 mm 高的垫台上。看图 5 确认箱口与箱壁尺寸，设计放入动作时应为整卷和夹具留出余量。'],
 ['§3　机器人检录',7,
 '每队仅 1 台独立的全自动机器人，不得手动、半自动或拆分成多个子单元。整机、主要机械部件与控制软硬件须自行设计制作。同校不同队主要动作机构相同部件不超过 2 处。',
 '赛前整车投影在启动区内且高度 ≤ 800 mm。开赛后始终能放入 1,200 mm 立方体。含电池、线缆和控制器总重 ≤ 45 kg。只用于设置、激活和重试的设备不计重，启动或重启前撤走。',
 '限用标称电压 ≤ 48 V 的电池、压缩空气和弹性力。气压 ≤ 600 kPa，容器符合 §3.5。须演示急停，检录不合格不得参赛。'],
 ['§4.1–4.2　准备与发令',8,
 '准备时间 1 分钟，最多 2 名队员入场放车、调姿。准备结束仍未设置完可继续，但比赛照常计时。不得在场内布置标识、引导标记、外部传感或计算装置。',
 '发令后方能启动。除在指定区域发送启动指令外，队员不得参与控制，不得擅自入场或接触机器人、道具和设施。网页上的控制只用于观看演示。'],
 ['§4.3　怎样完成一根藤蔓的回收？',8,
 '每场 5 分钟。本队藤蔓只能夹取，根部脱离魔术贴、整根脱离横杆且由机器人持有才得 5 分。若取下时掉地，可由机器人捡起。禁止勾拽、切割、剪断、吸附代替夹取或取对方藤蔓。',
 '自身机构卷绕出明显卷形，且不再拖地或接触横杆，得 8 分。直接提走、拖走不给卷取分。每次抓取、卷取数量不限。',
 '完整入本队放置区，不压边线，与机器人完全脱离，再得 7 分。每根合计 20 分。提前收完 5 根须自主返回启动区并停止。'],
 ['§4.3.9–11　碰撞与终场',9,
 '迎面相撞时较快的一方为主动方，侧撞或追尾时发起方为主动方，由裁判判定。每次主动碰撞扣 10 分。使对方损坏且无法继续比赛，主动方判负且无本场成绩。',
 '结束口令发出立即停止。已完整入箱的照常计分；还在夹具上或空中的只算有效取下分。例如两根完整回收、另有一根卷好仍被夹住，藤蔓共得 45 分。',
 '未经许可不得移动机器人和比赛用品。裁判记分并经队伍确认后方可撤离。'],
 ['§4.4　重试与保分',9,
 '故障或程序错乱时立即申请。裁判同意后移回本队启动区排障，计时不停。次数不限，每次均需批准和记录。',
 '之前完成的任务分保留。已取下并携带但未放入箱内的藤蔓须交给工作人员，不计成绩。例如已完整放入 3 根，车上另有 2 根，重试时只保留前 3 根的 60 分及其他已完成项目分。'],
 ['§4.5　计分与同分判定',9,
 '完全离开启动区 5 分，取下最多 25 分，卷取最多 40 分，完整回收最多 35 分，接触启动区成功返回 5 分。两次启动也只记一次启动分。A 满分 110 分。',
 '报告 B 满分 20 分，详见下方试算。总分相同依次比较 A、完整回收分、谁先返回、谁的机器人更轻；仍相同由裁判按表现判定。'],
 ['§4.6　扣分与取消成绩',11,
 '每次扣 10 分：主动碰撞、抛投藤蔓、勾拽或切断藤蔓与横杆、移动设施、扯断藤蔓、进入对方运行区干扰作业，以及未列为取消资格的其他违规。',
 '每次扣 20 分：未经许可入场、擅自直接接触机器人部件、恶意损坏场地设施设备或对方机器人。恶意损坏还涉及 §8.3 取消资格。',
 '连续同一违规只罚一次，违规得分无效，已有罚分不撤销。场外发送运动或任务指令、人工干预比赛进程，取消本场成绩。'],
 ['§5–6　安全与参赛资格',11,
 '急停按钮醒目易触及，按下立即停止全部动作。不得使用明火、危险化学品或规则外能源。队员可在场外跟随，不能进入其他队比赛警戒线。获准入场排障或重试须佩戴安全帽等防护用品并接受裁判监护。',
 '每校最多 3 队，每队学生 ≤ 5 人、指导教师 ≤ 2 人，均须同校。学生在本赛项限参加一队。每场上场学生 ≤ 3 人，均须为在读本科生，研究生不得上场。'],
 ['§7　申诉与仲裁',12,
 '对裁决有异议，赛后 1 小时内提出；对结果有异议，在成绩公示期提出。均由本队领队向组委会提交。仲裁委员会的裁决为最终裁决。'],
 ['§8　尺寸误差与取消资格',12,
 '场地、设施和模型通常容许 ±5% 误差，另有标注的从其规定。机器人尺寸与重量是上限，不允许正偏差。图纸与实物不同时以实物为准，由裁判赛前说明。',
 '非自主设计或显著雷同、恶意破坏或有意冲撞人员、申报与实际控制方式不符、无视裁判或违背公平竞争精神等可取消资格。争议由裁判裁决，录像仅供参考。规则修订以组委会官网最新版本为准。']
];
$('rulesList').innerHTML=rules.map(([name,page,...paras])=>'<details><summary>'+name+'</summary>'+paras.map(q=>'<p>'+q+'</p>').join('')+'<a target="_blank" href="'+link(page)+'">原文第 '+page+' 页 ↗</a></details>').join('');
$('expand').onclick=()=>{
 const all=Array.from($('rulesList').children),open=all.some(el=>!el.open);
 all.forEach(el=>el.open=open);
 $('expand').textContent=open?'全部收起':'全部展开';
};
const entries=[['完全离开启动区',1,5],['有效取下',5,5],['有效卷取',5,8],['完整回收',5,7],['成功返回',1,5]];
const report=[['概述、目的与意义',1],['背景、国内外市场及可行性',1],['架构与技术路线、规则符合性',2],['底盘越障、执行机构、结构与选型计算',3],['电控架构、算法流程、安全与异常处理',3],['总装图、实物及任务流程',1],['自主创新、方案对比、效果证明',3],['测试方法、实测数据、性能分析、改进',4],['成果、不足与展望',1],['结构图文与引用规范',1]];
function rows(id,data){
 $(id).innerHTML=data.map(([label,max,val])=>'<label>'+label+' · '+(id==='b'?'满分 '+max+' 分':val+' 分/'+(max===5?'根':'次'))+'<input type="number" min="0" '+(max?'max="'+max+'"':'')+' step="'+(id==='b'?.5:1)+'" value="0"></label>').join('');
 return [...$(id).querySelectorAll('input')];
}
const a=rows('a',entries),b=rows('b',report),f=rows('penalty',[['扣 10 分的违规',0,10],['扣 20 分的违规',0,20]]);
function value(el){
 return Math.min(+(el.max||99999),Math.max(0,Math.round(el.value/el.step)*el.step||0));
}
function calculate(){
 const nums=a.map(value),ok=nums[3]<=nums[2]&&nums[2]<=nums[1];
 const A=nums.reduce((sum,n,i)=>sum+n*entries[i][2],0);
 b.forEach(el=>el.disabled=$('late').checked);
 const B=$('late').checked?0:b.reduce((sum,el)=>sum+value(el),0);
 const penalty=value(f[0])*10+value(f[1])*20;
 $('total').textContent=$('invalid').checked?'无成绩':ok?Math.max(0,A+B-penalty):'—';
 $('math').textContent=$('invalid').checked?'本场不计分':ok?'场上 '+A+' ＋ 报告 '+B+' − 罚分 '+penalty:'请检查数量，完整回收 ≤ 卷取 ≤ 取下。';
}
$('score').oninput=calculate;
$('score').onchange=e=>{if(e.target.type==='number')e.target.value=value(e.target);calculate()};
$('clear').onclick=()=>{for(const el of $('score').querySelectorAll('input')){if(el.type==='number')el.value=0;else el.checked=false}calculate()};
$('fill').onclick=()=>{
 pause();
 const {out,taken,recovered:done,back}=state;
 [out,taken,done,done,back].forEach((v,i)=>a[i].value=v);calculate();
 $('fill').textContent='已按终场填入';
 setTimeout(()=>$('fill').textContent='填入当前演示',1700);
};
calculate();
