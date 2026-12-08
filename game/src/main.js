// NIGHT LEAGUE: Terrace Cup — boot and the one loop. Input is read every
// frame, the match advances in fixed 1/60 s steps (several in a slow
// frame, none in a fast one), and the renderer paints what is there.
//
// ?shot=1..4 stages a screenshot scene instead of running the loop, paints
// it twice and sets window.__shotReady for the screenshot. ?seed=N fixes
// the match generator. ?speed=N runs the clock N times faster, for a full
// play-test in a minute. ?autoplay=1 lets the autopilot drive the Kites.
import { CANVAS, STEP } from './config.js';
import { createCrowdAudio } from './crowd-audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE } from './input.js';
import {
  SCREEN_FULLTIME, SCREEN_HALFTIME, SCREEN_PAUSED, SCREEN_PENS, SCREEN_PLAY,
  SCREEN_TITLE, createMatch, startFinal, startMatch, startPens, startSecondHalf,
  stepMatch, takePenalty,
} from './match.js';
import { passOptions } from './pass-network.js';
import { drawBall, drawGoals, drawPassLanes, drawPitch, drawPlayers, drawTerrace } from './pitch-render.js';
import {
  drawGoalFlash, drawPassMeter, drawScoreboard, drawStamina, drawTicker,
} from './scoreboard-hud.js';
import {
  drawFulltime, drawHalftime, drawPaused, drawPens, drawTitle, hitButton,
} from './pause-menu.js';
import { stageShot } from './shot-staging.js';

const MAX_FRAME = 0.25;
const DEFAULT_SEED = 20261208;

const params = new URLSearchParams(window.location.search);
const shotParam = Number.parseInt(params.get('shot') ?? '', 10);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const speedParam = Number.parseFloat(params.get('speed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;
const speed = Number.isFinite(speedParam) && speedParam > 0 ? Math.min(30, speedParam) : 1;
const autoplay = params.get('autoplay') === '1';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const audio = createCrowdAudio();

/** The whole frame: terrace, pitch, goals, lanes, players, ball, HUD, screens. */
function render(state, input) {
  ctx.save();
  if (state.shake > 0) {
    // The shake draws from its own generator: painting never spends the
    // match generator, so the match stays deterministic.
    ctx.translate((state.shakeRandom() - 0.5) * state.shake * 14, (state.shakeRandom() - 0.5) * state.shake * 14);
  }
  drawTerrace(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx, state);
  // Pass lanes: staged in a screenshot, live while charging or in FLOW.
  let lanes = state.stagedPassOptions ?? [];
  if (state.screen === SCREEN_PLAY && state.ball.carrier === state.controlledPlayer) {
    if ((input && input.passPower() > 0) || state.flow.active) {
      const move = input ? input.moveVector() : { x: 0, y: 0 };
      const aim = move.x !== 0 || move.y !== 0 ? move : { x: 1, y: 0 };
      lanes = passOptions(state, state.controlledPlayer, aim);
    }
  }
  drawPassLanes(ctx, state, lanes);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  ctx.restore();

  drawScoreboard(ctx, state);
  if (state.screen === SCREEN_PLAY) {
    drawStamina(ctx, state);
    if (input) {
      drawPassMeter(ctx, state, input.passPower(), 'PASS POWER');
      if (input.shootPower() > 0) drawPassMeter(ctx, state, input.shootPower(), 'SHOT POWER');
    } else if (state.stagedPassPower) {
      // A staged screenshot charges the meter itself, with no keyboard.
      drawPassMeter(ctx, state, state.stagedPassPower, 'PASS POWER');
    }
  }
  drawGoalFlash(ctx, state);
  drawTicker(ctx, state);
  return lanes;
}

/** Buttons drawn by the current screen, for click hit-testing. */
function renderScreen(state) {
  if (state.screen === SCREEN_TITLE) {
    drawTitle(ctx, state);
    return [
      { id: 'cup', x: 470, y: 441, w: 340, h: 58 },
      { id: 'quick', x: 470, y: 513, w: 340, h: 58 },
    ];
  }
  if (state.screen === SCREEN_HALFTIME) {
    drawHalftime(ctx, state);
    return [];
  }
  if (state.screen === SCREEN_FULLTIME) {
    drawFulltime(ctx, state);
    return [{ id: 'next', x: 390, y: 529, w: 500, h: 54 }];
  }
  if (state.screen === SCREEN_PAUSED) {
    drawPaused(ctx, state);
    return [];
  }
  if (state.screen === SCREEN_PENS) {
    drawPens(ctx, state);
    return [];
  }
  return [];
}

/** A screenshot scene: stage it, paint it twice, say it is ready. */
function runShot(number) {
  const state = stageShot(number);
  let painted = 0;
  function paint() {
    render(state, null);
    renderScreen(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** The live game: title, play, half-time, full-time, penalties, pause. */
function runGame() {
  const input = createInput(canvas);
  let state = createMatch(seed, { mode: 'cup', round: 'semi', audio });
  let buttons = [];
  let accumulator = 0;
  let last = performance.now();
  let penAim = 0;

  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    accumulator += elapsed * speed;

    // Pause and menus are handled before the match steps.
    if (input.wasPressed(ACTION_PAUSE)) {
      if (state.screen === SCREEN_PLAY) {
        state.pausedFrom = SCREEN_PLAY;
        state.screen = SCREEN_PAUSED;
      } else if (state.screen === SCREEN_PAUSED) {
        state.screen = state.pausedFrom;
      }
    }
    if (input.wasPressed('quit') && state.screen === SCREEN_PAUSED) {
      state = createMatch(seed, { mode: 'cup', round: 'semi', audio });
    }

    if (state.screen === SCREEN_TITLE) {
      if (input.wasPressed(ACTION_CONFIRM)) startMatch(state);
      if (input.mouse.clicked) {
        const hit = hitButton(buttons, input.mouse.x, input.mouse.y);
        if (hit === 'cup') startMatch(state);
        if (hit === 'quick') {
          state = createMatch(seed + 7, { mode: 'quick', round: 'semi', awayKey: 'kingsport', audio });
          startMatch(state);
        }
      }
    } else if (state.screen === SCREEN_HALFTIME) {
      if (input.wasPressed(ACTION_CONFIRM) || input.mouse.clicked) startSecondHalf(state);
    } else if (state.screen === SCREEN_FULLTIME) {
      if (input.wasPressed(ACTION_CONFIRM) || input.mouse.clicked) {
        const hit = input.mouse.clicked ? hitButton(buttons, input.mouse.x, input.mouse.y) : 'next';
        if (hit === 'next' || input.wasPressed(ACTION_CONFIRM)) {
          if (state.score.amber === state.score.blue) {
            startPens(state);
          } else if (state.round === 'semi' && state.score.amber > state.score.blue) {
            state = startFinal(state);
            startMatch(state);
          } else {
            state = createMatch(seed, { mode: 'cup', round: 'semi', audio });
          }
        }
      }
    } else if (state.screen === SCREEN_PENS) {
      if (input.wasPressed('left')) penAim = -1;
      if (input.wasPressed('right')) penAim = 1;
      if (input.wasPressed('shoot') || input.wasPressed(ACTION_CONFIRM)) takePenalty(state, penAim);
      if (state.pens) state.pens.aim = penAim;
    } else if (state.screen === SCREEN_PLAY || state.screen === SCREEN_PAUSED) {
      if (state.screen === SCREEN_PLAY) {
        // One bad step must never freeze the game: report it, skip it.
        try {
          while (accumulator >= STEP) {
            stepMatch(state, input, STEP, autoplay);
            accumulator -= STEP;
          }
        } catch (err) {
          console.error('night-league step failed:', err);
          accumulator = 0;
        }
      } else {
        accumulator = 0;
      }
    } else {
      accumulator = 0;
    }

    render(state, input);
    buttons = renderScreen(state);
    if (state.screen === SCREEN_PENS && state.pens) state.pens.aim = penAim;
    input.endFrame();
    // Debug handle for play-tests: the score, clock and screen, live.
    window.__nightLeague = {
      screen: state.screen,
      phase: state.phase,
      score: { ...state.score },
      half: state.clock.half,
      clock: state.clock.seconds,
      flow: { chain: state.flow.chain, active: state.flow.active, best: state.flow.best },
      stats: JSON.parse(JSON.stringify(state.stats)),
    };
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (Number.isInteger(shotParam) && shotParam >= 1 && shotParam <= 4) runShot(shotParam);
else runGame();
