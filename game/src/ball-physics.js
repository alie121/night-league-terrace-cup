// The ball: 2D motion on the grass plus a height (z) for rising shots and
// chipped passes. Grass friction slows a rolling ball; gravity brings a
// ball in the air back down, with a small bounce. Goal detection lives
// here too, because only the ball knows when it crossed the line.
import { BALL, GOAL, PITCH } from './config.js';

export const BALL_FREE = 'free';
export const BALL_CARRIED = 'carried';

/** A fresh ball at the centre spot, still. */
export function createBall() {
  return {
    x: PITCH.width / 2, y: PITCH.height / 2, z: 0,
    vx: 0, vy: 0, vz: 0, spin: 0,
    carrier: null,
    lastTouch: 'amber',
    trail: [],
  };
}

/** Glue the ball to its carrier, a boot's length ahead of them. */
export function carryBall(ball, carrier) {
  const dir = carrier.face;
  ball.x = carrier.x + dir.x * (carrier.radius + BALL.radius + 2);
  ball.y = carrier.y + dir.y * (carrier.radius + BALL.radius + 2);
  ball.z = 0;
  ball.vx = carrier.vx;
  ball.vy = carrier.vy;
  ball.vz = 0;
  ball.carrier = carrier;
}

/** Strike the ball: set its velocity and lift, and free it from any carrier. */
export function strikeBall(ball, vx, vy, vz, spin, team) {
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.spin = spin;
  ball.carrier = null;
  ball.lastTouch = team;
}

/**
 * One fixed step of ball motion. Returns an event string when something
 * worth announcing happened: 'goal-amber', 'goal-blue', 'post', 'out-touch'
 * (over a touchline), 'out-goal' (over a goal line outside the mouth), or ''.
 */
export function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.carrier) {
    carryBall(ball, ball.carrier);
    pushTrail(ball);
    return '';
  }
  if (ball.passAge !== undefined && ball.passAge < 90) ball.passAge += dt;

  // A spinning ball bends: spin bleeds off as the ball slows.
  if (ball.z <= 0.5 && Math.abs(ball.spin) > 1) {
    const perpendicular = { x: -ball.vy, y: ball.vx };
    const length = Math.hypot(perpendicular.x, perpendicular.y) || 1;
    const bend = ball.spin * dt * 0.35;
    ball.vx += (perpendicular.x / length) * bend * 60;
    ball.vy += (perpendicular.y / length) * bend * 60;
    ball.spin *= 1 - dt * 1.4;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 140) ball.vz = -ball.vz * BALL.bounce;
      else ball.vz = 0;
    }
  }

  // Grass friction: a rolling ball slows; a ball in the air barely does.
  const friction = ball.z > 1 ? BALL.friction * 0.25 : BALL.friction;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 0) {
    const next = Math.max(0, speed - friction * dt);
    ball.vx = (ball.vx / speed) * next;
    ball.vy = (ball.vy / speed) * next;
    if (next < 8) { ball.vx = 0; ball.vy = 0; }
  }
  pushTrail(ball);

  // The posts: a ball at post height bounces off the woodwork.
  if (ball.z < GOAL.crossbarZ) {
    for (const postY of [GOAL.mouthTop, GOAL.mouthBottom]) {
      for (const postX of [0, PITCH.width]) {
        const dx = ball.x - postX;
        const dy = ball.y - postY;
        const distance = Math.hypot(dx, dy);
        if (distance < BALL.radius + 4 && distance > 0) {
          ball.x = postX + (dx / distance) * (BALL.radius + 4);
          ball.y = postY + (dy / distance) * (BALL.radius + 4);
          const dot = ball.vx * (dx / distance) + ball.vy * (dy / distance);
          ball.vx -= 2 * dot * (dx / distance);
          ball.vy -= 2 * dot * (dy / distance);
          ball.vx *= 0.7;
          ball.vy *= 0.7;
          return 'post';
        }
      }
    }
  }

  // A goal: across the line, inside the mouth, under the bar.
  if (ball.x <= 0 && ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom && ball.z < GOAL.crossbarZ) return 'goal-blue';
  if (ball.x >= PITCH.width && ball.y > GOAL.mouthTop && ball.y < GOAL.mouthBottom && ball.z < GOAL.crossbarZ) return 'goal-amber';
  // Over a goal line outside the mouth: a corner or a goal kick.
  if (ball.x <= -GOAL.netDepth || ball.x >= PITCH.width + GOAL.netDepth) return 'out-goal';
  if (ball.y <= 0 || ball.y >= PITCH.height) return 'out-touch';
  return '';
}

function pushTrail(ball) {
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.pop();
}

/** How fast the ball is travelling across the grass, for trails and sound. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
