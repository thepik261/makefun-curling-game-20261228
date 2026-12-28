// The Glacier skip: picks a target (draw, guard, freeze or take-out) from the
// state of the end, then throws with a human-like error that shrinks on the
// harder settings. It plays the hammer properly: with last stone it is happy
// to blank rather than take a single late in the match.
import { HOUSE, HACK_X, CENTER_Y, STONE_R, dist, distToButton, inHouse, clamp } from "./config.js";
import { sittingShot } from "./score.js";

export const AI_LEVELS = [
  { id: "club", label: "CLUB", angleErr: 0.0105, speedErr: 17 },
  { id: "provincial", label: "PROVINCIAL", angleErr: 0.0062, speedErr: 10 },
  { id: "world", label: "WORLD", angleErr: 0.0034, speedErr: 6 },
];

function gauss() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// Choose the shot the AI wants: {kind, targetX, targetY, speed, spin, label}
export function planAiShot(state) {
  const me = 1;
  const live = state.stones.filter(s => !s.out);
  const mine = live.filter(s => s.team === me);
  const theirs = live.filter(s => s.team !== me);
  const shot = sittingShot(live);
  const stonesLeft = state.stonesLeft[me];
  const lastStone = stonesLeft === 1;
  const haveHammer = state.hammer === me;
  const guards = live.filter(s => s.x < HOUSE.x - HOUSE.r12 && s.x > HOUSE.x - HOUSE.r12 - 190
    && Math.abs(s.y - CENTER_Y) < 120);
  const theirShot = theirs.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b))[0];
  const myShot = mine.filter(inHouse).sort((a, b) => distToButton(a) - distToButton(b))[0];

  // Opponent counting and exposed: take it out.
  if (shot && shot.team !== me && theirShot && !guardedBy(theirShot, guards)) {
    return takeout(theirShot, lastStone ? "hit for the count" : "take-out");
  }
  // Opponent counting behind a guard: draw around it or freeze onto it.
  if (shot && shot.team !== me && theirShot) {
    if (lastStone) return drawTo(HOUSE.x - 26, HOUSE.y + (theirShot.y > HOUSE.y ? -58 : 58), "draw around the guard");
    return drawTo(guardSpot(guards, mine), CENTER_Y + (Math.random() < 0.5 ? -46 : 46), "guard the house");
  }
  // We are counting: protect it with a guard, or add another counter.
  if (shot && shot.team === me && myShot) {
    const centreGuard = guards.some(g => Math.abs(g.y - CENTER_Y) < 44);
    if (!centreGuard && !lastStone) return drawTo(HOUSE.x - HOUSE.r12 - 74, CENTER_Y, "centre guard", 296);
    if (lastStone && haveHammer && state.end >= 4 && shot.points === 1 && state.score[me] >= state.score[0]) {
      // Blank to keep the hammer rather than settle for one.
      return { kind: "blank", targetX: HOUSE.x + 260, targetY: CENTER_Y, speed: 640, spin: 1, label: "through the house — blanking for hammer" };
    }
    return drawTo(HOUSE.x - 12, HOUSE.y + (myShot.y > HOUSE.y ? -64 : 64), "draw for another counter");
  }
  // Empty house: first stone of the end sets a guard or a draw by hammer.
  if (!haveHammer && stonesLeft >= 6) return drawTo(HOUSE.x - HOUSE.r12 - 80, CENTER_Y, "opening guard", 292);
  return drawTo(HOUSE.x - 18, HOUSE.y + (Math.random() * 70 - 35), "draw to the button");
}

function guardedBy(stone, guards) {
  return guards.some(g => Math.abs(g.y - stone.y) < STONE_R * 2.1 && g.x < stone.x);
}
function guardSpot(guards, mine) {
  return HOUSE.x - HOUSE.r12 - 70 - guards.length * 6;
}
function drawTo(x, y, label, speed) {
  // Speed from distance: friction does the arithmetic, v = sqrt(2 a d).
  const d = dist(HACK_X, CENTER_Y, x, y);
  return { kind: "draw", targetX: x, targetY: y, speed: speed ?? Math.sqrt(2 * 62 * d) * 1.015, spin: x > HOUSE.x - 90 ? 1 : -1, label };
}
function takeout(stone, label) {
  return { kind: "takeout", targetX: stone.x, targetY: stone.y, speed: 545, spin: stone.y > CENTER_Y ? -1 : 1, label };
}

// Turn a plan into a release: aim at the target, offsetting for the curl the
// stone will take on the way, then add the level's throwing error.
export function executeAiShot(plan, level) {
  const dx = plan.targetX - HACK_X, dy = plan.targetY - CENTER_Y;
  const distance = Math.hypot(dx, dy);
  const flight = distance / Math.max(120, plan.speed * 0.62);
  const curlDrift = 0.5 * 5.4 * flight * flight * plan.spin;   // expected bend, px
  const aimY = plan.targetY - curlDrift * 0.82;
  let angle = Math.atan2(aimY - CENTER_Y, dx);
  angle += gauss() * level.angleErr;
  const speed = clamp(plan.speed + gauss() * level.speedErr, 220, 700);
  return { angle, speed, spin: plan.spin, label: plan.label, kind: plan.kind };
}
