// Aurora Sheet — match flow: ends, hammer, alternating deliveries, the
// Glacier AI skip, sweeping, and the title / summary screens.
import { W, H, HACK_X, CENTER_Y, HOUSE, TEAMS, ENDS_IN_MATCH, STONES_PER_END, SHOT_PRESETS, clamp } from "./config.js";
import { makeStone, releaseStone, stepStones, anyMoving, applyHogRule, predictPath, stoneSpeed } from "./physics.js";
import { scoreEnd, nextHammer, describeShot, sittingShot } from "./score.js";
import { AI_LEVELS, planAiShot, executeAiShot } from "./ai.js";
import { drawScene, weightLabel } from "./render.js";
import { ensureAudio, setRumble, clack, swish, chime } from "./audio.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);

const state = {
  phase: "title", end: 1, hammer: 0, turn: 1,
  score: [0, 0], endScores: Array(ENDS_IN_MATCH).fill(null),
  stones: [], stonesLeft: [STONES_PER_END, STONES_PER_END],
  deliveredId: null, brushTrail: [],
};
const ui = {
  message: "Welcome to Aurora Sheet.",
  summaryLine: "",
  aimAngle: 0, speed: SHOT_PRESETS[0].speed, spin: 1, preset: "draw",
  aimPath: null, sweeping: false, particles: [], level: 1, frozen: false,
  levelButtons: AI_LEVELS.map((l, i) => ({ x: 340 + i * 210, y: 496, w: 190, h: 52, label: l.label, level: i })),
};

let aiTimer = 0;
let settleTimer = 0;
let deliveredTouched = false;
let lastShotTeam = 0;
let swishTimer = 0;

function startMatch() {
  state.end = 1; state.hammer = Math.random() < 0.5 ? 0 : 1;
  state.score = [0, 0];
  state.endScores = Array(ENDS_IN_MATCH).fill(null);
  startEnd();
  ui.message = state.hammer === 0
    ? "You have the hammer (last stone) in end 1. Glacier throws first."
    : "Glacier has the hammer in end 1 — you throw first. Force them to one!";
}

function startEnd() {
  state.stones = [];
  state.stonesLeft = [STONES_PER_END, STONES_PER_END];
  state.brushTrail = [];
  state.deliveredId = null;
  state.turn = 1 - state.hammer;      // hammer team throws last
  beginTurn();
}

function beginTurn() {
  if (state.stonesLeft[0] === 0 && state.stonesLeft[1] === 0) return finishEnd();
  state.phase = state.turn === 0 ? "aim" : "aiAim";
  aiTimer = 1.15;
  if (state.turn === 0) {
    const left = state.stonesLeft[0];
    ui.message = left === 1
      ? (state.hammer === 0 ? "Last stone of the end — the hammer is yours. Make it count!" : "Your last stone. Leave Glacier nothing easy.")
      : `Your throw — ${left} Ember stones left this end. Aim with the mouse, SPACE to deliver.`;
    updateAimPath();
  } else {
    ui.message = "Glacier skip is reading the house…";
    ui.aimPath = null;
  }
}

function deliver(team, angle, speed, spin, label) {
  const stone = makeStone(team, HACK_X, CENTER_Y);
  state.stones.push(stone);
  state.stonesLeft[team]--;
  state.deliveredId = stone.id;
  state.brushTrail = [];
  deliveredTouched = false;
  lastShotTeam = team;
  releaseStone(stone, angle, speed, spin);
  state.phase = "sliding";
  ui.aimPath = null;
  ui.message = `${TEAMS[team].name} delivers — ${label}, ${weightLabel(speed)}.`;
  ensureAudio();
}

function playerDeliver() {
  const preset = SHOT_PRESETS.find(p => p.id === ui.preset);
  deliver(0, ui.aimAngle, ui.speed, ui.spin, preset ? preset.label.toLowerCase() : "draw");
}

function aiDeliver() {
  const plan = planAiShot(state);
  const shot = executeAiShot(plan, AI_LEVELS[ui.level]);
  deliver(1, shot.angle, shot.speed, shot.spin, shot.label);
}

function finishDelivery() {
  const delivered = state.stones.find(s => s.id === state.deliveredId);
  const hogged = applyHogRule(state.stones, delivered, deliveredTouched);
  ui.message = describeShot(null, state.stones.filter(s => !s.out), lastShotTeam, hogged, deliveredTouched);
  setRumble(0, false);
  state.turn = 1 - state.turn;
  // If the next team has no stones left (shouldn't happen), hand back.
  if (state.stonesLeft[state.turn] === 0 && state.stonesLeft[1 - state.turn] > 0) state.turn = 1 - state.turn;
  settleTimer = 1.0;
  state.phase = "settle";
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const row = [0, 0];
  if (result.team >= 0) { row[result.team] = result.points; state.score[result.team] += result.points; }
  state.endScores[state.end - 1] = row;
  const oldHammer = state.hammer;
  state.hammer = nextHammer(state.hammer, result);
  if (result.team < 0) {
    ui.summaryLine = `Blank end — nobody counts, so ${TEAMS[oldHammer].name} keeps the hammer.`;
  } else {
    ui.summaryLine = `${TEAMS[result.team].name} scores ${result.points}. Hammer passes to ${TEAMS[state.hammer].name}.`;
  }
  chime(result.team === 0);
  state.phase = state.end >= ENDS_IN_MATCH ? "matchEnd" : "endSummary";
  if (state.phase === "matchEnd") {
    ui.summaryLine = state.score[0] > state.score[1]
      ? `Final score ${state.score[0]}–${state.score[1]}. The Aurora trophy is Ember's!`
      : state.score[0] < state.score[1]
        ? `Final score ${state.score[0]}–${state.score[1]}. Glacier takes the match — run it back.`
        : `Final score ${state.score[0]}–${state.score[1]}. Honours even under the aurora.`;
  }
}

function updateAimPath() {
  ui.aimPath = predictPath(HACK_X, CENTER_Y, ui.aimAngle, ui.speed, ui.spin, false);
}

function spawnIceSpray(x, y, n, colour) {
  for (let i = 0; i < n; i++) {
    ui.particles.push({
      x, y, vx: (Math.random() - 0.5) * 130, vy: (Math.random() - 0.5) * 130,
      r: 1.6 + Math.random() * 2.6, life: 0.7 + Math.random() * 0.5, colour,
    });
  }
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;
  if (!ui.frozen) update(dt);
  drawScene(ctx, state, ui, time);
  requestAnimationFrame(frame);
}

function update(dt) {
  for (const p of ui.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.4; }
  ui.particles = ui.particles.filter(p => p.life > 0);

  if (state.phase === "aiAim") {
    aiTimer -= dt;
    if (aiTimer <= 0) aiDeliver();
  } else if (state.phase === "sliding") {
    const delivered = state.stones.find(s => s.id === state.deliveredId);
    const sweepingNow = ui.sweeping && delivered && delivered.moving && lastShotTeam === 0;
    const events = stepStones(state.stones, dt, sweepingNow, state.deliveredId);
    for (const e of events) {
      deliveredTouched = true;
      clack(e.impact);
      spawnIceSpray((e.a.x + e.b.x) / 2, (e.a.y + e.b.y) / 2, Math.min(16, e.impact / 18), "#ffffff");
    }
    if (delivered && delivered.moving) {
      setRumble(stoneSpeed(delivered), sweepingNow);
      if (sweepingNow) {
        state.brushTrail.push({ x: delivered.x + 34, y: delivered.y });
        if (state.brushTrail.length > 120) state.brushTrail.shift();
        spawnIceSpray(delivered.x + 40, delivered.y, 2, "#dff2ff");
        swishTimer -= dt;
        if (swishTimer <= 0) { swish(); swishTimer = 0.22; }
      }
    }
    if (!anyMoving(state.stones)) finishDelivery();
  } else if (state.phase === "settle") {
    settleTimer -= dt;
    if (settleTimer <= 0) beginTurn();
  }
}

// ---------- input ----------
function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}

canvas.addEventListener("mousemove", (event) => {
  const p = canvasPos(event);
  if (state.phase === "aim" && state.turn === 0) {
    ui.aimAngle = clamp(Math.atan2(p.y - CENTER_Y, Math.max(60, p.x - HACK_X)), -0.16, 0.16);
    updateAimPath();
  }
});
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  if (state.phase === "aim") {
    ui.speed = clamp(ui.speed - Math.sign(event.deltaY) * 7, 240, 680);
    ui.preset = "custom";
    updateAimPath();
  }
}, { passive: false });
canvas.addEventListener("mousedown", (event) => {
  ensureAudio();
  const p = canvasPos(event);
  if (state.phase === "title") {
    const b = ui.levelButtons.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (b) { ui.level = b.level; return; }
    startMatch(); return;
  }
  if (state.phase === "endSummary") { state.end++; startEnd(); return; }
  if (state.phase === "matchEnd") { state.phase = "title"; return; }
  if (state.phase === "sliding") ui.sweeping = true;
});
window.addEventListener("mouseup", () => { ui.sweeping = false; });

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (key === " ") {
    event.preventDefault();
    ensureAudio();
    if (state.phase === "title") startMatch();
    else if (state.phase === "aim" && state.turn === 0) playerDeliver();
    else if (state.phase === "sliding") ui.sweeping = true;
    else if (state.phase === "endSummary") { state.end++; startEnd(); }
    else if (state.phase === "matchEnd") state.phase = "title";
  }
  if (state.phase !== "aim") return;
  if (key === "a" || key === "arrowleft") { ui.spin = -1; updateAimPath(); }
  if (key === "d" || key === "arrowright") { ui.spin = 1; updateAimPath(); }
  if (key === "arrowup") { ui.speed = clamp(ui.speed + 7, 240, 680); ui.preset = "custom"; updateAimPath(); }
  if (key === "arrowdown") { ui.speed = clamp(ui.speed - 7, 240, 680); ui.preset = "custom"; updateAimPath(); }
  const idx = ["1", "2", "3", "4", "5"].indexOf(key);
  if (idx >= 0) {
    ui.preset = SHOT_PRESETS[idx].id;
    ui.speed = SHOT_PRESETS[idx].speed;
    ui.message = `${SHOT_PRESETS[idx].label}: ${SHOT_PRESETS[idx].hint}.`;
    updateAimPath();
  }
});
window.addEventListener("keyup", (event) => {
  if (event.key === " ") ui.sweeping = false;
});

// ---------- deterministic screenshot states (?shot=…) ----------
// Real renders of the game's own code, frozen at a representative moment.
function placeStone(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle ?? (team === 0 ? 0.6 : 2.4);
  state.stones.push(s);
  return s;
}
function demoBase() {
  state.end = 4; state.hammer = 0; state.turn = 0;
  state.score = [3, 2];
  state.endScores = [[2, 0], [0, 1], [1, 0], null, null, null];
  state.stonesLeft = [3, 3];
  ui.frozen = true;
}
const shot = params.get("shot");
if (shot === "cover" || shot === "aim" || shot === "sweep" || shot === "end") {
  demoBase();
  // A busy house: both colours counting, guards out front.
  placeStone(0, HOUSE.x - 14, HOUSE.y + 10, 0.5);
  placeStone(1, HOUSE.x + 38, HOUSE.y - 44, 2.2);
  placeStone(0, HOUSE.x + 74, HOUSE.y + 52, 1.1);
  placeStone(1, HOUSE.x - 66, HOUSE.y - 70, 2.9);
  placeStone(0, HOUSE.x - 196, CENTER_Y - 8, 0.2);        // centre guard
  placeStone(1, HOUSE.x - 238, CENTER_Y + 74, 2.6);       // corner guard
  placeStone(1, HOUSE.x + 96, HOUSE.y - 96, 1.8);
  if (shot === "cover") {
    state.phase = "sliding"; state.turn = 0; lastShotTeam = 0;
    const running = placeStone(0, 742, CENTER_Y + 26, 0.9);
    running.vx = 190; running.vy = -14; running.moving = true;
    state.deliveredId = running.id;
    state.stonesLeft = [2, 3];
    for (let i = 0; i < 26; i++) state.brushTrail.push({ x: 560 + i * 8.4, y: CENTER_Y + 44 - i * 0.7 });
    ui.sweeping = true;
    ui.message = "Ember draws around the guard — sweepers on it! End 4, hammer with Ember.";
    for (let i = 0; i < 40; i++) spawnIceSpray(760 + Math.random() * 60, CENTER_Y + 10 + Math.random() * 40, 1, "#ffffff");
  } else if (shot === "aim") {
    state.phase = "aim";
    ui.aimAngle = -0.018; ui.speed = 338; ui.spin = 1; ui.preset = "draw";
    updateAimPath();
    ui.message = "Your throw — draw around the centre guard to the button. Dotted line: predicted curl.";
  } else if (shot === "sweep") {
    state.phase = "sliding"; lastShotTeam = 0;
    const running = placeStone(0, 618, CENTER_Y - 34, 1.4);
    running.vx = 235; running.vy = 10; running.moving = true;
    state.deliveredId = running.id;
    state.stonesLeft = [4, 4];
    for (let i = 0; i < 30; i++) state.brushTrail.push({ x: 380 + i * 9, y: CENTER_Y - 58 + i * 0.8 });
    ui.sweeping = true;
    ui.message = "Sweeping! The brush polishes the ice — the stone carries farther and holds its line.";
    for (let i = 0; i < 46; i++) spawnIceSpray(640 + Math.random() * 70, CENTER_Y - 50 + Math.random() * 44, 1, "#ffffff");
  } else if (shot === "end") {
    state.phase = "endSummary";
    state.endScores[3] = [2, 0];
    state.score = [5, 2];
    state.hammer = 1;
    ui.summaryLine = "Ember scores 2. Hammer passes to Glacier.";
    ui.message = "End 4 complete.";
  }
}

requestAnimationFrame(frame);
