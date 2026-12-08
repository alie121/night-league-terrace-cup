// The four screenshot scenes: ?shot=1..4 freezes the match at a staged
// moment instead of playing forward. Each scene builds its state directly
// — players placed, score and clock set, ball put where the moment needs
// it — so the same seed always paints the same frame, byte for byte. The
// scenes use the real renderer, so a screenshot is the game itself, not a
// mock-up.
import { createMatch, resetPositions, SCREEN_FULLTIME, SCREEN_PLAY } from './match.js';
import { passOptions } from './pass-network.js';

const SHOT_SEED = 20261208;

/** Place a player at a spot, facing a direction. */
function place(player, x, y, faceX = 1, faceY = 0) {
  player.x = x;
  player.y = y;
  player.vx = 0;
  player.vy = 0;
  player.face = { x: faceX, y: faceY };
  player.stamina = 100;
}

/** Both teams in their formation homes, ready for the scene. */
function formation(state) {
  resetPositions(state);
  for (const player of state.players) {
    player.x = player.home.x;
    player.y = player.home.y;
    player.face = { x: player.team === 'amber' ? 1 : -1, y: 0 };
  }
}

/** Scene 1, the cover: attacking kick-off, 2nd half, 1-0, ball on the spot. */
function stageCover(state) {
  formation(state);
  state.screen = SCREEN_PLAY;
  state.phase = 'open';
  state.clock.half = 2;
  state.clock.seconds = 252;
  state.clock.running = true;
  state.score.amber = 1;
  state.score.blue = 0;
  // The kick-off taker has the ball on the centre spot; both teams read
  // 7v7, both goals are in frame, and the scoreboard carries the match.
  const kicker = state.players.find((p) => p.team === 'amber' && p.role === 'FW');
  place(kicker, 525, 275, 1, 0);
  state.ball.carrier = kicker;
  state.ball.x = 540;
  state.ball.y = 275;
  state.ball.z = 0;
  state.controlledPlayer = kicker;
  state.ticker = [{ text: 'Second half — Kites lead 1-0, Harbour chasing the game', at: '2ND HALF 04:12' }];
  return state;
}

/** Scene 2, FLOW: three Kites in a triangle, lanes glowing, meter charged. */
function stageFlow(state) {
  formation(state);
  state.screen = SCREEN_PLAY;
  state.phase = 'open';
  state.clock.half = 1;
  state.clock.seconds = 151;
  state.clock.running = true;
  state.score.amber = 1;
  state.score.blue = 0;
  state.flow.chain = 3;
  state.flow.active = true;
  state.flow.timer = 8;
  state.flow.best = 3;
  // The carrier, two runners ahead, and two Blues pressing the ball.
  const carrier = state.players[3];
  const runner1 = state.players[5];
  const runner2 = state.players[4];
  const press1 = state.players[8];
  const press2 = state.players[10];
  place(carrier, 500, 300, 1, -0.3);
  place(runner1, 700, 190, 1, -0.2);
  place(runner2, 730, 395, 1, 0.3);
  place(press1, 448, 258, -1, 0.3);
  place(press2, 452, 348, -1, -0.3);
  place(state.players[0], 60, 300, 1, 0);
  place(state.players[7], 990, 275, -1, 0);
  state.ball.carrier = carrier;
  state.ball.x = 522;
  state.ball.y = 296;
  state.controlledPlayer = carrier;
  state.stagedPassOptions = passOptions(state, carrier, { x: 1, y: 0 });
  state.stagedPassPower = 0.72;
  state.ticker = [{ text: 'Three passes in a row — FLOW is on, stamina flooding back', at: '1ST HALF 02:31' }];
  return state;
}

/** Scene 3, the goal: a rising shot, the keeper diving, the net rippling. */
function stageGoal(state) {
  formation(state);
  state.screen = SCREEN_PLAY;
  state.phase = 'goal';
  state.phaseT = 0.4;
  state.clock.half = 2;
  state.clock.seconds = 287;
  state.clock.running = false;
  state.score.amber = 2;
  state.score.blue = 0;
  state.goalFlash = 2.2;
  state.shake = 0.3;
  state.crowdStanding = 1;
  state.netRipple = { side: 'right', t: 1.2 };
  // The shot is in the air, past the keeper, bending for the far corner.
  const shooter = state.players[5];
  place(shooter, 760, 210, 1, 0.2);
  shooter.goals = 2;
  state.ball.carrier = null;
  state.ball.x = 952;
  state.ball.y = 268;
  state.ball.z = 58;
  state.ball.vx = 620;
  state.ball.vy = -60;
  state.ball.vz = 130;
  state.ball.shotFrom = shooter;
  state.ball.trail = [
    { x: 920, y: 276, z: 44 }, { x: 890, y: 282, z: 30 }, { x: 858, y: 288, z: 18 },
    { x: 828, y: 292, z: 8 }, { x: 800, y: 294, z: 2 }, { x: 775, y: 292, z: 0 },
  ];
  // The keeper, beaten, at full stretch toward the far post.
  const keeper = state.players[7];
  place(keeper, 992, 318, 1, -0.4);
  keeper.diving = true;
  state.lastGoal = { team: 'amber', scorer: 'Nilsen (6)', at: '2ND HALF 04:47' };
  state.controlledPlayer = shooter;
  state.ticker = [{ text: 'GOAL — Nilsen rises it over the keeper, 2-0 to the Kites', at: '2ND HALF 04:47' }];
  return state;
}

/** Scene 4, full time: the stats panel over the finished match. */
function stageFulltime(state) {
  formation(state);
  state.screen = SCREEN_FULLTIME;
  state.phase = 'fulltime';
  state.clock.half = 2;
  state.clock.seconds = 300;
  state.clock.running = false;
  state.score.amber = 2;
  state.score.blue = 1;
  state.stats.possession = { amber: 348, blue: 252 };
  state.stats.shots = { amber: 9, blue: 5 };
  state.stats.shotsOnTarget = { amber: 6, blue: 3 };
  state.stats.passes = { amber: 41, blue: 28 };
  state.stats.passesOk = { amber: 34, blue: 19 };
  state.flow.best = 5;
  state.flow.chain = 0;
  const motm = state.players[5];
  motm.goals = 2;
  motm.passesMade = 14;
  state.motm = motm;
  state.ball.carrier = null;
  state.ball.x = 700;
  state.ball.y = 400;
  state.ball.z = 0;
  state.ticker = [{ text: 'Full time — Kites 2-1 Blues, through to the Terrace Cup Final', at: '2ND HALF 05:00' }];
  return state;
}

const STAGES = { 1: stageCover, 2: stageFlow, 3: stageGoal, 4: stageFulltime };

/**
 * Build the staged state for ?shot=1..4 (any other value stages the cover).
 * A no-op audio stub stands in for the crowd: screenshots are silent.
 */
export function stageShot(number) {
  const silent = {
    unlock() {}, kick() {}, shoot() {}, pass() {}, whistle() {},
    cheer() {}, groan() {}, setExcitement() {},
  };
  const state = createMatch(SHOT_SEED, { mode: 'cup', round: 'semi', audio: silent });
  const stage = STAGES[number] ?? STAGES[1];
  return stage(state);
}
