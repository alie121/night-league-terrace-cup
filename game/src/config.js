// NIGHT LEAGUE: Terrace Cup — every tuning number and colour in one place.
// The game draws on a fixed 1280x720 logical canvas; the renderer scales it
// to the window, so no rule below depends on the screen size. Pitch
// coordinates are the simulation's own space: 1050 wide, 550 tall, goals at
// x = 0 (Amber's) and x = 1050 (the visitors'). The renderer projects them
// onto a slightly tilted broadcast trapezoid, so the numbers here never
// change when the picture does.
export const CANVAS = { width: 1280, height: 720 };

/** Pitch rectangle in simulation coordinates. */
export const PITCH = { width: 1050, height: 550 };

/** Where the pitch sits on the 1280x720 canvas, and how far its top edge pulls in. */
export const PITCH_VIEW = { top: 100, bottom: 650, topInset: 60, bottomInset: 0 };

/** Goal mouth, in pitch coordinates: centred on y = 275. */
export const GOAL = { mouthTop: 205, mouthBottom: 345, crossbarZ: 42, netDepth: 30 };

/** One half, in game seconds. Two halves make a match. */
export const HALF_SECONDS = 300;

export const STEP = 1 / 60;

/** The four cup teams: shirt, shorts, socks and the name the scoreboard shows. */
export const TEAMS = {
  amber: {
    key: 'amber', name: 'AMBER KITES', short: 'KITES',
    shirt: '#f2a007', shirtDark: '#7a4d00', shorts: '#20242e', socks: '#f2a007',
    number: '#20242e', ring: '#ffd34d',
  },
  harbour: {
    key: 'harbour', name: 'HARBOUR BLUES', short: 'BLUES',
    shirt: '#f4f6f8', shirtDark: '#1d3a6e', shorts: '#1d3a6e', socks: '#1d3a6e',
    number: '#1d3a6e', ring: '#7ea4e8',
  },
  kingsport: {
    key: 'kingsport', name: 'KINGSPORT ROVERS', short: 'ROVERS',
    shirt: '#c2272f', shirtDark: '#5f0f14', shorts: '#f4f6f8', socks: '#c2272f',
    number: '#ffffff', ring: '#ff7a7a',
  },
  dune: {
    key: 'dune', name: 'DUNE FALCONS', short: 'FALCONS',
    shirt: '#0f766e', shirtDark: '#083f3a', shorts: '#f4f6f8', socks: '#0f766e',
    number: '#ffffff', ring: '#5eead4',
  },
};

/** Cup order: semifinal 1 is the player's, semifinal 2 decides the final. */
export const CUP = {
  semi1: ['amber', 'harbour'],
  semi2: ['kingsport', 'dune'],
  finalOpponent: 'kingsport',
};

/** Player numbers and names (first names only, invented for this league). */
export const SQUAD_NAMES = ['Okafor', 'Marsh', 'Ibe', 'Kessler', 'Duarte', 'Nilsen', 'Varga'];

/** Formation homes for a team attacking +x: GK, two backs, two mids, two forwards. */
export const FORMATION = [
  { role: 'GK', x: 34, y: 275 },
  { role: 'DF', x: 225, y: 130 },
  { role: 'DF', x: 225, y: 420 },
  { role: 'MF', x: 440, y: 185 },
  { role: 'MF', x: 440, y: 365 },
  { role: 'FW', x: 690, y: 205 },
  { role: 'FW', x: 700, y: 345 },
];

export const PLAYER = {
  radius: 13,
  walkSpeed: 165,
  sprintSpeed: 235,
  accel: 900,
  staminaMax: 100,
  staminaSprintDrain: 9,
  staminaWalkRegen: 5,
  staminaIdleRegen: 8,
  tackleRange: 26,
  controlRadius: 20,
};

export const BALL = {
  radius: 9,
  friction: 132,
  grassFriction: 96,
  maxPassSpeed: 640,
  minPassSpeed: 210,
  maxShotSpeed: 920,
  gravity: 620,
  bounce: 0.42,
  maxZ: 150,
};

/** Pass charging: hold to grow power from a tap to a full cross-field ball. */
export const PASS = {
  chargeSeconds: 0.85,
  minDistance: 150,
  maxDistance: 560,
  firstTouchBoost: 1.15,
};

/** A chain of three good passes lights FLOW; it lasts this long. */
export const FLOW = {
  chainToLight: 3,
  durationSeconds: 12,
  staminaRegen: 26,
  shotErrorScale: 0.45,
};

export const AI = {
  pressRadius: 300,
  markDistance: 42,
  shootRange: 330,
  passCooldown: 0.9,
  keeperLineX: 46,
  keeperDiveSpeed: 480,
};

/** Colours of the night terrace: sky, grass stripes, crowd, floodlights. */
export const COLOURS = {
  skyTop: '#0b1026',
  skyBottom: '#1b2b52',
  terrace: '#141a2e',
  grassA: '#2e8b3a',
  grassB: '#2a7f35',
  grassEdge: '#e8f0e8',
  line: '#f2f7f2',
  hudPanel: '#10182e',
  hudPanelEdge: '#3b4a6b',
  gold: '#ffc53d',
  ticker: '#0d1322',
};
