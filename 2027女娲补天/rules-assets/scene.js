"use strict";

// Field coordinates are in decimetres. The second plan coordinate points south.
function makeScene(canvas, chooseArea, live = false, hoverArea) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, live ? 1.25 : 2));
  renderer.shadowMap.enabled = !live;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const world = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-100, 100, 100, -100, 1, 650);
  const sun = new THREE.DirectionalLight(0xfff4df, 2.05);
  sun.position.set(5, 135, 106);
  sun.target.position.set(55, 0, 55);
  Object.assign(sun.shadow.camera, { left: -84, right: 84, top: 84, bottom: -84, near: 1, far: 260 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = .045;
  sun.shadow.bias = -.00012;
  sun.castShadow = true;
  world.add(sun, sun.target, new THREE.HemisphereLight(0xf3f9ff, 0xb0b7af, 1.82));

  const cube = new THREE.BoxGeometry();
  const cylinder = new THREE.CylinderGeometry(.5, .5, 1, 40);
  const paint = new Map();
  const targets = [];
  const liveTargets = [];
  const red = 0xc83f3b;
  const blue = 0x3368c1;
  const ivory = 0xfff8db;
  const graphite = 0x243d40;
  const teamColor = team => team === "red" ? red : blue;
  function mesh(geometry, color, parent, x, y, z, width, height, depth, area) {
    if (!paint.has(color)) paint.set(color, new THREE.MeshStandardMaterial({ color, roughness: .74 }));
    const object = new THREE.Mesh(geometry, paint.get(color));
    object.position.set(x, y, z);
    object.scale.set(width, height, depth);
    object.receiveShadow = true;
    object.castShadow = height > .15;
    parent.add(object);
    if (area) {
      object.userData.area = area;
      targets.push(object);
    }
    return object;
  }
  function block(x, z, bottom, w, d, h, color, area, parent = world) {
    return mesh(cube, color, parent, x, bottom + h / 2, z, w, h, d, area);
  }
  function disk(x, z, bottom, diameter, height, color, parent = world) {
    return mesh(cylinder, color, parent, x, bottom + height / 2, z, diameter, height, diameter);
  }
  function pad(x, z, y, w, d, color, area) {
    return block(x, z, y, w, d, .035, color, area);
  }
  function towerSite(x, z, y, area = "towers") {
    pad(x, z, y, 5, 5, 0x256348, area);
    for (const delta of [-1.95, 1.95]) {
      pad(x + delta, z, y + .04, .085, 3.98, ivory);
      pad(x, z + delta, y + .04, 3.98, .085, ivory);
    }
  }

  const stock = [];
  const caps = [];
  function parcel(parent, color) {
    const group = new THREE.Group();
    parent.add(group);
    block(0, 0, 0, 3.45, 3.45, 3.46, color, null, group);
    block(0, 0, 3.46, .36, 3.46, .035, 0xf0d6b2, null, group);
    return group;
  }
  function cap(parent, color, upright) {
    const group = new THREE.Group();
    parent.add(group);
    for (const side of [0, 1]) {
      const tint = side ? color : color === red ? blue : red;
      if (upright) block(0, 0, side, 2, 2, 1, tint, null, group);
      else block(side - .5, 0, 0, 1, 2, 2, tint, null, group);
    }
    return group;
  }

  block(55, 55, -2.1, 111.4, 111.4, 2, graphite);
  for (const edge of [-.25, 110.25]) {
    block(edge, 55, -.1, .5, 111, .9, 0x624939);
    block(55, edge, -.1, 110, .5, .9, 0x624939);
  }
  for (const team of ["red", "blue"]) {
    const left = team === "red";
    const x = n => left ? n : 110 - n;
    const tint = teamColor(team);
    block(x(27.5), 55, -.1, 55, 110, .1, left ? 0xf3d4cd : 0xbadce9, "ground");
    pad(x(10), 5, 0, 20, 10, left ? 0xffb94c : 0x48acde, "storage");
    for (let i = 0; i < 12; i++) {
      const box = parcel(world, tint);
      box.position.set(x(2.4 + (i % 5) * 3.8), i >= 10 ? 3.54 : .04, 2.65 + Math.floor((i % 10) / 5) * 4.4);
      stock.push({ box, team, index: i });
    }
    for (const start of [3.5, 11.5]) pad(x(start), 106.5, 0, 7, 7, tint, "starts");
    const level = left ? 0xe6ad93 : 0x8ccdd1;
    block(x(40), 55, 0, 30, 60, 6, level, "l1");
    for (const z of [25, 85]) block(x(40), z, 6, 30, .45, .5, 0x797e72);
    for (const [z, length] of [[44, 38], [79, 12]]) block(x(25), z, 6, .4, length, .5, 0x797e72);
    pad(x(36.2), 28.5, 6, 7, 7, tint, "retry");
    const ramp = new THREE.BufferGeometry();
    ramp.setAttribute("position", new THREE.Float32BufferAttribute([
      -5,0,0, 5,0,0, -5,6,35, 5,6,35, -5,0,35, 5,0,35
    ], 3));
    ramp.setIndex([0,2,1, 1,2,3, 0,4,2, 1,3,5, 4,5,2, 5,3,2]);
    ramp.computeVertexNormals();
    mesh(ramp, left ? 0xc4887a : 0x72a9c3, world, x(20), 0, 28, 1, 1, 1, "transit");
    block(x(20), 68, 0, 10, 10, 6, left ? 0xe89f3d : 0x4ca5cf, "exchange");
    for (let step = 0; step < 3; step++) {
      block(x(20), 80.5 - step * 3, 0, 10, 3, (step + 1) * 1.5, level, "transit");
    }
    block(x(38.5), 55, 6, 3, 10, 1.5, level, "l2");
    for (const tower of TOWER_POSITIONS) towerSite(x(tower.mark[0]), tower.mark[1], tower.level === 1 ? 6 : 9);
  }
  block(55, 55, 6, 30, 30, 3, 0xb8beb4, "l2");
  for (const z of [28.75, 81.25]) {
    pad(55, z, 6, 10, 7.5, isSkills ? 0xb7bbae : 0xffedb6, "commons");
    if (!isSkills) towerSite(55, z < 55 ? 27.6 : 82.4, 6.05, "commons");
  }
  for (const [start, end, height] of [[0,10,0],[20,25,0],[25,40,6],[70,85,6],[85,91.5,0],[103.5,110,0]]) {
    if (!isSkills && height && (start === 25 || end === 85)) {
      block(55, start === 25 ? 36.25 : 73.75, height, .3, 7.5, .5, 0x7a796a);
    } else block(55, (start + end) / 2, height, .3, end - start, .5, 0x7a796a);
  }
  pad(55, 15, 0, 10, 10, 0xe6deb8, "stone");
  pad(55, 97.5, 0, 12, 12, 0xabb2a8, "caps");
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      if ((row + col) % 2 || (row === 2 && col === 2) || (isSkills && col === 2)) continue;
      const [x, z] = capTile(row, col);
      const piece = cap(world, col < 2 ? red : blue, false);
      piece.position.set(x, .05, z);
      if (row % 2 === 0) piece.rotation.y = Math.PI / 2;
      caps.push({ piece, row, col });
    }
  }
  if (isSkills) {
    for (const [z, h, length] of [[15, 0, 10], [55, 9, 30], [97.5, 0, 12]]) pad(55, z, h + .055, .45, length, 0xffffff);
  }
  for (const [z, bottom, h, area] of [[15, 0, 5, "stone"], [55, 9, 8, "center"]]) {
    mesh(cylinder, 0x825839, world, 55, bottom + h / 2, z, 2.7, h, 2.7, area);
    disk(55, z, bottom + h - .36, 2.75, .36, 0xf5c376);
    disk(55, z, bottom + h, 1.85, .04, 0x554434);
  }
  const stone = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20),
    new THREE.MeshStandardMaterial({ color: 0xffbb20, metalness: .32, roughness: .26 }));
  stone.castShadow = true;
  stone.visible = !isSkills;
  world.add(stone);

  function robot(name, color) {
    const body = new THREE.Group();
    world.add(body);
    block(0, 0, .48, 5.7, 5.7, 3.8, color, null, body);
    block(0, 0, 3.6, 5.78, 5.78, .27, ivory, null, body);
    block(0, 0, 4.28, 4.8, 4.8, .23, graphite, null, body);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        const wheel = mesh(cylinder, graphite, body, side * 2.78, .94, end * 1.8, 1.88, .72, 1.88);
        wheel.rotation.z = Math.PI / 2;
      }
    }
    const badge = document.createElement("canvas");
    badge.width = 180;
    badge.height = 108;
    const ctx = badge.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(0, 0, 180, 94, 26);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(6, 6, 168, 82, 20);
    ctx.fill();
    ctx.font = "bold 61px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.fillText(name, 90, 69);
    const texture = new THREE.CanvasTexture(badge);
    texture.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, depthWrite: false }));
    label.renderOrder = 10;
    body.add(label);
    return { body, label };
  }
  const tr = robot("TR", "#d64b21");
  const br = robot("BR", "#2359b1");
  const matchBots = [];
  const matchPieces = {};
  const matchLines = [];
  if (!isSkills) {
    for (const team of ["red","blue"]) {
      for (const role of ["TR","BR"]) {
        matchBots.push(robot(role,matchColors[team]));
        const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({
          color:matchColors[team],dashSize:role==="TR"?1.5:3,gapSize:.7,transparent:true,depthTest:false
        }));
        line.renderOrder=3;
        world.add(line);
        matchLines.push(line);
      }
      matchPieces[team] = {
        box:Array.from({length:12},()=>parcel(world,teamColor(team))),
        cap:Array.from({length:live?12:5},()=>cap(world,teamColor(team),true))
      };
    }
  }
  const payloads = {};
  for (const team of ["red", "blue"]) {
    const color = teamColor(team);
    payloads[team] = {
      towers: TOWER_POSITIONS.map(() => [parcel(world, color), parcel(world, color), cap(world, color, true)]),
      pieces: Array.from({ length: 4 }, () => [parcel(world, color), parcel(world, color), cap(world, color, false)]),
      load: [parcel(world, color), parcel(world, color), cap(world, color, false)]
    };
  }

  function elevation([x, z]) {
    const edge = Math.min(x, 110 - x);
    if (edge >= 40 && z >= 40 && z <= 70) return 9;
    if (edge >= 37 && z >= 50 && z <= 60) return 7.5;
    if (edge >= 25 && z >= 25 && z <= 85) return 6;
    if (edge < 15 || edge > 25 || z < 28 || z > 82) return 0;
    if (z <= 63) return (z - 28) * 6 / 35;
    return z <= 73 ? 6 : 1.5 * Math.ceil((82 - z) / 3);
  }
  function point(plan, h = 0) {
    return new THREE.Vector3(frame.team === "red" ? plan[0] : 110 - plan[0], elevation(plan) + h, plan[1]);
  }
  const routes = [TR_SQUARE, BR_SQUARE].map(color => {
    const path = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({
      color, dashSize: 1.4, gapSize: .65, depthTest: false, transparent: true, opacity: .88
    }));
    path.renderOrder = 3;
    world.add(path);
    return path;
  });
  let lastStage, lastTeam, frame;
  function updateRoute() {
    const { stage, team, preview } = frame;
    const route = stage.role === "准备" ? preview : stage;
    [route.tr, route.br].forEach((path, index) => {
      const line = routes[index];
      line.visible = path.length > 1 && frame.routes;
      if (path.length < 2 || (lastStage === stage && lastTeam === team)) return;
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry().setFromPoints(path.map(p => point(p, .3)));
      line.computeLineDistances();
    });
    lastStage = stage;
    lastTeam = team;
  }
  const clamp = value => Math.max(0, Math.min(1, value));
  function lift(start, end, progress) {
    const t = clamp(progress);
    const position = start.clone().lerp(end, t * t * (3 - 2 * t));
    position.y += Math.sin(Math.PI * t) * 3;
    return position;
  }
  function place(object, position) {
    object.visible = true;
    object.position.copy(position);
  }

  function drawMatch(snapshot) {
    const absolute = ([plan,h])=>new THREE.Vector3(plan[0],elevation(plan)+h,plan[1]);
    snapshot.robots.forEach((bot,index)=>{
      const model = matchBots[index];
      model.body.position.copy(absolute([bot.pos,0]));
      model.clearance=6;
      if (live) {
        matchLines[index].visible=false;
        if (bot.load.length) model.clearance=bot.load.length>1?13:10;
        return;
      }
      const route=(frame.stage.time===0?frame.preview:frame.stage).paths[index];
      const line=matchLines[index];
      line.visible=frame.routes && travelLength(route)>.01;
      if (lastStage!==frame.stage) {
        line.geometry.dispose();
        line.geometry=new THREE.BufferGeometry().setFromPoints(route.map(p=>absolute([p,.32])));
        line.computeLineDistances();
      }
    });
    lastStage=frame.stage;
    for (const entry of stock) entry.box.visible=entry.index<snapshot.scores[entry.team].stock;
    for (const {piece,row,col} of caps) piece.visible=!snapshot.tiles.some(([r,c])=>row===r && col===c);
    stone.position.copy(absolute([STONE_BASE,6]));
    if (live) {
      liveTargets.length=0;
      for (const {box} of stock) {
        if (box.visible) {
          box.userData.area="storage";
          liveTargets.push(box);
        }
      }
      for (const {piece} of caps) {
        if (piece.visible) {
          piece.userData.area="caps";
          liveTargets.push(piece);
        }
      }
      if (snapshot.stone==="ground") {
        stone.userData.area="stone";
        liveTargets.push(stone);
      }
      for (const {piece,at,settled,rotation} of snapshot.objects) {
        const ball=piece.kind==="stone";
        const obj=ball?stone:matchPieces[piece.owner][piece.kind][piece.index];
        const pos=absolute(at);
        if (ball) pos.y+=1;
        if (piece.kind==="cap") {
          const tilt=settled?rotation*Math.PI:Math.PI/2;
          obj.rotation.z=tilt;
          pos.y+=1-Math.cos(tilt)+Math.sin(tilt)*(settled?1.7:0);
          pos.x+=Math.sin(tilt);
        }
        if (settled && !ball) {
          obj.userData.mark=at[0];
          liveTargets.push(obj);
        }
        place(obj,pos);
      }
      return;
    }
    for (const {piece,at,previous,t,rotation} of snapshot.objects) {
      const ball=piece.kind==="stone";
      const object=ball?stone:matchPieces[piece.team][piece.kind][piece.index];
      let from;
      if (previous) from=absolute(previous);
      else if (ball) from=absolute([STONE_BASE,5]);
      else if (piece.tile) from=absolute([capTile(...piece.tile),0]);
      else from=stock.find(box=>box.team===piece.team && box.index===piece.index).box.position;
      const position=lift(from,absolute(at),t);
      if (ball) position.y+=1;
      if (piece.kind==="cap") {
        const turn=snapshot.time>=piece.placed-1 ? (1-t)*Math.PI/2+Math.PI*rotation : Math.PI/2;
        object.rotation.z=turn;
        position.y+=1-Math.cos(turn)+Math.abs(Math.sin(Math.PI*rotation))*2;
        position.x+=Math.sin(turn);
      }
      place(object,position);
      const index=piece.team==="red"?0:2;
      if (snapshot.time<piece.delivered) matchBots[index].clearance=13;
      if (snapshot.time>=piece.receive && snapshot.time<piece.placed) matchBots[index+1].clearance=12;
    }
  }

  function updateObjects() {
    const { stage, state, team, progress: p } = frame;
    for (const items of Object.values(payloads)) {
      for (const object of [...items.towers.flat(), ...items.pieces.flat(), ...items.load]) object.visible = false;
    }
    for (const robot of matchBots) robot.body.visible=!!stage.duel;
    for (const pieces of Object.values(matchPieces)) {
      for (const object of [...pieces.box,...pieces.cap]) object.visible=false;
    }
    tr.body.visible=br.body.visible=!stage.duel;
    if (stage.duel) {
      for (const path of routes) path.visible=false;
      drawMatch(state);
      return;
    }
    for (const path of matchLines) path.visible=false;
    if (state.objects) {
      tr.body.position.copy(point(state.tr));
      br.body.position.copy(point(state.br));
      for (const item of stock) item.box.visible = item.index < (item.team === team ? state.stock : 10);
      for (const { piece, row, col } of caps) {
        piece.visible = !state.caps.some(([r,c]) => row === r && col === (team === "red" ? c : 4-c));
      }
      if (!isSkills) stone.position.copy(point(STONE_BASE, 6));
      const { towers, pieces } = payloads[team];
      TOWER_POSITIONS.forEach((tower, index) => {
        for (let j = 0; j < (state.gates[tower.id] || 0); j++) {
          place(towers[index][j], point(tower.mark, .05 + j * 3.5));
        }
      });
      tr.clearance = br.clearance = 6;
      for (const { piece, location, at, previous, t } of state.objects) {
        const ball = piece.kind === "stone";
        const object = ball ? stone : pieces[piece.tower][piece.level];
        const toWorld = ([plan, height, shift]) => {
          const pos = point(plan, height + (ball ? 1 : 0));
          pos.x += team === "red" ? shift : -shift;
          return pos;
        };
        let from;
        if (previous) from = toWorld(previous);
        else if (ball) from = point(STONE_BASE, 6);
        else if (piece.tile) from = point(capTile(...piece.tile));
        else from = stock.find(entry => entry.team === team && entry.index === piece.index).box.position;
        place(object, lift(from, toWorld(at), t));
        if (piece.kind === "cap") {
          object.rotation.z = location === "target" ? Math.PI / 2 * t : 0;
          object.position.y += Math.sin(object.rotation.z);
          object.position.x += 1 - Math.cos(object.rotation.z);
        }
        if (location === "tr") tr.clearance = 12;
        if (location === "br") br.clearance = 12;
      }
      updateRoute();
      return;
    }
    const cargo = stage.cargo || {};
    const { trPoint, brPoint, spare } = robotPose(stage, p);
    tr.body.position.copy(point(trPoint));
    br.body.position.copy(point(brPoint));
    const trDeck = tr.body.position.clone();
    const brDeck = br.body.position.clone();
    trDeck.y += 4.55;
    brDeck.y += 4.55;
    const atStock = (cargo.tr === "collect" && p >= .36) || (cargo.tr === "collect-base" && p >= .85);
    const remaining = atStock ? stage.after.stock : state.stock;
    for (const entry of stock) entry.box.visible = entry.index < (entry.team === team ? remaining : 10);
    for (const { piece, row, col } of caps) {
      const taken = cargo.tr === "collect" && p >= .9 ? stage.after.caps : state.caps;
      piece.visible = !taken.some(([r, c]) => row === r && col === (team === "red" ? c : 4 - c));
    }
    const { towers, load } = payloads[team];
    const drop = point([23, 66]);
    const capDrop = point([23, 70.8]);
    const stack = (position, index) => position.clone().add(new THREE.Vector3(0, index * 3.5, 0));
    TOWER_POSITIONS.forEach((tower, i) => {
      const layers = state.gates[tower.id] || 0;
      for (let j = 0; j < layers; j++) place(towers[i][j], stack(point(tower.mark, .05), j));
    });
    if (atStock) {
      const batch = stock.filter(entry => entry.team === team && entry.index >= remaining && entry.index < stage.before.stock);
      batch.forEach(({ box }, index) => {
        const t = cargo.tr === "collect" ? (p - .36) / .12 : (p - .85) / .15;
        place(load[index], lift(box.position, stack(trDeck, index), t));
      });
      if (cargo.tr === "collect" && p >= .9) {
        const [row, col] = stage.after.caps.at(-1);
        place(load[2], lift(point(capTile(row, col)), stack(trDeck, 2), (p - .9) / .1));
      }
    }
    if (cargo.tr === "parts") {
      load.forEach((object, index) => {
        const target = index === 2 ? capDrop : stack(drop, index);
        place(object, lift(stack(trDeck, index), target, (p - .78) / .22));
      });
    }
    if (cargo.br === "base" && p < 1) {
      const tower = TOWER_POSITIONS.find(item => item.id === stage.focus);
      place(load[2], capDrop);
      for (let j = 0; j < 2; j++) {
        const target = stack(point(tower.mark, .05), j);
        const from = lift(stack(drop, j), stack(brDeck, j), p / .14);
        place(load[j], lift(from, target, (p - .72 - j * .14) / .14));
      }
    }
    if (cargo.br === "top" && p < 1) {
      const tower = TOWER_POSITIONS.find(item => item.id === stage.focus);
      const from = lift(capDrop, brDeck, (p - .33) / .12);
      const top = towers[TOWER_POSITIONS.indexOf(tower)][2];
      place(top, lift(from, point(tower.mark, 7.05), (p - .78) / .22));
    }
    if (spare || state.spare) {
      const hand = lift(trDeck, brDeck, (p - .62) / .14);
      place(load[0], state.spare ? point([33, 64]) : lift(hand, point([33, 64]), (p - .91) / .09));
    }
    if (!isSkills) {
      const ground = point(STONE_BASE, 6);
      const center = point(CENTER_BASE, 9);
      trDeck.y += 1;
      brDeck.y += 1;
      if (cargo.tr === "stone-pickup") stone.position.copy(lift(ground, trDeck, (p - .85) / .15));
      else if (cargo.tr === "stone") stone.position.copy(lift(trDeck, brDeck, (p - .78) / .22));
      else if (cargo.br === "stone") stone.position.copy(lift(brDeck, center, (p - .72) / .28));
      else stone.position.copy(state.stone === "center" ? center : ground);
    }
    tr.clearance = atStock || (cargo.tr === "parts" && p < .93) || (spare && p < .76) ? 14 : 6;
    br.clearance = cargo.br === "base" && p < .96 ? 12 : 6;
    updateRoute();
  }

  const select = document.getElementById("camera");
  const defaults = { yaw: -.48, pitch: .69, zoom: 1 };
  const view = { ...defaults };
  const center = new THREE.Vector3(55, 2, 55);
  const offset = new THREE.Vector3();
  let unit;
  let redraw=0;
  function render(){
    if(!live)return renderNow();
    if(!redraw)redraw=requestAnimationFrame(renderNow);
  }
  function renderNow() {
    if(redraw)cancelAnimationFrame(redraw);
    redraw=0;
    if (!frame || canvas.hidden || !canvas.clientHeight) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.floor(width * renderer.getPixelRatio()) || canvas.height !== Math.floor(height * renderer.getPixelRatio())) {
      renderer.setSize(width, height, false);
    }
    const dx = Math.sin(view.yaw);
    const dz = Math.cos(view.yaw);
    const cos = Math.cos(view.pitch);
    const sin = Math.sin(view.pitch);
    const span = 111.5 * (Math.abs(dx) + Math.abs(dz));
    unit = Math.max((span + 9) / width, (span * sin + 22 * cos + 9) / height) / view.zoom;
    const visibleBots=frame.stage.duel?matchBots:[tr,br];
    const startIndex=frame.stage.duel && frame.team==="blue"?2:0;
    const focus = select.value === "free" ? center.clone().add(offset) :
      visibleBots[startIndex+(select.value==="br"?1:0)].body.position.clone().add(new THREE.Vector3(0, 4, 0));
    camera.position.copy(focus).addScaledVector(new THREE.Vector3(dx * cos, sin, dz * cos), 310);
    camera.lookAt(focus);
    camera.right = width * unit / 2;
    camera.left = -camera.right;
    camera.top = height * unit / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    const size = Math.max(5, unit * (width < 420 ? 26 : 35));
    for (const { label, clearance } of visibleBots) {
      label.scale.set(size, size * .6, 1);
      label.position.set(0, clearance, 0).addScaledVector(new THREE.Vector3(-dx * sin, cos, -dz * sin), size * .38);
    }
    camera.updateMatrixWorld();
    const screen = robot => robot.body.position.clone().add(robot.label.position).project(camera);
    const occupied=[];
    for (const model of visibleBots) {
      let pos=screen(model);
      for (let attempt=0;attempt<visibleBots.length;attempt++) {
        if (!occupied.some(other=>Math.abs(other.x-pos.x)*width*unit/2<size && Math.abs(other.y-pos.y)*height*unit/2<size*.56)) break;
        model.label.position.addScaledVector(new THREE.Vector3(-dx*sin,cos,-dz*sin),size*.6);
        pos=screen(model);
      }
      occupied.push(pos);
    }
    renderer.render(world, camera);
    if(live && hoverEvent)showHover();
  }

  function reset() {
    select.value = "free";
    Object.assign(view, defaults);
    offset.set(0, 0, 0);
    render();
  }
  function zoom(factor) {
    view.zoom = Math.max(.72, Math.min(6, view.zoom * factor));
    render();
  }
  function rotate(x, y) {
    view.yaw -= x * .009;
    view.pitch = Math.min(1.54, Math.max(.14, view.pitch + y * .008));
    render();
  }
  function pan(x, y) {
    if (select.value !== "free") return;
    const distance = -unit * y / Math.max(.3, Math.sin(view.pitch));
    offset.x += -Math.cos(view.yaw) * x * unit + Math.sin(view.yaw) * distance;
    offset.z += Math.sin(view.yaw) * x * unit + Math.cos(view.yaw) * distance;
    offset.clampLength(0, 100);
    render();
  }
  select.addEventListener("change", () => {
    if (select.value === "free") reset();
    else {
      view.zoom = 2.6;
      render();
    }
  });
  document.getElementById("home-view").onclick = reset;
  document.getElementById("zoom-in").onclick = () => zoom(1.25);
  document.getElementById("zoom-out").onclick = () => zoom(.8);
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    zoom(Math.exp(-event.deltaY * .002));
  }, { passive: false });
  canvas.addEventListener("keydown", event => {
    const moves = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] };
    if (moves[event.key]) rotate(...moves[event.key]);
    else if (event.key === "+" || event.key === "=") zoom(1.2);
    else if (event.key === "-") zoom(1 / 1.2);
    else if (event.key === "Home") reset();
    else return;
    event.preventDefault();
  });
  const pointers = new Map();
  const gap = () => {
    const [a, b] = pointers.values();
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  let origin,hoverEvent,hoverFrame;
  const outline=live&&document.querySelector('#target-outline polygon');
  function pick(event){
    const bounds=canvas.getBoundingClientRect();
    const ray=new THREE.Raycaster();
    ray.setFromCamera({x:(event.clientX-bounds.left)*2/bounds.width-1,
      y:1-(event.clientY-bounds.top)*2/bounds.height},camera);
    const part=ray.intersectObjects(liveTargets,true)[0];
    const hit=ray.intersectObjects(targets,false)[0];
    if(part&&(!hit||part.distance<=hit.distance)){
      const group=part.object===stone?stone:part.object.parent;
      return [group.userData.area||'towers',group.userData.mark||[part.point.x,part.point.z]];
    }
    if(hit)return [hit.object.userData.area,[hit.point.x,hit.point.z]];
  }
  // Project the outer silhouette of the selected volume into the SVG overlay.
  function silhouette([x,z,w,d,low=elevation([x,z]),high=low]){
    const points=[];
    for(const y of new Set([low,high]))for(const i of [-1,1])for(const j of [-1,1]){
      const p=new THREE.Vector3(x+i*w/2,y,z+j*d/2).project(camera);
      points.push([(p.x+1)*canvas.clientWidth/2,(1-p.y)*canvas.clientHeight/2]);
    }
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    function chain(list){
      const out=[];
      for(const p of list){
        while(out.length>1){
          const a=out.at(-2),b=out.at(-1);
          if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;
          out.pop();
        }
        out.push(p);
      }
      out.pop();
      return out;
    }
    return chain(points).concat(chain(points.reverse())).join(' ');
  }
  function showHover(){
    if(hoverFrame)cancelAnimationFrame(hoverFrame);
    hoverFrame=0;
    const hit=hoverEvent&&pick(hoverEvent);
    const target=hit&&hoverArea(...hit);
    const points=target?silhouette(target):'';
    if(outline.getAttribute('points')===points)return;
    outline.setAttribute('points',points);
    canvas.style.cursor=target?'pointer':'';
  }
  function clearHover(){
    if(!live)return;
    hoverEvent=null;
    showHover();
  }
  if(live)canvas.onpointerleave=clearHover;
  canvas.oncontextmenu = event => event.preventDefault();
  canvas.onpointerdown = event => {
    clearHover();
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, event);
    origin = pointers.size === 1 && event.button === 0 ? event : null;
  };
  canvas.onpointermove = event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) {
      if(live&&event.pointerType!=='touch'){
        hoverEvent=event;
        if(!hoverFrame)hoverFrame=requestAnimationFrame(showHover);
      }
      return;
    }
    const distance = pointers.size === 2 ? gap() : 0;
    pointers.set(event.pointerId, event);
    const x = event.clientX - previous.clientX;
    const y = event.clientY - previous.clientY;
    if (origin && Math.hypot(event.clientX - origin.clientX, event.clientY - origin.clientY) > 4) origin = null;
    if (distance) {
      zoom(gap() / distance);
      pan(x / 2, y / 2);
    } else if (live && select.value==="free" && event.buttons!==2 && !event.shiftKey) pan(x,y);
    else if (!live && (event.shiftKey || event.buttons === 2)) pan(x, y);
    else rotate(x, y);
  };
  if (live) {
    canvas.ondblclick = event => {
      const bounds=canvas.getBoundingClientRect();
      const ray=new THREE.Raycaster();
      ray.setFromCamera({x:(event.clientX-bounds.left)*2/bounds.width-1,
        y:1-(event.clientY-bounds.top)*2/bounds.height},camera);
      const hit=ray.intersectObjects(targets,false)[0];
      if (!hit) return;
      select.value="free";
      offset.copy(hit.point).sub(center);
      render();
    };
  }
  canvas.onpointercancel = event => {
    pointers.delete(event.pointerId);
    origin = null;
  };
  canvas.onpointerup = event => {
    pointers.delete(event.pointerId);
    if (!origin) return;
    origin = null;
    if(live){
      const hit=pick(event);
      if(hit)chooseArea(...hit,event);
      if(event.pointerType!=='touch'){hoverEvent=event;showHover();}
      return;
    }
    const bounds = canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera({
      x: (event.clientX - bounds.left) * 2 / bounds.width - 1,
      y: 1 - (event.clientY - bounds.top) * 2 / bounds.height
    }, camera);
    const hit = ray.intersectObjects(targets, false)[0];
    if (hit) chooseArea(hit.object.userData.area);
  };
  new ResizeObserver(render).observe(canvas);
  return next => {
    frame = next;
    updateObjects();
    renderNow();
  };
}
