// Desert Derby: tuning constants. One source of truth for pitch geometry,
// team colours, speeds and the match clock. Everything is in logical pixels
// on a 1280x720 stage; the canvas is scaled by CSS to fit the window.
export const VIEW = { width: 1280, height: 720 };

// The sand pitch. The top band (y < PITCH.y) holds the sky, dunes and palms.
export const PITCH = { x: 90, y: 128, width: 1100, height: 496 };
export const GOAL = { depth: 26, mouth: 132 };
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;

// Events returned by world.step as a bitmask.
export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;

// Phases of a match.
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_OVER = 'over';

export const TEAMS = [
  {
    key: 'CRI',
    name: 'CRIMSON',
    short: 'CRI',
    body: '#c62f3b',
    trim: '#f4c542',
    number: '#ffffff',
    attacks: 1, // kicks toward the right-hand goal
  },
  {
    key: 'EME',
    name: 'EMERALD',
    short: 'EME',
    body: '#0f8a5f',
    trim: '#ffffff',
    number: '#ffffff',
    attacks: -1, // kicks toward the left-hand goal
  },
];

export const PLAYER_RADIUS = 16;
export const BALL_RADIUS = 9;

// Sand makes the ball roll on and on: very low rolling resistance, so shots
// and clearances travel far and keep the game end to end.
export const BALL_FRICTION = 0.22; // exponential decay per second
export const BALL_STOP_SPEED = 14; // below this the ball is treated as still
export const SHOOT_SPEED = 640;
export const PASS_SPEED = 430;
// Screenshot staging tells a shot from a pass by speed: a fresh shot leaves
// at 640 and is still over 500 a few steps later; a pass never tops 430.
export const SHOT_CAPTURE_SPEED = 500;
export const DRIBBLE_OFFSET = 23;
export const STEAL_TIME = 0.32; // seconds of contact before a tackle wins the ball

export const SPEEDS = {
  human: 268,
  ai: 246,
  carrier: 0.92, // dribbling is a touch slower than sprinting
  keeper: 305,
  keeperLunge: 430,
};

export const GOAL_BANNER_SECONDS = 2.2;

// Storage key for the best (largest) winning margin, kept on this machine only.
export const BEST_KEY = 'desert-derby-best';
