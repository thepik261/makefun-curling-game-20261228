// End scoring, hammer, and shot commentary.
import { HOUSE, STONE_R, distToButton, inHouse } from "./config.js";

// Count an end: only the team with the stone closest to the button scores,
// one point per stone closer than the opponent's best.
export function scoreEnd(stones) {
  const live = stones.filter(s => !s.out && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (live.length === 0) return { team: -1, points: 0, counting: [] };
  const team = live[0].team;
  const counting = [];
  for (const s of live) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}

// Who is sitting shot (closest) right now, and how many they would count.
export function sittingShot(stones) {
  const r = scoreEnd(stones);
  return r.team < 0 ? null : r;
}

// The hammer (last stone) goes to the team that did not score; a blank end
// keeps the hammer where it was — the classic reason to blank on purpose.
export function nextHammer(hammer, result) {
  if (result.team < 0) return hammer;
  return 1 - result.team;
}

export function describeShot(before, after, team, hogged, touched) {
  if (hogged) return "Hogged! It never crossed the hog line and is removed.";
  const shot = sittingShot(after);
  const teamName = team === 0 ? "Ember" : "Glacier";
  if (!shot) return touched ? "Stones moved, but nobody is counting yet." : "No stone in the house yet.";
  if (shot.team === team) {
    return shot.points >= 3
      ? `${teamName} sits ${shot.points} — a big end is building.`
      : `${teamName} is shot rock, counting ${shot.points}.`;
  }
  return `${teamName} could not change the count — the other colour still sits shot.`;
}

export function ringName(s) {
  const d = distToButton(s);
  if (d <= HOUSE.rButton + STONE_R) return "on the button";
  if (d <= HOUSE.r4 + STONE_R) return "in the four-foot";
  if (d <= HOUSE.r8 + STONE_R) return "in the eight-foot";
  if (d <= HOUSE.r12 + STONE_R) return "in the twelve-foot";
  return "outside the house";
}
