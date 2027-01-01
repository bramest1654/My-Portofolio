/* Two people for the camera to watch. A pose is a handful of angles, and the joints follow from those.
   The joints are the 17 that YOLOv8 finds, in its own order. */
const People = (() => {
  'use strict';
  const RAD = Math.PI / 180, GROUND = 356, W = 640, H = 400;
  const TORSO = 77, UPPER = 41, FORE = 39, THIGH = 59, SHIN = 58;
  const mix = (a, b, t) => a + (b - a) * t, soft = t => t * t * (3 - 2 * t), clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // Pairs of joints with a bone between them, as the pose model draws them.
  const BONES = [[0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6], [5, 7], [7, 9], [6, 8], [8, 10], [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16]];

  /* Angles are in degrees from hanging straight down, positive towards where the person faces.
     near and far are the arm and leg on this side and on the other side of the body. */
  function joints({ x, face, lean, nod, nearArm, farArm, nearLeg, farLeg, lift = 0 }) {
    const along = (from, length, angle) => [from[0] + face * length * Math.sin(angle * RAD), from[1] + length * Math.cos(angle * RAD)];
    // The lower foot stands on the ground, so the hips go up and down by themselves.
    const reach = ([t, s]) => THIGH * Math.cos(t * RAD) + SHIN * Math.cos(s * RAD);
    const hip = [x, GROUND - Math.max(reach(nearLeg), reach(farLeg)) - lift];
    const neck = along(hip, -TORSO, -lean), up = lean * RAD, side = (p, d) => [p[0] + d * Math.cos(up), p[1] + face * d * Math.sin(up)];
    const nearShoulder = side(neck, -face * 14), farShoulder = side(neck, face * 14), nearHip = side(hip, -face * 9), farHip = side(hip, face * 10);
    const nearElbow = along(nearShoulder, UPPER, nearArm[0]), farElbow = along(farShoulder, UPPER, farArm[0]);
    const nearKnee = along(nearHip, THIGH, nearLeg[0]), farKnee = along(farHip, THIGH, farLeg[0]);
    const head = along(neck, -40, -(lean + nod) * .8), tilt = (lean + nod) * RAD;
    const at = (fx, fy) => [head[0] + face * (fx * Math.cos(tilt) - fy * Math.sin(tilt)), head[1] + fx * Math.sin(tilt) + fy * Math.cos(tilt)];
    const near = { eye: at(8, -7), ear: at(-11, -2), shoulder: nearShoulder, elbow: nearElbow, wrist: along(nearElbow, FORE, nearArm[1]), hip: nearHip, knee: nearKnee, ankle: along(nearKnee, SHIN, nearLeg[1]) };
    const far = { eye: at(19, -7), ear: at(13, -2), shoulder: farShoulder, elbow: farElbow, wrist: along(farElbow, FORE, farArm[1]), hip: farHip, knee: farKnee, ankle: along(farKnee, SHIN, farLeg[1]) };
    // Someone facing right shows the camera their right side.
    const [left, right] = face > 0 ? [far, near] : [near, far], list = [at(17, 3)];
    for (const part of ['eye', 'ear', 'shoulder', 'elbow', 'wrist', 'hip', 'knee', 'ankle']) list.push(left[part], right[part]);
    list.head = head; list.neck = neck;
    return list;
  }

  /* ---------- a walk, with one arm free for a high five ---------- */
  function walker(t, face, hand) {
    const SPEED = 112, STEP = 2 * Math.PI * .62, phase = STEP * t + (face < 0 ? .9 : 0), s = Math.sin(phase), c = Math.cos(phase);
    const leg = (s, c) => { const thigh = 25 * s + 3; return [thigh, thigh - 7 - 44 * Math.max(0, c) ** 1.4]; };
    const arm = s => { const upper = -23 * s; return [upper, upper + 20 + 8 * Math.max(0, -s)]; };
    // The hand goes up, meets the other one, and swings back down.
    const k = t < hand ? soft(clamp((t - hand + .62) / .5, 0, 1)) : 1 - soft(clamp((t - hand - .1) / .6, 0, 1)), nearArm = arm(s), high = [122, 158];
    return { x: 320 + face * SPEED * (t - 2.3), face, lean: 4 + 3 * k, nod: -5 * k, nearArm: nearArm.map((a, i) => mix(a, high[i], k)), farArm: arm(-s), nearLeg: leg(s, c), farLeg: leg(-s, -c) };
  }

  /* ---------- a shoving match, pose by pose ---------- */
  //   second    x  lean nod   near arm   far arm    near leg   far leg
  const LEFT = [
    [0.00,     236,   5,   2,  [30, 88],  [-6, 14],  [-9, -14], [10, 2]],
    [0.45,     238,  10,   6,  [52, 112], [4, 40],   [-11, -17], [13, 4]],
    [0.85,     238,   7,  -2,  [26, 74],  [20, 96],  [-10, -15], [12, 3]],
    [1.20,     240,  11,   5,  [50, 104], [30, 100], [-12, -18], [14, 4]],
    [1.48,     232,  -6,   2,  [-26, 96], [-16, 104], [-15, -30], [18, 2]],
    [1.72,     276,  21,   4,  [80, 86],  [84, 90],  [-30, -46], [34, 6]],
    [2.10,     282,  12,   2,  [52, 78],  [58, 88],  [-24, -40], [26, 2]],
    [2.60,     276,   5,   0,  [18, 84],  [24, 94],  [-12, -20], [14, 2]],
    [3.05,     276,   2,   0,  [28, 108], [34, 116], [-12, -18], [13, 1]],
    [3.30,     270, -25,  10,  [64, 52],  [76, 66],  [-8, -26], [24, 12]],
    [3.55,     232, -24,  14,  [104, 128], [88, 106], [-34, -34], [20, 14]],
    [3.85,     192, -14,  10,  [88, 120], [70, 112], [16, -14], [-26, -42]],
    [4.20,     172,   3,   2,  [40, 104], [36, 110], [-16, -24], [16, 0]],
    [5.00,     172,   7,   2,  [30, 112], [36, 118], [-13, -20], [15, 1]],
  ];
  const RIGHT = [
    [0.00,     388,  -1,   0,  [14, 52],  [10, 46],  [-7, -11], [9, 2]],
    [0.50,     388,  -4,  -3,  [30, 104], [34, 112], [-8, -12], [9, 2]],
    [0.95,     389,  -2,   4,  [22, 88],  [26, 96],  [-8, -12], [9, 2]],
    [1.45,     391,  -5,  -2,  [30, 108], [34, 116], [-9, -13], [9, 2]],
    [1.70,     393,  -8,   4,  [34, 84],  [38, 90],  [-10, -18], [12, 6]],
    [1.90,     420, -28,  14,  [74, 58],  [88, 74],  [-10, -28], [26, 14]],
    [2.15,     462, -25,  14,  [112, 136], [94, 112], [-36, -36], [18, 12]],
    [2.45,     496, -12,   8,  [84, 116], [70, 110], [14, -16], [-26, -40]],
    [2.80,     498,   8,   0,  [20, 92],  [24, 100], [-18, -28], [20, 2]],
    [3.02,     448,  -2,   2,  [-24, 92], [-16, 98], [22, -20], [-12, -38]],
    [3.26,     396,  21,   4,  [80, 86],  [84, 90],  [-30, -46], [34, 6]],
    [3.70,     392,  12,   2,  [48, 80],  [54, 90],  [-22, -36], [24, 2]],
    [4.20,     400,   6,   2,  [28, 104], [32, 112], [-13, -20], [15, 2]],
    [5.00,     400,   4,   2,  [34, 114], [38, 120], [-12, -18], [14, 2]],
  ];
  function between(track, t, face) {
    let i = 1; while (i < track.length - 1 && track[i][0] < t) i++;
    const a = track[i - 1], b = track[i], k = soft(clamp((t - a[0]) / (b[0] - a[0]), 0, 1)), pair = n => a[n].map((v, j) => mix(v, b[n][j], k));
    const sway = Math.sin(t * 7.5 + face), tense = Math.cos(t * 9 - face);       // nobody in a row stands still
    return { x: mix(a[1], b[1], k) - 12, face, lean: mix(a[2], b[2], k) + sway * 1.4, nod: mix(a[3], b[3], k) - tense, nearArm: pair(4).map(v => v + tense * 3.5), farArm: pair(5).map(v => v - sway * 3.5), nearLeg: pair(6), farLeg: pair(7) };
  }

  const CLIPS = [
    { fight: false, at: t => [walker(t, 1, 1.9), walker(t, -1, 1.9)] },
    { fight: true, at: t => [between(LEFT, t, 1), between(RIGHT, t, -1)] },
  ];
  return { W, H, BONES, SECONDS: 5, FRAMES: 59, STILL: 1.7, CLIPS, joints: (clip, t) => CLIPS[clip].at(t).map(joints) };
})();
