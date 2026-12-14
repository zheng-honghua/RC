"use strict";

// All distances use the same decimetre grid as the two field renderers.
function travelLength(path) {
  return path.slice(1).reduce((sum, point, i) =>
    sum + Math.hypot(point[0] - path[i][0], point[1] - path[i][1]), 0);
}

function strategy(skills, batches, name, rates, {serial = false, closeFirst = false} = {}) {
  const jobs = [];
  const pieces = [];
  const queue = [];
  const slots = [[23.2, 65.6], [23.2, 70.1]];
  const capOrder = [[0, 0], [2, 0], [4, 0], [3, 1]];
  const approach = [20, 88.8];
  const north = [20, 23];
  const ramp = [20, 28];
  const stair = [20, 83];
  const depot = [13, 13];
  const buffer = [47.5, 97.5];
  const pickup = [51, 15];
  const station = [28.5, 68];
  const order = skills ? [3, 2, 1, 0] : [3, 0];
  const routes = [
    [[33, 79.2]],
    [[33, 58], [33, 29]],
    [[34.8, 55], [48, 55], [48, 44]],
    [[34.8, 55], [48, 55], [48, 65.8]]
  ];
  const bases = [routes[0], routes[1], [[33, 58], [36, 42.5]], [[36, 67.5]]];
  const allMixed = batches.every(n => n === 2);
  const tr = { time: 0, pos: TR_START, moves: [], distance: 0, speed: rates.tr };
  const br = { time: 0, pos: BR_START, moves: [], distance: 0, speed: rates.br };
  let blockCount = 0;
  let capCount = 0;
  let fullTime = 0;
  let score = 0;
  let towers = 0;
  const scores = [];
  function credit(time, amount, tower = false) {
    scores.push({ time, amount, tower });
  }
  function move(bot, path, delay = 0) {
    if (!path.length) return;
    const route = [bot.pos, ...path];
    const length = travelLength(route) / 10;
    const start = bot.time;
    bot.time += length / bot.speed + delay;
    bot.moves.push({ start, end: bot.time, route });
    bot.distance += length;
    bot.pos = path.at(-1);
  }
  function note(time, role, title, detail, ref) {
    jobs.push({ time, role, title, detail, ref });
  }
  function collect(count, kind) {
    for (let i = 0; i < count; i++) {
      const piece = { kind, index: kind === "box" ? 9 - blockCount++ : capCount++, pick: tr.time };
      if (kind === "cap") piece.tile = capOrder[piece.index];
      pieces.push(piece);
      tr.time += rates.handle;
    }
  }
  function send(boxes, index) {
    const caps = 3 - boxes;
    const load = pieces.length;
    if (boxes) {
      if (index) move(tr, [[20, 63], ramp, north, depot], rates.ramp);
      else move(tr, [[9, 90], [10, 20], depot]);
      collect(boxes, "box");
    }
    if (caps) {
      if (boxes) move(tr, [[10, 23], [10, 85.5], [22, 89.5], buffer]);
      else move(tr, [stair, approach, buffer], rates.stair);
      collect(caps, "cap");
      move(tr, [approach, stair, [20, 73], TRANSFER], rates.stair);
    } else move(tr, [north, ramp, [20, 63], TRANSFER], rates.ramp);
    const batch = pieces.slice(load);
    // Leave room for a box from the preceding batch in the second stack.
    const outstanding = pieces.slice(0, load).filter(item => item.receive !== undefined);
    for (const piece of outstanding) tr.time = Math.max(tr.time, piece.receive + rates.handle);
    const start = tr.time;
    tr.time += rates.handle;
    const floorSlots = queue.length ? [3, 0, 1] : [0, 1, 2];
    batch.forEach((piece, i) => {
      piece.slot = i;
      piece.floor = floorSlots[i];
      const underneath = queue.find(other => other.floor === piece.floor - 1);
      piece.floorHeight = piece.floor % 2 ? (underneath.kind === "cap" ? 2 : 3.5) : 0;
      piece.deckHeight = i === 1 && batch[0].kind === "cap" ? 2 : i === 1 ? 3.5 : 0;
      piece.delivery = start;
      piece.ready = tr.time;
      queue.push(piece);
    });
    credit(tr.time, 15);
    note(tr.time, "TR", '第 ' + (index + 1) + ' 批送达', boxes + ' 个大箱、' + caps + ' 个塔顶。' +
      (caps ? '从南侧阶梯上行。' : '从北侧坡道直达传递区。') + '塔件放在区内，BR 自主识别取件。', '竞技 §3.4、§4.4');
  }
  function take(kinds) {
    const load = kinds.map(kind => {
      const index = queue.findIndex(piece => piece.kind === kind);
      if (index < 0) throw new Error('塔件不足');
      return queue.splice(index, 1)[0];
    });
    br.time = Math.max(br.time, ...load.map(piece => piece.ready));
    load.forEach((piece, i) => {
      piece.receive = br.time;
      piece.brHeight = i ? (load[0].kind === "cap" ? 2 : 3.5) : 0;
    });
    br.time += rates.handle;
    return load;
  }
  function capBothL2() {
    const load = take(["cap", "cap"]);
    move(br, routes[2], rates.step);
    for (let j = 0; j < 2; j++) {
      if (j) move(br, [routes[3].at(-1)]);
      Object.assign(load[j], { place: br.time, level: 2, tower: 2 + j });
      br.time += rates.handle;
      credit(br.time, 80, true);
      note(br.time, "BR", TOWER_POSITIONS[2 + j].name + "封顶",
        "一次取两枚塔顶，整机进入 L2，沿本队侧依次封顶，减少一次上下台阶。", "技能 §2.1–2.2 · 竞技 §3.5.4");
    }
    move(br, [[48, 55], [34.8, 55], station], rates.step);
  }
  function build(index, first, count, last = false) {
    const tower = TOWER_POSITIONS[index];
    const top = first + count === 3;
    const route = top ? routes[index] : bases[index];
    const step = top && tower.level === 2 ? rates.step : 0;
    const load = take(Array.from({length: count}, (_, j) => first + j === 2 ? "cap" : "box"));
    move(br, route, step);
    load.forEach((piece, j) => {
      piece.place = br.time;
      piece.level = first + j;
      piece.tower = index;
      br.time += rates.handle;
      credit(br.time, [10, 20, 40][piece.level] * tower.level, piece.level === 2);
    });
    if (top) fullTime = br.time;
    note(br.time, "BR", tower.name + (top ? '封顶' : first ? '放中段' : count === 1 ? '放塔基' : '叠两层'),
      top ? (tower.level === 2 ? 'BR 整机进入 L2 再封顶。' : '塔顶本队色朝上，放稳后释放。') :
      tower.level === 2 ? '从 L1 边缘抬放大箱，省去一次上下 L2。需验证伸距和举升高度。' : '在绿色塔位按顺序放置，投影完全留在边界内。', '竞技 §3.5、§8.1');
    if (!last) move(br, [...route.slice(0, -1).reverse(), station], step);
  }

  note(0, "准备", "两机分工就位", "TR 走外侧通道，BR 从内侧启动格上阶梯。大箱指塔基或中段。", "竞技 §4.1、§11.10");
  move(br, [[20, 90], stair, [20, 73], [20, 68], station], rates.stair);
  note(br.time, "TR + BR", "分路起步", serial ? "BR 先上 L1，TR 随后出发。" : "BR 空载经传递区进入 L1，TR 同时北上取料。两机独立运行。", "竞技 §3.2、§11.10");
  if (serial) tr.time = br.time;
  batches.forEach((boxes, i) => {
    if (serial) tr.time = Math.max(tr.time, br.time);
    send(boxes, i);
    if (allMixed) {
      build(order[i], 0, 2);
      build(order[i], 2, 1, skills && i === 3);
    } else if (skills && batches[1] === 3) {
      if (i === 0) build(3, 0, 2);
      if (i === 1) {
        build(2, 0, 2);
        build(1, 0, 2);
      }
      if (i === 2 && boxes === 2) {
        build(0, 0, 2);
        build(1, 2, 1);
      }
      if (i === 2 && boxes === 0) {
        capBothL2();
        build(1, 2, 1);
      }
      if (i === 3 && boxes === 0) {
        capBothL2();
        build(0, 2, 1, true);
      }
      if (i === 3 && boxes === 2) {
        build(0, 0, 2);
        build(0, 2, 1, true);
      }
    } else {
      const a = order[i - i % 2];
      const b = order[i - i % 2 + 1];
      if (i % 2 === 0) {
        build(a, 0, 2);
        build(b, 0, 1);
      } else if (closeFirst) {
        build(b, 1, 2);
        build(a, 2, 1);
      } else {
        build(a, 2, 1);
        build(b, 1, 2, skills && i === 3);
      }
    }
  });
  if (!skills) {
    if (serial) tr.time = Math.max(tr.time, br.time);
    move(tr, [[20, 63], ramp, north, [29, 18], [46, 15]], rates.ramp);
    tr.time = Math.max(tr.time, fullTime);
    move(tr, [pickup]);
    const stone = { kind: "stone", pick: tr.time, slot: 0 };
    pieces.push(stone);
    tr.time += rates.handle;
    note(tr.time, "TR", "确认资格后取石", "空载前往北侧基座区外。确认两座本队全塔且一座在 L2 后才取石。", "竞技 §3.6、§4.5");
    move(tr, [[29, 18], north, ramp, [20, 63], TRANSFER], rates.ramp);
    stone.floor = 0;
    stone.delivery = tr.time;
    stone.ready = tr.time += rates.handle;
    credit(tr.time, 5);
    queue.push(stone);
    note(tr.time, "TR + BR", "单独交石", "经北坡原路返回，五色石在传递区内交接。", "竞技 §4.4–4.5");
    take(["stone"]);
    move(br, [[34.8, 55], [50.5, 55]], rates.step);
    stone.place = br.time;
    br.time += rates.handle;
    credit(br.time, 250);
    note(br.time, "BR", "五色石落座", "本方案完成目标。比赛继续到 180 秒，可继续建塔或翻转塔顶。", "竞技 §4.2.3、§8.1.5");
  }

  const finish = br.time;
  function position(bot, time) {
    for (const move of bot.moves) {
      if (time < move.start) return move.route[0];
      if (time < move.end) return positionAlong(move.route, (time - move.start) / (move.end - move.start));
    }
    return bot.pos;
  }
  function segment(bot, start, end) {
    const points = [position(bot, start)];
    for (const move of bot.moves) {
      if (move.start >= end || move.end <= start) continue;
      let distance = 0;
      const total = travelLength(move.route);
      move.route.slice(1).forEach((point, i) => {
        distance += travelLength([move.route[i], point]);
        const time = move.start + (move.end - move.start) * distance / total;
        if (time > start && time < end) points.push(point);
      });
    }
    const final = position(bot, end);
    if (travelLength([points.at(-1), final]) > .001) points.push(final);
    return points;
  }
  function sample(time) {
    const gates = {};
    let stock = 10;
    const caps = [];
    const objects = [];
    const trPoint = position(tr, time);
    const brPoint = position(br, time);
    for (const piece of pieces) {
      const { kind, pick, delivery, receive, place, tower, level, slot } = piece;
      if (time < pick) continue;
      if (kind === "box") stock--;
      if (kind === "cap") caps.push(piece.tile);
      const done = time >= place + rates.handle;
      if (done && kind !== "stone") {
        gates[TOWER_POSITIONS[tower].id] = level + 1;
        continue;
      }
      const location = time < delivery ? "tr" : time < receive ? "drop" : time < place ? "br" : "target";
      const target = kind === "stone" ? CENTER_BASE : TOWER_POSITIONS[tower].mark;
      const at = {
        tr: [trPoint, 4.55 + (piece.deckHeight || 0), kind === "stone" ? 0 : slot === 2 ? 1.8 : -1.8],
        drop: [slots[piece.floor >= 2 ? 1 : 0], piece.floorHeight || 0, 0],
        br: [brPoint, 4.55 + piece.brHeight, 0],
        target: [target, kind === "stone" ? 8 : level * 3.5 + .05, 0]
      };
      const previous = location === "target" ? at.br : location === "br" ? at.drop : location === "drop" ? at.tr : null;
      const start = { tr: pick, drop: delivery, br: receive, target: place }[location];
      objects.push({ piece, location, at: at[location], previous, t: Math.min(1, (time - start) / rates.handle) });
    }
    return { tr: trPoint, br: brPoint, stock, caps, gates, objects, stone: !skills && !objects.some(o => o.piece.kind === "stone") ? "ground" : "moving" };
  }
  let previous = 0;
  const steps = jobs.sort((a,b) => a.time - b.time).map(job => {
    const start = previous;
    const end = job.time;
    previous = end;
    const before = { score, towerCount: towers };
    for (const event of scores) {
      if (event.time > start && event.time <= end) {
        score += event.amount;
        if (event.tower) towers++;
      }
    }
    return { ...job, start, sample, tr: segment(tr, start, end), br: segment(br, start, end),
      before, after: { score, towerCount: towers } };
  });
  return { name, finish, fullTime, steps, pieces, distance: tr.distance, batches };
}
