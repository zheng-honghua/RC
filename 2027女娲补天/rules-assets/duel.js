"use strict";

// Scripted match clocks. All four tracks use absolute field coordinates after mirroring.
const matchCases = [
  { title: "丢石追分", stone: "blue", extra: 3, flip: true,
    intro: "蓝队先补天。红队用公共塔、额外搬运和一次 L2 翻顶追分，观察最后 5 分从哪里来。" },
  { title: "多建一塔", stone: "red", extra: 2, fifth: true,
    intro: "红队先拿石，蓝队连续建塔追近。双方各翻一次同一枚塔顶，比较补天与多建两塔的收益。" },
  { title: "公共塔互翻", stone: "blue", extra: 3, flip: true, counter: true,
    intro: "红队翻蓝队 L2 塔顶后，蓝队转向南侧 L1 公共塔。两次翻顶的分差变化不同。" },
  { title: "同分破平", stone: "red", extra: 2, flip: true,
    intro: "蓝队用一次 L2 翻顶、额外建塔与两件搬运追平。观察五色石在同分时如何决定胜负。" }
];
const matchColors = { red: "#be3e31", blue: "#265da8" };
const sideName = team => team === "red" ? "红队" : "蓝队";

function makeMatch(config) {
  const leader = config.stone;
  const chaser = leader === "red" ? "blue" : "red";
  const tracks = [];
  const goods = [];
  const chapters = [];
  const mark = (time, title, detail, ref) => chapters.push({ time, title, detail, ref });
  const mirror = (team, [x, y]) => [team === "blue" ? 110 - x : x, y];
  const station = [29, 68];
  const transfer = [18.2,68];
  const ramp = [[20, 63], [20, 28], [20, 22]];
  const steps = [[20, 87], [20, 81], [20, 73]];
  const stock = [12, 13];
  const publicSouth = { mark: [55,82.4], path: [[34,76], [49.7,80]], level: 1 };
  const publicNorth = { mark: [55,27.6], path: [[33,58], [33,35], [49.7,30]], level: 1 };
  const south = { mark: [27.5,82.5], path: [[33,79]], level: 1 };
  const north = { mark: [27.5,27.5], path: [[33,56], [33,30]], level: 1 };
  const upperSouth = { mark: [42.5,67.5], path: [[34,55],[48,55],[48,66]], level: 2 };
  const upperNorth = { mark: [42.5,42.5], path: [[34,55],[48,55],[48,44]], level: 2 };
  const throughCenter = [[34,55],[48,55],[48,62],[62,62],[62,66]];
  function track(team, role, initial) {
    const moves = [];
    let current = initial;
    function go(start, end, path) {
      if (start < (moves.at(-1)?.end ?? 0)) throw new Error("重叠的机器人动作");
      const route = [current,...path].map(p => mirror(team,p));
      moves.push({ start, end, route });
      current = path.at(-1);
    }
    function at(time) {
      for (const move of moves) {
        if (time < move.start) return move.route[0];
        if (time < move.end) return positionAlong(move.route, (time-move.start)/(move.end-move.start));
      }
      return mirror(team,current);
    }
    const robot = {team,role,go,at,moves};
    tracks.push(robot);
    return robot;
  }
  const teams = {};
  for (const team of ["red","blue"]) {
    const tr = track(team,"tr",TR_START);
    const br = track(team,"br",BR_START);
    const batches = [];
    const own = p => mirror(team,p);
    const drop = [[23.2,65.8],[23.2,65.8],[23.2,70.3]];
    const capTiles = [[2,0],[0,0],[4,0],[1,1],[3,1]];
    let count = 0;
    function deliver(start, end, site, index) {
      const first = index === 0;
      if (start === 73) tr.go(start,start+7,[stock]);
      else tr.go(start,start+7,first ? [[9,89],[10,22],stock] : [...ramp,stock]);
      tr.go(start+9,start+17,[[10,22],[10,86],[23,90],[47.5,97.5]]);
      tr.go(start+18,end-1,[...steps,transfer]);
      const load = [];
      for (let j=0;j<3;j++) {
        const cap = j === 2;
        const piece = {team, kind:cap?"cap":"box", index:cap?index:11-count++,
          pick:start+(cap?17:7+j), delivered:end, slot:j, drop:own(drop[j]),
          level:site.level, target:own(site.mark), flips:[] };
        if (cap) {
          const [row,col] = capTiles[index];
          piece.tile = [row,team === "blue"?4-col:col];
        }
        goods.push(piece);
        load.push(piece);
      }
      batches.push(load);
    }
    function build(index,start,site,detour=false) {
      const load = batches[index];
      const route = site.path;
      const back = [...route.slice(0,-1).reverse(),station];
      if (detour) {
        br.go(start+1,start+3,[[35,76],[48,79]]);
        br.go(start+4,start+5,route);
      } else br.go(start+1,start+5,route);
      br.go(start+7,start+10,back);
      br.go(start+11,start+14,route);
      br.go(start+15,start+18,back);
      load.forEach((p,j) => {
        p.receive = start+(j===2?10:0);
        p.placed = start+[6,7,15][j];
        p.brSlot = j===1?1:0;
      });
    }
    br.go(0,7,[[20,90],...steps,[20,68],station]);
    const site = team==="red" ? publicSouth : south;
    deliver(0,24,site,0);
    build(0,team==="blue"?26:24,site,team==="blue");
    deliver(24,49,upperSouth,1);
    build(1,49,upperSouth);
    tr.go(49,62,[...ramp,[30,18],[46,15]]);
    if (team === leader) {
      tr.go(65,67,[[50.4,15]]);
      tr.go(68,77,[[30,18],[20,22],[20,28],[20,63],transfer]);
      br.go(79,85,[[34,55],[50,55]]);
      br.go(86,91,[[34,55],station]);
      goods.push({team,kind:"stone",pick:67,delivered:78,receive:78,placed:86,
        slot:0,brSlot:0,drop:own(drop[0]),target:CENTER_BASE});
      deliver(78,103,north,2);
      build(2,103,north);
    } else {
      tr.go(66,69,[[33,16],[22,17]]);

      deliver(73,98,north,2);
      build(2,98,north);
      const fourth = config.counter || config.fifth ? upperNorth : publicNorth;
      deliver(98,123,fourth,3);
      build(3,123,fourth);
      if (config.fifth) {
        deliver(123,148,publicNorth,4);
        build(4,148,publicNorth);
      }
      const start = config.fifth?148:123;
      tr.go(start,start+8,[...ramp,stock]);
      tr.go(start+12,start+19,[[20,22],[20,28],[20,63],transfer]);
      for (let i=0;i<config.extra;i++) {
        goods.push({team,kind:"box",index:11-count++,slot:i,drop:own(drop[i]),
          pick:start+8+i,delivered:start+20});
      }
      tr.go(start+20,start+25,[[20,61],[20,43]]);
    }
    teams[team]={br,batches};
  }

  function flip(team, cap, path, start, finish, retreat) {
    const bot = teams[team].br;
    bot.go(start,finish-2,path);
    cap.flips.push({team,start:finish-2,end:finish});
    if (retreat) bot.go(finish,finish+5,[...path.slice(0,-1).reverse(),station]);
  }
  const contested = teams[leader].batches[1][2];
  if (config.fifth) {
    flip(chaser,contested,throughCenter,166,172,true);
    teams[leader].br.go(173,177,[[34,55],[48,55],[48,66]]);
    contested.flips.push({team:leader,start:177,end:179});
  } else {
    flip(chaser,contested,throughCenter,156,168,false);
    if (config.counter) flip(leader,teams.red.batches[0][2],publicSouth.path,168,178,false);
  }

  mark(0,"四机分路","四台机器人同时起步。两台 TR 从外侧去储存区，BR 空载上阶梯。双方独立判断场地状态。","§3.2、§11.10");
  mark(18,"塔顶区同时到达","两队都想取中排塔顶。各取靠近自己的一枚，避免争抢同一件或干扰对方。","§3.4、§6.6");
  mark(24,"各自完成第一批交接","每队运来两箱一顶，TR 放在本队传递区，BR 分两趟接收。每队先得 15 分。","§4.4、§8.1.1");
  mark(33,"南侧公共塔位相遇","红方先在公共位落基。蓝方观察到塔位被占，转往本队南侧专属位，双方均不触碰对方塔基。","§3.5.5、§6.6");
  mark(41,"首塔完成","公共位与专属位的 L1 单塔同为 85 分。红方的公共塔顶后续有被翻转的风险。","§8.1.2–4");
  mark(49,"第二批塔件到位","两台 TR 再送两箱一顶，随后空载前往北侧。两台 BR 分赴本侧的 L2 南角。","§3.4、§4.5");
  mark(64,"双方取得取石资格","双方各有两座全本队色的塔，至少一座在公共区。资格永久有效，之后翻顶不会使其失效。","§3.6.1–2");
  mark(68,"五色石只有一颗",sideName(leader)+"先取石。"+sideName(chaser)+"看到对方已接近基座便退出，不夹抢、不拦路，转向建塔。","§4.5、§6.6");
  mark(78,"单独交石","持石 TR 沿北坡返回，在传递区交给 BR。交接记 5 分，持石期间不带其他用品。","§4.4、§8.1.1");
  mark(86,"补天后继续比赛",sideName(leader)+"放石并脱离，加 250 分。任何一方都不能再动这颗石。双方继续向北侧塔位运料。","§3.6.4–5、§8.1.5");
  mark(118,"两队各补一座专属塔","双方各完成一座 L1 北塔，分差仍为 255 分。落后方需要把新增塔分与翻顶收益分开计算。","§8.1.3");
  mark(138,"追分方再建一塔",sideName(chaser)+(config.counter||config.fifth?"在北侧 L2 再建一塔，含搬运共 155 分。":"完成北侧 L1 公共塔，含搬运共 85 分。"),"§8.1.1–4");
  if (config.fifth) {
    mark(163,"再抢北侧公共位","蓝队完成第五座塔，红队仍领先 15 分。两个备用大箱正送往蓝方传递区。","§3.5、§8.1");
    mark(168,"两箱缩至 5 分","两个额外大箱已在传递区释放，各计 5 分。蓝方仍落后，BR 转向已空出的 L2 南侧。","§3.7.2、§8.1.1");
    mark(172,"蓝队翻顶反超","蓝方只改变红塔的塔顶朝向，红方减 80、蓝方加 80。蓝方随即退出该塔位。","§3.5.8、§8.1.4");
    mark(179,"红队翻回原色","确认蓝方离开后，红队把该塔顶翻回红色，恢复 5 分优势。","§3.5.8、§6.6");
  } else {
    mark(143,"把零散搬运分算进去",sideName(chaser)+"额外送达 "+config.extra+" 个大箱，释放在传递区内。终场保持脱离，每个计 5 分。","附录 2 第 2 项");
    mark(156,"末段选择",config.counter ? "红队落后 85 分，翻 L2 可暂时领先 75 分。但南侧公共塔仍可能被蓝队翻回 80 分分差。" : config.extra===3
      ? "追分方仍落后 155 分。翻一枚 L2 顶可改变 160 分分差，确认目标无人操作后再接近。"
      : "蓝方落后 160 分。一次 L2 翻顶只能追平，想反超还需再送一件有效物品。","§8.1.4、§9.2");
    mark(168,"翻转对方 L2 塔顶",sideName(chaser)+"从 L2 空闲通道绕过中央基座。只翻塔顶，一方加 80 分，另一方减 80 分。","§3.5.8、§8.1.4");
    if (config.counter) mark(178,"蓝队改翻 L1 公共塔","蓝队从自己的 L1 一侧接近南侧公共位，翻动红方塔顶。双方分差改变 80 分，蓝队反超。","§3.5.8、§8.1.4");
  }
  mark(180,"终场核分","停机后核对搬运记录、有效层数与塔顶朝向。同分时先看哪队成功安放五色石。","§8.2、§9.2");

  function sample(time) {
    const robots = tracks.map(bot => ({ ...bot, pos:bot.at(time) }));
    const tally = () => ({delivery:0,build:0,top:0,stone:0,total:0,stock:12});
    const scores = {red:tally(),blue:tally()};
    const tiles = [];
    const objects = [];
    for (const piece of goods) {
      const {team,kind,slot,pick,delivered,receive,placed,target,level} = piece;
      if (time<pick) continue;
      const score = scores[team];
      const ball = kind==="stone";
      if (kind==="cap") tiles.push(piece.tile);
      if (kind==="box") score.stock--;
      if (time>=delivered) score.delivery+=5;
      const tr = robots.find(r=>r.team===team && r.role==="tr").pos;
      const br = robots.find(r=>r.team===team && r.role==="br").pos;
      const truck = [[tr[0]+(ball?0:slot===2?1.8:-1.8),tr[1]],slot===1?(kind==="cap"?6.55:8.05):4.55];
      const base = [piece.drop,slot===1?(kind==="cap"?2:3.5):0];
      const builder = [br,4.55+(piece.brSlot||0)*3.5];
      const final = [target,ball?8:slot*3.5+.08];
      let at = truck, previous = null, start = pick;
      if (time>=delivered-1) { at=base; previous=truck; start=delivered-1; }
      if (time>=receive) { at=builder; previous=base; start=receive; }
      if (time>=placed-1) { at=final; previous=builder; start=placed-1; }
      let owner = team;
      let rotation = 0;
      if (time>=placed) {
        if (ball) score.stone+=250;
        if (kind==="box") score.build+=(slot+1)*10*level;
        if (kind==="cap") {
          for (const flip of piece.flips) {
            rotation += Math.max(0,Math.min(1,(time-flip.start)/(flip.end-flip.start)));
            if (time>=flip.end) owner=flip.team;
            else if (time>=flip.start) owner=null;
          }
          if (owner) scores[owner].top+=40*level;
        }
      }
      objects.push({piece,at,previous,t:Math.min(1,time-start),owner,rotation,settled:time>=placed});
    }
    for (const score of Object.values(scores)) score.total=score.delivery+score.build+score.top+score.stone;
    return {robots,objects,scores,tiles,time,stone:time<67?"ground":"moving",caps:[],gates:{}};
  }
  const final = sample(180).scores;
  const diff = final.red.total-final.blue.total;
  chapters.at(-1).detail = diff ? sideName(diff>0?"red":"blue")+"以 "+Math.abs(diff)+" 分险胜。按终场有效层数、塔顶朝向和搬运记录核分。" :
    "双方同分。根据第 9.2 条，成功安放五色石的"+sideName(leader)+"获胜。";
  return chapters.map((item,i) => {
    const start=chapters[i-1]?.time??0;
    const paths=tracks.map(bot => {
      const path=[bot.at(start)];
      for (const move of bot.moves) {
        if (move.end<=start || move.start>=item.time) continue;
        const length=travelLength(move.route);
        for (let j=1;j<move.route.length;j++) {
          const t=move.start+(move.end-move.start)*travelLength(move.route.slice(0,j+1))/length;
          if (t>start && t<item.time) path.push(move.route[j]);
        }
      }
      path.push(bot.at(item.time));
      return path;
    });
    return {...item,start,sample,paths,duel:true,role:i?"双队对局":"准备"};
  });
}

function selectMatch() {
  stop();
  const config = matchCases[byId("match-case").selectedIndex];
  byId("match-intro").textContent = config.intro;
  steps = makeMatch(config);
  toggleMatchPanels(true);
  rebuildChapters();
  jump(0);
}
function toggleMatchPanels(active) {
  document.body.classList.toggle("duel",active);
  for (const id of ["match-options","match-board","match-totals"]) byId(id).hidden = !active;
  byId("solo-options").hidden = active;
  byId("open-match").setAttribute("aria-pressed",String(active));
  byId("open-solo").setAttribute("aria-pressed",String(!active));
  byId("demo-side").textContent = sideName(state.team)+(active?" · 跟随对象":" · 单队示例");
}
function setupMatches() {
  matchCases.forEach((item,i)=>byId("match-case").add(new Option(item.title,String(i))));
  byId("match-case").onchange = selectMatch;
  byId("endgame").onclick = () => {
    jump(steps.findLastIndex(step => step.time <= 150));
    togglePlayback();
  };
  byId("open-match").onclick = selectMatch;
  byId("open-solo").onclick = selectPlan;
  for (const [id,label] of Object.entries({delivery:"搬运",build:"塔基与中段",top:"塔顶",stone:"安放五色石",total:"合计"})) {
    const row=byId("breakdown").insertRow();
    row.insertCell().textContent=label;
    for(const team of ["red","blue"]) row.insertCell().id=team+"-"+id;
  }
  selectMatch();
}
function showMatchScore({scores,time}) {
  const remaining = Math.ceil(180-time);
  byId("match-time").textContent = "剩余 "+Math.floor(remaining/60)+":"+String(remaining%60).padStart(2,"0");
  for (const team of ["red","blue"]) {
    byId("score-"+team).textContent=sideName(team)+"　"+scores[team].total;
    for (const id of ["delivery","build","top","stone","total"]) byId(team+"-"+id).textContent=scores[team][id];
  }
  const difference = scores.red.total-scores.blue.total;
  const stoneTeam = scores.red.stone ? "红队" : "蓝队";
  byId("margin").textContent = difference
    ? sideName(difference>0?"red":"blue")+(remaining?"领先 ":"胜出 ")+Math.abs(difference)+" 分"
    : remaining ? "双方同分" : "同分 · "+stoneTeam+"凭五色石获胜";
  byId("match-law").textContent = time < 64 ? "双方尚未取得取石资格" :
    "双方均已取得取石资格"+(time>=86?" · "+stoneTeam+"已补天":"");
}
