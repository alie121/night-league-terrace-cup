// Team AI: the six players you do not control, and the seven you play
// against. Teammates open space — they drift into the channels ahead of
// the ball and offer for the pass. Opponents close the lanes and press:
// the two nearest hunt the carrier, the rest stay goal-side of their man.
// The keeper is driven from goalkeeper.js.
import { AI, FORMATION, PITCH, PLAYER } from './config.js';
import { noteTurnover } from './flow-meter.js';
import { stepKeeper } from './goalkeeper.js';
import { choosePassTarget, playPass, playShot } from './pass-network.js';

/** Shift a formation home toward the ball: the team breathes with play. */
function shiftedHome(player, ball) {
  const attack = player.team === 'amber' ? 1 : -1;
  const ballPull = (ball.x - PITCH.width / 2) / (PITCH.width / 2);
  const x = player.home.x + ballPull * 150 * attack + (player.team === 'amber' ? 0 : 0);
  const y = player.home.y + (ball.y - PITCH.height / 2) * 0.28;
  return { x, y };
}

/** Walk a player toward a point at up to `speed`, with acceleration. */
export function moveToward(player, target, speed, dt) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) {
    player.vx *= 0.8;
    player.vy *= 0.8;
    return;
  }
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  player.vx += (wantX - player.vx) * Math.min(1, PLAYER.accel * dt / speed);
  player.vy += (wantY - player.vy) * Math.min(1, PLAYER.accel * dt / speed);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.face = { x: dx / dist, y: dy / dist };
  player.x = Math.max(PLAYER.radius, Math.min(PITCH.width - PLAYER.radius, player.x));
  player.y = Math.max(PLAYER.radius, Math.min(PITCH.height - PLAYER.radius, player.y));
}

/** Keep a player inside the pitch. */
function clampToPitch(player) {
  player.x = Math.max(PLAYER.radius, Math.min(PITCH.width - PLAYER.radius, player.x));
  player.y = Math.max(PLAYER.radius, Math.min(PITCH.height - PLAYER.radius, player.y));
}

/**
 * One frame of AI for every player except the controlled one. `carrier`
 * is the player with the ball, or null. Returns 'save' when a keeper
 * smothers a shot.
 */
export function stepTeamAI(state, dt) {
  const ball = state.ball;
  const carrier = ball.carrier;
  let save = '';
  for (const player of state.players) {
    if (player === state.controlledPlayer) continue;
    if (player.role === 'GK') {
      const result = stepKeeper(state, player, dt);
      if (result === 'save') save = 'save';
      clampToPitch(player);
      continue;
    }
    const myTeamHasBall = carrier && carrier.team === player.team;
    const iHaveBall = carrier === player;
    if (!iHaveBall && !carrier && ball.intended === player) {
      // A pass is coming to me: run to meet it, don't wait for it.
      moveToward(player, { x: ball.x, y: ball.y }, PLAYER.sprintSpeed, dt);
      clampToPitch(player);
      recoverStamina(player, dt);
      continue;
    }
    if (iHaveBall) {
      // The carrier dribbles up the pitch, away from the nearest presser.
      player.carryT = (player.carryT ?? 0) + dt;
      const attack = player.team === 'amber' ? 1 : -1;
      const goalX = player.team === 'amber' ? PITCH.width : 0;
      const distGoal = Math.hypot(goalX - player.x, PITCH.height / 2 - player.y);
      let nearest = null;
      let nearestDist = Infinity;
      for (const foe of state.players) {
        if (foe.team === player.team) continue;
        const d = Math.hypot(foe.x - player.x, foe.y - player.y);
        if (d < nearestDist) { nearestDist = d; nearest = foe; }
      }
      // Shoot when the goal opens up; pass when the press closes in or
      // the dribble has gone on long enough. Patience first: a carrier
      // who shoots every time they see the goal is not a footballer —
      // but inside the box, shoot at once, before the defence recovers.
      // In the final third, drive at the goal: the box is the destination,
      // not a place to pass around.
      const nearestFoe = nearestDist < 55;
      const shootChance = distGoal < 150 ? 0.06 : distGoal < 220 ? 0.02 : 0.006;
      if (distGoal < 280 && state.rng() < shootChance) {
        playShot(state, player, 0.55 + state.rng() * 0.35, (state.rng() - 0.5) * 0.8);
        player.carryT = 0;
      } else if (((nearestFoe && player.carryT > 1.2) || player.carryT > 4) && state.rng() < 0.015) {
        // Pass into space, to the best open teammate ahead — the same
        // read the autopilot makes, not a hopeful ball up the line.
        // One pass in four is a through ball: long, forward, and
        // interceptable, so the press has something to win.
        const throughBall = state.rng() < 0.25;
        const target = throughBall
          ? state.players
            .filter((p) => p.team === player.team && p !== player && p.role !== 'GK')
            .sort((a, b) => attack * b.x - attack * a.x)[0]
          : choosePassTarget(state, player, { x: attack, y: 0 });
        if (target) {
          const dist = Math.hypot(target.x - player.x, target.y - player.y);
          const power = throughBall ? 0.8 : Math.max(0.25, Math.min(0.9, dist / 560));
          const aim = { x: target.x - player.x, y: target.y - player.y };
          const len = Math.hypot(aim.x, aim.y) || 1;
          playPass(state, player, power, { x: aim.x / len, y: aim.y / len });
          player.carryT = 0;
        }
      }
      let away = { x: attack, y: 0 };
      if (nearest && nearestDist < 70) {
        away = { x: player.x - nearest.x, y: player.y - nearest.y };
        const len = Math.hypot(away.x, away.y) || 1;
        away = { x: away.x / len, y: away.y / len };
      }
      // Dribble up the pitch, not away from it: mostly forward, edging
      // away from the presser, so carriers progress instead of retreating.
      // Inside the final third, the goal is the destination: drive at it.
      const inFinalThird = distGoal < 300;
      const drive = inFinalThird
        ? { x: attack * 1.0 + away.x * 0.3, y: (PITCH.height / 2 - player.y) / PITCH.height + away.y * 0.3 }
        : { x: attack * 0.8 + away.x * 0.6, y: away.y * 0.6 };
      const driveLen = Math.hypot(drive.x, drive.y) || 1;
      moveToward(player, { x: player.x + (drive.x / driveLen) * 60, y: player.y + (drive.y / driveLen) * 60 }, PLAYER.walkSpeed, dt);
    } else if (myTeamHasBall) {
      // Offer for the pass: push into the space ahead of the ball.
      const home = shiftedHome(player, ball);
      const attack = player.team === 'amber' ? 1 : -1;
      const ahead = { x: home.x + attack * 70, y: home.y + (player.role === 'FW' ? 0 : (ball.y - player.y) * 0.2) };
      moveToward(player, ahead, PLAYER.walkSpeed, dt);
    } else if (carrier) {
      // Defending: the nearest hunts the carrier, the next one cuts the
      // passing lane goal-side, the rest hold their shape. One presser,
      // not a swarm: the carrier must have room to play out.
      const distToBall = Math.hypot(player.x - ball.x, player.y - ball.y);
      const pressers = state.players
        .filter((p) => p.team === player.team && p.role !== 'GK' && p !== state.controlledPlayer)
        .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
      const pressing = pressers[0] === player;
      const cuttingLane = pressers[1] === player;
      // In the box, the second defender converges too: a carrier that
      // close to goal faces two men, not one.
      const ownGoalX = player.team === 'amber' ? 0 : PITCH.width;
      const carrierDistGoal = Math.hypot(ownGoalX - ball.x, PITCH.height / 2 - ball.y);
      const converging = pressers[1] === player && carrierDistGoal < 200;
      if ((pressing || converging) && distToBall < AI.pressRadius) {
        moveToward(player, { x: ball.x, y: ball.y }, PLAYER.sprintSpeed * 0.88, dt);
        drainStamina(player, dt, 1);
        // A presser who gets to the carrier's boots wins it: a tackle
        // the AI can actually make, so dribblers cannot walk to the line.
        // Not during the kick-off window, and not off a fresh carrier.
        if (carrier && distToBall < 24 && !(carrier.role === 'GK' && carrier.protected > 0) && !(carrier.stealImmuneUntil > state.elapsed) && state.elapsed > (state.kickoffProtectedUntil ?? 0) && state.rng() < 0.01) {
          ball.carrier = player;
          ball.vx = 0;
          ball.vy = 0;
          ball.vz = 0;
          ball.intended = null;
          ball.shotFrom = null;
          ball.lastTouch = player.team;
          noteTurnover(state.flow);
          // The new carrier cannot be robbed straight back: a steal buys
          // a second and a half to play the ball away.
          player.stealImmuneUntil = state.elapsed + 1.5;
        }
      } else if (cuttingLane) {
        // Cut the lane: stand on the carrier's likeliest forward pass,
        // a step to the side of it — close enough to step in when the
        // ball comes, not so close the pass never leaves the foot.
        const attackDir = carrier.team === 'amber' ? 1 : -1;
        const target = choosePassTarget(state, carrier, { x: attackDir, y: 0 });
        if (target) {
          const midX = (carrier.x + target.x) / 2;
          const midY = (carrier.y + target.y) / 2;
          const dx = target.x - carrier.x;
          const dy = target.y - carrier.y;
          const len = Math.hypot(dx, dy) || 1;
          moveToward(player, { x: midX + (-dy / len) * 34, y: midY + (dx / len) * 34 }, PLAYER.walkSpeed * 1.1, dt);
        } else {
          const goalX = player.team === 'amber' ? 0 : PITCH.width;
          moveToward(player, { x: (ball.x + goalX) / 2, y: ball.y }, PLAYER.walkSpeed * 1.1, dt);
        }
      } else {
        const home = shiftedHome(player, ball);
        const attack = player.team === 'amber' ? -1 : 1;
        moveToward(player, { x: home.x + attack * 30, y: home.y }, PLAYER.walkSpeed, dt);
      }
    } else {
      // Loose ball: the nearest of each team chases it — except on a pass,
      // where only the intended receiver chases for the passing team and
      // the rest hold their shape, so the pass finds its man.
      const passTo = ball.intended && ball.intended.team === player.team ? ball.intended : null;
      // A pass to the OTHER team is in flight: its line is a lane to
      // close, not a ball to chase from behind.
      const foePass = !carrier && ball.intended && ball.intended.team !== player.team;
      const mine = state.players
        .filter((p) => p.team === player.team && p.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
      if (foePass) {
        // Step into the pass's path, to where the ball will be when
        // this player arrives — a lane is only open if nobody can
        // close it in time.
        const speed = Math.hypot(ball.vx, ball.vy);
        let intercepted = false;
        if (speed > 60) {
          const dx = ball.vx / speed;
          const dy = ball.vy / speed;
          const along = (player.x - ball.x) * dx + (player.y - ball.y) * dy;
          const t = Math.max(0, Math.min(1.2, along / speed));
          const cx = ball.x + ball.vx * t;
          const cy = ball.y + ball.vy * t;
          if (Math.hypot(player.x - cx, player.y - cy) < 130) {
            const distC = Math.hypot(player.x - cx, player.y - cy);
            const tArrive = distC / PLAYER.sprintSpeed;
            const ix = ball.x + ball.vx * Math.min(1.2, t + tArrive);
            const iy = ball.y + ball.vy * Math.min(1.2, t + tArrive);
            moveToward(player, { x: ix, y: iy }, PLAYER.sprintSpeed, dt);
            intercepted = true;
          }
        }
        if (!intercepted) moveToward(player, shiftedHome(player, ball), PLAYER.walkSpeed, dt);
      } else if (passTo) {
        // Our team's pass is in flight and I am not the receiver:
        // hold shape so the pass finds its man.
        moveToward(player, shiftedHome(player, ball), PLAYER.walkSpeed, dt);
      } else if (mine[0] === player) {
        // Chase the loose ball — to where it is going, not where it is:
        // a defender who runs at the ball's current spot never catches
        // a pass, but one who cuts its path does.
        const lead = 0.3;
        moveToward(player, { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead }, PLAYER.sprintSpeed * 0.9, dt);
      } else moveToward(player, shiftedHome(player, ball), PLAYER.walkSpeed, dt);
    }
    clampToPitch(player);
    recoverStamina(player, dt);
  }
  return save;
}

function drainStamina(player, dt, rate) {
  player.stamina = Math.max(0, player.stamina - PLAYER.staminaSprintDrain * rate * dt);
}

function recoverStamina(player, dt) {
  player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaIdleRegen * dt);
}

/** The controlled player's speed: sprinting drains stamina, walking restores it. */
export function controlledSpeed(player, sprinting, dt) {
  const base = sprinting && player.stamina > 1 ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (sprinting && player.stamina > 1) {
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaSprintDrain * dt);
  }
  return base;
}

/**
 * The autopilot: drives the controlled player when ?autoplay=1, so a whole
 * match can be played without a keyboard. It passes into space, shoots
 * when the goal opens up, and presses when the ball is lost. Decisions
 * are spaced out — a player who shoots every frame is not a player.
 */
export function autopilotAction(state, dt) {
  const me = state.controlledPlayer;
  const ball = state.ball;
  const carrier = ball.carrier;
  state.autoTimer = Math.max(0, (state.autoTimer ?? 0) - dt);
  const out = { mx: 0, my: 0, pass: 0, shoot: 0, tackle: false, switchTo: null };
  if (carrier === me) {
    const goalX = PITCH.width;
    const distGoal = Math.hypot(goalX - me.x, 275 - me.y);
    // Shot discipline: in the box, shoot; at the edge, sometimes; from
    // distance, rarely — a player who shoots from everywhere is a
    // shooting gallery, not a footballer.
    if (state.autoTimer <= 0 && distGoal < 290) {
      const wantShot = distGoal < 150 ? 1 : distGoal < 220 ? 0.5 : 0.12;
      if (state.rng() < wantShot) {
        out.shoot = 0.6 + state.rng() * 0.3;
        state.autoTimer = 2.0;
        return out;
      }
    }
    // A pass, safe or threaded: one in four is a through ball, long and
    // forward, the same risk the AI carriers take — so the autopilot's
    // passing is no safer than anyone else's.
    const tryPass = () => {
      const throughBall = state.rng() < 0.25;
      const target = throughBall
        ? state.players
          .filter((p) => p.team === 'amber' && p !== me && p.role !== 'GK')
          .sort((a, b) => b.x - a.x)[0]
        : choosePassTarget(state, me, { x: 1, y: 0 });
      if (!target) return false;
      const dist = Math.hypot(target.x - me.x, target.y - me.y);
      out.pass = throughBall ? 0.8 : Math.max(0.25, Math.min(0.9, dist / 560));
      out.aim = { x: target.x - me.x, y: target.y - me.y };
      const len = Math.hypot(out.aim.x, out.aim.y) || 1;
      out.aim = { x: out.aim.x / len, y: out.aim.y / len };
      state.autoTimer = 1.2;
      return true;
    };
    // Dribble like a carrier, not a beeline: forward, edging away from
    // the nearest presser, and look for the pass when they close in.
    let nearest = null;
    let nearestDist = Infinity;
    for (const foe of state.players) {
      if (foe.team === 'amber') continue;
      const d = Math.hypot(foe.x - me.x, foe.y - me.y);
      if (d < nearestDist) { nearestDist = d; nearest = foe; }
    }
    if (state.autoTimer <= 0 && nearestDist < 60 && tryPass()) return out;
    if (state.autoTimer <= 0 && state.rng() < 0.25 && tryPass()) return out;
    let away = { x: 1, y: 0 };
    if (nearest && nearestDist < 90) {
      away = { x: me.x - nearest.x, y: me.y - nearest.y };
      const len = Math.hypot(away.x, away.y) || 1;
      away = { x: away.x / len, y: away.y / len };
    }
    const drive = { x: 0.8 + away.x * 0.6, y: away.y * 0.6 };
    const driveLen = Math.hypot(drive.x, drive.y) || 1;
    out.mx = drive.x / driveLen;
    out.my = drive.y / driveLen;
    return out;
  }
  if (carrier && carrier.team === 'amber') {
    // Support: run into the space ahead of the carrier.
    const tx = Math.min(PITCH.width - 60, carrier.x + 140);
    const ty = carrier.y + (me.y > carrier.y ? 60 : -60);
    out.mx = Math.sign(tx - me.x) * 0.8;
    out.my = Math.sign(ty - me.y) * 0.8;
    return out;
  }
  // Defending: chase the ball. Tackle like a human, not a machine: a
  // timed lunge with a cooldown, not a tackle every frame in range.
  out.mx = Math.sign(ball.x - me.x);
  out.my = Math.sign(ball.y - me.y);
  if (Math.hypot(ball.x - me.x, ball.y - me.y) < 40 && state.autoTimer <= 0 && state.rng() < 0.4) {
    out.tackle = true;
    state.autoTimer = 1.0;
  }
  return out;
}
