// The match: the state of a whole game and the one step that moves it.
// Screens: title, play, halftime, fulltime, pens. Phases inside play:
// kickoff (a short freeze after a goal or a restart), open play, and the
// goal celebration. Rules kept simple on purpose: goals, kick-off
// restarts, throw-ins and corners, half-time and full-time — and no
// offside, so there is no offside bug to find.
import { FORMATION, GOAL, PITCH, PLAYER, SQUAD_NAMES, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { createBall, stepBall } from './ball-physics.js';
import { createFlow, noteTurnover, stepFlow, staminaRegen } from './flow-meter.js';
import { canTrap, interceptBall, playPass, playShot, receiveBall } from './pass-network.js';
import { autopilotAction, controlledSpeed, moveToward, stepTeamAI } from './team-ai.js';
import { clockText, createClock, startHalf, stepClock } from './match-clock.js';
import { finalOpponent } from './cup-bracket.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_HALFTIME = 'halftime';
export const SCREEN_FULLTIME = 'fulltime';
export const SCREEN_PENS = 'pens';
export const SCREEN_PAUSED = 'paused';

const KICKOFF_FREEZE = 0.9;
const GOAL_CELEBRATION = 2.6;
const RESTART_FREEZE = 0.9;

/** One player: team, role, number, home spot, stamina, and motion. */
function createPlayer(team, index, formation, mirror) {
  const spot = formation[index];
  const x = mirror ? PITCH.width - spot.x : spot.x;
  const y = spot.y;
  return {
    team, role: spot.role, num: index + 1,
    name: SQUAD_NAMES[index],
    x, y, home: { x, y },
    vx: 0, vy: 0,
    face: { x: mirror ? -1 : 1, y: 0 },
    radius: PLAYER.radius,
    stamina: PLAYER.staminaMax,
    diving: false,
    goals: 0, assists: 0, passesMade: 0,
  };
}

/** A fresh match: teams in formation, ball on the centre spot, clock at 0:00. */
export function createMatch(seed, options = {}) {
  const rng = createRandom(seed);
  const mode = options.mode ?? 'cup';
  const round = options.round ?? 'semi';
  const homeKey = 'amber';
  const awayKey = options.awayKey ?? (round === 'final' ? finalOpponent().key : 'harbour');
  const state = {
    seed, rng, mode, round,
    home: TEAMS[homeKey], away: TEAMS[awayKey],
    screen: SCREEN_TITLE,
    phase: 'kickoff',
    phaseT: 0,
    /** Total seconds of play: steal immunity and other windows read this. */
    elapsed: 0,
    shakeRandom: createRandom(4242),
    clock: createClock(),
    score: { amber: 0, blue: 0 },
    ball: createBall(),
    players: [],
    controlledPlayer: null,
    flow: createFlow(),
    stats: {
      possession: { amber: 0, blue: 0 },
      shots: { amber: 0, blue: 0 },
      shotsOnTarget: { amber: 0, blue: 0 },
      passes: { amber: 0, blue: 0 },
      passesOk: { amber: 0, blue: 0 },
    },
    ticker: [],
    goalFlash: 0,
    netRipple: { side: null, t: 0 },
    shake: 0,
    crowdStanding: 0,
    lastGoal: null,
    motm: null,
    pens: null,
    audio: options.audio,
    pausedFrom: SCREEN_PLAY,
    kickoffTeam: 'amber',
    restartSpot: null,
    restartTeam: null,
    matchNumber: 0,
  };
  for (let i = 0; i < 7; i += 1) state.players.push(createPlayer('amber', i, FORMATION, false));
  for (let i = 0; i < 7; i += 1) state.players.push(createPlayer('blue', i, FORMATION, true));
  state.controlledPlayer = state.players[3];
  resetPositions(state);
  return state;
}

/** Everyone back to formation; the ball on the centre spot for a kick-off. */
export function resetPositions(state) {
  for (const player of state.players) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.vx = 0;
    player.vy = 0;
    player.face = { x: player.team === 'amber' ? 1 : -1, y: 0 };
    player.diving = false;
  }
  state.ball = createBall();
  const kicker = state.players.find((p) => p.team === state.kickoffTeam && p.role === 'FW');
  state.ball.carrier = kicker;
  // The kick-off is taken from the centre spot, whatever the half.
  kicker.x = PITCH.width / 2;
  kicker.y = PITCH.height / 2;
  state.ball.x = kicker.x;
  state.ball.y = kicker.y;
  // The kicking team gets two seconds to play out: no steal or tackle
  // in that window, so a kick-off is a build-up, not a turnover.
  state.kickoffProtectedUntil = state.elapsed + 2;
}

/** Begin a match from the title screen: first half, Amber to kick off. */
export function startMatch(state) {
  state.screen = SCREEN_PLAY;
  state.phase = 'kickoff';
  state.phaseT = 0;
  state.kickoffTeam = 'amber';
  resetPositions(state);
  startHalf(state.clock, 1);
  state.audio.whistle(1);
  addTicker(state, 'Kick-off under the lights — Amber Kites vs ' + state.away.name);
}

/** The scoreboard line: "AMBER KITES 1 - 0 HARBOUR BLUES". */
export function scoreLine(state) {
  return `${state.home.name} ${state.score.amber} - ${state.score.blue} ${state.away.name}`;
}

export function addTicker(state, text) {
  state.ticker.unshift({ text, at: clockText(state.clock) });
  if (state.ticker.length > 4) state.ticker.pop();
}

/** The nearest Amber player to the ball: the one E switches to. */
export function nearestAmberToBall(state) {
  let best = null;
  let bestDist = Infinity;
  for (const player of state.players) {
    if (player.team !== 'amber' || player.role === 'GK') continue;
    const d = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
    if (d < bestDist) { bestDist = d; best = player; }
  }
  return best;
}

/** Switch control to the nearest outfield Amber player to the ball. */
export function switchControlled(state) {
  const next = nearestAmberToBall(state);
  if (next) state.controlledPlayer = next;
}

function teamKey(team) {
  return team === 'amber' ? 'amber' : 'blue';
}

function onGoal(state, scoringTeam) {
  const key = teamKey(scoringTeam);
  state.score[key] += 1;
  state.phase = 'goal';
  state.phaseT = 0;
  state.goalFlash = GOAL_CELEBRATION;
  state.shake = 0.6;
  state.crowdStanding = 1;
  state.netRipple = { side: scoringTeam === 'amber' ? 'right' : 'left', t: 1.4 };
  const scorer = state.ball.shotFrom || state.ball.carrier;
  if (scorer) scorer.goals += 1;
  state.lastGoal = { team: scoringTeam, scorer: scorer ? `${scorer.name} (${scorer.num})` : '—', at: clockText(state.clock) };
  state.audio.cheer();
  state.audio.whistle(1);
  addTicker(state, `GOAL — ${scoringTeam === 'amber' ? state.home.name : state.away.name} score! ${scoreLine(state)}`);
  state.flow.chain = 0;
  state.flow.active = false;
  state.flow.timer = 0;
}

function restartAfterGoal(state) {
  state.kickoffTeam = state.lastGoal.team === 'amber' ? 'blue' : 'amber';
  resetPositions(state);
  state.phase = 'kickoff';
  state.phaseT = 0;
  state.clock.running = true;
}

/** A dead ball over a touchline or goal line: place it and give it to a player. */
function deadBallRestart(state, kind) {
  const ball = state.ball;
  const lastTouch = ball.lastTouch;
  let spot;
  let team;
  if (kind === 'out-touch') {
    const x = Math.max(60, Math.min(PITCH.width - 60, ball.x));
    const y = ball.y <= 0 ? 12 : PITCH.height - 12;
    spot = { x, y };
    team = lastTouch === 'amber' ? 'blue' : 'amber';
    addTicker(state, 'Throw-in — ' + (team === 'amber' ? state.home.name : state.away.name));
  } else {
    // Over a goal line outside the mouth. The team that last touched it
    // was attacking the goal on that side: if the ball crossed the line
    // they were attacking, it is a goal kick to the defence; if it crossed
    // the other line, it is a corner to the other team.
    const beyondRight = ball.x >= PITCH.width;
    const attackedRight = lastTouch === 'amber';
    const crossedOwnAttack = (attackedRight && beyondRight) || (!attackedRight && !beyondRight);
    if (crossedOwnAttack) {
      spot = { x: attackedRight ? 60 : PITCH.width - 60, y: PITCH.height / 2 };
      team = attackedRight ? 'blue' : 'amber';
      addTicker(state, 'Goal kick — ' + (team === 'amber' ? state.home.name : state.away.name));
    } else {
      spot = { x: attackedRight ? 24 : PITCH.width - 24, y: ball.y < PITCH.height / 2 ? 24 : PITCH.height - 24 };
      team = attackedRight ? 'blue' : 'amber';
      addTicker(state, 'Corner — ' + (team === 'amber' ? state.home.name : state.away.name));
    }
  }
  ball.x = spot.x;
  ball.y = spot.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.carrier = null;
  ball.intended = null;
  ball.shotFrom = null;
  const taker = state.players
    .filter((p) => p.team === team && p.role !== 'GK')
    .sort((a, b) => Math.hypot(a.x - spot.x, a.y - spot.y) - Math.hypot(b.x - spot.x, b.y - spot.y))[0];
  if (taker) {
    taker.x = spot.x;
    taker.y = spot.y;
    ball.carrier = taker;
  }
  state.phase = 'kickoff';
  state.phaseT = 0;
  state.restartSpot = spot;
  state.restartTeam = team;
}

/** Player of the Match: goals first, then assists, then passes made. */
export function computeMotm(state) {
  let best = null;
  let bestScore = -Infinity;
  for (const player of state.players) {
    const score = player.goals * 10 + player.assists * 4 + player.passesMade;
    if (score > bestScore) { bestScore = score; best = player; }
  }
  state.motm = best;
  return best;
}

function endHalf(state) {
  if (state.clock.half === 1) {
    state.screen = SCREEN_HALFTIME;
    state.phase = 'halftime';
    state.phaseT = 0;
    state.audio.whistle(2);
    addTicker(state, 'Half-time — ' + scoreLine(state));
  } else {
    finishMatch(state);
  }
}

function finishMatch(state) {
  state.screen = SCREEN_FULLTIME;
  state.phase = 'fulltime';
  state.phaseT = 0;
  computeMotm(state);
  state.audio.whistle(3);
  addTicker(state, 'Full time — ' + scoreLine(state));
}

/** Begin the second half: teams back to formation, Blues to kick off. */
export function startSecondHalf(state) {
  state.screen = SCREEN_PLAY;
  state.kickoffTeam = 'blue';
  resetPositions(state);
  state.phase = 'kickoff';
  state.phaseT = 0;
  startHalf(state.clock, 2);
  state.audio.whistle(1);
  addTicker(state, 'Second half underway — ' + scoreLine(state));
}

/** Begin the next cup tie after full time: the final against Kingsport. */
export function startFinal(state) {
  const next = createMatch(state.seed + 101, { mode: 'cup', round: 'final', awayKey: 'kingsport', audio: state.audio });
  next.matchNumber = state.matchNumber + 1;
  return next;
}

/** Penalties: a tied final goes to spot kicks, five each, then sudden death. */
export function startPens(state) {
  state.screen = SCREEN_PENS;
  state.phase = 'pens';
  state.phaseT = 0;
  state.pens = {
    kicks: [],
    amberScore: 0, blueScore: 0,
    round: 1, turn: 'amber',
    aim: 0, taken: false, result: null, resultT: 0,
    keeperDive: 0,
  };
  addTicker(state, 'Penalties — five each, then sudden death');
}

/** Take one penalty: aim -1/0/1, the keeper dives on the seeded generator. */
export function takePenalty(state, aim) {
  const pens = state.pens;
  if (!pens || pens.taken) return;
  pens.aim = aim;
  pens.taken = true;
  pens.resultT = 0;
  const dive = Math.floor(state.rng() * 3) - 1;
  pens.keeperDive = dive;
  const scored = dive !== aim || state.rng() < 0.18;
  pens.result = scored ? 'scored' : 'saved';
  if (pens.turn === 'amber') {
    if (scored) pens.amberScore += 1;
  } else if (scored) {
    pens.blueScore += 1;
  }
  pens.kicks.push({ team: pens.turn, scored });
  if (scored) state.audio.cheer();
  else state.audio.groan();
}

/** Advance the shootout after a kick's result has shown. */
export function stepPens(state, dt) {
  const pens = state.pens;
  if (!pens) return;
  state.phaseT += dt;
  if (pens.taken) {
    pens.resultT += dt;
    if (pens.resultT < 1.4) return;
    pens.taken = false;
    pens.result = null;
    if (pens.turn === 'amber') pens.turn = 'blue';
    else {
      pens.turn = 'amber';
      pens.round += 1;
    }
    // After five rounds each, the shootout ends when the scores differ.
    if (pens.round > 5 && pens.amberScore !== pens.blueScore) {
      state.pensWinner = pens.amberScore > pens.blueScore ? 'amber' : 'blue';
      state.screen = SCREEN_FULLTIME;
      state.phase = 'fulltime';
      state.phaseT = 0;
      computeMotm(state);
      addTicker(state, `Penalties ${pens.amberScore} - ${pens.blueScore} — ${state.pensWinner === 'amber' ? state.home.name : state.away.name} take the cup`);
    }
  }
}

/**
 * One fixed step of the match. `input` is the keyboard state (or null when
 * the screen is not play); `autoplay` drives the controlled player.
 */
export function stepMatch(state, input, dt, autoplay) {
  if (state.screen === SCREEN_PENS) {
    stepPens(state, dt);
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;

  state.elapsed += dt;
  state.phaseT += dt;
  if (state.goalFlash > 0) state.goalFlash = Math.max(0, state.goalFlash - dt);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
  if (state.crowdStanding > 0) state.crowdStanding = Math.max(0, state.crowdStanding - dt * 0.25);
  if (state.netRipple.t > 0) state.netRipple.t = Math.max(0, state.netRipple.t - dt);
  stepFlow(state.flow, dt);

  // The clock runs only in open play and kick-off freezes.
  if (state.phase === 'open' || state.phase === 'kickoff') {
    const whistle = stepClock(state.clock, dt);
    if (whistle === 'half' || whistle === 'full') {
      endHalf(state);
      return;
    }
  }

  if (state.phase === 'goal') {
    if (state.phaseT >= GOAL_CELEBRATION) restartAfterGoal(state);
    return;
  }
  if (state.phase === 'kickoff') {
    if (state.phaseT >= KICKOFF_FREEZE) state.phase = 'open';
  }

  const ball = state.ball;
  const me = state.controlledPlayer;

  // Possession: whoever holds the ball owns the clock.
  if (ball.carrier) state.stats.possession[teamKey(ball.carrier.team)] += dt;

  // The controlled player: keyboard, or the autopilot.
  if (autoplay) {
    const action = autopilotAction(state, dt);
    driveControlled(state, action, dt);
    if (action.pass > 0) doPass(state, me, action.pass, action.aim);
    else if (action.shoot > 0) doShoot(state, me, action.shoot, 0);
    if (action.tackle) doTackle(state, me);
  } else if (input) {
    input.tickCharges(dt);
    const move = input.moveVector();
    const moving = move.x !== 0 || move.y !== 0;
    const speed = controlledSpeed(me, moving, dt);
    if (moving) {
      const target = { x: me.x + move.x * 60, y: me.y + move.y * 60 };
      moveToward(me, target, speed, dt);
      me.stamina = Math.min(PLAYER.staminaMax, me.stamina + staminaRegen(state.flow, PLAYER.staminaWalkRegen) * dt);
    } else {
      me.vx *= 0.8;
      me.vy *= 0.8;
      me.stamina = Math.min(PLAYER.staminaMax, me.stamina + staminaRegen(state.flow, PLAYER.staminaIdleRegen) * dt);
    }
    if (input.wasPressed('switch')) switchControlled(state);
    if (input.wasPressed('tackle')) doTackle(state, me);
    if (ball.carrier === me) {
      if (!input.isHeld('pass') && input.passCharge > 0) {
        doPass(state, me, input.passPower(), move.x !== 0 || move.y !== 0 ? move : null);
        input.passCharge = 0;
      }
      if (!input.isHeld('shoot') && input.shootCharge > 0) {
        doShoot(state, me, input.shootPower(), move.x);
        input.shootCharge = 0;
      }
    } else {
      input.passCharge = 0;
      input.shootCharge = 0;
    }
  }

  // Everyone else plays their part. Remember who shot, because a save
  // clears the shot before the match sees it.
  const shooterBefore = ball.shotFrom;
  const save = stepTeamAI(state, dt);

  // The ball: physics, pickups, interceptions, and the line calls.
  const event = stepBall(state, dt);
  if (event === 'goal-amber') {
    state.stats.shotsOnTarget.amber += 1;
    onGoal(state, 'amber');
    return;
  }
  if (event === 'goal-blue') {
    state.stats.shotsOnTarget.blue += 1;
    onGoal(state, 'blue');
    return;
  }
  if (event === 'post') {
    if (ball.shotFrom) state.stats.shotsOnTarget[teamKey(ball.shotFrom.team)] += 1;
    state.audio.groan();
    addTicker(state, 'Off the woodwork!');
  }
  if (event === 'out-touch' || event === 'out-goal') {
    deadBallRestart(state, event);
    return;
  }
  if (save === 'save') {
    if (shooterBefore) state.stats.shotsOnTarget[teamKey(shooterBefore.team)] += 1;
    addTicker(state, 'What a save by the keeper!');
    state.audio.groan();
  }

  // Free ball: the first player close enough, low enough, traps it.
  if (!ball.carrier) {
    for (const player of state.players) {
      if (canTrap(state, player)) {
        const wasPass = ball.passFrom && ball.passFrom.team === player.team;
        receiveBall(state, player);
        if (player.team === 'amber' && player !== state.controlledPlayer && player.role !== 'GK' && Math.hypot(player.x - ball.x, player.y - ball.y) < 60) {
          state.controlledPlayer = player;
        }
        if (!wasPass && ball.lastTouch && ball.lastTouch !== player.team) noteTurnover(state.flow);
        ball.lastTouch = player.team;
        break;
      }
    }
  }
  // A defender lunging into a loose ball steals it outright.
  if (!ball.carrier && ball.intended) {
    for (const player of state.players) {
      if (player.team === ball.intended.team) continue;
      if (Math.hypot(player.x - ball.x, player.y - ball.y) < PLAYER.controlRadius) {
        interceptBall(state, player);
        noteTurnover(state.flow);
        addTicker(state, 'Intercepted — the press wins it back');
        break;
      }
    }
  }
}

/** Drive the controlled player from an autopilot action. */
function driveControlled(state, action, dt) {
  const me = state.controlledPlayer;
  if (action.mx !== 0 || action.my !== 0) {
    const len = Math.hypot(action.mx, action.my) || 1;
    const target = { x: me.x + (action.mx / len) * 60, y: me.y + (action.my / len) * 60 };
    moveToward(me, target, PLAYER.walkSpeed, dt);
  } else {
    me.vx *= 0.8;
    me.vy *= 0.8;
  }
  me.stamina = Math.min(PLAYER.staminaMax, me.stamina + staminaRegen(state.flow, PLAYER.staminaIdleRegen) * dt);
}

function doPass(state, passer, power, aim) {
  if (state.ball.carrier !== passer) return;
  const target = playPass(state, passer, power, aim);
  if (target) {
    passer.passesMade += 1;
    state.ball.passFrom = passer;
  }
}

function doShoot(state, shooter, power, curve) {
  if (state.ball.carrier !== shooter) return;
  playShot(state, shooter, power, curve);
}

function doTackle(state, player) {
  const ball = state.ball;
  if (ball.carrier && ball.carrier.team !== player.team) {
    const d = Math.hypot(ball.carrier.x - player.x, ball.carrier.y - player.y);
    // A keeper who has just caught the ball cannot be robbed in the beat
    // before they distribute it; nor can a carrier fresh from a steal;
    // nor can the kicking team in the kick-off window.
    if (ball.carrier.role === 'GK' && ball.carrier.protected > 0) return;
    if (ball.carrier.stealImmuneUntil > state.elapsed) return;
    if (state.elapsed < (state.kickoffProtectedUntil ?? 0)) return;
    if (d < PLAYER.tackleRange + 14) {
      ball.carrier = player;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      noteTurnover(state.flow);
      player.stealImmuneUntil = state.elapsed + 1.5;
      addTicker(state, 'Tackle! ' + state.home.name + ' win it back');
    }
  } else if (!ball.carrier) {
    // Lunge at the loose ball: a burst of speed toward it.
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const dist = Math.hypot(dx, dy) || 1;
    player.vx = (dx / dist) * 320;
    player.vy = (dy / dist) * 320;
    player.stamina = Math.max(0, player.stamina - 6);
  }
}
