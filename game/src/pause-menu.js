// The screens around the match: the title menu, half-time, the full-time
// stats panel, the pause overlay, and the penalty shootout. The full-time
// panel is the proof the match can end: score, possession, shots, passes,
// best FLOW chain, Player of the Match, and the next cup tie.
import { COLOURS } from './config.js';
import { clockText } from './match-clock.js';
import { bracketLines, nextMatchLabel } from './cup-bracket.js';
import { roundRect } from './scoreboard-hud.js';
import { scoreLine } from './match.js';

/** A dim veil over the pitch so a panel reads at a glance. */
function veil(ctx, alpha) {
  ctx.fillStyle = `rgba(8, 12, 26, ${alpha})`;
  ctx.fillRect(0, 0, 1280, 720);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(16, 24, 46, 0.96)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = '#3b4a6b';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function title(ctx, text, y, size, colour) {
  ctx.fillStyle = colour;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 640, y);
}

/** The title screen: the league name, the cup, and two buttons. */
export function drawTitle(ctx, state) {
  veil(ctx, 0.45);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffc53d';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('NIGHT LEAGUE', 640, 150);
  title(ctx, 'TERRACE CUP', 205, 72, '#ffffff');
  ctx.fillStyle = '#9fb0d0';
  ctx.font = '22px sans-serif';
  ctx.fillText('7v7 broadcast football  ·  pass into space  ·  FLOW chains  ·  stamina', 640, 252);
  const lines = bracketLines('semi');
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#e8ecf4';
  lines.forEach((line, i) => ctx.fillText(line, 640, 300 + i * 30));

  drawButton(ctx, 'cup', 640, 470, 340, 58, 'CUP — SEMIFINAL');
  drawButton(ctx, 'quick', 640, 542, 340, 58, 'QUICK MATCH');
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '18px sans-serif';
  ctx.fillText('Click a button, or press Enter for the Cup', 640, 620);
}

/** A menu button: label centred, amber when it is the default. */
export function drawButton(ctx, id, cx, cy, w, h, label, primary = true) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.fillStyle = primary ? '#ffc53d' : '#2a3550';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = primary ? '#7a4d00' : '#3b4a6b';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.fillStyle = primary ? '#20242e' : '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx, cy + 1);
  return { id, x, y, w, h };
}

/** Hit-test a click against the buttons drawn this frame. */
export function hitButton(buttons, mx, my) {
  for (const button of buttons) {
    if (mx >= button.x && mx <= button.x + button.w && my >= button.y && my <= button.y + button.h) return button.id;
  }
  return null;
}

/** Half-time: the score, and the talk is "keep the chain going". */
export function drawHalftime(ctx, state) {
  veil(ctx, 0.5);
  panel(ctx, 340, 190, 600, 260);
  title(ctx, 'HALF-TIME', 240, 44, '#ffc53d');
  title(ctx, scoreLine(state), 300, 34, '#ffffff');
  ctx.fillStyle = '#e8ecf4';
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Possession ${possessionPercent(state, 'amber')}% - ${possessionPercent(state, 'blue')}%`, 640, 350);
  ctx.fillText(`Passes ${state.stats.passes.amber} (${passAccuracy(state, 'amber')}%)  ·  Shots ${state.stats.shots.amber}`, 640, 382);
  ctx.fillStyle = '#9fb0d0';
  ctx.font = '19px sans-serif';
  ctx.fillText('Press Enter or click to start the second half', 640, 424);
}

/** Full time: the stats panel and the road to the final. */
export function drawFulltime(ctx, state) {
  veil(ctx, 0.55);
  panel(ctx, 290, 110, 700, 500);
  title(ctx, 'FULL TIME', 152, 46, '#ffc53d');
  title(ctx, scoreLine(state), 205, 36, '#ffffff');
  ctx.fillStyle = '#9fb0d0';
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.pensWinner
    ? `Won on penalties ${state.pens.amberScore} - ${state.pens.blueScore}`
    : clockText(state.clock) + '  ·  ' + (state.round === 'semi' ? 'Terrace Cup Semifinal' : 'Terrace Cup Final'), 640, 244);

  const rows = [
    ['Possession', `${possessionPercent(state, 'amber')}%`, `${possessionPercent(state, 'blue')}%`],
    ['Shots', String(state.stats.shots.amber), String(state.stats.shots.blue)],
    ['Shots on target', String(state.stats.shotsOnTarget.amber), String(state.stats.shotsOnTarget.blue)],
    ['Passes', `${state.stats.passes.amber} (${passAccuracy(state, 'amber')}%)`, `${state.stats.passes.blue} (${passAccuracy(state, 'blue')}%)`],
    ['Best FLOW chain', `x${state.flow.best}`, '—'],
  ];
  ctx.font = '22px sans-serif';
  rows.forEach((row, i) => {
    const y = 292 + i * 36;
    ctx.fillStyle = '#9fb0d0';
    ctx.textAlign = 'center';
    ctx.fillText(row[0], 640, y);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(row[1], 505, y);
    ctx.textAlign = 'left';
    ctx.fillText(row[2], 775, y);
  });

  const motm = state.motm;
  if (motm) {
    ctx.fillStyle = '#ffc53d';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Player of the Match: #${motm.num} ${motm.name} — ${motm.goals} goal${motm.goals === 1 ? '' : 's'}, ${motm.passesMade} passes`, 640, 492);
  }
  drawButton(ctx, 'next', 640, 556, 500, 54, nextMatchLabel(state.round));
}

/** Pause: a short overlay, resume with Esc or Enter. */
export function drawPaused(ctx, state) {
  veil(ctx, 0.5);
  panel(ctx, 390, 240, 500, 200);
  title(ctx, 'PAUSED', 300, 44, '#ffffff');
  ctx.fillStyle = '#e8ecf4';
  ctx.font = '20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(scoreLine(state) + '  ·  ' + clockText(state.clock), 640, 352);
  ctx.fillStyle = '#9fb0d0';
  ctx.font = '19px sans-serif';
  ctx.fillText('Esc or Enter to resume  ·  Q quits to the title', 640, 388);
}

/** The penalty shootout: the goal, the keeper, and the aim. */
export function drawPens(ctx, state) {
  const pens = state.pens;
  veil(ctx, 0.35);
  // A bigger goal for the shootout, seen from behind the spot.
  ctx.fillStyle = '#2e8b3a';
  ctx.fillRect(340, 180, 600, 300);
  ctx.strokeStyle = '#f2f7f2';
  ctx.lineWidth = 4;
  ctx.strokeRect(340, 180, 600, 300);
  ctx.fillStyle = 'rgba(240,244,240,0.18)';
  ctx.fillRect(430, 210, 420, 150);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(430, 210, 420, 150);
  // The keeper, diving left, centre or right.
  const keeperX = 640 + (pens.taken ? pens.keeperDive * 150 : Math.sin(state.phaseT * 2) * 30);
  ctx.fillStyle = '#c2272f';
  ctx.beginPath();
  ctx.arc(keeperX, 300, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(keeperX, 268, 12, 0, Math.PI * 2);
  ctx.fill();
  // The ball on the spot, or flying at the aim.
  const ballX = pens.taken ? 640 + pens.aim * 170 : 640;
  const ballY = pens.taken ? 250 : 520;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ballX, ballY, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2;
  ctx.stroke();

  title(ctx, 'PENALTIES', 90, 48, '#ffc53d');
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.home.short} ${pens.amberScore} - ${pens.blueScore} ${state.away.short}`, 640, 140);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#e8ecf4';
  const turn = pens.turn === 'amber' ? state.home.name : state.away.name;
  if (pens.taken && pens.result) {
    ctx.fillStyle = pens.result === 'scored' ? '#7ed957' : '#e5484d';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(pens.result === 'scored' ? 'SCORED' : 'SAVED', 640, 580);
  } else {
    ctx.fillText(`${turn} to shoot — A / D to aim, K to strike`, 640, 580);
  }
  // The aim markers.
  for (const aim of [-1, 0, 1]) {
    const x = 640 + aim * 170;
    ctx.fillStyle = aim === pens.aim ? '#ffc53d' : 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.arc(x, 620, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function possessionPercent(state, team) {
  const total = state.stats.possession.amber + state.stats.possession.blue;
  if (total < 1) return 50;
  return Math.round((state.stats.possession[team] / total) * 100);
}

export function passAccuracy(state, team) {
  const made = state.stats.passes[team];
  if (made === 0) return 100;
  return Math.round((state.stats.passesOk[team] / made) * 100);
}
