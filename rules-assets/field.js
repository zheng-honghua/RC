"use strict";

const TRANSFER = [18.4, 68];
const BR_ENTRY = [29, 68];
const TR_START = [3.5, 106.5];
const BR_START = [11.5, 106.5];
const STORAGE = [10, 12.5];
const STONE_BASE = [55, 15];
const CENTER_BASE = [55, 55];
const TR_SQUARE = "#c44324";
const BR_SQUARE = "#285eb0";
const SIDE_COLORS = { red: "#b63e34", blue: "#315aa4" };
const TOWER_POSITIONS = [
  { id: "l1-near", name: "L1 南侧专属塔", level: 1, mark: [27.5, 82.5], route: [[32, 69], [32, 80.5]] },
  { id: "l1-far", name: "L1 北侧专属塔", level: 1, mark: [27.5, 27.5], route: [[32, 67], [32, 30]] },
  { id: "l2-far", name: "L2 北侧塔", level: 2, mark: [42.5, 42.5], route: [[34, 67], [34, 55], [46.5, 55], [46.5, 43.8]] },
  { id: "l2-near", name: "L2 南侧塔", level: 2, mark: [42.5, 67.5], route: [[34, 67], [34, 55], [46.5, 55], [46.5, 66.2]] }
];

const areaContent = {
  overview: ["场地总览", "整场 11 × 11 m。左红右蓝，地面、L1（+600 mm）和 L2（+900 mm）由坡道及阶梯连接。"],
  ground: ["地面区", "TR 主要活动区。BR 仅在开局或重试后空载经过地面，并经坡道或阶梯、传递区进入 L1。"],
  starts: ["启动／地面重试区", "每队两格，单格 700 × 700 mm。设置结束时，TR 与 BR 必须分别完全纳入各自的启动空间。"],
  storage: ["储存区", "每队 1,000 × 2,000 mm，放本队塔基和中段。设置时每列最多叠 2 块，开赛后不能从场外补入。"],
  caps: ["南侧塔顶区", "5 × 5 交替格中放 12 个共享塔顶，正中央空置。", "塔顶区按半场分开，每队 5 个，居中一列全部空置。"],
  stone: ["地面五色石基座", "位于北侧第二公共区中央，基座高 500 mm。满足保护法则后，TR 可到这里取石。", "北侧地面基座保持空置。技能挑战赛不进行五色石任务。"],
  transit: ["坡道与阶梯", "每侧坡道长 3,500 mm、宽 1,000 mm；三级阶梯连接地面和传递区。TR 只能由这两种设施抵达传递区。"],
  exchange: ["传递区", "每侧 1,000 × 1,000 mm。塔件或五色石完全在区内或上方才能交接；TR 不得越过此区进入 L1。"],
  l1: ["L1 平台", "6,000 × 6,000 mm、高出地面 600 mm。BR 经传递区进入，每队有两处专属塔位，另有两处公共塔位。", "6,000 × 6,000 mm、高出地面 600 mm。每队仅可使用本队两处专属塔位，原公共塔位停用。"],
  retry: ["L1 重试区", "每队一格 700 × 700 mm。BR 在本场至少一次完全进入 L1 后，可选择在这里重试。"],
  l2: ["L2 平台", "3,000 × 3,000 mm，距地 900 mm。四处塔位均为公共，放塔顶时 BR 须完全在 L2 内。", "3,000 × 3,000 mm，距地 900 mm。中央白线分开两队，两处 L2 塔位归各自半场。"],
  towers: ["绿色建塔处", "单处 500 × 500 mm。BR 依次垂直堆叠塔基、中段、塔顶，各件的投影必须留在绿区内。"],
  commons: ["L1 原公共塔位", "L1 南北各一个公共塔位。在其中用本队塔件完成全塔，可计入保护法则的公共区条件。", "技能赛停用两处 L1 原公共塔位。每队可用的四处塔位均在本队半场。"],
  center: ["L2 中央基座", "高 800 mm（含托座）。BR 释放五色石后，石须留在基座上，安放动作记 250 分。", "中央基座不用于技能任务，L2 两队之间以白线分隔。"]
};

function capTile(row, col) {
  return [51 + col * 2, 93.5 + row * 2];
}

function makeDemo(isSkills) {
  const stages = [];
  let state = { tr: TR_START, br: BR_START, stock: 10, gates: {}, caps: [], towerCount: 0, score: 0, stone: "ground", spare: false };
  const stair = [[20, 89], [20, 80], [20, 73]];
  const toExchange = [...stair, TRANSFER];
  const outOfExchange = [[20, 73], [20, 80], [20, 89]];
  const toStock = [[10, 89], STORAGE];
  const toL2Center = [[34, 66], [34, 55], [50.7, 55]];
  const selectedTowers = isSkills ? TOWER_POSITIONS : [TOWER_POSITIONS[0], TOWER_POSITIONS[2]];
  const chosenCaps = [[4, 0], [3, 1], [2, 0], [1, 1]];

  function add(role, title, detail, ref, { tr = [], br = [], patch = {}, focus, cargo } = {}) {
    const next = { ...state, ...patch, tr: tr.at(-1) ?? state.tr, br: br.at(-1) ?? state.br };
    stages.push({ role, title, detail, ref, before: state, after: next, tr: [state.tr, ...tr], br: [state.br, ...br], focus, cargo });
    state = next;
  }

  add("准备", "两台机器人就位", isSkills
    ? "橙色 TR 与蓝色 BR 在本队两个启动区内。裁判发令后，两机只在本半场行动。"
    : "橙色 TR 与蓝色 BR 在本队的两个启动区内。裁判发令后开始 180 秒比赛。", isSkills ? "技能 §1–2 · 竞技 §4.1" : "§4.1–4.2");
  add("BR", "空载进入 L1", "BR 经本队三级阶梯、传递区驶入 L1。开局可空载经过地面，进入 L1 后仅在获准重试时可返回地面。", "§3.2.2–3.2.3、§4.3", {
    br: [[11.5, 97], ...toExchange, BR_ENTRY], focus: "exchange"
  });

  selectedTowers.forEach((tower, index) => {
    const [row, col] = chosenCaps[index];
    const [, capY] = capTile(row, col);
    const capRef = isSkills ? "技能 §2.2–2.4 · 竞技 §3.4" : "§3.4.1–3.4.3";
    const collectPath = index === 0 ? [[8, 99], ...toStock] : [...outOfExchange, ...toStock];
    add("TR", `领取第 ${index + 1} 批塔件`, "TR 从本队储存区取两块纸盒，再到南侧塔顶区取一块塔顶。共携带 3 件。", capRef, {
      tr: [...collectPath, [10, capY], [47.5, capY]],
      patch: { stock: state.stock - 2, caps: [...state.caps, [row, col]] }, focus: "caps", cargo: { tr: "collect" }
    });
    add("TR + BR", "在传递区交接", "TR 经阶梯进入传递区，释放三件塔件，由 BR 分两趟取走。TR 的行驶范围止于传递区。", "§3.4.3–3.4.5、§4.4、§8.1.1", {
      tr: [[12, capY], [12, 89], ...toExchange], patch: { score: state.score + 15 }, focus: "exchange", cargo: { tr: "parts", exchange: "parts" }
    });

    const structureScore = tower.level === 1 ? 30 : 60;
    const topScore = tower.level === 1 ? 40 : 80;
    const backToEntry = [...tower.route.slice(0, -1).reverse(), BR_ENTRY];
    add("BR", `${tower.name} · 塔基与中段`, "BR 抬起两件塔料，在绿色塔位先摆塔基，再垂直叠上中段。两个投影都须留在绿色边界内。", "§3.5.1–3.5.3、§8.1.2", {
      br: tower.route, patch: { score: state.score + structureScore, gates: { ...state.gates, [tower.id]: 2 } },
      focus: tower.id, cargo: { br: "base", exchange: "top" }
    });
    add("BR", `${tower.name} · 安放塔顶`, tower.level === 2
      ? "BR 回传递区取塔顶，再完全进入 L2。把本队全色面朝上，放在有效中段上并释放。"
      : "BR 回传递区取塔顶，放在有效中段上并释放。本队全色面朝上，塔顶分归本队。", "§3.5.4–3.5.8、§8.1.4", {
      br: [...backToEntry, ...tower.route], patch: { score: state.score + topScore, towerCount: state.towerCount + 1, gates: { ...state.gates, [tower.id]: 3 } },
      focus: tower.id, cargo: { br: "top" }
    });
    add("BR", "返回传递区待命", "BR 沿 L1 返回传递区附近，准备接收 TR 的下一批用品。", "§3.2、§4.4", {
      br: backToEntry, focus: "exchange"
    });
  });

  if (isSkills) {
    add("TR", "收集额外塔基", "本队的四处塔位均完成。本例继续搬运一块备用塔基，争取额外 5 分。", "技能 §2.5 · 附录 1", {
      tr: [...outOfExchange, ...toStock], patch: { stock: state.stock - 1 }, focus: "storage", cargo: { tr: "collect-base" }
    });
    add("TR + BR", "送达额外塔基", "TR 把备用塔基送到本队传递区，BR 将其抬到 L1 建塔处外。本例按散落塔基计 5 分。", "技能 §2.5 · 附录 1", {
      tr: [[10, 89], ...toExchange], br: [[29, 68], [33, 68]],
      patch: { spare: true, score: state.score + 5 }, focus: "exchange", cargo: { tr: "base" }
    });
    add("结算", "记录分数与剩余时间", "本例四座全塔共 480 分，另有 5 分搬运。若本队获裁判确认完成全部任务，可结束并记录剩余秒数。另一队可继续。", "技能 §1.4–1.6、§3 · 附录 1");
  } else {
    add("TR", "保护法则达成，领取五色石", "已用本队塔件建成两座全塔，L2 的一座满足公共塔位条件。TR 开往北侧地面基座，单独取石。", "§3.6.1–3.6.3、§4.5", {
      tr: [...outOfExchange, [10, 89], [10, 16], [51.4, 15]], patch: { stone: "tr" }, focus: "stone", cargo: { tr: "stone-pickup" }
    });
    add("TR + BR", "在传递区交付五色石", "取石一路单独携带。TR 在传递区把五色石交给 BR，成功交接记 5 分。", "§3.6.3、§4.4–4.5、§8.1.1", {
      tr: [[46, 15], [10, 16], [10, 89], ...toExchange], patch: { stone: "br", score: state.score + 5 }, focus: "exchange", cargo: { tr: "stone" }
    });
    add("BR", "将五色石安放中央基座", "BR 上 L2，在中央基座放石并释放，安放得 250 分。竞技赛会继续，直到 180 秒结束。", "§3.6.4–3.6.5、§4.2.3、§8.1.5", {
      br: toL2Center, patch: { stone: "center", score: state.score + 250 }, focus: "center", cargo: { br: "stone" }
    });
    add("结算", "停机，等待赛后核查", "本示例累计 495 分。实际到时立即停机，裁判核查塔件位置、塔顶朝向与五色石状态。", "§4.6、§8.2", { focus: "center" });
  }
  return stages;
}

// Reserve part of each step for lifting or releasing the load in both views.
function robotPose(stage, progress) {
  const cargo = stage.cargo || {};
  const spare = stage.after.spare && !stage.before.spare;
  const fraction = (start, end) => Math.max(0, Math.min(1, (progress - start) / (end - start)));
  let trTime = progress;
  let brTime = progress;
  if (spare) {
    trTime = fraction(0, .62);
    brTime = fraction(.76, .9);
  } else if (cargo.tr === "parts" || cargo.tr === "stone") {
    trTime = fraction(0, .78);
  } else if (cargo.tr === "stone-pickup" || cargo.tr === "collect-base") {
    trTime = fraction(0, .85);
  }
  if (cargo.br === "top") {
    brTime = .5 * (fraction(0, .33) + fraction(.45, .78));
  } else if (cargo.br) {
    brTime = fraction(cargo.br === "base" ? .14 : 0, .72);
  }
  let trPoint;
  if (cargo.tr === "collect") {
    trPoint = progress < .48
      ? positionAlong(stage.tr.slice(0, -2), fraction(0, .36))
      : positionAlong(stage.tr.slice(-3), fraction(.48, .9));
  } else trPoint = positionAlong(stage.tr, trTime);
  return { trPoint, brPoint: positionAlong(stage.br, brTime), trTime, brTime, spare };
}

function positionAlong(path, progress) {
  if (path.length === 1 || progress <= 0) return path[0];
  if (progress >= 1) return path.at(-1);

  const lengths = path.slice(1).map((point, index) =>
    Math.hypot(point[0] - path[index][0], point[1] - path[index][1])
  );
  let remaining = progress * lengths.reduce((sum, length) => sum + length, 0);
  for (const [index, length] of lengths.entries()) {
    if (length && remaining <= length) {
      const from = path[index];
      const to = path[index + 1];
      return [
        from[0] + (to[0] - from[0]) * remaining / length,
        from[1] + (to[1] - from[1]) * remaining / length
      ];
    }
    remaining -= length;
  }
  return path.at(-1);
}

function makeArena(canvas, onArea) {
  const ctx = canvas.getContext("2d");
  const zoom = { scale: 1, x: 0, y: 0 };
  const zones = [];

  function rect(x, y, width, height, fill, stroke, line = .18) {
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, width, height);
    }
    if (stroke) {
      ctx.lineWidth = line;
      ctx.strokeStyle = stroke;
      ctx.strokeRect(x, y, width, height);
    }
  }

  function zone(id, x, y, width, height, fill, stroke) {
    zones.push({ id, x, y, width, height });
    rect(x, y, width, height, fill, stroke);
  }

  function line(points, color, weight, dash = []) {
    ctx.beginPath();
    ctx.setLineDash(dash);
    ctx.lineWidth = weight;
    ctx.strokeStyle = color;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function roundRect(x, y, width, height, radius, fill, stroke) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = .48;
      ctx.stroke();
    }
  }

  function disk([x, y], radius, fill, stroke, weight = .3) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = weight;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function label(content, x, y, size, color, weight = "600", font = '"PingFang SC", "Microsoft YaHei", sans-serif') {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.fillText(content, x, y);
  }

  function platform(x, y, width, height, fill, id) {
    rect(x + 1, y + 1.5, width, height, "#213c3533");
    zone(id, x, y, width, height, fill, "#53685d");
  }

  function drawGrid(id, x, y, width, height, left, right) {
    zone(id, x, y, width / 2, height, left);
    zone(id, x + width / 2, y, width / 2, height, right);
  }

  function drawGround(frame) {
    rect(0, 0, 110, 110, "#d7e7e9");
    drawGrid("ground", 0, 0, 110, 110, "#f1d8d1", "#d2e6ea");
    line([[55, 0], [55, 110]], "#697c71", .36, [1.4, 1.1]);

    const sides = [
      { x: 0, sign: 1, area: "#915246", storage: "#eeb96d", transfer: "#eeae5c", slope: "#d6a99a", stair: "#e8c0ad", retry: "#b34c3d" },
      { x: 110, sign: -1, area: "#36577e", storage: "#88c4da", transfer: "#79b4d1", slope: "#98c3cf", stair: "#acd3d8", retry: "#4169a6" }
    ];
    const redActive = frame.team === "red";
    sides.forEach((side, index) => {
      const port = (x, width) => side.sign === 1 ? x : 110 - x - width;
      zone("storage", port(0, 20), 0, 20, 10, side.storage, "#63796966");
      zone("starts", port(0, 7), 103, 7, 7, side.retry);
      zone("starts", port(8, 7), 103, 7, 7, side.retry);
      zone("transit", port(15, 10), 28, 10, 35, side.slope, "#63796966");
      line([[port(15, 10) + 2, 58], [port(15, 10) + 8, 58]], "#ffffff54", .25);
      zone("exchange", port(15, 10), 63, 10, 10, side.transfer, "#637969");
      zone("transit", port(15, 10), 73, 10, 9, side.stair, "#63796966");
      for (const y of [76, 79]) line([[port(15, 10), y], [port(15, 10) + 10, y]], "#64766a88", .2);
      label("储存区", port(0, 20) + 10, 7.5, 2.3, "#243c35", "700");
      label("坡道", port(15, 10) + 5, 43, 2.25, side.area);
      label("传递", port(15, 10) + 5, 68, 2.05, "#26352e", "750");
      label("阶梯", port(15, 10) + 5, 77.5, 2.05, side.area);
      label(index === 0 ? "红队地面" : "蓝队地面", port(0, 15) + 7.5, 55, 2.9, side.area);
      label("启动 / 重试", port(0, 15) + 7.5, 100.8, 1.95, side.area);

      const stock = frame.stage.duel ? Math.min(10,frame.state.scores[index===0?"red":"blue"].stock)
        : (index === 0) === redActive ? frame.state.stock : 10;
      for (let i = 0; i < stock; i += 1) {
        const x = port(2 + (i % 5) * 3.25, 1.8);
        const y = 1.0 + Math.floor(i / 5) * 2.35;
        rect(x, y, 1.8, 1.8, SIDE_COLORS[index === 0 ? "red" : "blue"], "#ffffffa0", .14);
      }
    });

    zone("stone", 50, 10, 10, 10, frame.isSkills ? "#d4d7ce" : "#ede6bb", "#67796a70");
    disk(STONE_BASE, 1.55, "#705847", "#fff3d6", .24);
    label(frame.isSkills ? "空基座" : "五色石基座", 55, 8, 2.2, "#42574c");
    if (!frame.isSkills && frame.state.stone === "ground") drawStone(STONE_BASE);

    zone("caps", 49, 91.5, 12, 12, "#d2d6ca", "#667b6b9b");
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        const [x, y] = capTile(row, col);
        const capExists = (row + col) % 2 === 0 && !(row === 2 && col === 2) && !(frame.isSkills && col === 2);
        const capTaken = frame.stage.duel ? frame.state.tiles.some(([r,c])=>r===row && c===col) : frame.state.caps.some(([r, c]) => r === row && (redActive ? c : 4 - c) === col);
        rect(x - 1, y - 1, 2, 2, (row + col) % 2 === 0 ? "#e8e9d5" : "#bbc5bb", "#f8fbf383", .11);
        if (capExists && !capTaken) {
          const horizontal = row % 2 === 0;
          rect(x - .78, y - .78, 1.56, 1.56, SIDE_COLORS.red);
          rect(horizontal ? x - .78 : x, horizontal ? y : y - .78, horizontal ? 1.56 : .78, horizontal ? .78 : 1.56, SIDE_COLORS.blue);
        }
      }
    }
    if (frame.isSkills) {
      line([[55, 91.7], [55, 103.3]], "#fff", .4);
      line([[55, 10.2], [55, 19.8]], "#fff", .4);
    }
    label("塔顶区", 55, 89.4, 2.35, "#3a5348", "700");
  }

  function drawPlatforms(frame) {
    platform(25, 25, 60, 60, "#ecd0bc", "l1");
    drawGrid("l1", 25.2, 25.2, 59.6, 59.6, "#ebc3ad", "#b2d6d5");
    line([[55, 25], [55, 85]], "#536d61", .44);
    if (frame.isSkills) line([[55, 25], [55, 85]], "#fff", .26);
    zone("retry", 32.7, 25.2, 7, 7, "#b34c3d");
    zone("retry", 70.3, 25.2, 7, 7, "#4169a6");
    label("重试", 36.2, 28.7, 1.75, "#fff");
    label("重试", 73.8, 28.7, 1.75, "#fff");

    zone("commons", 50, 25.2, 10, 7.5, frame.isSkills ? "#d9d8c9" : "#f1e6b9");
    zone("commons", 50, 77.5, 10, 7.3, frame.isSkills ? "#d9d8c9" : "#f1e6b9");

    zone("l2", 37, 50, 3, 10, "#d9a992", "#62706977");
    zone("l2", 70, 50, 3, 10, "#8abfc3", "#62706977");
    platform(40, 40, 30, 30, "#b9c1b6", "l2");
    if (frame.isSkills) {
      rect(40.15, 40.15, 14.85, 29.7, "#d4c7b8");
      rect(55, 40.15, 14.85, 29.7, "#b5cccd");
      line([[55, 40], [55, 70]], "#fff", .52);
    }

    for (const tower of TOWER_POSITIONS) {
      drawTower(tower.mark, tower.id, frame.team === "red" ? frame.state.gates[tower.id] : 0, SIDE_COLORS.red);
      const mirrored = [110 - tower.mark[0], tower.mark[1]];
      drawTower(mirrored, tower.id, frame.team === "blue" ? frame.state.gates[tower.id] : 0, SIDE_COLORS.blue);
    }
    for (const y of [27.6, 82.4]) {
      if (frame.isSkills) {
        rect(52.5, y - 2.4, 5, 4.8, "#c2c4b9", "#939b8d");
        label("×", 55, y, 3.1, "#56635a", "700");
      } else {
        drawTower([55, y], "commons", 0, null);
      }
    }
    label(frame.isSkills ? "停用" : "公共塔位", 55, 34.3, 2, "#43594f");
    label(frame.isSkills ? "停用" : "公共塔位", 55, 75.8, 2, "#43594f");
    label("L1 · +600 mm", 40, 75.5, 2.55, "#344f46", "750", "system-ui, sans-serif");
    label("L1 · +600 mm", 70, 75.5, 2.55, "#344f46", "750", "system-ui, sans-serif");
    label("L2", 55, 48.2, 4, "#2b483e", "800", "system-ui, sans-serif");
    label("+900 mm", 55, 62.3, 2.25, "#415b51", "680", "system-ui, sans-serif");

    zone("center", 52.5, 52.5, 5, 5);
    disk(CENTER_BASE, 1.65, "#775f48", "#fcf1d4", .34);
    if (!frame.isSkills && frame.state.stone === "center") drawStone(CENTER_BASE);
    if (frame.state.spare) {
      const [x, y] = onTeam([33, 64], frame.team);
      rect(x - 1.3, y - 1.3, 2.6, 2.6, SIDE_COLORS[frame.team], "#ffffff", .26);
    }
    rect(0, 0, 110, 110, null, "#314d42", .68);
  }

  function drawTower([x, y], id, layers, fill) {
    zone("towers", x - 2.5, y - 2.5, 5, 5, "#386952", "#244839");
    zones.push({ id, x: x - 2.5, y: y - 2.5, width: 5, height: 5, onlyHighlight: true });
    if (!layers) {
      rect(x - .65, y - .65, 1.3, 1.3, "#c2d7ae");
      return;
    }
    rect(x - 1.95, y - 1.95, 3.9, 3.9, fill, "#fffaf0", .22);
    rect(x - 1.53, y - 1.53, 3.06, 3.06, fill, "#fffaf0", .16);
    if (layers > 2) rect(x - 1.06, y - 1.06, 2.12, 2.12, fill, "#fffaf0", .27);
  }

  function drawStone(point) {
    disk(point, 1.45, "#ffd16a", "#76500a", .27);
    disk([point[0] - .38, point[1] - .38], .38, "#fff6bd");
  }

  function onTeam([x, y], team) {
    return [team === "red" ? x : 110 - x, y];
  }

  function outline(area, team, focus) {
    for (const z of zones) {
      if (z.id !== area) continue;
      if (focus && (z.x < 50 || z.x > 60) && (team === "red") !== (z.x < 50)) continue;
      if (focus && z.width > 20) continue;

      const inset = focus ? -.6 : .45;
      ctx.setLineDash(focus ? [1.1, .8] : [1.6, .8]);
      rect(z.x + inset, z.y + inset, z.width - 2 * inset, z.height - 2 * inset, null, focus ? "#fff2b9" : "#215848", focus ? .58 : .54);
      ctx.setLineDash([]);
    }
  }

  function drawRoute(path, team, color) {
    if (path.length <= 1) return;
    const points = path.map(point => onTeam(point, team));
    line(points, "#fffefa", 1.4);
    line(points, color, .72, [1.45, .89]);
    disk(points.at(-1), 1.15, "#fff", color, .6);
  }

  function drawRobot(point, letter, fill, cargo) {
    const [x, y] = point;
    roundRect(x - 2.65, y - 2.2, 5.3, 5.3, .85, "#19392b3b");
    roundRect(x - 2.65, y - 2.65, 5.3, 5.3, .85, fill, "#fffdf6");
    label(letter, x, y + .05, 3, "#fff", "800", "system-ui, sans-serif");
    if (cargo === "stone") drawStone([x + 2.65, y - 2.6]);
    if (cargo === "base" || cargo === "top" || cargo === "parts") {
      rect(x + 1.65, y - 3.1, 1.85, 1.85, cargo === "top" ? "#f2d478" : "#f9f2da", "#535848", .21);
      if (cargo === "parts") rect(x + .28, y - 3.3, 1.6, 1.6, "#f9f2da", "#535848", .19);
    }
  }

  function drawMatch(frame) {
    const {robots, objects} = frame.state;
    const route=frame.stage.time===0?frame.preview:frame.stage;
    if (frame.routes) route.paths.forEach((path,i)=>{
      if (travelLength(path)>.01) drawRoute(path,"red",matchColors[robots[i].team]);
    });
    for (const {at,piece,owner} of objects) {
      const [x,y]=at[0];
      if (piece.kind==="stone") drawStone([x,y]);
      else {
        const size=piece.kind==="cap"?2:3.5;
        rect(x-size/2,y-size/2,size,size,owner?matchColors[owner]:"#ddd1b1","#fff",.2);
      }
    }
    for(const bot of robots) drawRobot(bot.pos,bot.role==="tr"?"T":"B",matchColors[bot.team]);
  }

  function render(frame) {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const physicalWidth = Math.round(width * dpr);
    const physicalHeight = Math.round(height * dpr);
    if (canvas.width !== physicalWidth || canvas.height !== physicalHeight) {
      canvas.width = physicalWidth;
      canvas.height = physicalHeight;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    zoom.scale = Math.min((width - 26) / 110, height / 126);
    zoom.x = (width - 110 * zoom.scale) / 2;
    zoom.y = (height - 110 * zoom.scale) / 2 - .85 * zoom.scale;
    ctx.translate(zoom.x, zoom.y);
    ctx.scale(zoom.scale, zoom.scale);
    zones.length = 0;

    drawGround(frame);
    drawPlatforms(frame);
    outline(frame.area, frame.team, false);
    if (frame.stage.focus && frame.area === "overview") outline(frame.stage.focus, frame.team, true);

    if (frame.stage.duel) drawMatch(frame);
    else {
    const routeStage = frame.stage.role === "准备" ? frame.preview : frame.stage;
    if (frame.routes) {
      drawRoute(routeStage.tr, frame.team, TR_SQUARE);
      drawRoute(routeStage.br, frame.team, BR_SQUARE);
    }

    const { stage, progress, state } = frame;
    if (state.objects) {
      const carrying = role => state.objects.find(item => item.location === role)?.piece.kind;
      for (const item of state.objects) {
        if (item.location !== "drop" && item.location !== "target") continue;
        const [x,y] = onTeam(item.at[0], frame.team);
        if (item.piece.kind === "stone") drawStone([x,y]);
        else rect(x - 1, y - 1, 2, 2, SIDE_COLORS[frame.team], "#fff", .25);
      }
      const cargo = role => carrying(role) === "box" ? "base" : carrying(role) === "cap" ? "top" : carrying(role);
      drawRobot(onTeam(state.tr, frame.team), "T", TR_SQUARE, cargo("tr"));
      drawRobot(onTeam(state.br, frame.team), "B", BR_SQUARE, cargo("br"));
    } else {
      const { trPoint, brPoint, trTime, spare: extraDrop } = robotPose(stage, progress);
      const trPos = onTeam(trPoint, frame.team);
      const brPos = onTeam(brPoint, frame.team);
      let trCargo;
      let brCargo;
      if (state.stone === "tr") trCargo = "stone";
      if (state.stone === "br") brCargo = "stone";
      if (stage.cargo?.tr === "collect" && progress > .45) trCargo = "parts";
      if (stage.cargo?.tr === "collect-base" && progress > .9) trCargo = "base";
      if (stage.cargo?.tr === "parts" && progress < 1) trCargo = "parts";
      if (stage.cargo?.tr === "base" && trTime < 1) trCargo = "base";
      if (extraDrop && progress >= .76 && progress < 1) brCargo = "base";
      if (stage.cargo?.br === "base" && progress < 1) brCargo = "base";
      if (stage.cargo?.br === "top" && progress > .39 && progress < 1) brCargo = "top";
      const latestDelivery = stage.cargo?.exchange === "parts" && progress >= 1;
      const topWaiting = stage.cargo?.exchange === "top" || (stage.cargo?.br === "top" && progress <= .39);
      if (latestDelivery || topWaiting) {
        const [x, y] = onTeam([23, 65], frame.team);
        rect(x - .8, y - .8, 1.6, 1.6, "#f2d478", "#744d37", .2);
        if (latestDelivery) rect(x - 2.8, y - 1.25, 1.8, 1.8, "#fbefce", "#744d37", .2);
      }
      drawRobot(trPos, "T", TR_SQUARE, trCargo);
      drawRobot(brPos, "B", BR_SQUARE, brCargo);
    }

    }
    line([[0, 116.2], [110, 116.2]], "#597267", .22);
    for (const x of [0, 110]) line([[x, 114.8], [x, 117.6]], "#597267", .24);
    rect(47.8, 114.6, 14.4, 3.3, "#e9eee6");
    label("11,000 mm", 55, 116.2, 2.5, "#3c594e", "680", "system-ui, sans-serif");
    line([[5, -2], [5, -6], [3.9, -4.9]], "#3c594e", .37);
    line([[5, -6], [6.1, -4.9]], "#3c594e", .37);
    label("北", 9, -3.8, 2.35, "#3c594e");
  }

  function hit(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left - zoom.x) / zoom.scale;
    const y = (event.clientY - rect.top - zoom.y) / zoom.scale;
    return zones.findLast(z => !z.onlyHighlight && x >= z.x && x <= z.x + z.width && y >= z.y && y <= z.y + z.height);
  }

  canvas.addEventListener("pointermove", event => {
    canvas.style.cursor = hit(event) ? "pointer" : "default";
  });
  canvas.addEventListener("click", event => {
    const match = hit(event);
    if (match) onArea(match.id);
  });
  return render;
}
