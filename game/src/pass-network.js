// The pass network: measured passes into space, first touches into the
// run, and shots that rise. A pass is aimed at a teammate's run, not at
// their boots: the ball is led ahead of them, so the receiver's first
// touch carries them forward and the move keeps its momentum.
import { BALL, GOAL, PASS, PITCH, PLAYER } from './config.js';
import { strikeBall } from './ball-physics.js';
import { noteGoodPass } from './flow-meter.js';
import { shotErrorScale } from './flow-meter.js';

/** Distance between two points on the pitch. */
function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/**
 * The best pass target for `passer`: teammates scored by how far they are
 * in the aim direction, how open their lane is, and how far up the pitch
 * they are. `aim` is a unit vector (or null, for "forward").
 */
export function choosePassTarget(state, passer, aim) {
  const team = passer.team;
  const forward = team === 'amber' ? 1 : -1;
  const aimX = aim ? aim.x : forward;
  const aimY = aim ? aim.y : 0;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== team || mate === passer || mate.role === 'GK') continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    const alignment = (dx * aimX + dy * aimY) / dist;
    if (alignment < -0.25) continue;
    // How open the lane is: the nearest opponent to the pass line.
    let lane = 120;
    for (const foe of state.players) {
      if (foe.team === team) continue;
      const t = Math.max(0, Math.min(1, ((foe.x - passer.x) * dx + (foe.y - passer.y) * dy) / (dist * dist)));
      const nearX = passer.x + dx * t;
      const nearY = passer.y + dy * t;
      lane = Math.min(lane, distance(foe.x, foe.y, nearX, nearY));
    }
    const score = alignment * 3 + Math.min(1, lane / 90) * 2 + (forward * dx) / 500 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * The two best pass options for the glowing lanes: the chosen target and
 * the best alternative in another direction, so the HUD can draw both.
 */
export function passOptions(state, passer, aim) {
  const first = choosePassTarget(state, passer, aim);
  if (!first) return [];
  const options = [first];
  const sideways = { x: aim ? -aim.y : 0, y: aim ? aim.x : 1 };
  const second = choosePassTarget(state, passer, sideways);
  if (second && second !== first) options.push(second);
  return options;
}

/**
 * Strike a pass: the ball is led ahead of the target's run, at a speed
 * set by the held power. Returns the target, or null when nobody was open.
 */
export function playPass(state, passer, power, aim) {
  const target = choosePassTarget(state, passer, aim);
  if (!target) return null;
  // Lead the receiver by a boot's length into their run — a short lead
  // the receiver can meet, not a through-ball they have to chase down.
  const lead = 0.15 + power * 0.3;
  const targetX = target.x + target.vx * lead + target.face.x * 26;
  const targetY = target.y + target.vy * lead + target.face.y * 26;
  const dx0 = targetX - state.ball.x;
  const dy0 = targetY - state.ball.y;
  const dist0 = Math.hypot(dx0, dy0) || 1;
  // A pass struck with a defender on the passer's boots is a hurried
  // ball: it goes astray, so pressing creates turnovers instead of
  // watching the ball go round. The closer the press, the wider the error.
  let nearestFoe = Infinity;
  for (const foe of state.players) {
    if (foe.team === passer.team) continue;
    nearestFoe = Math.min(nearestFoe, Math.hypot(foe.x - passer.x, foe.y - passer.y));
  }
  const pressure = nearestFoe < 40 ? (40 - nearestFoe) / 40 : 0;
  const errAngle = (state.rng() - 0.5) * 0.55 * pressure;
  const cosE = Math.cos(errAngle);
  const sinE = Math.sin(errAngle);
  const dx = dx0 * cosE - dy0 * sinE;
  const dy = dx0 * sinE + dy0 * cosE;
  const dist = Math.hypot(dx, dy) || 1;
  // Arrive with pace but not screaming: about half a second in the air.
  const speed = Math.min(BALL.maxPassSpeed, Math.max(BALL.minPassSpeed, dist / (0.42 + dist / 900) + power * 60));
  strikeBall(state.ball, (dx / dist) * speed, (dy / dist) * speed, power > 0.7 ? 26 : 0, 0, passer.team);
  state.ball.intended = target;
  state.ball.passFrom = passer;
  state.ball.passAge = 0;
  state.stats.passes[passer.team] += 1;
  state.audio.pass();
  return target;
}

/**
 * Shoot at the enemy goal: aim at the far corner from the shooter's lane,
 * with an error that shrinks while FLOW burns and grows with distance.
 * Hold longer for a higher, curving ball — but the lift is solved from the
 * time to the line, so the ball always dips back under the bar: a shot
 * that sails over is a bug, not a feature.
 */
export function playShot(state, shooter, power, curve) {
  const attackingRight = shooter.team === 'amber';
  const goalX = attackingRight ? PITCH.width : 0;
  const farPost = shooter.y < PITCH.height / 2 ? GOAL.mouthBottom - 14 : GOAL.mouthTop + 14;
  const nearPost = shooter.y < PITCH.height / 2 ? GOAL.mouthTop + 14 : GOAL.mouthBottom - 14;
  const aimY = power > 0.55 ? farPost : (farPost + nearPost) / 2;
  const dx = goalX - state.ball.x;
  const dy = aimY - state.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const error = (state.rng() - 0.5) * 44 * shotErrorScale(state.flow) * Math.min(1.2, dist / 320);
  const speed = 560 + power * 360;
  const flightTime = dist / speed;
  // Height at the line: low and hard, or rising to the top corner — never over.
  const heightAtLine = 6 + power * 22 + state.rng() * 6;
  const vz = (heightAtLine + 0.5 * BALL.gravity * flightTime * flightTime) / flightTime;
  const spin = curve * 260;
  strikeBall(
    state.ball,
    (dx / dist) * speed,
    ((dy + error) / dist) * speed,
    vz, spin, shooter.team,
  );
  state.ball.shotFrom = shooter;
  state.ball.shotPower = power;
  state.stats.shots[shooter.team] += 1;
  state.audio.shoot();
}

/**
 * A receiver takes the ball: the first touch carries it into their run,
 * and a good pass grows the FLOW chain. Called when the ball rolls into
 * a player's control radius while it is free.
 */
export function receiveBall(state, player) {
  const ball = state.ball;
  ball.carrier = player;
  ball.vx = player.vx * PASS.firstTouchBoost;
  ball.vy = player.vy * PASS.firstTouchBoost;
  ball.vz = 0;
  // A pass is complete when a teammate traps it soon after it was struck,
  // intended man or not — the move kept the ball, and the chain grows.
  if (ball.passFrom && ball.passFrom.team === player.team && (ball.passAge ?? 99) < 2) {
    noteGoodPass(state.flow);
    state.stats.passesOk[player.team] += 1;
    if (state.flow.chain >= 3) state.audio.setExcitement(1);
  }
  // A keeper who traps the ball gets the same beat to distribute as one
  // who catches a shot: protected, then a pass out.
  if (player.role === 'GK') {
    player.protected = 1.0;
    player.distributeT = 0;
  }
  ball.intended = null;
  ball.passFrom = null;
  ball.passAge = 99;
  ball.shotFrom = null;
}

/** Can `player` trap the free ball right now? Close, low, and not too fast. */
export function canTrap(state, player) {
  const ball = state.ball;
  if (ball.carrier || ball.z > 26) return false;
  const dist = distance(player.x, player.y, ball.x, ball.y);
  if (dist > PLAYER.controlRadius + 6) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  // A screaming shot can only be trapped by a keeper diving for it.
  if (ball.shotFrom && speed > 520 && player.role !== 'GK') return false;
  return true;
}

/** An opponent steps into the pass lane and steals the ball. */
export function interceptBall(state, player) {
  const ball = state.ball;
  ball.carrier = player;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.intended = null;
  ball.passFrom = null;
  ball.shotFrom = null;
}
