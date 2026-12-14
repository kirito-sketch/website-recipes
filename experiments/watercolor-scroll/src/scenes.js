// Where every painting sits in the 3D space.
//
// Think of a long table covered in paper. The six scenes are laid side by side,
// left to right, with a gap of bare paper between them. Each scene is a stack
// of flat pictures standing at different distances from the camera:
//   - the background ("sky") is furthest away, at z = -20
//   - elements stand closer (z between -19 and -6)
// The closer a picture is, the faster it slides past when the camera moves.
// That difference in speed is the parallax that makes it feel deep.
//
// Units are "metres" of our made-up world. The camera sits at z = 0.
// x and y are the centre of the picture. Give a picture either a width (w)
// or a height (h); the other side comes from the picture's own shape.
// soft: fade the picture's edges out (0.4 = the outer 40% fades). Used on the
// strips of water whose cut-out edges came out hard and rectangular.
// from: where its paint starts to spread, as [across, up] from 0 to 1
// (default [0.5, 0.35]: the middle, a little low, like a brush's first touch).
// opacity: below 1 makes a picture partly see-through (a glaze, not a solid wash).
// idle: gentle motion when nothing else moves, so the scene feels alive:
//   bob   = rises and falls this far (ships on a swell, the bird gliding)
//   rock  = tilts this much (a ship rolling; 0.01 is about half a degree)
//   drift = slides sideways this far and back (fog, the bird)
//   wave  = water shimmer inside the picture (1 = gentle, 2.5 = heat haze)
// The ship in scene 4 has no idle motion on purpose: "nor breath nor motion".

export const SCENE_GAP = 30; // distance between the centres of two scenes
export const SKY_Z = -20;
export const SKY_W = 26;

export const SCENES = [
  {
    title: 'The Mariner',
    layers: [
      { art: '1-church', x: -1.2, y: -0.3, z: -17, w: 5 },
      { art: '1-mariner', x: 2.6, y: -0.7, z: -10, h: 5.4 },
      { art: '1-pilings', x: -3.8, y: -2.1, z: -9, w: 4.2 },
    ],
  },
  {
    title: 'The ice',
    layers: [
      { art: '2-iceberg-horizon', x: 0, y: 0.1, z: -18.5, w: 22, from: [0.6, 0.5] },
      { art: '2-ship', x: 3.4, y: 0.4, z: -15, w: 6.6, idle: { bob: 0.05, rock: 0.012 } },
      { art: '2-ice-cliff', x: -5.0, y: 0.2, z: -13, h: 7.5 },
      { art: '2-ice-floes', x: 0, y: -2.6, z: -8, w: 12, soft: 0.25, from: [0.15, 0.4], idle: { bob: 0.03, wave: 0.4 } },
    ],
  },
  {
    title: 'The Albatross',
    layers: [
      { art: '3-misty-ship', x: -2.4, y: 0.1, z: -16, w: 7, idle: { bob: 0.04, rock: 0.01 } },
      { art: '3-fog', x: 1.2, y: -0.7, z: -11, w: 8, from: [0.2, 0.5], idle: { drift: 0.7 } },
      { art: '3-albatross', x: 2.2, y: 1.5, z: -9, w: 2.6, from: [0.45, 0.45], idle: { bob: 0.12, rock: 0.04, drift: 0.25 } },
    ],
  },
  {
    title: 'The painted ocean',
    layers: [
      { art: '4-ship', x: 0, y: -0.4, z: -15, w: 4.2 },
      { art: '4-glassy-water', x: 0, y: -1.9, z: -10, w: 9, soft: 0.4, opacity: 0.45, idle: { wave: 0.5 } },
    ],
  },
  {
    title: 'Water, water',
    layers: [
      { art: '5-heat-haze', x: 0.5, y: 0.1, z: -14, w: 10, soft: 0.4, idle: { wave: 2.5, drift: 0.3 } },
      { art: '5-deck', x: -2.6, y: -1.8, z: -8, w: 4.4, soft: 0.12 },
    ],
  },
  {
    title: 'The moon and the return',
    layers: [
      { art: '6-stars', x: 6.4, y: 3.4, z: -19, w: 2.4 },
      { art: '6-moon', x: 3.6, y: 3.4, z: -18, w: 2.2, from: [0.5, 0.5] },
      { art: '6-ship', x: -1.6, y: -0.4, z: -14, w: 3.6, idle: { bob: 0.035, rock: 0.012 } },
      { art: '6-ripples', x: 0, y: -2.0, z: -9, w: 8, soft: 0.4, idle: { wave: 1.2 } },
    ],
  },
];

// The camera's route. For every scene: arrive a little to the left and further
// back, pause in the middle, leave a little to the right and closer.
// Between scenes the route sweeps across the bare paper to the next one.
export function cameraStops() {
  const stops = [];
  SCENES.forEach((_, i) => {
    const cx = i * SCENE_GAP;
    stops.push([cx - 2.6, 0.25, 1.5]);
    stops.push([cx, 0.05, 0]);
    stops.push([cx + 2.6, -0.15, -1.5]);
  });
  return stops;
}

// Where on the scroll (0 to 1) each scene starts to paint itself: a little
// before the camera arrives, so you see the paint spreading as you drift in.
// Scene 1 starts at 0, so it paints as soon as the page opens.
export const SEGMENTS = SCENES.length * 3 - 1; // the curve has this many stretches between stops

export function sceneStart(i) {
  return Math.max(0, (i * 3 - 0.6) / SEGMENTS);
}

// Where on the scroll the camera reaches scene i's first stop, and leaves its last.
export const sceneArrive = (i) => (i * 3) / SEGMENTS;
export const sceneLeave = (i) => (i * 3 + 2) / SEGMENTS;
