// The picture: the night terrace, the striped pitch, the goals and nets,
// the players and the ball. Everything is drawn from the match state, so
// a staged screenshot is the same code as live play. The pitch is
// projected onto a slightly tilted broadcast trapezoid: the top edge pulls
// in, the bottom edge spreads, and players grow as they come down the
// picture — the terrace looking down on the game.
import { BALL, COLOURS, GOAL, PITCH, PITCH_VIEW } from './config.js';
import { createRandom } from './random.js';

/** Project a pitch point onto the canvas, with its broadcast scale. */
export function project(x, y) {
  const t = Math.max(0, Math.min(1, y / PITCH.height));
  const left = PITCH_VIEW.topInset + (PITCH_VIEW.bottomInset - PITCH_VIEW.topInset) * t + 40;
  const right = 1280 - 40 - (PITCH_VIEW.topInset + (PITCH_VIEW.bottomInset - PITCH_VIEW.topInset) * t);
  const sx = left + (x / PITCH.width) * (right - left);
  const sy = PITCH_VIEW.top + t * (PITCH_VIEW.bottom - PITCH_VIEW.top);
  const scale = 0.84 + 0.32 * t;
  return { x: sx, y: sy, scale };
}

/** The crowd: seeded dots in the terraces, some standing after a goal. */
function crowdDots(state) {
  if (!state.crowdSeed) {
    // A crowd of its own: a fixed seed, never the match generator, so
    // drawing the terrace cannot change how the match plays.
    const crowdRandom = createRandom(20261208);
    const dots = [];
    for (let i = 0; i < 420; i += 1) {
      dots.push({
        x: crowdRandom() * 1280,
        top: crowdRandom() < 0.5,
        hue: Math.floor(crowdRandom() * 6),
        tall: crowdRandom() < 0.12,
      });
    }
    state.crowdSeed = dots;
  }
  return state.crowdSeed;
}

const CROWD_COLOURS = ['#e8b64c', '#d94f3d', '#4f7ed9', '#e8e4da', '#7ec850', '#c96fd6'];

/** The night sky, floodlights, terraces and the pitch stripes. */
export function drawTerrace(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, COLOURS.skyTop);
  sky.addColorStop(0.5, COLOURS.skyBottom);
  sky.addColorStop(1, '#0b1026');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1280, 720);

  // Floodlight glow in the top corners.
  for (const fx of [90, 1190]) {
    const glow = ctx.createRadialGradient(fx, 26, 4, fx, 26, 130);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.85)');
    glow.addColorStop(0.25, 'rgba(255, 244, 200, 0.28)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 130, 0, 260, 160);
    ctx.fillStyle = '#fff8dc';
    ctx.fillRect(fx - 26, 14, 52, 10);
  }

  // Terraces: dark stands with a dotted crowd, top and bottom.
  ctx.fillStyle = COLOURS.terrace;
  ctx.fillRect(0, 62, 1280, 34);
  ctx.fillRect(0, 654, 1280, 46);
  const dots = crowdDots(state);
  for (const dot of dots) {
    const standing = state.crowdStanding > 0.4;
    const y = dot.top ? 70 + (dot.tall && standing ? -5 : 0) : 662 + (dot.tall && standing ? -6 : 0);
    ctx.fillStyle = CROWD_COLOURS[dot.hue];
    ctx.fillRect(dot.x, y, 5, dot.tall ? 11 : 7);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, 94, 1280, 2);
  ctx.fillRect(0, 652, 1280, 2);
}

/** The striped grass and every painted line: boundary, halfway, circle, boxes. */
export function drawPitch(ctx) {
  // Mow stripes, vertical bands across the pitch.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    const x0 = 40 + (i * 1200) / stripes;
    const x1 = 40 + ((i + 1) * 1200) / stripes;
    ctx.fillStyle = i % 2 === 0 ? COLOURS.grassA : COLOURS.grassB;
    const topLeft = project((x0 - 40) / 1200 * PITCH.width, 0);
    const topRight = project((x1 - 40) / 1200 * PITCH.width, 0);
    const botLeft = project((x0 - 40) / 1200 * PITCH.width, PITCH.height);
    const botRight = project((x1 - 40) / 1200 * PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(topLeft.x, topLeft.y);
    ctx.lineTo(topRight.x, topRight.y);
    ctx.lineTo(botRight.x, botRight.y);
    ctx.lineTo(botLeft.x, botLeft.y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = COLOURS.line;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';

  // Boundary.
  const tl = project(0, 0);
  const tr = project(PITCH.width, 0);
  const br = project(PITCH.width, PITCH.height);
  const bl = project(0, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y);
  ctx.lineTo(tr.x, tr.y);
  ctx.lineTo(br.x, br.y);
  ctx.lineTo(bl.x, bl.y);
  ctx.closePath();
  ctx.stroke();

  // Halfway line and centre circle.
  const midTop = project(PITCH.width / 2, 0);
  const midBot = project(PITCH.width / 2, PITCH.height);
  line(ctx, midTop, midBot);
  const centre = project(PITCH.width / 2, PITCH.height / 2);
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, 78 * centre.scale, 58 * centre.scale, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLOURS.line;
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? 0 : PITCH.width - 165;
    const x1 = side === 0 ? 165 : PITCH.width;
    box(ctx, x0, 150, x1, 400);
    const sx0 = side === 0 ? 0 : PITCH.width - 62;
    const sx1 = side === 0 ? 62 : PITCH.width;
    box(ctx, sx0, 215, sx1, 335);
    // Penalty spot and arc.
    const spot = project(side === 0 ? 115 : PITCH.width - 115, PITCH.height / 2);
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, start] of [
    [0, 0, 0], [PITCH.width, 0, Math.PI / 2], [PITCH.width, PITCH.height, Math.PI], [0, PITCH.height, -Math.PI / 2],
  ]) {
    const p = project(cx, cy);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 12 * p.scale, start, start + Math.PI / 2);
    ctx.stroke();
  }
}

function line(ctx, a, b) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function box(ctx, x0, y0, x1, y1) {
  const a = project(x0, y0);
  const b = project(x1, y0);
  const c = project(x1, y1);
  const d = project(x0, y1);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.stroke();
}

/** The goals: white posts, a net behind the line, rippling after a goal. */
export function drawGoals(ctx, state) {
  for (const side of ['left', 'right']) {
    const goalX = side === 'left' ? 0 : PITCH.width;
    const dir = side === 'left' ? -1 : 1;
    const top = project(goalX, GOAL.mouthTop);
    const bottom = project(goalX, GOAL.mouthBottom);
    const netOut = GOAL.netDepth * 0.9;
    const topBack = { x: top.x + dir * netOut, y: top.y - 6 };
    const bottomBack = { x: bottom.x + dir * netOut, y: bottom.y - 6 };
    // Net: a pale mesh box behind the line.
    const ripple = state.netRipple.side === side && state.netRipple.t > 0
      ? Math.sin(state.netRipple.t * 22) * 4 * state.netRipple.t : 0;
    ctx.fillStyle = 'rgba(240, 244, 240, 0.16)';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(topBack.x + ripple, topBack.y);
    ctx.lineTo(bottomBack.x + ripple, bottomBack.y);
    ctx.lineTo(bottom.x, bottom.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 244, 240, 0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      const t = i / 5;
      line(ctx,
        { x: top.x + (topBack.x - top.x) * t + ripple * t, y: top.y + (topBack.y - top.y) * t },
        { x: bottom.x + (bottomBack.x - bottom.x) * t + ripple * t, y: bottom.y + (bottomBack.y - bottom.y) * t });
    }
    for (let i = 1; i < 4; i += 1) {
      const t = i / 4;
      line(ctx,
        { x: top.x + (bottom.x - top.x) * t, y: top.y + (bottom.y - top.y) * t },
        { x: topBack.x + (bottomBack.x - topBack.x) * t + ripple, y: topBack.y + (bottomBack.y - topBack.y) * t });
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    line(ctx, { x: top.x, y: top.y - 26 }, top);
    line(ctx, { x: bottom.x, y: bottom.y - 26 }, bottom);
    line(ctx, { x: top.x, y: top.y - 26 }, { x: bottom.x, y: bottom.y - 26 });
    ctx.lineCap = 'butt';
  }
}

/** The pass lanes: glowing amber lines to the open teammates, brightest in FLOW. */
export function drawPassLanes(ctx, state, options) {
  if (!options || options.length === 0) return;
  const ball = project(state.ball.x, state.ball.y - state.ball.z);
  for (const target of options) {
    const p = project(target.x, target.y);
    const lit = state.flow.active;
    ctx.strokeStyle = lit ? 'rgba(255, 197, 61, 0.95)' : 'rgba(255, 197, 61, 0.55)';
    ctx.lineWidth = lit ? 4 : 2.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(ball.x, ball.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Run arrow at the target: first touch goes this way.
    const arrow = project(target.x + target.face.x * 34, target.y + target.face.y * 34);
    ctx.fillStyle = 'rgba(255, 197, 61, 0.9)';
    ctx.beginPath();
    ctx.moveTo(arrow.x, arrow.y - 7);
    ctx.lineTo(arrow.x + 12, arrow.y);
    ctx.lineTo(arrow.x, arrow.y + 7);
    ctx.closePath();
    ctx.fill();
  }
}

/** The players, sorted so the ones further down the picture draw last. */
export function drawPlayers(ctx, state) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, state, player);
}

function drawPlayer(ctx, state, player) {
  const p = project(player.x, player.y);
  const team = player.team === 'amber' ? state.home : state.away;
  const radius = player.radius * p.scale;
  const isControlled = state.controlledPlayer === player && state.screen === 'play';
  const isCarrier = state.ball.carrier === player;

  // Shadow on the grass.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + radius * 0.55, radius * 0.95, radius * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Selection ring under the controlled player.
  if (isControlled) {
    ctx.strokeStyle = team.ring;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + radius * 0.55, radius * 1.45, radius * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Body: shirt circle, shoulder stripe, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirtDark;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + player.face.x * radius * 0.25, p.y - radius * 0.55, radius * 0.42, 0, Math.PI * 2);
  ctx.fill();
  // Facing tick: the direction they are running.
  ctx.strokeStyle = team.number;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + player.face.x * radius * 1.15, p.y + player.face.y * radius * 1.15);
  ctx.stroke();
  // Number.
  ctx.fillStyle = team.number;
  ctx.font = `bold ${Math.max(11, Math.round(radius * 0.95))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.num), p.x, p.y + radius * 0.12);

  // Stamina arc under a tired player, and under the controlled one always.
  if (isControlled || player.stamina < 45) {
    const frac = player.stamina / 100;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(p.x, p.y + radius * 0.85, radius * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffc53d' : '#e5484d';
    ctx.beginPath();
    ctx.arc(p.x, p.y + radius * 0.85, radius * 0.9, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }

  // Diving keeper: stretched, on their side.
  if (player.diving) {
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - radius, p.y);
    ctx.lineTo(p.x + player.face.x * radius * 1.8, p.y + player.face.y * radius * 1.8);
    ctx.stroke();
  }
  void isCarrier;
}

/** The ball: white with dark panels, a shadow that stays on the grass, and a trail at speed. */
export function drawBall(ctx, state) {
  const ball = state.ball;
  const ground = project(ball.x, ball.y);
  const lifted = project(ball.x, ball.y - ball.z * 0.9);
  const radius = BALL.radius * ground.scale;

  // Trail: the last few spots, fading.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    for (let i = 0; i < ball.trail.length; i += 1) {
      const spot = ball.trail[i];
      const tp = project(spot.x, spot.y - spot.z * 0.9);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.35 * (1 - i / ball.trail.length)})`;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, radius * (1 - i / (ball.trail.length * 1.4)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Shadow on the grass, shrinking as the ball rises.
  const shadowScale = Math.max(0.45, 1 - ball.z / 220);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y + radius * 0.5, radius * 1.1 * shadowScale, radius * 0.38 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // The ball itself, lifted by its height.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(lifted.x, lifted.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(lifted.x, lifted.y, radius * 0.32, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(lifted.x + Math.cos(angle) * radius * 0.62, lifted.y + Math.sin(angle) * radius * 0.62, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}
