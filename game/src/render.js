// All drawing: the sheet from above, the house, stones, brush trail,
// sweepers, scoreboard with end / hammer / score, and the shot controls.
import { W, H, SHEET, CENTER_Y, HACK_X, HOUSE, HOG_X, BACK_X, STONE_R, TEAMS, SHOT_PRESETS, clamp } from "./config.js";
import { sittingShot } from "./score.js";

const FONT = "'Segoe UI', system-ui, sans-serif";

export function drawScene(ctx, state, ui, time) {
  drawArena(ctx, time);
  drawSheet(ctx);
  drawHouse(ctx);
  drawTrails(ctx, state);
  if (ui.aimPath) drawAimPath(ctx, ui);
  for (const s of state.stones) if (!s.out) drawStone(ctx, s, state);
  if (state.phase === "aim" && state.turn === 0) drawDeliveryStone(ctx, state, ui);
  if (state.phase === "sliding") drawSweepers(ctx, state, ui, time);
  drawParticles(ctx, ui);
  drawScoreboard(ctx, state, ui);
  drawBottomBar(ctx, state, ui);
  if (state.phase === "title") drawTitle(ctx, state, ui, time);
  if (state.phase === "endSummary" || state.phase === "matchEnd") drawSummary(ctx, state, ui);
}

function drawArena(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#0d2138"); g.addColorStop(0.55, "#102c49"); g.addColorStop(1, "#081627");
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Aurora ribbons over the rink boards.
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 26 + band * 22 + Math.sin(x / 190 + time * 0.35 + band * 1.7) * 13;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ["rgba(64,224,178,.20)", "rgba(88,164,255,.16)", "rgba(190,120,255,.12)"][band];
    ctx.lineWidth = 15 - band * 3; ctx.stroke();
  }
  // Crowd specks in the dark stands.
  ctx.fillStyle = "rgba(210,230,255,.20)";
  for (let i = 0; i < 130; i++) {
    const x = (i * 173) % W, y = 8 + ((i * 97) % 86);
    ctx.fillRect(x, y, 2.4, 2.4);
  }
}

function drawSheet(ctx) {
  const { x, y, w, h } = SHEET;
  ctx.save();
  roundRect(ctx, x - 14, y - 14, w + 28, h + 28, 18);
  ctx.fillStyle = "#274b6e"; ctx.fill();
  ctx.strokeStyle = "#3f719e"; ctx.lineWidth = 3; ctx.stroke();
  roundRect(ctx, x, y, w, h, 8);
  const ice = ctx.createLinearGradient(x, y, x, y + h);
  ice.addColorStop(0, "#eef6fc"); ice.addColorStop(0.5, "#dcecf7"); ice.addColorStop(1, "#c9dfef");
  ctx.fillStyle = ice; ctx.fill();
  ctx.clip();
  // Pebble texture + skate scratches, deterministic so the ice never shimmers.
  ctx.fillStyle = "rgba(255,255,255,.5)";
  for (let i = 0; i < 420; i++) {
    const px = x + ((i * 389) % w), py = y + ((i * 271) % h);
    ctx.fillRect(px, py, 2, 2);
  }
  ctx.strokeStyle = "rgba(140,175,205,.35)"; ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const px = x + ((i * 521) % w), py = y + ((i * 331) % h);
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 46 + (i % 5) * 14, py + ((i % 7) - 3) * 3); ctx.stroke();
  }
  // Free-guard zone: between the far hog line and the tee line, outside the
  // house (the house rings are drawn over this shading, so only the guard
  // area stays tinted). Guards parked here are protected early in an end.
  ctx.fillStyle = "rgba(255,190,60,.13)";
  ctx.fillRect(HOG_X, y, HOUSE.x - HOG_X, h);
  ctx.fillStyle = "rgba(150,100,10,.85)";
  ctx.font = `800 14px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("FREE GUARD ZONE", (HOG_X + HOUSE.x) / 2, y + h - 14);
  // Centre line and side lines.
  ctx.strokeStyle = "rgba(70,120,170,.55)"; ctx.lineWidth = 2;
  line(ctx, x, CENTER_Y, x + w, CENTER_Y);
  ctx.strokeStyle = "rgba(70,120,170,.30)";
  line(ctx, x, y + 26, x + w, y + 26); line(ctx, x, y + h - 26, x + w, y + h - 26);
  // Hog lines (red) and back line.
  ctx.fillStyle = "rgba(214,48,49,.78)";
  ctx.fillRect(HOG_X - 3, y, 6, h);
  ctx.fillRect(HACK_X + 236, y, 6, h);
  ctx.fillStyle = "rgba(40,90,150,.8)";
  ctx.fillRect(BACK_X - 2, y, 4, h);
  ctx.fillRect(HOUSE.x - 2, y, 4, h);   // tee line
  // The hack.
  ctx.fillStyle = "#33475e";
  roundRect(ctx, HACK_X - 26, CENTER_Y - 30, 12, 60, 4); ctx.fill();
  ctx.fillStyle = "#5b7a99";
  roundRect(ctx, HACK_X - 23, CENTER_Y - 26, 6, 52, 3); ctx.fill();
  ctx.fillStyle = "rgba(30,60,95,.75)";
  ctx.font = `700 15px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("HOG LINE", HOG_X, y + 22);
  ctx.fillText("BACK LINE", BACK_X - 34, y + 22);
  ctx.fillText("HACK", HACK_X, CENTER_Y + 58);
  ctx.restore();
}

function drawHouse(ctx) {
  const rings = [
    [HOUSE.r12, "#2f6fb4"], [HOUSE.r8, "#f4f9fd"], [HOUSE.r4, "#d63031"], [HOUSE.rButton, "#f4f9fd"],
  ];
  for (const [r, colour] of rings) {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = colour; ctx.fill();
    ctx.strokeStyle = "rgba(20,50,85,.35)"; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#d63031"; ctx.fill();
  ctx.fillStyle = "rgba(20,50,85,.8)";
  ctx.font = `800 16px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("THE HOUSE", HOUSE.x, HOUSE.y + HOUSE.r12 + 30);
}

function drawTrails(ctx, state) {
  for (const s of state.stones) {
    if (s.out || s.trail.length < 2) continue;
    ctx.beginPath();
    s.trail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = TEAMS[s.team].glow; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.stroke();
  }
  // The brush trail: a polished, lighter lane where the sweepers worked.
  if (state.brushTrail.length > 1) {
    ctx.beginPath();
    state.brushTrail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 26; ctx.lineCap = "round"; ctx.stroke();
    ctx.strokeStyle = "rgba(120,190,235,.55)"; ctx.lineWidth = 3;
    for (const off of [-9, 0, 9]) {
      ctx.beginPath();
      state.brushTrail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y + off) : ctx.lineTo(p.x, p.y + off));
      ctx.stroke();
    }
  }
}

export function drawStone(ctx, s, state) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.beginPath(); ctx.ellipse(s.x + 3, s.y + 6, STONE_R, STONE_R * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(25,55,90,.30)"; ctx.fill();
  const granite = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R);
  granite.addColorStop(0, "#aeb9c4"); granite.addColorStop(0.65, "#77828e"); granite.addColorStop(1, "#4c565f");
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, Math.PI * 2);
  ctx.fillStyle = granite; ctx.fill();
  ctx.strokeStyle = "#333d46"; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R - 4.5, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 2; ctx.stroke();
  // Coloured handle, rotating with the stone's curl.
  ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = team.main; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
  roundRect(ctx, -3.4, -13, 6.8, 15, 3.4);
  ctx.fillStyle = team.light; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
  const shot = sittingShot(state.stones.filter(t => !t.out));
  if (shot && shot.counting.includes(s)) {
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + 5, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,196,0,.9)"; ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawDeliveryStone(ctx, state, ui) {
  const ghost = { x: HACK_X, y: CENTER_Y, team: 0, angle: -0.4, out: false, trail: [] };
  drawStone(ctx, ghost, state);
  ctx.fillStyle = "rgba(20,50,85,.85)";
  ctx.font = `700 15px ${FONT}`; ctx.textAlign = "center";
  ctx.fillText("YOUR STONE", HACK_X, CENTER_Y - 34);
  // Curl indicator arrow.
  const dir = ui.spin > 0 ? 1 : -1;
  ctx.strokeStyle = TEAMS[0].main; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(HACK_X + 44, CENTER_Y + dir * 30, 20, dir > 0 ? -1.9 : 1.9, dir > 0 ? -0.4 : 0.4, dir < 0);
  ctx.stroke();
  ctx.fillStyle = TEAMS[0].main;
  ctx.font = `800 14px ${FONT}`;
  ctx.fillText(dir > 0 ? "CURL ↷" : "CURL ↶", HACK_X + 44, CENTER_Y + dir * 68);
}

function drawAimPath(ctx, ui) {
  const { pts, rest, hogged } = ui.aimPath;
  ctx.save();
  ctx.setLineDash([3, 11]); ctx.lineCap = "round";
  ctx.beginPath();
  pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.strokeStyle = hogged ? "rgba(214,48,49,.85)" : "rgba(255,170,0,.95)";
  ctx.lineWidth = 5; ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(rest.x, rest.y, STONE_R, 0, Math.PI * 2);
  ctx.strokeStyle = hogged ? "#d63031" : "#ffaa00"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(rest.x, rest.y, 4, 0, Math.PI * 2);
  ctx.fillStyle = hogged ? "#d63031" : "#ffaa00"; ctx.fill();
  ctx.restore();
}

// Two sweepers working the brush in front of the running stone.
function drawSweepers(ctx, state, ui, time) {
  const s = state.stones.find(t => t.id === state.deliveredId);
  if (!s || s.out || !s.moving) return;
  const speed = Math.hypot(s.vx, s.vy) || 1;
  const ux = s.vx / speed, uy = s.vy / speed;
  for (const side of [-1, 1]) {
    const bx = s.x + ux * 40 - uy * side * 30;
    const by = s.y + uy * 40 + ux * side * 30;
    const scrub = ui.sweeping ? Math.sin(time * 26 + side) * 13 : Math.sin(time * 6 + side) * 4;
    const hx = bx + ux * scrub, hy = by + uy * scrub;
    // Brush head on the ice.
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.atan2(uy, ux));
    roundRect(ctx, -5, -17, 10, 34, 4);
    ctx.fillStyle = ui.sweeping ? "#ffd23f" : "#c8a24a"; ctx.fill();
    ctx.strokeStyle = "#7a5c14"; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
    // Sweeper figure leaning over the brush.
    const px = bx - ux * 34 - uy * side * 8, py = by - uy * 34 + ux * side * 8;
    ctx.strokeStyle = TEAMS[s.team].dark; ctx.lineWidth = 5; ctx.lineCap = "round";
    line(ctx, px, py, hx, hy);                                   // broom shaft
    ctx.beginPath(); ctx.arc(px, py - 4, 11, 0, Math.PI * 2);    // shoulders / jacket
    ctx.fillStyle = TEAMS[s.team].main; ctx.fill();
    ctx.strokeStyle = TEAMS[s.team].dark; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(px - ux * 6, py - 6 - uy * 6, 6.5, 0, Math.PI * 2); // head
    ctx.fillStyle = "#f2c9a0"; ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#2c3e50"; ctx.lineWidth = 5;
    line(ctx, px, py + 6, px - ux * 18 - 6, py + 22);            // legs skating
    line(ctx, px, py + 6, px - ux * 14 + 8, py + 24);
  }
  if (ui.sweeping) {
    ctx.fillStyle = "rgba(20,50,85,.9)";
    ctx.font = `900 22px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText("SWEEP! SWEEP!", s.x, s.y - 58);
  }
}

function drawParticles(ctx, ui) {
  for (const p of ui.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, state, ui) {
  ctx.save();
  roundRect(ctx, 56, 14, W - 112, 88, 14);
  ctx.fillStyle = "rgba(8,24,42,.88)"; ctx.fill();
  ctx.strokeStyle = "rgba(120,190,235,.5)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#bfe3ff"; ctx.font = `900 25px ${FONT}`;
  ctx.fillText("AURORA SHEET", 82, 50);
  ctx.fillStyle = "#7fb6dd"; ctx.font = `700 15px ${FONT}`;
  ctx.fillText("C U R L I N G", 84, 74);
  // Team rows with hammer marker and stones remaining.
  TEAMS.forEach((team, i) => {
    const y = 44 + i * 34;
    ctx.beginPath(); ctx.arc(352, y - 7, 11, 0, Math.PI * 2);
    ctx.fillStyle = team.main; ctx.fill();
    ctx.strokeStyle = team.dark; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = `800 21px ${FONT}`;
    ctx.fillText(team.name.toUpperCase(), 374, y);
    if (state.hammer === i) {
      ctx.fillStyle = "#ffd23f"; ctx.font = `900 17px ${FONT}`;
      ctx.fillText("🔨 HAMMER", 512, y);
    }
    ctx.fillStyle = "#ffe9a8"; ctx.font = `900 30px ${FONT}`; ctx.textAlign = "right";
    ctx.fillText(String(state.score[i]), 700, y + 2);
    ctx.textAlign = "left";
    // Stones still to throw this end.
    for (let k = 0; k < 8; k++) {
      ctx.beginPath(); ctx.arc(726 + k * 21, y - 7, 8, 0, Math.PI * 2);
      ctx.fillStyle = k < state.stonesLeft[i] ? team.main : "rgba(255,255,255,.14)";
      ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.4)"; ctx.lineWidth = 1; ctx.stroke();
    }
  });
  // End indicator + per-end score strip.
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff"; ctx.font = `900 26px ${FONT}`;
  ctx.fillText(`END ${Math.min(state.end, 6)} / 6`, 1010, 50);
  ctx.font = `700 14px ${FONT}`; ctx.fillStyle = "#7fb6dd";
  ctx.fillText(state.turn === 0 ? "EMBER TO THROW" : "GLACIER TO THROW", 1010, 72);
  state.endScores.forEach((row, i) => {
    const x = 920 + i * 44;
    ctx.fillStyle = "rgba(255,255,255,.10)";
    roundRect(ctx, x, 78, 38, 20, 5); ctx.fill();
    ctx.fillStyle = "#dcefff"; ctx.font = `800 14px ${FONT}`;
    ctx.fillText(row ? `${row[0]}–${row[1]}` : "·", x + 19, 93);
  });
  ctx.restore();
}

function drawBottomBar(ctx, state, ui) {
  ctx.save();
  roundRect(ctx, 56, 622, W - 112, 84, 14);
  ctx.fillStyle = "rgba(8,24,42,.88)"; ctx.fill();
  ctx.strokeStyle = "rgba(120,190,235,.5)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff"; ctx.font = `700 20px ${FONT}`;
  wrapText(ctx, ui.message, 82, 656, 560, 25, 2);
  if (state.phase === "aim" && state.turn === 0) {
    // Shot preset chips.
    SHOT_PRESETS.forEach((preset, i) => {
      const x = 668 + (i % 3) * 118, y = 634 + Math.floor(i / 3) * 36;
      const active = ui.preset === preset.id;
      roundRect(ctx, x, y, 108, 30, 8);
      ctx.fillStyle = active ? "#ffaa00" : "rgba(255,255,255,.12)"; ctx.fill();
      ctx.fillStyle = active ? "#231600" : "#dcefff";
      ctx.font = `900 15px ${FONT}`; ctx.textAlign = "center";
      ctx.fillText(`${i + 1} ${preset.label}`, x + 54, y + 20);
    });
    ctx.textAlign = "left";
    // Weight (power) meter.
    const mx = 1036, my = 640, mw = 168;
    ctx.fillStyle = "#7fb6dd"; ctx.font = `800 13px ${FONT}`;
    ctx.fillText("WEIGHT", mx, my - 4);
    roundRect(ctx, mx, my, mw, 16, 8);
    ctx.fillStyle = "rgba(255,255,255,.15)"; ctx.fill();
    const frac = clamp((ui.speed - 240) / 430, 0, 1);
    const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, "#37d67a"); grad.addColorStop(0.55, "#ffd23f"); grad.addColorStop(1, "#e2483d");
    roundRect(ctx, mx, my, mw * frac, 16, 8);
    ctx.fillStyle = grad; ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `800 15px ${FONT}`;
    ctx.fillText(weightLabel(ui.speed), mx, my + 38);
    ctx.fillStyle = "#7fb6dd"; ctx.font = `700 13px ${FONT}`;
    ctx.fillText("aim · wheel weight · A/D curl · SPACE", mx - 6, my + 58);
  } else if (state.phase === "sliding") {
    ctx.fillStyle = ui.sweeping ? "#ffd23f" : "#bfe3ff";
    ctx.font = `900 24px ${FONT}`; ctx.textAlign = "center";
    ctx.fillText(ui.sweeping ? "SWEEPING — line straightens, stone carries!" : "Hold SPACE / mouse to SWEEP the stone", 920, 672);
  }
  ctx.restore();
}

export function weightLabel(speed) {
  if (speed < 285) return "guard weight";
  if (speed < 322) return "draw weight";
  if (speed < 360) return "button weight";
  if (speed < 430) return "firm draw / freeze";
  if (speed < 560) return "take-out weight";
  return "peel weight";
}

function drawTitle(ctx, state, ui, time) {
  ctx.save();
  ctx.fillStyle = "rgba(6,18,34,.62)"; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff"; ctx.font = `900 84px ${FONT}`;
  ctx.fillText("AURORA SHEET", W / 2, 238);
  ctx.fillStyle = "#8fe3c0"; ctx.font = `800 30px ${FONT}`;
  ctx.fillText("C U R L I N G", W / 2, 284);
  ctx.fillStyle = "#dcefff"; ctx.font = `600 21px ${FONT}`;
  ctx.fillText("Six ends against the Glacier skip. You throw Ember — last stone (the hammer)", W / 2, 336);
  ctx.fillText("is worth fighting for: blank an end to keep it, force them to one when you haven't got it.", W / 2, 366);
  ctx.font = `700 19px ${FONT}`; ctx.fillStyle = "#bfe3ff";
  ctx.fillText("Mouse aims · wheel / ↑↓ sets weight · A/D chooses curl · SPACE delivers", W / 2, 424);
  ctx.fillText("While your stone runs, hold SPACE to sweep: it carries farther and curls less.", W / 2, 454);
  ui.levelButtons.forEach((b, i) => {
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fillStyle = ui.level === i ? "#ffaa00" : "rgba(255,255,255,.14)"; ctx.fill();
    ctx.fillStyle = ui.level === i ? "#231600" : "#fff";
    ctx.font = `900 20px ${FONT}`;
    ctx.fillText(b.label, b.x + b.w / 2, b.y + 34);
  });
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = "#ffd23f"; ctx.font = `900 30px ${FONT}`;
  ctx.fillText("CLICK OR PRESS SPACE TO PLAY", W / 2, 622);
  ctx.restore();
}

function drawSummary(ctx, state, ui) {
  ctx.save();
  ctx.fillStyle = "rgba(6,18,34,.66)"; ctx.fillRect(0, 0, W, H);
  roundRect(ctx, 340, 150, 600, 420, 18);
  ctx.fillStyle = "rgba(10,30,52,.96)"; ctx.fill();
  ctx.strokeStyle = "rgba(120,190,235,.6)"; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = "center";
  const matchOver = state.phase === "matchEnd";
  ctx.fillStyle = "#fff"; ctx.font = `900 44px ${FONT}`;
  ctx.fillText(matchOver ? (state.score[0] > state.score[1] ? "EMBER WINS!" : state.score[0] < state.score[1] ? "GLACIER WINS" : "A DRAWN MATCH") : `END ${state.end} COMPLETE`, W / 2, 222);
  ctx.font = `700 21px ${FONT}`; ctx.fillStyle = "#bfe3ff";
  ctx.fillText(ui.summaryLine, W / 2, 262);
  // Score table by end.
  const x0 = 430, y0 = 300;
  ctx.font = `800 17px ${FONT}`; ctx.fillStyle = "#7fb6dd";
  ctx.fillText("END", x0, y0);
  for (let e = 0; e < 6; e++) ctx.fillText(String(e + 1), x0 + 90 + e * 58, y0);
  ctx.fillText("TOTAL", x0 + 460, y0);
  TEAMS.forEach((team, i) => {
    const y = y0 + 44 + i * 46;
    ctx.beginPath(); ctx.arc(x0 - 66, y - 6, 11, 0, Math.PI * 2);
    ctx.fillStyle = team.main; ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `800 20px ${FONT}`; ctx.textAlign = "left";
    ctx.fillText(team.name, x0 - 46, y);
    ctx.textAlign = "center"; ctx.font = `800 21px ${FONT}`;
    state.endScores.forEach((row, e) => {
      ctx.fillStyle = row && row[i] > 0 ? "#ffd23f" : "#dcefff";
      ctx.fillText(row ? String(row[i]) : "·", x0 + 90 + e * 58, y);
    });
    ctx.fillStyle = "#fff"; ctx.font = `900 28px ${FONT}`;
    ctx.fillText(String(state.score[i]), x0 + 460, y);
  });
  ctx.fillStyle = "#ffd23f"; ctx.font = `900 24px ${FONT}`;
  ctx.fillText(matchOver ? "SPACE — PLAY AGAIN" : `SPACE — END ${state.end + 1}  (hammer: ${TEAMS[state.hammer].name})`, W / 2, 528);
  ctx.restore();
}

function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = String(text).split(" ");
  let lineText = "", lines = 0;
  for (const word of words) {
    const test = lineText ? lineText + " " + word : word;
    if (ctx.measureText(test).width > maxWidth && lineText) {
      ctx.fillText(lineText, x, y + lines * lineHeight);
      lines++; lineText = word;
      if (lines >= maxLines) return;
    } else lineText = test;
  }
  if (lineText && lines < maxLines) ctx.fillText(lineText, x, y + lines * lineHeight);
}
