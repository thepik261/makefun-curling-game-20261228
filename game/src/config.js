// Aurora Sheet — sheet geometry, teams and tuning constants.
export const W = 1280;
export const H = 720;

// The sheet, seen from above. Stones are delivered from the hack on the left
// toward the house on the right.
export const SHEET = { x: 56, y: 118, w: 1168, h: 486 };
export const CENTER_Y = SHEET.y + SHEET.h / 2;
export const HACK_X = 196;
export const HOUSE = { x: 1036, y: CENTER_Y, r12: 148, r8: 100, r4: 54, rButton: 17 };
export const HOG_X = 792;          // far hog line: a stone must fully cross it
export const BACK_X = HOUSE.x + HOUSE.r12 + 44;
export const TEE_X = HOUSE.x;
export const STONE_R = 17;

export const TEAMS = [
  { id: 0, name: "Ember", short: "EMB", main: "#e2483d", dark: "#8f231c", light: "#ffb3a3", glow: "rgba(226,72,61,.55)" },
  { id: 1, name: "Glacier", short: "GLA", main: "#1f9db4", dark: "#0d5a6b", light: "#a8ecf5", glow: "rgba(31,157,180,.55)" },
];

export const ENDS_IN_MATCH = 6;
export const STONES_PER_END = 8;   // per team, alternating deliveries

// Ice physics (pixels and seconds). A draw to the button is roughly 330 px/s
// of release speed; a firm take-out is 520+.
export const ICE = {
  friction: 62,          // px/s^2 of straight-line deceleration
  curl: 7.6,             // px/s^2 of lateral bend at full rotation, grows as stone slows
  restitution: 0.92,     // stone-on-stone energy kept
  stopSpeed: 4,          // below this a stone is at rest
  sweepFriction: 0.86,   // friction multiplier while the brush is working
  sweepCurl: 0.35,       // curl multiplier while sweeping (line straightens)
};

export const SHOT_PRESETS = [
  { id: "draw", label: "DRAW", speed: 332, hint: "soft weight to the house" },
  { id: "guard", label: "GUARD", speed: 292, hint: "short, in front of the house" },
  { id: "freeze", label: "FREEZE", speed: 356, hint: "tap and stay touching" },
  { id: "takeout", label: "TAKE-OUT", speed: 528, hint: "firm weight, remove a stone" },
  { id: "peel", label: "PEEL", speed: 612, hint: "heavy weight, clear the guard" },
];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
export function distToButton(s) { return dist(s.x, s.y, HOUSE.x, HOUSE.y); }
export function inHouse(s) { return distToButton(s) <= HOUSE.r12 + STONE_R; }
