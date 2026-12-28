// Aurora House — shared constants: sheet geometry, physics tuning, teams, copy.
// The sheet is a stylised short sheet (arcade proportions) so the whole playing
// surface and a big readable house fit one 1280x720 frame. World units are
// "sheet metres": x runs hack -> house, y runs across the sheet.

export const VIEW = { w: 1280, h: 720 };

export const SHEET = {
  x0: 0, x1: 18,          // world length
  halfWidth: 3.5,         // world half width (side lines at +-3.15)
  sideLine: 3.15,
  hackX: 1.15,            // delivery point
  nearHogX: 4.1,
  farHogX: 13.05,
  teeX: 15.55,            // house centre
  backX: 17.38,           // back line (tangent to the 12-foot ring)
  houseRadii: [1.83, 1.22, 0.61, 0.2], // 12ft, 8ft, 4ft, button
  stoneR: 0.27,
};

// Screen mapping for the full-sheet camera: world -> pixels.
export const MAP = { ox: 86, oy: 392, scale: 61.5 };
export const wx = (x) => MAP.ox + x * MAP.scale;
export const wy = (y) => MAP.oy + y * MAP.scale;

export const PHYS = {
  friction: 0.52,        // constant deceleration of a sliding stone (units/s^2)
  sweepFrictionCut: 0.38, // sweeping removes this fraction of friction
  sweepCurlCut: 0.65,     // ...and this fraction of curl
  curlBase: 0.115,        // lateral acceleration scale; grows as the stone slows
  restitution: 0.92,      // stone-stone bounciness
  stopSpeed: 0.045,
  minSpeed: 1.5,          // power meter 0 -> this launch speed
  maxSpeed: 7.9,          // power meter 1 -> takeout weight and beyond
  drawSpeed: 3.88,        // a textbook draw to the button from the hack
};

export const TEAMS = {
  red:    { id: 'red',    name: 'You',       short: 'YOU',  color: '#e63b4e', dark: '#8f1626', light: '#ff8b98' },
  yellow: { id: 'yellow', name: 'Aurora AI', short: 'AI',   color: '#f5b921', dark: '#9a6d05', light: '#ffe08a' },
};
export const other = (team) => (team === 'red' ? 'yellow' : 'red');

export const DIFFICULTIES = {
  club:  { label: 'Club',  aimErr: 0.055, powerErr: 0.055, aggression: 0.35, blurb: 'A friendly club skip. Forgiving lines, gentle takeouts.' },
  pro:   { label: 'Pro',   aimErr: 0.028, powerErr: 0.03,  aggression: 0.6,  blurb: 'A tour regular. Guards, freezes and honest takeouts.' },
  elite: { label: 'Elite', aimErr: 0.013, powerErr: 0.016, aggression: 0.85, blurb: 'A world-class skip under the lights. Bring your best draw.' },
};

export const SPONSORS = ['NORTHLIGHT BANK', 'FJORD & CO', 'AURORA AIR', 'POLARIS TOOLS', 'KESTREL COFFEE', 'TUNDRA TYRES'];

export const COMMENTARY = {
  draw: [
    'Feathered toward the button… the house holds its breath.',
    'Draw weight, top of the house — textbook patience.',
    'That one is curling late. The sweepers are screaming.',
    'A quiet stone, but it changes everything in the house.',
  ],
  guard: [
    'A guard goes up in front of the house. Come and get it.',
    'Top guard placed — the door is closed, for now.',
    'They are building a wall of granite out front.',
  ],
  takeout: [
    'CRACK! Granite on granite — that stone is gone!',
    'A thunderous takeout under the aurora!',
    'Hit and stay. The house belongs to them now.',
    'Peel! Clean as a whistle, and the crowd loves it.',
  ],
  freeze: [
    'Frozen right onto it. That is touch you cannot teach.',
    'A freeze so tight you could not slide a scorecard between them.',
  ],
  hogged: [
    'Hogged! It never crossed the line — that one comes off.',
    'Too light… the hog line claims another.',
  ],
  through: [
    'Too much weight — straight through the house and gone.',
    'That one had somewhere else to be. Out the back.',
  ],
  blank: ['A blank end. The hammer stays where it is.'],
  score: [
    'Count them up — that is how ends are won.',
    'The button tells the story. Points on the board.',
  ],
  steal: ['A steal! Points without the hammer — that stings.'],
  aiThink: [
    'The Aurora skip studies the house…',
    'Yellow is reading the ice, broom in hand…',
    'A long look from the far end. Big decision coming.',
  ],
  sweep: ['SWEEP! SWEEP! The brushes are flying!', 'Hard sweeping — they are dragging it home!'],
};

export const HOW_TO = [
  ['Aim', 'Move the mouse. The dotted line is the predicted path, curl included.'],
  ['Curl', 'A / D (or Q / E) picks in-turn or out-turn. Stones bend more as they slow.'],
  ['Throw', 'Hold mouse or Space to charge the power meter, release to deliver.'],
  ['Sweep', 'While a stone slides, hold Space or the mouse to brush in front of it: less friction, straighter line.'],
  ['Score', 'Closest stone to the button wins the end: one point per stone nearer than the rival best.'],
  ['Hammer', 'Last stone of the end. Score and you give it up; blank the end and you keep it.'],
  ['Rules', 'Stones stopping short of the far hog line are removed. Guards in the free guard zone cannot be removed before the fifth stone.'],
];
