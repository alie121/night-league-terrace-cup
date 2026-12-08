// The match clock: two halves, half-time, full-time, and the text the
// scoreboard shows. The clock only moves while the ball is in play, so a
// goal celebration or a throw-in does not eat match time.
import { HALF_SECONDS } from './config.js';

export function createClock() {
  return { half: 1, seconds: 0, running: false };
}

/** Advance the clock by dt while play is live. Returns 'half' or 'full' at the whistle. */
export function stepClock(clock, dt) {
  if (!clock.running) return '';
  clock.seconds += dt;
  if (clock.seconds >= HALF_SECONDS) {
    clock.seconds = HALF_SECONDS;
    clock.running = false;
    return clock.half === 1 ? 'half' : 'full';
  }
  return '';
}

/** Start a half from kick-off. */
export function startHalf(clock, half) {
  clock.half = half;
  clock.seconds = 0;
  clock.running = true;
}

/** "2ND HALF 04:12": the half name and the clock, as the scoreboard shows them. */
export function clockText(clock) {
  const total = Math.floor(clock.seconds);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const halfName = clock.half === 1 ? '1ST HALF' : '2ND HALF';
  return `${halfName} ${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** "04:12" on its own, for the full-time panel. */
export function clockShort(clock) {
  const total = Math.floor(clock.seconds);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** The clock is done: the half has reached its full length. */
export function halfOver(clock) {
  return clock.seconds >= HALF_SECONDS;
}
