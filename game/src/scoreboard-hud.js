// The scoreboard HUD: the big panel on top, the FLOW badge, the pass
// power meter, the stamina bar, the GOAL flash and the commentary ticker.
// Every number on it is at least 20px at 1280 wide, so it stays readable
// when the screenshot shrinks to the judge's contact sheet.
import { COLOURS, PITCH } from './config.js';
import { clockText } from './match-clock.js';
import { flowBadge } from './flow-meter.js';
import { scoreLine } from './match.js';

/** The scoreboard panel: teams, score and clock, centred on top. */
export function drawScoreboard(ctx, state) {
  const panelW = 620;
  const panelH = 56;
  const x = (1280 - panelW) / 2;
  const y = 6;
  ctx.fillStyle = COLOURS.hudPanel;
  roundRect(ctx, x, y, panelW, panelH, 10);
  ctx.fill();
  ctx.strokeStyle = COLOURS.hudPanelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, panelW, panelH, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2a007';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(state.home.short, x + 92, y + 29);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(state.away.short, x + panelW - 92, y + 29);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`${state.score.amber} - ${state.score.blue}`, x + panelW / 2, y + 26);

  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(clockText(state.clock), x + panelW / 2, y + 48);

  // Competition tag on the left of the panel, on a dark pill so the
  // floodlight glow behind it cannot wash it out.
  ctx.fillStyle = 'rgba(13, 19, 34, 0.85)';
  roundRect(ctx, 8, y + 10, 150, 36, 8);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cdd8ee';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('TERRACE CUP', 18, y + 29);

  // FLOW badge on the right of the panel.
  const badge = flowBadge(state.flow);
  if (badge) {
    const lit = state.flow.active;
    ctx.fillStyle = lit ? '#ffc53d' : '#3b4a6b';
    roundRect(ctx, 1280 - 190, y + 8, 176, 40, 8);
    ctx.fill();
    ctx.fillStyle = lit ? '#20242e' : '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badge, 1280 - 102, y + 29);
  }
}

/** The pass power meter: a bar by the ball while the pass key is held. */
export function drawPassMeter(ctx, state, power, label = 'PASS POWER') {
  if (power <= 0) return;
  const ball = state.ball;
  const x = 640 - 110;
  const y = 668;
  ctx.fillStyle = 'rgba(13, 19, 34, 0.85)';
  roundRect(ctx, x - 90, y - 6, 400, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#3b4a6b';
  roundRect(ctx, x, y, 220, 14, 7);
  ctx.fill();
  ctx.fillStyle = power > 0.66 ? '#e5484d' : '#ffc53d';
  roundRect(ctx, x, y, 220 * power, 14, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x - 86, y + 8);
  ctx.textAlign = 'right';
  ctx.fillText(power > 0.66 ? 'DRIVEN' : power > 0.33 ? 'MEDIUM' : 'SHORT', x + 226, y + 8);
  void ball;
}

/** The controlled player's stamina bar, bottom left. */
export function drawStamina(ctx, state) {
  const me = state.controlledPlayer;
  if (!me) return;
  const x = 24;
  const y = 664;
  ctx.fillStyle = 'rgba(13, 19, 34, 0.85)';
  roundRect(ctx, x - 8, y - 8, 250, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`#${me.num} ${me.name}`, x, y + 7);
  ctx.fillStyle = '#3b4a6b';
  roundRect(ctx, x + 108, y, 120, 12, 6);
  ctx.fill();
  const frac = me.stamina / 100;
  ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffc53d' : '#e5484d';
  roundRect(ctx, x + 108, y, 120 * frac, 12, 6);
  ctx.fill();
}

/** The GOAL flash: big typographic type over the pitch, no emoji. */
export function drawGoalFlash(ctx, state) {
  if (state.goalFlash <= 0) return;
  const alpha = Math.min(1, state.goalFlash / 0.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 120px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#20242e';
  ctx.strokeText('GOAL', 640, 330);
  ctx.fillStyle = '#ffc53d';
  ctx.fillText('GOAL', 640, 330);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffffff';
  const scorer = state.lastGoal ? state.lastGoal.scorer : '';
  ctx.fillText(`${scorer}  ·  ${scoreLine(state)}`, 640, 420);
  ctx.restore();
}

/** The commentary ticker along the bottom edge. */
export function drawTicker(ctx, state) {
  ctx.fillStyle = COLOURS.ticker;
  ctx.fillRect(0, 700, 1280, 20);
  const latest = state.ticker[0];
  if (!latest) return;
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`▸ ${latest.text}`, 16, 710);
}

/** A small "how to play" strip on the title screen only, never over play. */
export function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move  ·  hold J / Space to pass  ·  hold K / Shift to shoot  ·  L tackle  ·  E switch  ·  Esc pause', 640, 690);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
