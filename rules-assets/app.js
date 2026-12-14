"use strict";

const mode = document.body.dataset.mode;
const isSkills = mode === "skills";
const byId = id => document.getElementById(id);
const arena = byId("arena");
const tutorial = makeDemo(isSkills);
let steps = tutorial;
let plans = [];
const picker = byId("plan");
function comparePlans() {
  const fields = ["tr-speed", "br-speed", "handling"].map(byId);
  if (!fields.every(input => input.value && input.reportValidity())) {
    const empty = fields.find(input => !input.value);
    if (empty) empty.focus();
    return;
  }
  const [tr, br, handle] = fields.map(input => input.valueAsNumber);
  const rates = { tr, br, handle, stair: 2, ramp: 1, step: 1 };
  const choices = isSkills ? [
    [[3,3,0,2], "双顶同送 · 先封 L2"],
    [[3,3,2,0], "先铺四塔 · 再封 L2"],
    [[3,1,3,1], "两塔一组"],
    [[2,2,2,2], "逐塔配货"]
  ] : [
    [[3,1], "先封 L1 · 再封 L2", {closeFirst: true}],
    [[3,1], "先封 L2 · 再封 L1"],
    [[2,2], "逐塔配货"]
  ];
  plans = choices.map(([batches, name, options]) => strategy(isSkills, batches, name, rates, options));
  plans.sort((a,b) => a.finish - b.finish);
  const baseline = strategy(isSkills, choices.at(-1)[0], "串行逐塔", rates, {serial: true});
  plans.push(baseline);
  picker.replaceChildren();
  byId("comparison").replaceChildren();
  for (const [index, plan] of plans.entries()) {
    const seconds = plan.finish.toFixed(1) + " 秒";
    picker.add(new Option((index === 0 ? "推荐 · " : "") + plan.name + " · " + seconds, String(index)));
    const row = document.createElement("p");
    row.textContent = plan.name + "　" + plan.batches.map(n => n + "箱" + (3-n) + "顶").join(" → ") +
      "　TR " + plan.distance.toFixed(1) + " 米　" + (isSkills ? "" : "双塔 " + plan.fullTime.toFixed(1) + " 秒　") + "预计 " + seconds;
    byId("comparison").append(row);
  }
  const advice = document.createElement("p");
  advice.textContent = isSkills
    ? "四塔共需 8 箱和 4 顶，满载至少 4 趟。设置时可备足 20 箱，每列最多两箱。四塔之外还剩 12 箱和 1 顶，若全部符合计分条件可再得 65 分。散落物按技能附录 1 核定。"
    : "两塔共需 4 箱和 2 顶，至少送两批，五色石须单独再送。先封 L1 可省去等 BR 从 L2 返回后再封近塔的时间。对方抢占 L2 或争夺塔顶时，优先确保公共塔位与塔顶可用。";
  byId("comparison").append(advice);
  picker.add(new Option("逐步教学 · 原路线", "tutorial"));
  selectPlan();
}
function selectPlan() {
  stop();
  if (!isSkills) toggleMatchPanels(false);
  const plan = plans[picker.value];
  steps = plan ? plan.steps : tutorial;
  byId("plan-title").textContent = plan
    ? (isSkills ? "四塔 480 分" : "双塔补天 495 分") + " · " + plan.name + " · 预计 " + plan.finish.toFixed(1) + " 秒" + (plan.finish > 180 ? "（超时）" : "")
    : "逐步教学";
  const goal = isSkills
    ? "四塔完成后，总分优先。若时间足够，继续搬运多余塔件，每件有效搬运可再得 5 分。余时用于同分排名。"
    : "选择近侧 L2 和南侧 L1 专属塔。TR 空载北上，确认保护法则后取石。若 L2 被占，改用空闲公共塔位。";
  byId("plan-detail").textContent = plan ? plan.batches.map(n => n + "箱" + (3-n) + "顶").join(" → ") + "。" + goal : "按单项动作查看取件、交接与建塔。";
  rebuildChapters();
  jump(0);
}
picker.onchange = selectPlan;
byId("recalculate").onclick = comparePlans;
const stageButtons = [];
const chapters = byId("chapters");
const timeline = byId("timeline");
const speed = byId("speed");
const sensitiveToMotion = matchMedia("(prefers-reduced-motion: reduce)");
const format = new Intl.NumberFormat("zh-CN");
const state = {
  team: "red", routes: true, area: "overview", step: 0, progress: 1,
  playing: false, frameId: 0, lastTick: 0
};
const draw = makeArena(arena, selectArea);
const scene = byId("scene");
let drawScene;
function switchView(threeDimensional) {
  arena.hidden = threeDimensional;
  for (const control of [scene, byId("orbit"), byId("camera")]) control.hidden = !threeDimensional;
  byId("view3d").setAttribute("aria-pressed", String(threeDimensional));
  byId("view2d").setAttribute("aria-pressed", String(!threeDimensional));
  byId("view-hint").textContent = threeDimensional ? "拖动旋转 · 滚轮缩放" : "俯视示意 · 上方为北";
  document.querySelector(".demo-note").textContent = threeDimensional
    ? "拖动旋转，右键拖动平移。触屏可双指缩放和平移。机器人结构及运动为示意。"
    : "轨迹与节奏为规则演示。";
  redraw();
}
byId("view2d").onclick = () => switchView(false);
byId("view3d").onclick = () => switchView(true);

Object.entries(areaContent).forEach(([id, [name]]) => byId("area-select").add(new Option(name, id)));
byId("area-select").addEventListener("change", event => selectArea(event.target.value));
function rebuildChapters() {
  chapters.replaceChildren();
  stageButtons.length = 0;
  timeline.max = steps.length - 1;
  
  steps.forEach((step, index) => {
    const item = document.createElement("li");
    const button = document.createElement("button");
    const number = document.createElement("span");
    const label = document.createElement("span");
    button.type = "button";
    number.className = "chapter-number";
    number.textContent = String(index + 1).padStart(2, "0");
    label.textContent = step.title;
    button.append(number, label);
    button.addEventListener("click", () => jump(index));
    item.append(button);
    chapters.append(item);
    stageButtons.push(button);
  });
}

function selectArea(id) {
  state.area = id;
  const [, details, skillDetails] = areaContent[id];
  byId("area-select").value = id;
  byId("area-detail").textContent = isSkills ? skillDetails ?? details : details;
  redraw();
}

function redraw() {
  const stage = steps[state.step];
  const render = scene.hidden ? draw : drawScene;
  const frame = {
    isSkills, team: state.team, routes: state.routes, area: state.area, stage,
    preview: steps[1], progress: state.progress, state: stage.sample
      ? stage.sample(state.progress === 1 ? stage.time : stage.start + (stage.time - stage.start) * state.progress)
      : state.progress >= 1 ? stage.after : stage.before
  };
  if (stage.duel) showMatchScore(frame.state);
  render(frame);
}

function displayStep({ follow = true } = {}) {
  const stage = steps[state.step];
  byId("step-count").textContent = `${state.step + 1} / ${steps.length}`;
  byId("mobile-step").textContent = `${state.step + 1} / ${steps.length} · ${stage.title}`;
  byId("stage-role").textContent = stage.role;
  byId("stage-role").dataset.role = stage.role;
  byId("stage-title").textContent = stage.title;
  byId("stage-detail").textContent = stage.detail;
  byId("stage-ref").textContent = stage.duel ? "第 " + stage.time + " 秒 · " + stage.ref : stage.sample ? "预计 " + stage.time.toFixed(1) + " 秒完成 · " + stage.ref : stage.ref;
  timeline.value = state.step;
  timeline.setAttribute("aria-valuetext", `第 ${state.step + 1} 步，${stage.title}`);
  for (const prefix of ["", "mobile-"]) {
    byId(`${prefix}previous`).disabled = state.step === 0;
    byId(`${prefix}next`).disabled = state.step === steps.length - 1;
  }
  for (const [index, button] of stageButtons.entries()) {
    if (index === state.step) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
  }
  if (follow) {
    const button = stageButtons[state.step];
    const bounds = chapters.getBoundingClientRect();
    const item = button.getBoundingClientRect();
    if (item.bottom > bounds.bottom) chapters.scrollTop += item.bottom - bounds.bottom;
    if (item.top < bounds.top) chapters.scrollTop -= bounds.top - item.top;
  }
  updateDemoScore();
  redraw();
}

function updateDemoScore() {
  if (steps[state.step].duel) return;
  const stage = steps[state.step];
  const snapshot = state.progress >= 1 ? stage.after : stage.before;
  byId("tower-progress").textContent = `${snapshot.towerCount} / ${isSkills ? 4 : 2}`;
  byId("demo-score").textContent = snapshot.score;
}

function updatePlay() {
  const replay = state.step === steps.length - 1 && state.progress === 1;
  for (const prefix of ["", "mobile-"]) {
    byId(`${prefix}play-icon`).textContent = state.playing ? "Ⅱ" : "▶";
    byId(`${prefix}play-label`).textContent = state.playing ? "暂停" : replay ? "重播" : "播放";
  }
}

function stop() {
  cancelAnimationFrame(state.frameId);
  state.playing = false;
  state.lastTick = 0;
  updatePlay();
}

function jump(index) {
  stop();
  state.step = Math.min(steps.length - 1, Math.max(0, index));
  state.progress = 1;
  updatePlay();
  displayStep();
}

function stageDuration(stage) {
  if (stage.duel) return Math.max(1200,(stage.time-stage.start)*235);
  if (stage.sample) return Math.max(900, (stage.time - stage.start) * 390);
  const distance = path => path.slice(1).reduce((sum, point, index) =>
    sum + Math.hypot(point[0] - path[index][0], point[1] - path[index][1]), 0);
  return Math.min(3300, 1050 + Math.max(distance(stage.tr), distance(stage.br)) * 8);
}

function advance() {
  if (state.step === steps.length - 1) {
    stop();
    return;
  }
  state.step += 1;
  state.progress = 0;
  displayStep();
}

function tick(now) {
  if (!state.playing) return;
  if (!state.lastTick) state.lastTick = now;
  const elapsed = Math.min(100, now - state.lastTick);
  state.lastTick = now;

  if (state.progress < 1) {
    state.progress = Math.min(1, state.progress + elapsed * Number(speed.value) / stageDuration(steps[state.step]));
    if (!sensitiveToMotion.matches || state.progress === 1) redraw();
    if (state.progress === 1) updateDemoScore();
  } else if (now >= state.nextStepAt) {
    advance();
  }

  if (state.playing) {
    if (state.progress < 1) state.nextStepAt = now + 425 / Number(speed.value);
    state.frameId = requestAnimationFrame(tick);
  }
}

function togglePlayback() {
  if (state.playing) {
    stop();
    return;
  }
  if (state.step === steps.length - 1 && state.progress === 1) jump(0);
  state.playing = true;
  state.nextStepAt = performance.now();
  updatePlay();
  state.frameId = requestAnimationFrame(tick);
}

for (const prefix of ["", "mobile-"]) {
  byId(`${prefix}play`).addEventListener("click", togglePlayback);
  byId(`${prefix}previous`).addEventListener("click", () => jump(state.step - 1));
  byId(`${prefix}next`).addEventListener("click", () => jump(state.step + 1));
}
byId("reset").addEventListener("click", () => jump(0));
timeline.addEventListener("input", () => jump(Number(timeline.value)));
byId("routes").addEventListener("click", event => {
  state.routes = !state.routes;
  event.currentTarget.setAttribute("aria-pressed", String(state.routes));
  redraw();
});

for (const team of ["red", "blue"]) {
  byId(`${team}-team`).addEventListener("click", () => {
    state.team = team;
    byId("red-team").setAttribute("aria-pressed", String(team === "red"));
    byId("blue-team").setAttribute("aria-pressed", String(team === "blue"));
    byId("demo-side").textContent = (team === "red" ? "红队" : "蓝队") + (steps[state.step].duel ? " · 跟随对象" : " · 单队示例");
    redraw();
  });
}
comparePlans();
if (!isSkills) setupMatches();
new ResizeObserver(redraw).observe(arena);
try {
  drawScene = makeScene(scene, selectArea);
  switchView(true);
} catch (error) {
  console.error(error);
  switchView(false);
  byId("view3d").disabled = true;
  byId("view-hint").textContent = "三维视图需要 WebGL，请开启浏览器硬件加速";
}
selectArea("overview");
displayStep();

const rules = rulesByMode[mode];
const ruleSearch = byId("rule-search");
const ruleContainer = byId("rule-list");
const categories = byId("rule-categories");
const expand = byId("expand-rules");
let currentCategory = "全部";
let isExpanded = false;

for (const category of ["全部", ...new Set(rules.map(rule => rule.category))]) {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-pressed", String(category === currentCategory));
  button.textContent = category;
  button.addEventListener("click", () => {
    currentCategory = category;
    for (const option of categories.children) option.setAttribute("aria-pressed", String(option === button));
    showRules();
  });
  categories.append(button);
}

function normalizeSearch(value) {
  return value.normalize("NFKC").toLowerCase();
}

function showRules() {
  const keywords = normalizeSearch(ruleSearch.value).trim().split(/\s+/).filter(Boolean);
  const matching = rules.filter(rule => {
    if (currentCategory !== "全部" && rule.category !== currentCategory) return false;
    const contents = normalizeSearch([rule.title, rule.clauses, rule.category, ...rule.lines].join(" ").replace(/<[^>]+>/g, ""));
    return keywords.every(keyword => contents.includes(keyword));
  });

  const list = document.createDocumentFragment();
  for (const rule of matching) {
    const item = document.createElement("details");
    item.className = "rule";
    item.open = isExpanded || keywords.length > 0;
    const source = rule.pdf === SKILL_PDF ? "技能挑战赛 V1" : "竞技赛 V2";
    item.innerHTML = `<summary><span>${rule.title}<span class="rule-ref">${rule.clauses}</span></span></summary>
      <div class="rule-body"><ul>${rule.lines.map(line => `<li>${line}</li>`).join("")}</ul>
      <a class="source" href="${rule.pdf}#page=${rule.page}" target="_blank" rel="noopener">${source}原文 · 第 ${rule.page} 页 <span aria-hidden="true">↗</span></a></div>`;
    item.addEventListener("toggle", updateExpandLabel);
    list.append(item);
  }
  if (!matching.length) {
    const notFound = document.createElement("p");
    notFound.className = "no-results";
    notFound.textContent = "当前分类中没有匹配的规则。可试试其他关键词或切换到全部分类。";
    list.append(notFound);
  }
  ruleContainer.replaceChildren(list);
  byId("rule-status").textContent = `显示 ${matching.length} 条规则`;
  updateExpandLabel();
}

function updateExpandLabel() {
  const items = [...ruleContainer.querySelectorAll("details")];
  expand.disabled = !items.length;
  expand.textContent = items.length && items.every(item => item.open) ? "收起全部" : "展开全部";
}

ruleSearch.addEventListener("input", showRules);
expand.addEventListener("click", () => {
  const items = [...ruleContainer.querySelectorAll("details")];
  isExpanded = !items.every(item => item.open);
  for (const item of items) item.open = isExpanded;
  updateExpandLabel();
});
showRules();

const scoreItems = scoreByMode[mode];
const scoreRows = scoreItems.map(([description, points, max]) => {
  const row = document.createElement("tr");
  row.innerHTML = `<td>${description}</td><td>${points}</td>
    <td><input aria-label="${description}数量" class="qty" type="number" min="0" ${max === undefined ? "" : `max="${max}"`} step="1" inputmode="numeric" value="0"></td>
    <td>0</td>`;
  const input = row.querySelector("input");
  input.addEventListener("input", updateScore);
  input.addEventListener("change", () => {
    input.value = normalizeQuantity(input);
    updateScore();
  });
  byId("score-items").append(row);
  return { input, points, subtotal: row.lastElementChild };
});

function normalizeQuantity(input) {
  const amount = Number(input.value);
  if (!Number.isFinite(amount)) return 0;
  return Math.min(Math.max(0, Math.trunc(amount)), input.max ? Number(input.max) : Number.MAX_SAFE_INTEGER);
}

function updateScore() {
  let total = 0;
  for (const { input, points, subtotal } of scoreRows) {
    const score = normalizeQuantity(input) * points;
    subtotal.textContent = format.format(score);
    total += score;
  }
  byId("score-total").value = format.format(total);
}

if (isSkills) {
  byId("score-notes").innerHTML = `
    <label class="remaining" for="remaining-time">比赛剩余时间 <input id="remaining-time" class="qty" type="number" min="0" max="180" step="1" inputmode="numeric"> 秒</label>
    <p>四场总分相同时，比较剩余秒数之和。剩余时间不加到单场分数中。</p>
    <p>散落物条目沿用附录原表，传递区剩余物的归栏以裁判核定为准。</p>`;
  byId("remaining-time").addEventListener("change", event => {
    if (event.target.value !== "") event.target.value = normalizeQuantity(event.target);
  });
} else {
  byId("score-notes").innerHTML = `
    <p>塔基、中段和中央五色石的分值已含搬运分。塔顶搬运按裁判记录另计。</p>
    <p>五色石只有一颗，安放和散落两项为互斥状态。</p>`;
  const placed = scoreRows.at(-2).input;
  const loose = scoreRows.at(-1).input;
  placed.addEventListener("input", () => {
    if (normalizeQuantity(placed)) loose.value = 0;
    updateScore();
  });
  loose.addEventListener("input", () => {
    if (normalizeQuantity(loose)) placed.value = 0;
    updateScore();
  });
}

byId("clear-score").addEventListener("click", () => {
  for (const { input } of scoreRows) input.value = 0;
  if (isSkills) byId("remaining-time").value = "";
  updateScore();
});
