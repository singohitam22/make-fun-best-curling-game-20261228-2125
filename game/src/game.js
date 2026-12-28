// Aurora House — match state machine and input. One match vs the AI skip:
// 2/4/6 ends, eight stones a side per end, hammer rules, free guard zone,
// hog-line and through-the-house removals, real scoring, rematch. Staged
// ?shot=1..4 views render rich deterministic states through this same code
// for the entry screenshots; normal play needs no parameters.

import { COMMENTARY, DIFFICULTIES, MAP, PHYS, SHEET, TEAMS, other } from './config.js';
import { anyMoving, distToButton, inFreeGuardZone, inHouse, launch, makeStone, powerForSpeed, predictPath, scoreEnd, settleOutOfPlay, speedOf, stepStones } from './physics.js';
import { chooseShot, houseRead } from './ai.js';
import { draw } from './render.js';
import { AudioFX } from './audio.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shotMode = params.get('shot');

  const G = {
    mode: 'title', time: 0, paused: false, help: false, muted: false,
    difficulty: 'pro', totalEnds: 4, end: 1,
    score: { red: 0, yellow: 0 }, endScores: [],
    hammer: 'red', turnTeam: 'yellow',
    stones: [], stonesLeft: { red: 8, yellow: 8 },
    aimAngle: 0, power: 0, presetPower: powerForSpeed(PHYS.drawSpeed),
    drawPowerMark: powerForSpeed(PHYS.drawSpeed), curlTurn: 1,
    predicted: [], sweeping: false, stagedSweep: false, sweepHeat: 0,
    commentary: 'Welcome to Aurora House. Pick a skip and throw first stone.',
    banner: null, particles: [], brushTrails: [], counting: [],
    cam: { zoom: 1, cx: 9, cy: 0 }, housePanel: false, houseLine: '',
    summaryLine: '', stats: freshStats(),
  };
  let mouse = { x: 900, y: 392, down: false };
  let spaceDown = false;
  let chargeDir = 1;
  let aiTimer = 0, aiPlan = null, settleTimer = 0;
  let snapshot = null;      // pre-throw positions, for the free guard zone
  let currentTrail = null;
  let sweepAnnounced = false;

  function freshStats() {
    return { playerDraws: 0, playerDrawsInHouse: 0, takeouts: 0, bestEnd: 0, stonesThrown: 0 };
  }

  function banner(text, sub, seconds = 2.2) {
    G.banner = { text, sub, until: G.time + seconds };
  }
  function say(kind) { G.commentary = pick(COMMENTARY[kind] || COMMENTARY.draw); }

  function refreshCounting() {
    G.counting = scoreEnd(G.stones).counting;
  }
  function refreshPredicted() {
    const power = G.mode === 'charge' ? G.power : G.presetPower;
    G.predicted = predictPath(G.aimAngle, power, G.curlTurn, false);
  }

  function startMatch() {
    G.score = { red: 0, yellow: 0 };
    G.endScores = [];
    G.end = 1;
    G.hammer = 'red';
    G.stats = freshStats();
    startEnd();
    banner('END 1', `You hold the hammer · ${DIFFICULTIES[G.difficulty].label} AI`, 2.4);
  }

  function startEnd() {
    G.stones = [];
    G.stonesLeft = { red: 8, yellow: 8 };
    G.brushTrails = [];
    G.particles = [];
    G.counting = [];
    G.cam = { zoom: 1, cx: 9, cy: 0 };
    G.housePanel = false;
    G.turnTeam = other(G.hammer);
    beginTurn();
  }

  function beginTurn() {
    refreshCounting();
    if (G.turnTeam === 'red') {
      G.mode = 'aim';
      G.aimAngle = 0;
      refreshPredicted();
      G.commentary = G.stonesLeft.red === 1 && G.hammer === 'red'
        ? 'Last stone, hammer in hand. This is the one.'
        : houseRead(G);
    } else {
      G.mode = 'aiThink';
      aiTimer = 1.15;
      aiPlan = chooseShot(G, G.difficulty);
      say('aiThink');
    }
  }

  function throwStone(team, angle, power, turn, kind) {
    snapshot = G.stones.filter((s) => !s.out).map((s) => ({ stone: s, x: s.x, y: s.y, team: s.team }));
    for (const s of G.stones) s.isDelivered = false;
    const stone = makeStone(team, SHEET.hackX, 0);
    stone.isDelivered = true;
    stone.touched = false;
    stone.kind = kind || (power > 0.62 ? 'takeout' : power < 0.34 ? 'guard' : 'draw');
    G.stones.push(stone);
    G.stonesLeft[team]--;
    G.stats.stonesThrown++;
    launch(stone, angle, power, turn);
    G.mode = 'slide';
    G.sweeping = false;
    G.sweepHeat = 0;
    sweepAnnounced = false;
    currentTrail = null;
    AudioFX.release();
    if (team === 'red' && stone.kind === 'draw') G.stats.playerDraws++;
    G.commentary = kind === 'takeout' ? 'Takeout weight — here it comes!'
      : team === 'red' ? 'Away she goes. Sweep to stretch it, hands off to let it curl.'
      : `${aiPlan ? aiPlan.label : 'Yellow delivers'}…`;
  }

  function spawnFrost(x, y, count, color = 'rgba(255,255,255,A)', spread = 1.1) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.25 + Math.random() * 0.9) * spread;
      G.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.45 + Math.random() * 0.55, maxLife: 1,
        size: 1.6 + Math.random() * 2.6, color,
      });
    }
    if (G.particles.length > 420) G.particles.splice(0, G.particles.length - 420);
  }

  function onCollide(a, b, impact) {
    if (a.isDelivered) a.touched = true;
    if (b.isDelivered) b.touched = true;
    AudioFX.clack(Math.min(1, impact / 3.2));
    spawnFrost((a.x + b.x) / 2, (a.y + b.y) / 2, Math.min(26, 6 + impact * 7));
    if (impact > 1.7) banner('CRACK!', 'Granite on granite', 1.1);
  }

  function settleThrow() {
    const delivered = G.stones.find((s) => s.isDelivered);
    const thrownBefore = 16 - G.stonesLeft.red - G.stonesLeft.yellow - 1;
    const removed = settleOutOfPlay(G.stones);
    // Free guard zone: before the fifth stone, an opponent guard in the zone
    // cannot be removed. If it was, restore the pre-throw position and remove
    // the delivered stone instead (the standard remedy, simplified).
    let fgzViolation = false;
    if (thrownBefore < 4 && delivered) {
      const foeGuards = snapshot.filter((p) => p.team !== delivered.team &&
        inFreeGuardZone({ x: p.x, y: p.y }));
      if (foeGuards.some((p) => p.stone.out)) {
        fgzViolation = true;
        for (const p of snapshot) { p.stone.x = p.x; p.stone.y = p.y; p.stone.out = false; p.stone.vx = 0; p.stone.vy = 0; p.stone.moving = false; }
        delivered.out = true;
        banner('FREE GUARD ZONE', 'Guards are protected before the fifth stone — delivered stone removed', 2.8);
        G.commentary = 'No can do: that guard was protected. Stones restored.';
      }
    }
    if (!fgzViolation && delivered) {
      const foeRemoved = removed.filter((r) => r.stone.team !== delivered.team).length;
      if (delivered.team === 'red' && foeRemoved > 0) {
        G.stats.takeouts += foeRemoved;
        banner(foeRemoved > 1 ? `DOUBLE TAKEOUT! ×${foeRemoved}` : 'TAKEOUT!', 'Yellow stone removed from play', 2);
        say('takeout');
        AudioFX.cheer(false);
      } else if (removed.some((r) => r.stone === delivered && r.reason === 'hogged')) {
        banner('HOGGED', 'Short of the far hog line — stone removed', 2.2);
        say('hogged');
      } else if (removed.some((r) => r.stone === delivered && r.reason === 'through')) {
        banner('THROUGH THE HOUSE', 'Too much weight — out the back', 2.2);
        say('through');
      } else if (delivered.team === 'red' && inHouse(delivered) && distToButton(delivered) < 0.62) {
        banner('SHOT ROCK!', 'Sitting pretty near the button', 2);
        say('draw');
        AudioFX.cheer(false);
      } else if (delivered.kind === 'guard' && inFreeGuardZone(delivered)) {
        banner('GUARD UP', 'The house has a bodyguard', 1.8);
        say('guard');
      } else if (delivered.kind === 'freeze' && inHouse(delivered)) {
        banner('FROZEN!', 'Glued to the shot stone', 1.8);
        say('freeze');
      } else {
        G.commentary = houseRead(G);
      }
      if (delivered.team === 'red' && delivered.kind === 'draw' && inHouse(delivered)) {
        G.stats.playerDrawsInHouse++;
      }
    }
    if (delivered) delivered.isDelivered = false;
    refreshCounting();
    G.sweeping = false;
    AudioFX.setSweep(false);
    AudioFX.setSlide(0);
    // Brief house close-up, then on with the end.
    G.mode = 'settle';
    settleTimer = 1.05;
    G.cam = { zoom: 1.32, cx: SHEET.teeX - 0.7, cy: 0 };
  }

  function finishEnd() {
    const result = scoreEnd(G.stones);
    G.endScores[G.end - 1] = { red: result.red, yellow: result.yellow };
    G.score.red += result.red;
    G.score.yellow += result.yellow;
    G.stats.bestEnd = Math.max(G.stats.bestEnd, result.red);
    const blank = result.red === 0 && result.yellow === 0;
    if (blank) {
      G.summaryLine = 'Blank end — no score, hammer stays put.';
      say('blank');
    } else if (result.red > 0) {
      G.summaryLine = `You count ${result.red}. ${G.hammer === 'red' ? 'Hammer passes to the AI.' : 'A steal without the hammer!'}`;
      say(G.hammer === 'yellow' ? 'steal' : 'score');
      AudioFX.cheer(result.red >= 3);
      G.hammer = 'yellow';
    } else {
      G.summaryLine = `Aurora AI counts ${result.yellow}. Hammer comes to you.`;
      say(G.hammer === 'red' ? 'steal' : 'score');
      G.hammer = 'red';
    }
    G.cam = { zoom: 1, cx: 9, cy: 0 };
    if (G.end >= G.totalEnds) {
      G.mode = 'matchEnd';
      AudioFX.chime(G.score.red > G.score.yellow);
      if (G.score.red > G.score.yellow) {
        for (let i = 0; i < 130; i++) {
          spawnFrost(6 + Math.random() * 11, (Math.random() - 0.5) * 5.6, 1,
            pick(['rgba(94,234,212,A)', 'rgba(250,204,21,A)', 'rgba(255,139,152,A)', 'rgba(147,197,253,A)']), 0.35);
        }
      }
    } else {
      G.mode = 'endSummary';
    }
  }

  function nextAfterSettle() {
    G.cam = { zoom: 1, cx: 9, cy: 0 };
    if (G.stonesLeft.red === 0 && G.stonesLeft.yellow === 0) { finishEnd(); return; }
    G.turnTeam = other(G.turnTeam);
    if (G.stonesLeft[G.turnTeam] === 0) G.turnTeam = other(G.turnTeam);
    beginTurn();
  }

  function update(dt) {
    if (shotMode) { G.time = 2.4; return; }   // staged views are frozen renders
    if (G.paused || G.help) return;
    G.time += dt;
    for (const p of G.particles) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= 0.92; p.vy *= 0.92;
    }
    G.particles = G.particles.filter((p) => p.life > 0);

    if (G.mode === 'charge') {
      G.power += chargeDir * dt * 0.62;
      if (G.power >= 1) { G.power = 1; chargeDir = -1; }
      if (G.power <= 0.08) { G.power = 0.08; chargeDir = 1; }
      refreshPredicted();
    } else if (G.mode === 'aiThink') {
      aiTimer -= dt;
      if (aiTimer <= 0 && aiPlan) {
        throwStone('yellow', aiPlan.angle, aiPlan.power, aiPlan.turn, aiPlan.kind);
      }
    } else if (G.mode === 'slide') {
      const delivered = G.stones.find((s) => s.isDelivered);
      const playerStone = delivered && delivered.team === 'red';
      let sweeping = false;
      if (delivered && delivered.moving) {
        if (playerStone) sweeping = spaceDown || mouse.down;
        else if (aiPlan && aiPlan.kind !== 'takeout') {
          // AI sweepers work when the stone looks light, by skill.
          const sp = speedOf(delivered);
          const remaining = Math.hypot(SHEET.teeX - delivered.x, delivered.y);
          sweeping = sp > 0.5 && sp * sp < 2 * PHYS.friction * remaining * 1.04 &&
            Math.random() < aiPlan.sweepSkill;
        }
      }
      G.sweeping = sweeping;
      G.sweepHeat = Math.max(0, Math.min(1, G.sweepHeat + (sweeping ? dt * 1.7 : -dt * 1.1)));
      if (sweeping && !sweepAnnounced && playerStone) { say('sweep'); sweepAnnounced = true; }
      if (sweeping && delivered) {
        const sp = speedOf(delivered) || 1;
        const fx = delivered.x + (delivered.vx / sp) * 0.62;
        const fy = delivered.y + (delivered.vy / sp) * 0.62;
        if (!currentTrail) { currentTrail = []; G.brushTrails.push(currentTrail); }
        currentTrail.push({ x: fx, y: fy });
        if (currentTrail.length > 240) currentTrail.shift();
        if (G.brushTrails.length > 7) G.brushTrails.shift();
        spawnFrost(fx, fy, 2, 'rgba(235,250,255,A)', 0.55);
      } else currentTrail = null;
      stepStones(G.stones, dt, sweeping, onCollide);
      for (const s of G.stones) {
        if (s.moving && !s.out) {
          s.trail = s.trail || [];
          s.trail.push({ x: s.x, y: s.y });
          if (s.trail.length > 90) s.trail.shift();
        }
      }
      const fastest = Math.max(0, ...G.stones.filter((s) => !s.out).map(speedOf));
      AudioFX.setSlide(fastest);
      AudioFX.setSweep(sweeping);
      if (!anyMoving(G.stones)) settleThrow();
    } else if (G.mode === 'settle') {
      settleTimer -= dt;
      if (settleTimer <= 0) nextAfterSettle();
    }
  }

  // ---- input -------------------------------------------------------------
  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  function aimFromMouse() {
    if (G.mode !== 'aim' && G.mode !== 'charge') return;
    const worldX = (mouse.x - MAP.ox) / MAP.scale;
    const worldY = (mouse.y - MAP.oy) / MAP.scale;
    const angle = Math.atan2(worldY - 0, Math.max(1.2, worldX - SHEET.hackX));
    G.aimAngle = Math.max(-0.24, Math.min(0.24, angle));
    refreshPredicted();
  }
  function startCharge() {
    if (G.mode !== 'aim') return;
    G.mode = 'charge';
    G.power = Math.max(0.1, G.presetPower - 0.22);
    chargeDir = 1;
    refreshPredicted();
  }
  function releaseCharge() {
    if (G.mode !== 'charge') return;
    const power = G.power;
    G.presetPower = power;
    throwStone('red', G.aimAngle, power, G.curlTurn, null);
  }
  function continueFlow() {
    if (G.mode === 'title') startMatch();
    else if (G.mode === 'endSummary') { G.end++; startEnd(); banner(`END ${G.end}`, G.hammer === 'red' ? 'You hold the hammer' : 'AI holds the hammer', 2); }
    else if (G.mode === 'matchEnd') startMatch();
  }

  canvas.addEventListener('pointermove', (e) => { mouse = { ...mouse, ...canvasPos(e) }; aimFromMouse(); });
  canvas.addEventListener('pointerdown', (e) => {
    AudioFX.unlock();
    mouse = { ...canvasPos(e), down: true };
    if (G.help) { G.help = false; return; }
    if (G.paused) return;
    if (G.mode === 'title') {
      const { x, y } = mouse;
      ['club', 'pro', 'elite'].forEach((key, i) => {
        if (x >= 348 + i * 202 && x <= 534 + i * 202 && y >= 292 && y <= 396) G.difficulty = key;
      });
      if (y >= 414 && y <= 454 && x >= 430 && x <= 850) G.totalEnds = G.totalEnds === 2 ? 4 : G.totalEnds === 4 ? 6 : 2;
      if (x >= 470 && x <= 810 && y >= 462 && y <= 516) startMatch();
      return;
    }
    if (G.mode === 'endSummary' || G.mode === 'matchEnd') {
      if (mouse.x >= 480 && mouse.x <= 800 && mouse.y >= 452 && mouse.y <= 504) continueFlow();
      return;
    }
    aimFromMouse();
    startCharge();
  });
  window.addEventListener('pointerup', () => {
    const wasDown = mouse.down;
    mouse.down = false;
    if (wasDown) releaseCharge();
  });

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (key === ' ' || key.startsWith('arrow')) e.preventDefault();
    AudioFX.unlock();
    if (key === 'm') { G.muted = AudioFX.toggleMute(); return; }
    if (key === 'h') { G.help = !G.help; return; }
    if (key === 'p') { G.paused = !G.paused; return; }
    if (G.help || G.paused) return;
    if (G.mode === 'title') {
      if (key === '1') G.difficulty = 'club';
      else if (key === '2') G.difficulty = 'pro';
      else if (key === '3') G.difficulty = 'elite';
      else if (key === 'e') G.totalEnds = G.totalEnds === 2 ? 4 : G.totalEnds === 4 ? 6 : 2;
      else if (key === 'enter' || key === ' ') startMatch();
      return;
    }
    if (key === 'enter' && (G.mode === 'endSummary' || G.mode === 'matchEnd')) { continueFlow(); return; }
    if (key === 'r' && G.mode === 'matchEnd') { startMatch(); return; }
    if (key === 'a' || key === 'q' || key === 'arrowleft') { G.curlTurn = -1; refreshPredicted(); }
    else if (key === 'd' || key === 'e' || key === 'arrowright') { G.curlTurn = 1; refreshPredicted(); }
    else if (key === 'w' || key === 'arrowup') { G.presetPower = Math.min(1, G.presetPower + 0.02); refreshPredicted(); }
    else if (key === 's' || key === 'arrowdown') { G.presetPower = Math.max(0.05, G.presetPower - 0.02); refreshPredicted(); }
    else if (key === ' ' && !spaceDown) { spaceDown = true; startCharge(); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') { spaceDown = false; releaseCharge(); }
  });

  // ---- staged screenshot states (?shot=1..4) -----------------------------
  // Rich, deterministic mid-match scenes rendered by the game's own code:
  // both teams on the sheet, brush trails, hammer/end/score on the HUD.
  function stagedStone(team, x, y, angle) {
    const s = makeStone(team, x, y);
    s.angle = angle;
    s.delivered = true;
    G.stones.push(s);
    return s;
  }
  function frostTrail(points) {
    const trail = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[i + 1];
      for (let k = 0; k < 14; k++) trail.push({ x: x0 + (x1 - x0) * k / 14, y: y0 + (y1 - y0) * k / 14 });
    }
    trail.push({ x: points[points.length - 1][0], y: points[points.length - 1][1] });
    G.brushTrails.push(trail);
  }
  function stagedBase() {
    G.totalEnds = 4;
    G.end = 3;
    G.difficulty = 'pro';
    G.score = { red: 4, yellow: 3 };
    G.endScores = [{ red: 2, yellow: 0 }, { red: 0, yellow: 2 }, null, null];
    G.hammer = 'red';
    G.time = 2.4;
  }
  function houseCrowd() {
    stagedStone('red', SHEET.teeX - 0.12, 0.18, 0.6);
    stagedStone('yellow', SHEET.teeX + 0.52, -0.42, 2.2);
    stagedStone('red', SHEET.teeX - 0.78, -0.72, 1.4);
    stagedStone('yellow', SHEET.teeX + 0.1, 1.05, 3.4);
    stagedStone('red', SHEET.teeX + 1.05, 0.72, 5.1);
    stagedStone('yellow', SHEET.teeX - 1.5, 0.55, 0.2);
    stagedStone('red', SHEET.teeX - 2.7, -0.28, 2.8);   // centre guard
    stagedStone('yellow', SHEET.teeX - 3.35, 0.95, 4.4); // corner guard
  }
  function setupShot(n) {
    stagedBase();
    if (n === 1) {
      // Aiming: predicted curl path, both teams placed, frost trail visible.
      G.mode = 'aim';
      G.turnTeam = 'red';
      G.stonesLeft = { red: 3, yellow: 2 };
      houseCrowd();
      G.curlTurn = 1;
      G.aimAngle = -0.045;
      G.presetPower = powerForSpeed(PHYS.drawSpeed);
      refreshPredicted();
      frostTrail([[8.7, 1.25], [10.3, 0.95], [11.9, 0.62], [13.2, 0.4], [14.15, 0.3]]);
      G.sweepHeat = 0.55;
      G.commentary = 'Draw weight to the button — in-turn, sweepers ready. Red counts one, hammer in hand.';
      banner('YOUR STONE · END 3', 'Aim the curl, hold to charge, release to throw', 99);
    } else if (n === 2) {
      // Mid-end: delivered red stone sliding in, sweepers brushing hard.
      G.mode = 'slide';
      G.turnTeam = 'red';
      G.stonesLeft = { red: 2, yellow: 2 };
      houseCrowd();
      const d = stagedStone('red', 11.55, -0.78, 1.1);
      d.isDelivered = true;
      d.moving = true;
      d.vx = 3.1; d.vy = 0.3; d.turn = 1;
      d.trail = [];
      for (let i = 0; i <= 16; i++) d.trail.push({ x: 8.1 + i * 0.215, y: -1.32 + i * 0.034 });
      G.sweeping = true;
      G.stagedSweep = true;
      G.sweepHeat = 0.82;
      frostTrail([[8.4, -1.22], [9.8, -1.02], [11.0, -0.86], [12.15, -0.72]]);
      for (let i = 0; i < 46; i++) {
        G.particles.push({
          x: 11.9 + Math.random() * 0.9, y: -1.05 + Math.random() * 0.7,
          vx: 0, vy: 0, life: 0.5 + Math.random() * 0.5, maxLife: 1,
          size: 1.6 + Math.random() * 2.6, color: 'rgba(255,255,255,A)',
        });
      }
      G.commentary = 'SWEEP! SWEEP! Red is dragging it past the guard toward shot rock!';
      banner('SWEEP!', 'Brushes down — stretching the slide, straightening the curl', 99);
    } else if (n === 3) {
      // House camera close-up with the scoreboard.
      G.mode = 'settle';
      G.turnTeam = 'yellow';
      G.stonesLeft = { red: 2, yellow: 1 };
      houseCrowd();
      G.cam = { zoom: 1.62, cx: SHEET.teeX - 1.15, cy: 0.1 };
      G.housePanel = true;
      G.houseLine = 'Red counts 1 · shot stone 0.22 from the button';
      frostTrail([[12.2, 0.5], [13.4, 0.42], [14.4, 0.3]]);
      G.commentary = 'House camera: red sits shot, yellow has one stone and no hammer.';
      G.sweepHeat = 0.4;
    } else {
      // Victory: final scoreboard over a full house, aurora confetti.
      G.mode = 'matchEnd';
      G.end = 4;
      G.turnTeam = 'red';
      G.stonesLeft = { red: 0, yellow: 0 };
      G.score = { red: 7, yellow: 5 };
      G.endScores = [
        { red: 2, yellow: 0 }, { red: 0, yellow: 2 },
        { red: 3, yellow: 0 }, { red: 2, yellow: 3 },
      ];
      houseCrowd();
      G.summaryLine = 'Final: You 7 — 5 Aurora AI · Pro skip, four ends';
      G.stats = { playerDraws: 11, playerDrawsInHouse: 8, takeouts: 4, bestEnd: 3, stonesThrown: 64 };
      for (let i = 0; i < 110; i++) {
        G.particles.push({
          x: 3 + Math.random() * 13, y: (Math.random() - 0.5) * 5.8,
          vx: 0, vy: 0, life: 0.4 + Math.random() * 0.6, maxLife: 1,
          size: 2 + Math.random() * 3,
          color: ['rgba(94,234,212,A)', 'rgba(250,204,21,A)', 'rgba(255,139,152,A)', 'rgba(147,197,253,A)'][i % 4],
        });
      }
      G.commentary = 'The Aurora Cup stays home. What a final end under the lights!';
    }
    refreshCounting();
  }
  if (shotMode) setupShot(Math.max(1, Math.min(4, parseInt(shotMode, 10) || 1)));

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    draw(ctx, G);
    requestAnimationFrame(frame);
  }
  return { start() { requestAnimationFrame(frame); }, state: G };
}
