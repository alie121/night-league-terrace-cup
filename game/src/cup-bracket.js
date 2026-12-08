// The Terrace Cup: four teams, a semifinal and a final. The bracket is
// small on purpose — one screen of text, one semifinal, one final — so the
// match itself stays the game.
import { CUP, TEAMS } from './config.js';

/** The four teams in bracket order. */
export function cupTeams() {
  return [TEAMS.amber, TEAMS.harbour, TEAMS.kingsport, TEAMS.dune];
}

/** The semifinal the player opens with: Amber Kites vs Harbour Blues. */
export function semifinalPair() {
  return CUP.semi1.map((key) => TEAMS[key]);
}

/** Who the player meets in the final after winning the semifinal. */
export function finalOpponent() {
  return TEAMS[CUP.finalOpponent];
}

/** The other semifinal, decided before the player's final: Kingsport win it. */
export function otherSemifinalResult() {
  return { home: TEAMS.kingsport, away: TEAMS.dune, homeScore: 2, awayScore: 1 };
}

/** Lines for the bracket panel on the title and full-time screens. */
export function bracketLines(round) {
  const other = otherSemifinalResult();
  if (round === 'semi') {
    return [
      'TERRACE CUP — SEMIFINAL',
      `Amber Kites vs Harbour Blues`,
      `${other.home.name} ${other.homeScore} - ${other.awayScore} ${other.away.name}`,
      'Winners meet in the Final under the lights',
    ];
  }
  return [
    'TERRACE CUP — FINAL',
    `Amber Kites vs ${finalOpponent().name}`,
    'One match. One cup. Five minutes a half.',
    'Level at full time goes to penalties',
  ];
}

/** The label on the full-time button that carries the cup forward. */
export function nextMatchLabel(round) {
  return round === 'semi' ? `Next: Final vs. ${finalOpponent().name}` : 'Lift the Terrace Cup';
}
