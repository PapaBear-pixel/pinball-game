// Lagos Neon Nights — every tuning number, table coordinate and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size. The table itself lives on the left (x 40..720) and the
// scoreboard panel on the right (x 736..1256).

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;
/** Physics substeps inside one fixed step, for a ball that never tunnels through a wall. */
export const SUBSTEPS = 2;

export const BALL = {
  radius: 11,
  gravity: 1400,
  /** Bounce off plain walls and guides. */
  wallRestitution: 0.32,
  /** The fastest the ball is ever allowed to move, in px/s. */
  maxSpeed: 2600,
};

export const TABLE = {
  left: 56,
  right: 704,
  /** Centre and radius of the big arc that caps the table. */
  arcCentreX: 380,
  arcCentreY: 320,
  arcRadius: 324,
  /** The plunger lane's divider wall, and the floor the ball rests on before launch. The
   * divider stops well below the top arc, so a launched ball clears it and drops into the table
   * instead of bouncing between the divider and the arc. */
  laneDividerX: 656,
  laneDividerTopY: 250,
  laneDividerBottomY: 620,
  laneFloorY: 668,
  /** Where a ball is lost for good. */
  drainY: 705,
};

export const FLIPPER = {
  length: 88,
  radius: 13,
  leftPivotX: 270,
  rightPivotX: 490,
  pivotY: 640,
  /** Rest angle, degrees below horizontal; active angle, degrees above horizontal. */
  restDegrees: 32,
  activeDegrees: -25,
  /** How fast the flipper snaps up, and how fast it falls back, in radians a second. */
  upSpeed: 24,
  downSpeed: 13,
};

export const PLUNGER = {
  ballX: 680,
  ballY: 657,
  /** Launch speed, px/s, from a tap to a full charge. */
  minSpeed: 450,
  maxSpeed: 1400,
  /** Seconds of holding to reach a full charge. */
  chargeSeconds: 1.2,
};

export const BUMPERS = [
  { x: 270, y: 360, radius: 26, colour: '#22d3ee', points: 100 },
  { x: 380, y: 330, radius: 26, colour: '#f472b6', points: 100 },
  { x: 490, y: 360, radius: 26, colour: '#facc15', points: 100 },
];

/** The LAGOS standup target bank: five targets in a row across the middle of the table. */
export const LAGOS_LETTERS = ['L', 'A', 'G', 'O', 'S'];
export const LAGOS_TARGETS = LAGOS_LETTERS.map((letter, index) => ({
  letter,
  x: 190 + index * 80,
  y: 470,
  width: 46,
  height: 16,
}));

/** The NEON standup targets down the right wall: light all three for multiball. */
export const NEON_LETTERS = ['N', 'E', 'O'];
export const NEON_TARGETS = NEON_LETTERS.map((letter, index) => ({
  letter,
  x: 620,
  y: 380 + index * 50,
  width: 14,
  height: 30,
}));

/**
 * The two ramps: curved channels made of two concentric arc walls, set well apart so their
 * channels never overlap. A ball that enters a channel with speed is guided over the top and
 * out the far end; a slow ball rolls back out the way it came in, like a real ramp.
 */
export const RAMPS = [
  {
    name: 'left',
    centreX: 240,
    centreY: 300,
    outerRadius: 85,
    innerRadius: 55,
    /** The channel spans the upper half of the circle, in screen angles (y down). */
    startDegrees: 180,
    endDegrees: 360,
    points: 250,
  },
  {
    name: 'right',
    centreX: 520,
    centreY: 300,
    outerRadius: 85,
    innerRadius: 55,
    startDegrees: 180,
    endDegrees: 360,
    points: 250,
  },
];

/** The spinner: a little bar the ball spins through for points. */
export const SPINNER = { x: 600, y: 430, length: 44, points: 50 };

/** The slingshot kick faces above each flipper. */
export const SLINGSHOTS = [
  { name: 'left', x1: 130, y1: 490, x2: 260, y2: 570, points: 25 },
  { name: 'right', x1: 630, y1: 490, x2: 500, y2: 570, points: 25 },
];

/** The inlane rollovers above the flippers: light both for a bonus. */
export const INLANES = [
  { name: 'left', x: 205, y: 612, radius: 14 },
  { name: 'right', x: 555, y: 612, radius: 14 },
];

export const SCORE = {
  bumper: 100,
  bumperRush: 500,
  target: 50,
  slingshot: 25,
  rollover: 25,
  spinner: 50,
  ramp: 250,
  rampMultiball: 1000,
  lagosComplete: 1000,
  inlanesBoth: 500,
  jackpot: 5000,
  /** Points for a ball that stays up a long time: one a second, times the multiplier. */
  survivalPerSecond: 10,
};

export const RULES = {
  ballsPerGame: 3,
  maxMultiplier: 5,
  /** Seconds the NEON RUSH mode lasts after the LAGOS bank is completed. */
  rushSeconds: 20,
  /** Seconds after each launch during which a drain is saved, not lost (once per ball). */
  ballSaveSeconds: 6,
  /** Ramps needed for an extra ball (once a game). */
  rampsForExtraBall: 5,
  /** LAGOS completions needed for the three-ball multiball. */
  lagosForMultiball: 3,
  /** High scores kept, best first. */
  highScoreCount: 5,
};

export const PALETTE = {
  backdrop: '#070b16',
  panel: '#0d1322',
  panelEdge: '#1d2b45',
  table: '#0a1030',
  tableEdge: '#233a6b',
  tableGlow: '#16224d',
  neonCyan: '#22d3ee',
  neonPink: '#f472b6',
  neonYellow: '#facc15',
  neonGreen: '#4ade80',
  neonOrange: '#fb923c',
  flipper: '#fde047',
  ball: '#e8ecf4',
  text: '#eef1f5',
  muted: '#8b93a3',
  danger: '#ef4444',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best scores are kept between visits (this browser only). */
export const BEST_KEY = 'lagos-neon-nights.highscores';
