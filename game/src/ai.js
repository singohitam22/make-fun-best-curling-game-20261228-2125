// Aurora House — the Aurora AI skip. It reads the house the way a skip does:
// who is counting, where the guards are, how many stones are left, who holds
// the hammer — then calls a draw, guard, freeze or takeout and executes it
// with difficulty-scaled error. It aims through the same physics the player
// sees in the dotted prediction line, compensating for curl by simulation.

import { DIFFICULTIES, PHYS, SHEET, other } from './config.js';
import { distToButton, inFreeGuardZone, inHouse, powerForSpeed, predictPath, speedForDistance } from './physics.js';

const live = (stones, team) => stones.filter((s) => !s.out && (!team || s.team === team));
const byButton = (stones) => [...stones].sort((a, b) => distToButton(a) - distToButton(b));

// Find the launch angle whose predicted path passes closest to (tx, ty) at the
// given power/turn, by scanning a fan of angles through the real simulator.
function aimAt(tx, ty, power, turn) {
  let best = { angle: Math.atan2(ty, tx - SHEET.hackX), err: Infinity };
  const centre = Math.atan2(ty, tx - SHEET.hackX);
  for (let i = -28; i <= 28; i++) {
    const angle = centre + i * 0.0045;
    const path = predictPath(angle, power, turn, false);
    let err = Infinity;
    for (const p of path) err = Math.min(err, Math.hypot(p.x - tx, p.y - ty));
    if (err < best.err) best = { angle, err };
  }
  return best.angle;
}

// Power whose unswept slide stops nearest the target distance, refined by sim.
function powerToStopAt(tx, ty, turn) {
  const dist = Math.hypot(tx - SHEET.hackX, ty);
  let power = powerForSpeed(speedForDistance(dist));
  for (let iter = 0; iter < 3; iter++) {
    const angle = aimAt(tx, ty, power, turn);
    const path = predictPath(angle, power, turn, false);
    const end = path[path.length - 1];
    const travelled = Math.hypot(end.x - SHEET.hackX, end.y);
    const fix = (dist - travelled) * 0.055;
    power = Math.max(0.02, Math.min(0.98, power + fix));
    if (Math.abs(fix) < 0.004) break;
  }
  return power;
}

function shot(kind, tx, ty, power, turn, label) {
  return { kind, angle: aimAt(tx, ty, power, turn), power, turn, label, target: { x: tx, y: ty } };
}

// Decide the AI's shot. state: { stones, stonesLeft: {red, yellow}, hammer,
// end, totalEnds, score }. Returns { kind, angle, power, turn, label }.
export function chooseShot(state, difficultyKey, rng = Math.random) {
  const diff = DIFFICULTIES[difficultyKey] || DIFFICULTIES.pro;
  const me = 'yellow', foe = other(me);
  const mine = byButton(live(state.stones, me));
  const theirs = byButton(live(state.stones, foe));
  const thrown = 16 - state.stonesLeft.red - state.stonesLeft.yellow;
  const lastStone = state.stonesLeft[me] === 1 && state.hammer === me;
  const guardsMine = live(state.stones, me).filter(inFreeGuardZone);
  const turn = rng() < 0.5 ? 1 : -1;
  const jitter = (v, err) => v + (rng() * 2 - 1) * err;

  let plan = null;
  const foeCounting = theirs.length && inHouse(theirs[0]) &&
    (!mine.length || distToButton(theirs[0]) < distToButton(mine[0]));
  const iAmCounting = mine.length && inHouse(mine[0]) &&
    (!theirs.length || distToButton(mine[0]) < distToButton(theirs[0]));

  if (foeCounting && thrown >= 4 && rng() < 0.35 + diff.aggression * 0.6) {
    // Takeout: hit their best stone with enough weight to remove it and stay.
    const t = theirs[0];
    const power = powerForSpeed(speedForDistance(Math.hypot(t.x - SHEET.hackX, t.y)) + 1.5 + diff.aggression);
    plan = shot('takeout', t.x, t.y, Math.min(0.97, power), turn, 'Takeout called');
  } else if (foeCounting && theirs[0] && distToButton(theirs[0]) < 0.9 && rng() < 0.5) {
    // Freeze onto their shot stone when it is buried near the button.
    const t = theirs[0];
    const fx = t.x - SHEET.stoneR * 2.05, fy = t.y + (rng() - 0.5) * 0.15;
    plan = shot('freeze', fx, fy, powerToStopAt(fx, fy, turn), turn, 'Freeze called');
  } else if (iAmCounting && guardsMine.length === 0 && state.stonesLeft[me] > 1 && rng() < 0.72) {
    // Protect the count: centre guard in front of the house.
    const gx = SHEET.teeX - 2.05 - rng() * 0.35, gy = (mine[0].y * 0.55) + (rng() - 0.5) * 0.3;
    plan = shot('guard', gx, gy, powerToStopAt(gx, gy, turn), turn, 'Guard called');
  } else if (!mine.length && !theirs.length && state.hammer !== me && thrown < 2) {
    // Without hammer early: guard and build, classic steal setup.
    const gx = SHEET.teeX - 2.25, gy = (rng() - 0.5) * 0.8;
    plan = shot('guard', gx, gy, powerToStopAt(gx, gy, turn), turn, 'Corner guard');
  } else {
    // Draw: to the button, or to a counting spot behind cover. With the
    // hammer on the last stone, draw for the win; without it, draw to steal.
    const behindGuard = guardsMine[0];
    let tx = SHEET.teeX + (rng() - 0.5) * 0.35;
    let ty = (rng() - 0.5) * 0.55;
    if (behindGuard && rng() < 0.6) { tx = SHEET.teeX - 0.35; ty = behindGuard.y * 0.8; }
    if (lastStone && foeCounting) { tx = SHEET.teeX; ty = 0; }
    plan = shot('draw', tx, ty, powerToStopAt(tx, ty, turn), turn, lastStone ? 'Draw for the end' : 'Draw called');
  }

  // Human hands: difficulty-scaled execution error.
  plan.angle = jitter(plan.angle, diff.aimErr);
  plan.power = Math.max(0.03, Math.min(0.99, jitter(plan.power, diff.powerErr)));
  plan.sweepSkill = difficultyKey === 'elite' ? 0.9 : difficultyKey === 'pro' ? 0.65 : 0.35;
  return plan;
}

// A one-line read of the house for the commentary ticker.
export function houseRead(state) {
  const mine = byButton(live(state.stones, 'yellow'));
  const theirs = byButton(live(state.stones, 'red'));
  if (!mine.length && !theirs.length) return 'Clean ice. First stone of the end coming up.';
  const best = [mine[0], theirs[0]].filter(Boolean).sort((a, b) => distToButton(a) - distToButton(b))[0];
  if (!best || !inHouse(best)) return 'Nobody in the house yet — the guards are the story.';
  return best.team === 'yellow'
    ? 'Yellow is sitting shot rock. Red needs an answer.'
    : 'Red is counting. Yellow will want that stone gone.';
}
