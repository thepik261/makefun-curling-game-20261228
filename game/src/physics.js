// Stone physics: sliding with curl, sweeping, and equal-mass collisions.
import { ICE, SHEET, STONE_R, HOG_X, BACK_X, clamp } from "./config.js";

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 1,            // +1 curls right (down-screen), -1 curls left
    moving: false, out: false, swept: 0, trail: [],
    angle: Math.random() * Math.PI * 2,
  };
}

export function releaseStone(stone, angle, speed, spin) {
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.trail.length = 0;
}

export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone by dt. `sweeping` is true while the brush works the
// ice in front of the delivered stone; it cuts friction and straightens curl.
// Returns collision events [{a, b, impact}] for sound and screen feedback.
export function stepStones(stones, dt, sweeping, deliveredId) {
  const events = [];
  const sub = 4;
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      const speed = stoneSpeed(s);
      if (speed <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const ux = s.vx / speed, uy = s.vy / speed;
      const isDelivered = s.id === deliveredId;
      const sweptNow = sweeping && isDelivered;
      if (sweptNow) s.swept += h;
      const friction = ICE.friction * (sweptNow ? ICE.sweepFriction : 1);
      // Curl: lateral acceleration perpendicular to travel, stronger late.
      const late = clamp(1.25 - speed / 420, 0.25, 1.25);
      const curl = ICE.curl * late * (sweptNow ? ICE.sweepCurl : 1) * s.spin;
      s.vx += (-uy * curl - ux * friction) * h;
      s.vy += (ux * curl - uy * friction) * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 1.4;
      if (stoneSpeed(s) <= ICE.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
    }
    resolveCollisions(stones, events);
  }
  for (const s of stones) {
    if (s.out) continue;
    if (s.moving) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
    // Off the sheet sideways, or past the back line: removed from play.
    if (s.y < SHEET.y - 6 || s.y > SHEET.y + SHEET.h + 6 || s.x > BACK_X + 30 || s.x < SHEET.x - 20) {
      if (!s.moving || s.x > BACK_X + 30 || s.y < SHEET.y - 6 || s.y > SHEET.y + SHEET.h + 6) {
        s.out = true; s.moving = false; s.vx = 0; s.vy = 0;
      }
    }
  }
  return events;
}

function resolveCollisions(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = STONE_R * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const closing = rvx * nx + rvy * ny;
      if (closing < 0) {
        const impulse = -(1 + ICE.restitution) * closing / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = stoneSpeed(a) > ICE.stopSpeed;
        b.moving = stoneSpeed(b) > ICE.stopSpeed;
        // A struck stone picks up a little rotation from the contact.
        b.spin = clamp(b.spin + (rvx * ny - rvy * nx) * 0.004, -1.4, 1.4) || 0.6;
        if (-closing > 26) events.push({ a, b, impact: -closing });
      }
    }
  }
}

export function anyMoving(stones) { return stones.some(s => s.moving && !s.out); }

// After a delivery settles: a delivered stone that never fully crossed the
// hog line and touched nothing is removed (hogged), as in the real game.
export function applyHogRule(stones, delivered, touched) {
  if (!delivered || delivered.out || touched) return false;
  if (delivered.x - STONE_R < HOG_X) { delivered.out = true; return true; }
  return false;
}

// Predict a delivery path for the aim preview: same integrator, no collisions,
// stopping where the stone would come to rest on empty ice.
export function predictPath(x, y, angle, speed, spin, sweepAssumed) {
  const ghost = makeStone(0, x, y);
  releaseStone(ghost, angle, speed, spin);
  const pts = [{ x, y }];
  for (let t = 0; t < 14 && ghost.moving; t += 1 / 30) {
    stepStones([ghost], 1 / 30, sweepAssumed, ghost.id);
    if (pts.length === 0 || Math.hypot(ghost.x - pts[pts.length - 1].x, ghost.y - pts[pts.length - 1].y) > 16) {
      pts.push({ x: ghost.x, y: ghost.y });
    }
    if (ghost.out) break;
  }
  return { pts, rest: { x: ghost.x, y: ghost.y }, hogged: ghost.x - STONE_R < HOG_X };
}
