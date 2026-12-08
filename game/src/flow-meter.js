// FLOW: the "pass into space" chain. Three successful passes in a row
// light it — stamina floods back, shots tighten up, and the pass lanes
// glow amber on the pitch. A turnover or an interception kills the chain.
import { FLOW } from './config.js';

export function createFlow() {
  return { chain: 0, active: false, timer: 0, best: 0, justLit: 0 };
}

/** A pass reached its receiver: grow the chain, light FLOW at three. */
export function noteGoodPass(flow) {
  // A chain longer than twelve is not a bigger chain, just a longer
  // one: cap the counter so the badge and the stats stay meaningful.
  flow.chain = Math.min(12, flow.chain + 1);
  if (flow.chain > flow.best) flow.best = flow.chain;
  if (flow.chain >= FLOW.chainToLight && !flow.active) {
    flow.active = true;
    flow.timer = FLOW.durationSeconds;
    flow.justLit = 1.2;
  } else if (flow.active) {
    flow.timer = Math.min(FLOW.durationSeconds, flow.timer + 2);
  }
}

/** The ball changed teams without a pass: the chain is gone. */
export function noteTurnover(flow) {
  flow.chain = 0;
  flow.active = false;
  flow.timer = 0;
}

/** Tick the FLOW timer down; FLOW dies when the clock runs out. */
export function stepFlow(flow, dt) {
  if (flow.justLit > 0) flow.justLit = Math.max(0, flow.justLit - dt);
  if (!flow.active) return;
  flow.timer -= dt;
  if (flow.timer <= 0) {
    flow.active = false;
    flow.timer = 0;
    flow.chain = 0;
  }
}

/** Shot error shrinks while FLOW burns. */
export function shotErrorScale(flow) {
  return flow.active ? FLOW.shotErrorScale : 1;
}

/** Stamina recovered per second: FLOW floods it back. */
export function staminaRegen(flow, base) {
  return flow.active ? FLOW.staminaRegen : base;
}

/** The badge text the HUD shows: "FLOW x3" once the chain lights. */
export function flowBadge(flow) {
  if (flow.active) return `FLOW x${Math.max(FLOW.chainToLight, flow.chain)}`;
  if (flow.chain > 0) return `CHAIN x${flow.chain}`;
  return '';
}
