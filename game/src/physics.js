// Aurora House — stone physics: friction, speed-dependent curl, elastic
// collisions, sweeping, and the out-of-play rules. Pure functions over plain
// stone objects so the aim predictor, the AI and the live simulation all run
// exactly the same ice.

import { PHYS, SHEET } from './config.js';

let nextId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0,
    angle: Math.random() * Math.PI * 2, spin: 0,
    moving: false, out: false, trail: [], delivered: false,
  };
}

export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const distToButton = (s) => Math.hypot(s.x - SHEET.teeX, s.y);
export const inHouse = (s) => distToButton(s) <= SHEET.houseRadii[0] + SHEET.stoneR;
export const inFreeGuardZone = (s) =>
  s.x > SHEET.farHogX && s.x < SHEET.teeX && !inHouse(s) && Math.abs(s.y) < SHEET.sideLine;

// Launch a stone from the hack. angle is radians from the +x axis, power is
// 0..1 on the meter, turn is +1 (curls toward +y, "in-turn" for a right-hander
// throwing up-sheet) or -1.
export function launch(stone, angle, power, turn) {
  const speed = PHYS.minSpeed + (PHYS.maxSpeed - PHYS.minSpeed) * clamp01(power);
  stone.x = SHEET.hackX; stone.y = 0;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = turn * 1.6;
  stone.turn = turn;
  stone.moving = true;
  stone.delivered = true;
  stone.trail = [];
  return speed;
}

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const powerForSpeed = (speed) => clamp01((speed - PHYS.minSpeed) / (PHYS.maxSpeed - PHYS.minSpeed));
// Speed that stops after travelling `distance` on unswept ice.
export const speedForDistance = (distance) => Math.sqrt(Math.max(0.1, 2 * PHYS.friction * distance));

// One physics step. `sweeping` is true while the brush is down in front of the
// delivered stone. onCollide(a, b, impact) fires for sound/particles/stats.
export function stepStones(stones, dt, sweeping, onCollide) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (!s.moving || s.out) continue;
      const sp = speedOf(s);
      if (sp <= PHYS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const swept = sweeping && s.isDelivered;
      const friction = PHYS.friction * (swept ? 1 - PHYS.sweepFrictionCut : 1);
      // Curl: lateral acceleration perpendicular to travel, growing as the
      // stone slows — the late bend that makes curling curling.
      const curl = (s.turn || 0) * PHYS.curlBase * (1.35 / (sp + 0.55)) * (swept ? 1 - PHYS.sweepCurlCut : 1);
      const px = -s.vy / sp, py = s.vx / sp; // left-hand perpendicular
      s.vx += px * curl * h;
      s.vy += py * curl * h;
      const drag = Math.max(0, sp - friction * h) / sp;
      s.vx *= drag; s.vy *= drag;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * Math.min(1, sp);
      if (speedOf(s) <= PHYS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
    }
    collide(stones, onCollide);
  }
}

function collide(stones, onCollide) {
  const R = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      // Separate the overlap so stones never interpenetrate.
      const push = (R - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal-mass elastic exchange along the line of centres.
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * (1 + PHYS.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = speedOf(a) > PHYS.stopSpeed;
      b.moving = speedOf(b) > PHYS.stopSpeed;
      // Struck stones pick up a whisper of rotation from the contact.
      b.spin = (b.spin || 0) + (Math.random() - 0.5) * rel * 0.6;
      b.turn = b.turn || (Math.random() < 0.5 ? 1 : -1);
      if (onCollide) onCollide(a, b, rel);
    }
  }
}

export const anyMoving = (stones) => stones.some((s) => s.moving && !s.out);

// After everything stops: mark stones out of play. Returns a list of
// { stone, reason } — 'side' | 'through' | 'hogged'. The delivered stone is
// hogged if it stops short of the far hog line without touching another stone
// (touching is tracked by the caller via stone.touched).
export function settleOutOfPlay(stones) {
  const removed = [];
  for (const s of stones) {
    if (s.out) continue;
    let reason = null;
    if (Math.abs(s.y) > SHEET.sideLine + SHEET.stoneR * 0.4) reason = 'side';
    else if (s.x > SHEET.backX + SHEET.stoneR) reason = 'through';
    else if (s.isDelivered && !s.touched && s.x + SHEET.stoneR < SHEET.farHogX) reason = 'hogged';
    else if (s.x < SHEET.nearHogX - 2.2) reason = 'side';
    if (reason) { s.out = true; s.moving = false; removed.push({ stone: s, reason }); }
  }
  return removed;
}

// Simulate a throw on empty ice for the dotted aim line / AI planning.
// Returns sampled points including the stopping point.
export function predictPath(angle, power, turn, sweeping) {
  const ghost = {
    id: -1, team: 'red', x: SHEET.hackX, y: 0, angle: 0, spin: turn * 1.6,
    turn, moving: true, out: false, isDelivered: true, trail: [],
    vx: Math.cos(angle) * (PHYS.minSpeed + (PHYS.maxSpeed - PHYS.minSpeed) * clamp01(power)),
    vy: Math.sin(angle) * (PHYS.minSpeed + (PHYS.maxSpeed - PHYS.minSpeed) * clamp01(power)),
  };
  const points = [{ x: ghost.x, y: ghost.y }];
  const stones = [ghost];
  for (let t = 0; t < 14 && ghost.moving; t += 1 / 60) {
    stepStones(stones, 1 / 60, sweeping, null);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 0.32) {
      points.push({ x: ghost.x, y: ghost.y });
    }
    if (ghost.x > SHEET.backX + 0.6 || Math.abs(ghost.y) > SHEET.sideLine + 0.5) break;
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}

// Real curling scoring: the team owning the closest stone counts one for each
// of its stones nearer the button than the opponent's best. Blank end = 0-0.
export function scoreEnd(stones) {
  const inPlay = stones.filter((s) => !s.out && inHouse(s));
  if (inPlay.length === 0) return { red: 0, yellow: 0, counting: [] };
  const sorted = [...inPlay].sort((a, b) => distToButton(a) - distToButton(b));
  const winner = sorted[0].team;
  const rivalBest = sorted.find((s) => s.team !== winner);
  const limit = rivalBest ? distToButton(rivalBest) : Infinity;
  const counting = sorted.filter((s) => s.team === winner && distToButton(s) < limit);
  return {
    red: winner === 'red' ? counting.length : 0,
    yellow: winner === 'yellow' ? counting.length : 0,
    counting,
  };
}
