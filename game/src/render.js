// Aurora House — all drawing. A night arena under northern lights: aurora
// ribbons and stars in the margins, crowd silhouettes, sponsor boards, a
// pebbled sheet with painted lines and a glossy house, granite stones with
// coloured handles, frost trails, brush sweepers and a broadcast-style HUD.
// Everything is canvas vector work — no images, no fonts to fetch.

import { DIFFICULTIES, HOW_TO, MAP, SHEET, SPONSORS, TEAMS, VIEW, wx, wy } from './config.js';

// Deterministic decoration fields (same arena every load, stable screenshots).
function seeded(count, seed) {
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  return Array.from({ length: count }, () => [rnd(), rnd(), rnd()]);
}
const STARS = seeded(170, 1234567);
const PEBBLES = seeded(900, 987654);
const CROWD = seeded(420, 555777);

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 5;
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = `rgba(6,32,42,${alpha})`;
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(126,231,214,.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700, spacing = 0) {
  ctx.save();
  ctx.font = `${weight} ${size}px "Avenir Next","Segoe UI",system-ui,sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#041a26');
  g.addColorStop(0.45, '#07303e');
  g.addColorStop(1, '#03141c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  for (const [a, b, c] of STARS) {
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + c * 9));
    ctx.fillStyle = `rgba(220,245,255,${0.25 + 0.55 * tw * c})`;
    ctx.fillRect(a * VIEW.w, b * 150, c > 0.92 ? 2.4 : 1.4, c > 0.92 ? 2.4 : 1.4);
  }
  // Aurora ribbons: layered translucent sine curtains, slowly breathing.
  const ribbons = [
    { y: 26, amp: 20, hue: '64,224,180', alpha: 0.52, speed: 0.16, width: 58 },
    { y: 54, amp: 26, hue: '96,190,255', alpha: 0.38, speed: 0.11, width: 76 },
    { y: 12, amp: 14, hue: '190,120,255', alpha: 0.28, speed: 0.2, width: 44 },
  ];
  for (const r of ribbons) {
    ctx.beginPath();
    for (let x = -20; x <= VIEW.w + 20; x += 16) {
      const y = r.y + Math.sin(x * 0.006 + t * r.speed * 4) * r.amp + Math.sin(x * 0.017 - t * r.speed * 2.4) * r.amp * 0.4;
      if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let x = VIEW.w + 20; x >= -20; x -= 16) {
      const y = r.y + r.width + Math.sin(x * 0.006 + t * r.speed * 4 + 0.7) * r.amp;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, r.y - 20, 0, r.y + r.width + 30);
    grad.addColorStop(0, `rgba(${r.hue},0)`);
    grad.addColorStop(0.35, `rgba(${r.hue},${r.alpha})`);
    grad.addColorStop(1, `rgba(${r.hue},0)`);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  // Faint aurora reflection along the bottom margin too.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.translate(0, VIEW.h);
  ctx.scale(1, -0.55);
  ctx.restore();
}

function drawCrowdAndBoards(ctx, t) {
  // Crowd silhouettes above the top boards and below the bottom boards.
  for (const [a, b, c] of CROWD) {
    const top = b < 0.5;
    const x = 24 + a * (VIEW.w - 48);
    const y = top ? 92 + (b * 2) * 16 : 622 + ((b - 0.5) * 2) * 14;
    const bob = Math.sin(t * 2.2 + c * 20) * 1.1;
    ctx.fillStyle = c > 0.93 ? 'rgba(255,214,120,.7)' : `rgba(8,30,42,${0.8 + c * 0.2})`;
    ctx.beginPath();
    ctx.arc(x, y + bob, 3.4 + c * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 3.6, y + 3 + bob, 7.2, 6);
  }
  drawBoards(ctx, 116, t);
  drawBoards(ctx, 640, t, true);
}

function drawBoards(ctx, y, t, flip = false) {
  const h = 30;
  const segW = (VIEW.w - 56) / SPONSORS.length;
  SPONSORS.forEach((name, i) => {
    const x = 28 + i * segW;
    const hues = ['#0d4a5e', '#123f63', '#0a5a4c', '#27406e', '#5e2a4a', '#14532d'];
    rr(ctx, x + 2, y, segW - 4, h, 6);
    ctx.fillStyle = hues[(i + (flip ? 3 : 0)) % hues.length];
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    const glow = 0.75 + 0.25 * Math.sin(t * 1.4 + i * 1.7);
    text(ctx, name, x + segW / 2, y + h / 2 + 0.5, 13.5, `rgba(235,250,255,${glow})`, 'center', 800, 1.5);
  });
}

function drawSheet(ctx, t) {
  const x0 = wx(-0.35), x1 = wx(18.35), y0 = wy(-3.62), y1 = wy(3.62);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 12;
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 26);
  const ice = ctx.createLinearGradient(x0, y0, x1, y1);
  ice.addColorStop(0, '#cfe9ee');
  ice.addColorStop(0.35, '#e8f6f7');
  ice.addColorStop(0.72, '#d7eef2');
  ice.addColorStop(1, '#c3e2ec');
  ctx.fillStyle = ice;
  ctx.fill();
  ctx.restore();
  ctx.save();
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 26);
  ctx.clip();
  // Pebbled ice texture.
  for (const [a, b, c] of PEBBLES) {
    ctx.fillStyle = c > 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(120,170,190,.28)';
    ctx.beginPath();
    ctx.arc(x0 + a * (x1 - x0), y0 + b * (y1 - y0), 0.8 + c * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Aurora sheen sweeping the ice.
  const sheen = ctx.createLinearGradient(x0 + Math.sin(t * 0.25) * 160, y0, x1, y1);
  sheen.addColorStop(0, 'rgba(94,234,212,0)');
  sheen.addColorStop(0.5, 'rgba(94,234,212,.10)');
  sheen.addColorStop(1, 'rgba(147,197,253,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  // Delivery-lane sheen and the faint house at the hack end (real sheets
  // carry a house at both ends; this one is only painted, never scored on).
  const lane = ctx.createLinearGradient(0, wy(-1.5), 0, wy(1.5));
  lane.addColorStop(0, 'rgba(94,200,220,0)');
  lane.addColorStop(0.5, 'rgba(94,200,220,.13)');
  lane.addColorStop(1, 'rgba(94,200,220,0)');
  ctx.fillStyle = lane;
  ctx.fillRect(x0, wy(-1.5), x1 - x0, wy(1.5) - wy(-1.5));
  for (const [r, color] of [[1.83, 'rgba(37,99,168,.20)'], [1.22, 'rgba(255,255,255,.35)'], [0.61, 'rgba(214,48,72,.20)'], [0.2, 'rgba(255,255,255,.4)']]) {
    ctx.beginPath();
    ctx.arc(wx(2.35), wy(0), r * MAP.scale, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  // Painted lines.
  const line = (x, color, width, dash = []) => {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash);
    ctx.beginPath(); ctx.moveTo(wx(x), wy(-SHEET.sideLine)); ctx.lineTo(wx(x), wy(SHEET.sideLine)); ctx.stroke();
    ctx.restore();
  };
  ctx.save();
  ctx.strokeStyle = 'rgba(37,99,140,.55)'; ctx.lineWidth = 2.4;
  for (const sy of [-SHEET.sideLine, SHEET.sideLine]) {
    ctx.beginPath(); ctx.moveTo(wx(0.1), wy(sy)); ctx.lineTo(wx(17.9), wy(sy)); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(37,99,140,.4)'; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.moveTo(wx(0.1), wy(0)); ctx.lineTo(wx(17.9), wy(0)); ctx.stroke();
  ctx.restore();
  line(SHEET.nearHogX, 'rgba(214,48,72,.85)', 5);
  line(SHEET.farHogX, 'rgba(214,48,72,.9)', 5);
  line(SHEET.teeX, 'rgba(37,99,140,.5)', 2.4);
  line(SHEET.backX, 'rgba(37,99,140,.55)', 2.6);
  text(ctx, 'HOG LINE', wx(SHEET.farHogX) - 8, wy(-SHEET.sideLine) + 13, 10.5, 'rgba(160,30,52,.8)', 'right', 800, 1.2);
  text(ctx, 'FREE GUARD ZONE', (wx(SHEET.farHogX) + wx(SHEET.teeX - SHEET.houseRadii[0])) / 2, wy(SHEET.sideLine) - 12, 10, 'rgba(30,90,120,.55)', 'center', 800, 1.4);
  // The house: 12 / 8 / 4 foot rings and the button.
  const cx = wx(SHEET.teeX), cy = wy(0);
  const rings = [
    [SHEET.houseRadii[0], '#2563a8'], [SHEET.houseRadii[1], '#f4fbfc'],
    [SHEET.houseRadii[2], '#d63048'], [SHEET.houseRadii[3], '#f4fbfc'],
  ];
  for (const [r, color] of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * MAP.scale, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,90,.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  const gloss = ctx.createRadialGradient(cx - 42, cy - 52, 8, cx, cy, SHEET.houseRadii[0] * MAP.scale);
  gloss.addColorStop(0, 'rgba(255,255,255,.34)');
  gloss.addColorStop(0.55, 'rgba(255,255,255,.05)');
  gloss.addColorStop(1, 'rgba(20,70,110,.12)');
  ctx.beginPath();
  ctx.arc(cx, cy, SHEET.houseRadii[0] * MAP.scale, 0, Math.PI * 2);
  ctx.fillStyle = gloss;
  ctx.fill();
  // Hacks at the delivery end.
  for (const hy of [-0.32, 0.32]) {
    rr(ctx, wx(SHEET.hackX) - 17, wy(hy) - 5, 30, 10, 4);
    ctx.fillStyle = '#274b5c';
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)';
    ctx.fillRect(wx(SHEET.hackX) - 14, wy(hy) - 3.4, 24, 2.4);
  }
  text(ctx, 'AURORA HOUSE', wx(6.6), wy(2.72), 21, 'rgba(30,95,125,.34)', 'center', 900, 6);
  ctx.restore();
  rr(ctx, x0, y0, x1 - x0, y1 - y0, 26);
  ctx.strokeStyle = 'rgba(160,235,225,.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function drawStone(ctx, s, opts = {}) {
  const x = wx(s.x), y = wy(s.y), r = SHEET.stoneR * MAP.scale;
  const team = TEAMS[s.team];
  ctx.save();
  if (opts.glow) {
    const halo = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.1);
    halo.addColorStop(0, 'rgba(255,240,180,.55)');
    halo.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y, r * 2.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(x + 3.5, y + r * 0.52, r * 0.98, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15,55,80,.30)';
  ctx.fill();
  const body = ctx.createRadialGradient(x - r * 0.38, y - r * 0.44, r * 0.12, x, y, r * 1.12);
  body.addColorStop(0, '#f2f7f8');
  body.addColorStop(0.45, '#b9c9cf');
  body.addColorStop(0.82, '#728791');
  body.addColorStop(1, '#485b64');
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = 'rgba(25,50,64,.55)'; ctx.lineWidth = 1.3; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(90,115,126,.55)'; ctx.fill();
  // Coloured handle, rotating with the stone.
  ctx.translate(x, y);
  ctx.rotate(s.angle || 0);
  rr(ctx, -r * 0.52, -r * 0.2, r * 1.04, r * 0.4, r * 0.19);
  const handle = ctx.createLinearGradient(0, -r * 0.2, 0, r * 0.2);
  handle.addColorStop(0, team.light);
  handle.addColorStop(0.5, team.color);
  handle.addColorStop(1, team.dark);
  ctx.fillStyle = handle; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  rr(ctx, -r * 0.44, -r * 0.15, r * 0.8, r * 0.12, r * 0.06); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = '#e9f2f4'; ctx.fill();
  ctx.strokeStyle = 'rgba(25,50,64,.4)'; ctx.stroke();
  ctx.restore();
}

function drawTrailsAndBrush(ctx, G) {
  // Frost trails left by sweeping: wide soft band + bristle striations.
  for (const trail of G.brushTrails) {
    if (trail.length < 2) continue;
    for (const [width, style] of [[30, 'rgba(45,160,190,.20)'], [22, 'rgba(255,255,255,.34)'], [14, 'rgba(255,255,255,.5)'], [7, 'rgba(240,253,255,.75)']]) {
      ctx.beginPath();
      trail.forEach((p, i) => { const x = wx(p.x), y = wy(p.y); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(190,230,245,.5)';
    ctx.lineWidth = 1.1;
    for (const off of [-6, -3, 0, 3, 6]) {
      ctx.beginPath();
      trail.forEach((p, i) => {
        const x = wx(p.x), y = wy(p.y) + off;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    ctx.restore();
  }
  // Stone slide trails.
  for (const s of G.stones) {
    if (s.out || !s.trail || s.trail.length < 2) continue;
    ctx.beginPath();
    s.trail.forEach((p, i) => { const x = wx(p.x), y = wy(p.y); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  // Sweepers at work in front of the delivered stone.
  const d = G.stones.find((s) => s.isDelivered && s.moving && !s.out);
  if (d && (G.sweeping || G.stagedSweep)) drawSweepers(ctx, d, G.time);
}

function drawSweepers(ctx, stone, t) {
  const sp = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / sp, uy = stone.vy / sp;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 0.66 - uy * side * 0.44;
    const by = stone.y + uy * 0.66 + ux * side * 0.44;
    const x = wx(bx), y = wy(by);
    const scrub = Math.sin(t * 26 + side * 2) * 7;
    // Brush head with motion streaks.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.16 - Math.abs(i) * 0.03})`;
      rr(ctx, -17 + scrub * (1 - Math.abs(i) * 0.18), -6 + i * 5, 34, 8, 4);
      ctx.fill();
    }
    rr(ctx, -18 + scrub, -6, 36, 12, 5);
    ctx.fillStyle = side < 0 ? '#0e7c86' : '#b7791f';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillRect(-18 + scrub, 3.5, 36, 2.6);
    ctx.restore();
    // Sweeper figure, top-down: trailing legs, jacket, head, arms to brush.
    const fx = x - ux * 40 - uy * side * 26, fy = y - uy * 40 + ux * side * 26;
    const jacket = side < 0 ? '#0e7c86' : '#d99a26';
    const dark = side < 0 ? '#083f46' : '#6b4308';
    ctx.save();
    ctx.lineCap = 'round';
    // Legs trailing behind, mid-stride.
    ctx.strokeStyle = '#1d3442'; ctx.lineWidth = 6.5;
    for (const leg of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx - ux * 22 - uy * leg * 9, fy - uy * 22 + ux * leg * 9);
      ctx.stroke();
    }
    // Arms reaching to the brush handle.
    ctx.strokeStyle = jacket; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(x + scrub * 0.6, y); ctx.stroke();
    // Torso.
    ctx.beginPath(); ctx.ellipse(fx, fy, 15, 11.5, Math.atan2(uy, ux), 0, Math.PI * 2);
    ctx.fillStyle = jacket; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.32)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(fx - ux * 3, fy - uy * 3, 9, 6.5, Math.atan2(uy, ux), 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fill();
    // Head with cap, ahead of the torso.
    const hx = fx + ux * 13, hy = fy + uy * 13;
    ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c9a4'; ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(hx, hy, 8, Math.atan2(uy, ux) - 1.9, Math.atan2(uy, ux) + 1.9);
    ctx.fillStyle = dark; ctx.fill();
    ctx.restore();
  }
}

function drawPredicted(ctx, G) {
  if (!G.predicted || G.predicted.length < 2) return;
  const pts = G.predicted;
  pts.forEach((p, i) => {
    if (i === 0) return;
    const fade = 1 - i / (pts.length + 4);
    ctx.beginPath();
    ctx.arc(wx(p.x), wy(p.y), 3.4 + fade * 2.2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,236,170,${0.35 + fade * 0.6})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,90,10,.45)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  });
  const end = pts[pts.length - 1];
  const ex = wx(end.x), ey = wy(end.y);
  const pulse = 1 + Math.sin(G.time * 4) * 0.08;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,214,90,.95)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([7, 6]);
  ctx.beginPath(); ctx.arc(ex, ey, SHEET.stoneR * MAP.scale * 1.25 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(ex - 13, ey); ctx.lineTo(ex + 13, ey);
  ctx.moveTo(ex, ey - 13); ctx.lineTo(ex, ey + 13);
  ctx.strokeStyle = 'rgba(255,214,90,.8)'; ctx.lineWidth = 1.8; ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.beginPath();
    ctx.arc(wx(p.x), wy(p.y), p.size * (0.6 + a * 0.6), 0, Math.PI * 2);
    ctx.fillStyle = p.color.replace('A', String(0.75 * a));
    ctx.fill();
  }
}

function stonePips(ctx, x, y, left, team, alignRight) {
  for (let i = 0; i < 8; i++) {
    const px = alignRight ? x - i * 19 : x + i * 19;
    ctx.beginPath(); ctx.arc(px, y, 7, 0, Math.PI * 2);
    if (i < left) {
      const g = ctx.createRadialGradient(px - 2, y - 2, 1, px, y, 8);
      g.addColorStop(0, TEAMS[team].light); g.addColorStop(1, TEAMS[team].dark);
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1; ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1; ctx.stroke();
    }
  }
}

function hammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#c98d4b';
  rr(ctx, -2.4, -3, 4.8, 17, 2); ctx.fill();
  rr(ctx, -10, -11, 20, 9.5, 3);
  ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

function drawHUD(ctx, G) {
  // Team panels.
  panel(ctx, 22, 14, 330, 72);
  panel(ctx, VIEW.w - 352, 14, 330, 72);
  panel(ctx, 470, 14, 340, 72);
  const active = (team) => G.turnTeam === team && ['aim', 'charge', 'slide', 'aiThink'].includes(G.mode);
  for (const [team, x, right] of [['red', 22, false], ['yellow', VIEW.w - 352, true]]) {
    if (active(team)) {
      rr(ctx, x, 14, 330, 72, 14);
      ctx.strokeStyle = TEAMS[team].color; ctx.lineWidth = 2.6; ctx.stroke();
    }
    const nameX = right ? x + 312 : x + 18;
    text(ctx, team === 'red' ? 'YOU · RED' : `AURORA AI · ${DIFFICULTIES[G.difficulty].label.toUpperCase()}`,
      nameX, 36, 17, '#f2fbfd', right ? 'right' : 'left', 900, 1.2);
    text(ctx, String(G.score[team]), right ? x + 44 : x + 292, 52, 44, TEAMS[team].light, 'center', 900);
    stonePips(ctx, right ? x + 312 : x + 26, 66, G.stonesLeft[team], team, right);
    if (G.hammer === team) {
      hammerIcon(ctx, right ? x + 150 : x + 196, 38, TEAMS[team].color);
      text(ctx, 'HAMMER', right ? x + 166 : x + 182, 38, 11.5, '#ffe6a3', right ? 'left' : 'right', 900, 1);
    }
  }
  text(ctx, 'AURORA HOUSE', 640, 34, 21, '#a7f3e8', 'center', 900, 3.5);
  text(ctx, `END ${Math.min(G.end, G.totalEnds)} OF ${G.totalEnds}`, 640, 58, 15, '#e8f6f8', 'center', 800, 2);
  text(ctx, G.mode === 'aiThink' ? 'AI IS READING THE ICE…' :
    G.turnTeam === 'red' ? 'YOUR STONE' : 'AI STONE', 640, 76, 11.5,
    G.turnTeam === 'red' ? '#ff9aa6' : '#ffd970', 'center', 900, 1.6);

  // Power meter, left margin.
  panel(ctx, 16, 196, 52, 424, 0.78);
  text(ctx, 'POWER', 42, 214, 10.5, '#bfe9ec', 'center', 900, 1);
  const mx = 30, my = 232, mh = 300;
  rr(ctx, mx, my, 24, mh, 9);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
  const shown = G.mode === 'charge' ? G.power : G.presetPower;
  const fillH = mh * Math.max(0, Math.min(1, shown));
  const grad = ctx.createLinearGradient(0, my + mh, 0, my);
  grad.addColorStop(0, '#2dd4bf'); grad.addColorStop(0.55, '#facc15'); grad.addColorStop(1, '#ef4444');
  rr(ctx, mx, my + mh - fillH, 24, fillH, 9);
  ctx.fillStyle = grad; ctx.fill();
  // Draw-weight marker.
  const drawY = my + mh * (1 - G.drawPowerMark);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(mx - 5, drawY); ctx.lineTo(mx - 12, drawY - 6); ctx.lineTo(mx - 12, drawY + 6);
  ctx.closePath(); ctx.fill();
  text(ctx, 'DRAW', 42, drawY - 14, 9, '#e8f6f8', 'center', 800, 0.6);
  text(ctx, `${Math.round(shown * 100)}%`, 42, 552, 14, '#ffffff', 'center', 900);
  // Curl indicator.
  text(ctx, 'CURL', 42, 574, 9.5, '#bfe9ec', 'center', 900, 1);
  ctx.save();
  ctx.strokeStyle = '#7ee7d6'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(42, 596, 11, G.curlTurn > 0 ? Math.PI * 0.15 : Math.PI * 0.85, G.curlTurn > 0 ? Math.PI * 1.25 : Math.PI * 1.95, G.curlTurn < 0);
  ctx.stroke();
  ctx.restore();
  text(ctx, G.curlTurn > 0 ? 'IN' : 'OUT', 42, 596, 9.5, '#e8f6f8', 'center', 900);

  // Sweep meter while a stone slides.
  if (G.mode === 'slide' || G.stagedSweep) {
    panel(ctx, 452, 600, 376, 34, 0.78);
    text(ctx, G.sweeping || G.stagedSweep ? 'SWEEPING!' : 'HOLD SPACE TO SWEEP', 640, 611, 12.5,
      G.sweeping || G.stagedSweep ? '#8ff5e2' : '#cfeef2', 'center', 900, 1.6);
    rr(ctx, 472, 622, 336, 7, 3.5);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
    rr(ctx, 472, 622, 336 * Math.max(0, Math.min(1, G.sweepHeat)), 7, 3.5);
    ctx.fillStyle = '#2dd4bf'; ctx.fill();
  }

  // Commentary ticker.
  panel(ctx, 22, 676, VIEW.w - 44, 34, 0.78);
  text(ctx, '◉ LIVE', 44, 693, 12.5, '#ff8b98', 'left', 900, 1);
  text(ctx, G.commentary || '', 118, 693, 15.5, '#eefafd', 'left', 650);
  text(ctx, G.muted ? 'M · SOUND OFF' : 'M · SOUND ON', VIEW.w - 44, 693, 11, '#9fd8de', 'right', 800, 1);

  // Shot result banner.
  if (G.banner && G.time < G.banner.until) {
    const a = Math.min(1, (G.banner.until - G.time) / 0.4);
    ctx.save();
    ctx.globalAlpha = a;
    panel(ctx, 390, 150, 500, 74, 0.88);
    text(ctx, G.banner.text, 640, 178, 30, '#ffffff', 'center', 900, 1);
    if (G.banner.sub) text(ctx, G.banner.sub, 640, 206, 15, '#bfe9ec', 'center', 700);
    ctx.restore();
  }
}

function scoreboard(ctx, G, x, y, w) {
  const rowH = 30, headH = 34;
  const h = headH + rowH * 2 + 14;
  panel(ctx, x, y, w, h, 0.9);
  text(ctx, 'SCOREBOARD', x + 18, y + 19, 13, '#a7f3e8', 'left', 900, 2);
  const colW = (w - 170) / Math.max(1, G.totalEnds);
  for (let e = 0; e < G.totalEnds; e++) {
    text(ctx, String(e + 1), x + 118 + colW * e + colW / 2, y + 19, 13, '#9fd8de', 'center', 800);
  }
  text(ctx, 'TOTAL', x + w - 34, y + 19, 12, '#ffe6a3', 'center', 900, 1);
  ['red', 'yellow'].forEach((team, ri) => {
    const ry = y + headH + ri * rowH + rowH / 2;
    ctx.beginPath(); ctx.arc(x + 24, ry, 9, 0, Math.PI * 2);
    ctx.fillStyle = TEAMS[team].color; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke();
    text(ctx, TEAMS[team].name.toUpperCase(), x + 42, ry, 14, '#f2fbfd', 'left', 850);
    for (let e = 0; e < G.totalEnds; e++) {
      const v = G.endScores[e] ? G.endScores[e][team] : null;
      text(ctx, v === null ? '·' : String(v), x + 118 + colW * e + colW / 2, ry, 16,
        v ? TEAMS[team].light : 'rgba(200,230,238,.45)', 'center', 900);
    }
    text(ctx, String(G.score[team]), x + w - 34, ry, 20, '#ffffff', 'center', 900);
  });
  return h;
}

function drawTitle(ctx, G) {
  ctx.fillStyle = 'rgba(3,20,28,.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 300, 128, 680, 452, 0.92);
  text(ctx, 'AURORA HOUSE', 640, 186, 54, '#eafcff', 'center', 900, 5);
  text(ctx, 'CURLING UNDER NORTHERN LIGHTS', 640, 226, 16, '#8ff5e2', 'center', 800, 4);
  text(ctx, 'Out-draw, out-guard and out-sweep the Aurora AI skip.', 640, 262, 16.5, '#cfeef2', 'center', 600);
  // Difficulty cards.
  ['club', 'pro', 'elite'].forEach((key, i) => {
    const x = 348 + i * 202, y = 292, w = 186, h = 104;
    const sel = G.difficulty === key;
    rr(ctx, x, y, w, h, 14);
    ctx.fillStyle = sel ? 'rgba(20,120,130,.85)' : 'rgba(255,255,255,.07)';
    ctx.fill();
    ctx.strokeStyle = sel ? '#5eead4' : 'rgba(160,220,228,.35)';
    ctx.lineWidth = sel ? 2.6 : 1.2;
    ctx.stroke();
    text(ctx, `${i + 1} · ${DIFFICULTIES[key].label.toUpperCase()}`, x + w / 2, y + 26, 17, '#ffffff', 'center', 900, 1.5);
    wrapText(ctx, DIFFICULTIES[key].blurb, x + w / 2, y + 58, w - 26, 13, '#cfeef2');
  });
  text(ctx, `MATCH LENGTH   ◀  ${G.totalEnds} ENDS  ▶     (E to change)`, 640, 434, 16, '#ffe6a3', 'center', 850, 1.5);
  const pulse = 0.75 + 0.25 * Math.sin(G.time * 3.2);
  rr(ctx, 470, 462, 340, 54, 27);
  ctx.fillStyle = `rgba(13,148,136,${pulse})`;
  ctx.fill();
  ctx.strokeStyle = '#99f6e4'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, '▶  THROW FIRST STONE', 640, 490, 19, '#ffffff', 'center', 900, 1.5);
  text(ctx, 'Mouse aim · hold to charge · release to throw · hold Space to sweep · H for help', 640, 546, 14, '#9fd8de', 'center', 650);
}

function wrapText(ctx, str, cx, y, maxW, size, color) {
  ctx.save();
  ctx.font = `600 ${size}px "Avenir Next","Segoe UI",system-ui,sans-serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  ctx.restore();
  lines.slice(0, 3).forEach((l, i) => text(ctx, l, cx, y + i * (size + 4), size, color, 'center', 600));
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(3,20,28,.62)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 290, 104, 700, 500, 0.95);
  text(ctx, 'HOW TO PLAY', 640, 146, 32, '#eafcff', 'center', 900, 4);
  HOW_TO.forEach(([head, body], i) => {
    const y = 196 + i * 52;
    text(ctx, head.toUpperCase(), 348, y, 15, '#8ff5e2', 'left', 900, 1.2);
    wrapTextLeft(ctx, body, 470, y - 8, 470, 14.5);
  });
  text(ctx, 'Press H or click to close', 640, 574, 14, '#9fd8de', 'center', 700);
}

function wrapTextLeft(ctx, str, x, y, maxW, size) {
  ctx.save();
  ctx.font = `600 ${size}px "Avenir Next","Segoe UI",system-ui,sans-serif`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) { lines.push(line); line = word; }
    else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  ctx.restore();
  lines.slice(0, 2).forEach((l, i) => text(ctx, l, x, y + i * 19, size, '#e6f6f8', 'left', 600));
}

function drawEndSummary(ctx, G, matchOver) {
  ctx.fillStyle = 'rgba(3,20,28,.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 330, 118, 620, 470, 0.94);
  const title = matchOver
    ? (G.score.red > G.score.yellow ? '🏆 YOU WIN THE AURORA CUP' :
       G.score.red < G.score.yellow ? 'AURORA AI TAKES THE CUP' : 'A DRAW UNDER THE LIGHTS')
    : `END ${G.end} COMPLETE`;
  text(ctx, title, 640, 168, matchOver ? 33 : 36, '#eafcff', 'center', 900, 2);
  text(ctx, G.summaryLine || '', 640, 206, 17, '#ffe6a3', 'center', 750);
  scoreboard(ctx, G, 390, 238, 500);
  const st = G.stats;
  const drawPct = st.playerDraws ? Math.round(100 * st.playerDrawsInHouse / st.playerDraws) : 0;
  text(ctx, `Your draws in the house: ${drawPct}%   ·   Takeouts landed: ${st.takeouts}   ·   Best end: ${st.bestEnd}`,
    640, 386, 15.5, '#cfeef2', 'center', 700);
  if (!matchOver) {
    text(ctx, `Hammer next end: ${G.hammer === 'red' ? 'YOU' : 'AURORA AI'}`, 640, 420, 16, '#8ff5e2', 'center', 850, 1);
  }
  const pulse = 0.78 + 0.22 * Math.sin(G.time * 3.2);
  rr(ctx, 480, 452, 320, 52, 26);
  ctx.fillStyle = `rgba(13,148,136,${pulse})`;
  ctx.fill();
  ctx.strokeStyle = '#99f6e4'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, matchOver ? '↻  REMATCH  (R)' : `▶  START END ${G.end + 1}`, 640, 479, 18, '#ffffff', 'center', 900, 1.2);
  text(ctx, matchOver ? 'Enter also starts a rematch' : 'Enter / click to continue', 640, 534, 13.5, '#9fd8de', 'center', 650);
}

// House close-up inset used by the zoomed camera view and staged shot 3.
export function drawHousePanel(ctx, G) {
  scoreboard(ctx, G, 742, 104, 496);
  panel(ctx, 742, 236, 496, 92, 0.88);
  text(ctx, 'HOUSE CAMERA', 766, 262, 13, '#a7f3e8', 'left', 900, 2);
  text(ctx, G.houseLine || 'Counting stones glow gold.', 766, 292, 16.5, '#f2fbfd', 'left', 700);
}

export function draw(ctx, G) {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawSky(ctx, G.time);
  drawCrowdAndBoards(ctx, G.time);
  ctx.save();
  if (G.cam && G.cam.zoom !== 1) {
    const fx = wx(G.cam.cx), fy = wy(G.cam.cy);
    ctx.translate(VIEW.w / 2, VIEW.h / 2 + 26);
    ctx.scale(G.cam.zoom, G.cam.zoom);
    ctx.translate(-fx, -fy);
  }
  drawSheet(ctx, G.time);
  drawTrailsAndBrush(ctx, G);
  if (G.mode === 'aim' || G.mode === 'charge') drawPredicted(ctx, G);
  const counting = new Set((G.counting || []).map((s) => s.id));
  const sorted = [...G.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, { glow: counting.has(s.id) });
  if ((G.mode === 'aim' || G.mode === 'charge') && G.turnTeam === 'red') {
    drawStone(ctx, { team: 'red', x: SHEET.hackX, y: 0, angle: G.aimAngle, out: false }, { glow: true });
  }
  drawParticles(ctx, G);
  ctx.restore();
  drawHUD(ctx, G);
  if (G.housePanel) drawHousePanel(ctx, G);
  if (G.mode === 'title') drawTitle(ctx, G);
  if (G.mode === 'endSummary') drawEndSummary(ctx, G, false);
  if (G.mode === 'matchEnd') drawEndSummary(ctx, G, true);
  if (G.help) drawHelp(ctx);
  if (G.paused && G.mode !== 'title') {
    ctx.fillStyle = 'rgba(3,20,28,.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text(ctx, '❚❚ PAUSED', 640, 340, 44, '#eafcff', 'center', 900, 4);
    text(ctx, 'Press P to resume', 640, 390, 16, '#bfe9ec', 'center', 700);
  }
}
