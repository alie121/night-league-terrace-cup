// The goalkeeper: positioning on the line, narrowing the angle, and the
// dive. A keeper reads the ball: when a shot is on its way, they dive
// toward where it will cross the line; when play is open, they shuffle
// along the line to stay goal-side of the ball.
import { AI, GOAL, PITCH } from './config.js';
import { strikeBall } from './ball-physics.js';

/** A clearance upfield: high over the pressers, landing near midfield. */
function clearUpfield(state, keeper) {
  const ball = state.ball;
  const forward = keeper.team === 'amber' ? 1 : -1;
  // The target is the midfielder furthest from the opponent crowding the
  // keeper, so the ball leaves on the open wing, not through a presser.
  let nearestFoe = null;
  let nearestDist = Infinity;
  for (const foe of state.players) {
    if (foe.team === keeper.team) continue;
    const d = Math.hypot(foe.x - keeper.x, foe.y - keeper.y);
    if (d < nearestDist) { nearestDist = d; nearestFoe = foe; }
  }
  const targets = state.players.filter((p) => p.team === keeper.team && p.role === 'MF');
  const target = targets.sort((a, b) => {
    const da = nearestFoe ? Math.hypot(a.x - nearestFoe.x, a.y - nearestFoe.y) : 0;
    const db = nearestFoe ? Math.hypot(b.x - nearestFoe.x, b.y - nearestFoe.y) : 0;
    return db - da;
  })[0] ?? null;
  const aimX = target ? target.x : PITCH.width / 2 + forward * 200;
  const aimY = target ? target.y : PITCH.height / 2;
  const dx = aimX - ball.x;
  const dy = aimY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = 620;
  strikeBall(ball, (dx / dist) * speed, (dy / dist) * speed, 300, 0, keeper.team);
  ball.intended = target;
  ball.passFrom = keeper;
  ball.passAge = 0;
  state.stats.passes[keeper.team] += 1;
  keeper.distributeT = 0;
}

/** Where the keeper stands when play is open: on the line, goal-side of the ball. */
export function keeperHome(keeper, ball) {
  const ownGoalX = keeper.team === 'amber' ? 0 : PITCH.width;
  const lineX = keeper.team === 'amber' ? AI.keeperLineX : PITCH.width - AI.keeperLineX;
  const fraction = Math.max(0, Math.min(1, (ball.y - GOAL.mouthTop) / (GOAL.mouthBottom - GOAL.mouthTop)));
  const y = GOAL.mouthTop + 10 + fraction * (GOAL.mouthBottom - GOAL.mouthTop - 20);
  // A carrier bearing down on the goal draws the keeper off the line to
  // narrow the angle — a sweeper-keeper, not a statue on the paint.
  const ballDistGoal = Math.hypot(ownGoalX - ball.x, PITCH.height / 2 - ball.y);
  const threat = ball.carrier && ball.carrier.team !== keeper.team;
  if (threat && ballDistGoal < 240) {
    const advance = Math.min(150, (240 - ballDistGoal) * 0.7);
    const dir = keeper.team === 'amber' ? 1 : -1;
    return { x: lineX + dir * advance, y: ball.y * 0.7 + y * 0.3, goalX: ownGoalX };
  }
  return { x: lineX, y, goalX: ownGoalX };
}

/** Is the free ball a shot heading for this keeper's goal? */
export function isShotOnGoal(state, keeper) {
  const ball = state.ball;
  if (ball.carrier || !ball.shotFrom || ball.shotFrom.team === keeper.team) return false;
  const towardRight = ball.vx > 240;
  const towardLeft = ball.vx < -240;
  if (keeper.team === 'amber' && !towardLeft) return false;
  if (keeper.team !== 'amber' && !towardRight) return false;
  const goalX = keeper.team === 'amber' ? 0 : PITCH.width;
  const time = Math.abs((goalX - ball.x) / (ball.vx || 1));
  if (time > 1.1) return false;
  const crossY = ball.y + ball.vy * time;
  return crossY > GOAL.mouthTop - 30 && crossY < GOAL.mouthBottom + 30 && ball.z < GOAL.crossbarZ + 30;
}

/** Where the shot will cross the line: the dive's target. */
export function shotCrossPoint(state, keeper) {
  const ball = state.ball;
  const goalX = keeper.team === 'amber' ? 0 : PITCH.width;
  const time = Math.abs((goalX - ball.x) / (ball.vx || 1));
  return { x: goalX, y: ball.y + ball.vy * time, time };
}

/**
 * Step the keeper for one frame. Returns 'save' when they smother a shot,
 * so the match can announce it.
 */
export function stepKeeper(state, keeper, dt) {
  const ball = state.ball;
  if (keeper.protected > 0) keeper.protected = Math.max(0, keeper.protected - dt);
  // A keeper with the ball distributes it: a clearance upfield after a
  // beat, high over the pressers, so the game never stalls on a held ball
  // — and a tackle cannot rob them in that beat.
  if (ball.carrier === keeper) {
    keeper.distributeT = (keeper.distributeT ?? 0) + dt;
    if (keeper.distributeT > 0.8) {
      clearUpfield(state, keeper);
      if (ball.carrier !== keeper) return '';
    }
    keeper.vx = 0;
    keeper.vy = 0;
    return '';
  }
  keeper.distributeT = 0;
  const home = keeperHome(keeper, ball);
  if (isShotOnGoal(state, keeper)) {
    const cross = shotCrossPoint(state, keeper);
    keeper.diving = true;
    const dx = cross.x - keeper.x;
    const dy = cross.y - keeper.y;
    const dist = Math.hypot(dx, dy) || 1;
    const speed = AI.keeperDiveSpeed;
    keeper.vx = (dx / dist) * speed;
    keeper.vy = (dy / dist) * speed;
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
    keeper.face = { x: dx / dist, y: dy / dist };
    if (ball.z < 26 && Math.hypot(ball.x - keeper.x, ball.y - keeper.y) < keeper.radius + 14) {
      ball.carrier = keeper;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.intended = null;
      ball.shotFrom = null;
      keeper.diving = false;
      keeper.distributeT = 0;
      keeper.protected = 1.0;
      return 'save';
    }
    return '';
  }
  keeper.diving = false;
  const dx = home.x - keeper.x;
  const dy = home.y - keeper.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 4) {
    const speed = Math.min(150, dist * 6);
    keeper.vx = (dx / dist) * speed;
    keeper.vy = (dy / dist) * speed;
    keeper.x += keeper.vx * dt;
    keeper.y += keeper.vy * dt;
    keeper.face = { x: dx / dist, y: dy / dist };
  } else {
    keeper.vx = 0;
    keeper.vy = 0;
    keeper.face = { x: keeper.team === 'amber' ? 1 : -1, y: 0 };
  }
  return '';
}
