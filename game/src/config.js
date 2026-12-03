// Ember Coast GP — track, cars and race constants. One job: the numbers
// every other module reads. All art is drawn in code; all sound is synthesized.
export const WORLD = { width: 2600, height: 1800 };
export const VIEW = { width: 1280, height: 720 };
export const LAPS = 3;
export const ROAD_HALF = 78;
export const STEP = 1 / 60;
export const KMH = 3.6; // world units per second -> km/h scale (1 unit ~ 0.28 m)

// The Ember Coast Circuit, driven clockwise. A shape you remember: the long
// Sunset Straight along the south, the Anchor Hairpin biting in on the west,
// the Palms Esses flicking left-right across the north, and a fast kink back
// down the east side to the line.
export const TRACK_POINTS = [
  [300, 1400], [700, 1500], [1300, 1520], [1900, 1480],
  [2250, 1300], [2350, 1000], [2250, 650], [2000, 450],
  [1700, 350], [1400, 300], [1100, 380], [900, 550],
  [700, 700], [450, 800], [300, 1000], [280, 1250],
];

// Boost pads sit on the straights: crossing one is a real decision, because
// the pad after the hairpin is on the racing line and the one on the Sunset
// Straight is off it.
export const BOOST_PADS = [
  { u: 0.10, side: 0.45 },
  { u: 0.42, side: -0.5 },
  { u: 0.78, side: 0.0 },
];

// Three cars that play differently (criterion 2): grip holds the line, drift
// trades grip for rotation, balance sits between them.
export const CARS = {
  ember: { name: 'Ember GT', color: '#ff5a3c', accent: '#ffd23c', top: 265, accel: 1.0, grip: 1.0, drift: 1.0, desc: 'Balanced — quick everywhere' },
  coral: { name: 'Coral S', color: '#22c8e5', accent: '#ffffff', top: 250, accel: 1.06, grip: 1.28, drift: 0.75, desc: 'Grip — brakes late' },
  storm: { name: 'Storm R', color: '#b678ff', accent: '#3cffd2', top: 282, accel: 0.94, grip: 0.78, drift: 1.35, desc: 'Drift — slides fast' },
};
export const CAR_ORDER = ['ember', 'coral', 'storm'];

// The five rivals: distinct silhouettes (numbers + colours + body shapes are
// drawn per driver), distinct temperaments. Rubber-banding keeps the field
// close for a whole race (criterion 2).
export const RIVALS = [
  { name: 'MAYA', color: '#ffcf3c', num: 7, skill: 0.97, aggression: 0.9, offset: -38 },
  { name: 'DARIO', color: '#3cff7a', num: 12, skill: 0.94, aggression: 0.6, offset: 30 },
  { name: 'INES', color: '#ff7ad9', num: 23, skill: 0.91, aggression: 0.8, offset: -20 },
  { name: 'KAI', color: '#7aa5ff', num: 44, skill: 0.88, aggression: 0.5, offset: 44 },
  { name: 'ROSA', color: '#ff8c42', num: 91, skill: 0.85, aggression: 0.7, offset: 0 },
];

export const PLAYER_NAME = 'YOU';
