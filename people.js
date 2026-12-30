'use strict';
// Full-scale cross sections in metres. Each row is [height, half width, half depth, fore/aft offset, side offset].
function tailored(parent, colour, rows, sides = 14, fold = 0, exponent = 1) {
  const pos = [],
    uv = [],
    idx = [];
  const power = (x) => Math.sign(x) * Math.abs(x) ** exponent;
  for (let j = 0; j < rows.length; j++) {
    const [y, w, d, z = 0, x = 0] = rows[j];
    for (let i = 0; i <= sides; i++) {
      const a = (2 * PI * i) / sides,
        k = 1 + fold * (Math.sin(5 * a + 18 * y) + 0.6 * Math.sin(9 * a - 35 * y));
      pos.push(
        x + w * power(Math.sin(a)) * k,
        y + fold * 0.13 * Math.sin(3 * a + 18 * y),
        z - d * power(Math.cos(a)) * k,
      );
      uv.push(i / sides, y * 1.6);
      const p = j * (sides + 1) + i,
        q = p + sides + 1;
      if (i < sides && j < rows.length - 1) idx.push(p, q, p + 1, q, q + 1, p + 1);
    }
  }
  const end = (rows.length - 1) * (sides + 1);
  for (let i = 1; i < sides - 1; i++) idx.push(0, i, i + 1, end, end + i + 1, end + i);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return at(parent, new T.Mesh(geo, material(colour)));
}
const complexion = ['#b47a58', '#805039', '#cb9170', '#925c43', '#dda681', '#774630'];
const portraitPhoto = new Image();
const portraitTexture = new T.Texture(portraitPhoto);
portraitTexture.colorSpace = T.SRGBColorSpace;
portraitPhoto.onload = () => (portraitTexture.needsUpdate = true);
portraitPhoto.src = 'assets/agent.jpg';
function portrait(head, id, detail) {
  const skin = complexion[id % complexion.length];
  const faceMat = new T.MeshStandardMaterial({
    map: portraitTexture,
    roughness: 0.82,
    vertexColors: true,
  });
  // A curved facial surface with a separate UV region for the back of the head.
  // Widths and depths are sampled along the jaw, cheekbone, temples and cranium.
  const profile = [
    [-0.117, 0.012, 0.028, -0.056],
    [-0.111, 0.036, 0.05, -0.04],
    [-0.1, 0.052, 0.066, -0.024],
    [-0.087, 0.063, 0.079, -0.009],
    [-0.07, 0.069, 0.086, -0.003],
    [-0.048, 0.072, 0.093, 0.003],
    [-0.024, 0.075, 0.096, 0.004],
    [0.0, 0.076, 0.094, 0.006],
    [0.022, 0.077, 0.098, 0.004],
    [0.056, 0.08, 0.096, 0.006],
    [0.073, 0.078, 0.092, 0.009],
    [0.093, 0.069, 0.081, 0.014],
    [0.109, 0.057, 0.067, 0.015],
    [0.121, 0.036, 0.044, 0.014],
    [0.126, 0.016, 0.019, 0.016],
    [0.127, 0.001, 0.001, 0.016],
  ];
  const steps = detail ? 4 : 2,
    N = detail ? 84 : 36;
  const rows = [];
  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < steps; j++) {
      const f = j / steps;
      rows.push(
        profile[i].map((v, k) => {
          const a = profile[Math.max(0, i - 1)][k],
            b = profile[i + 1][k],
            c = profile[Math.min(profile.length - 1, i + 2)][k];
          return v + 0.5 * f * (b - a + f * (2 * a - 5 * v + 4 * b - c + f * (3 * (v - b) + c - a)));
        }),
      );
    }
  }
  rows.push(profile.at(-1));
  const g = tailored(head, faceMat, rows, N).geometry;
  const pos = g.attributes.position,
    uv = g.attributes.uv,
    colors = [];
  const spot = (x, y, w, h) => Math.exp(-((x / w) ** 2 + (y / h) ** 2));
  const tint = new T.Color(['#fffaf5', '#b5a099', '#fff6eb', '#d6c2b8', '#fff7eb', '#a78c86'][id % 6]);
  for (let j = 0; j < rows.length; j++) {
    const [y, w, d, cz] = rows[j];
    for (let i = 0; i <= N; i++) {
      const k = j * (N + 1) + i,
        t = (2 * PI * i) / N - PI,
        a = t - 0.55 * Math.sin(t);
      const x = w * Math.sin(a),
        u = Math.abs(x),
        front = Math.cos(a);
      let z = cz - d * front;
      const f = clamp((front - 0.25) * 3, 0, 1);
      const nose =
        0.018 * spot(x, y + 0.019, 0.009, 0.032) +
        0.019 * spot(x, y + 0.037, 0.012, 0.012) +
        0.011 * spot(u - 0.013, y + 0.041, 0.006, 0.007);
      const lids =
        0.008 * spot(u - 0.032, y, 0.019, 0.013) - 0.004 * spot(u - 0.035, y - 0.015, 0.027, 0.01);
      const lips = 0.005 * spot(x, y + 0.067, 0.027, 0.012) + 0.003 * spot(x, y + 0.074, 0.02, 0.005);
      const cheek = 0.006 * spot(u - 0.042, y + 0.024, 0.022, 0.021);
      z += f * (lids - nose - lips - cheek - 0.008 * spot(x, y + 0.102, 0.026, 0.012));
      const jaw = clamp((-y - 0.054) * 14, 0, 1) * clamp((0.025 + z) * 9, 0, 1);
      pos.setXYZ(k, x, y + jaw * 0.048, z);

      const edge = 0.305 - 0.065 * clamp((-y - 0.036) * 14, 0, 1);
      const U = 0.504 - Math.sign(x) * Math.min(edge, u * 4.43);
      const V = clamp(0.453 - y * 4.55, 0.021, 0.969);
      uv.setXY(k, U, 1 - V);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  // Reuse the closely cropped hair from the crown for the scalp, blending at the temples.
  faceMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 cranium;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ncranium=position;',
      );
    shader.fragmentShader =
      'varying vec3 cranium;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    vec3 head=cranium;
    float temple=smoothstep(-.048,.041,head.z);
    float scalp=smoothstep(.062,.079,head.y+.126*temple);
    vec2 hairUV=vec2(.5+head.x*2.7,.935+head.z*.24+head.y*.14);
    vec3 face=texture2D(map,vMapUv).rgb;
    vec3 hair=texture2D(map,hairUV).rgb;
    vec2 sideUV=vec2(.252+.55*head.z,clamp(vMapUv.y,.206,.64));
    vec3 sideSkin=texture2D(map,sideUV).rgb;
    face=mix(face,sideSkin,smoothstep(-.062,-.021,head.z));
    diffuseColor.rgb*=mix(face,hair,scalp);`,
      );
  };
  for (const s of [-1, 1]) {
    oval(head, skin, 0.076 * s, -0.019, 0.001, 0.013, 0.032, 0.017).rotation.z = -s * 0.14;
    oval(head, '#854d3c', 0.084 * s, -0.017, -0.004, 0.006, 0.019, 0.01);
  }
  if (!detail) {
    const hood = id % 2 ? '#40374a' : '#2c2d35';
    tailored(
      head,
      hood,
      [
        [-0.14, 0.073, 0.081, -0.014],
        [-0.099, 0.079, 0.1, -0.011],
        [-0.057, 0.081, 0.109, -0.009],
        [-0.031, 0.078, 0.118, -0.007],
        [-0.021, 0.078, 0.116, -0.009],
      ],
      16,
      0.016,
    );
    if (id % 3 !== 0) {
      tailored(
        head,
        hood,
        [
          [0.021, 0.086, 0.109, 0.005],
          [0.048, 0.09, 0.112, 0.005],
          [0.079, 0.085, 0.106, 0.009],
          [0.111, 0.069, 0.08, 0.012],
          [0.14, 0.028, 0.035, 0.01],
          [0.144, 0.001, 0.001, 0.01],
        ],
        16,
        0.012,
      );
      if (id % 2) oval(head, hood, 0, 0.032, -0.096, 0.082, 0.006, 0.072);
    }
  } else {
    tube(head, '#222b31', 0.088, -0.01, 0, 0.016, 0.015).rotation.z = PI / 2;
    bar(head, '#161f25', [0.087, -0.009, 0], [0.081, -0.082, 0.017], 0.004);
    bar(head, '#161f25', [0.081, -0.082, 0.017], [0.051, -0.143, 0.031], 0.004);
    box(head, '!#5ed1d5', 0.096, -0.009, -0.001, 0.003, 0.003, 0.014);
  }
  bake(head, 'cloth');
}

function character(hostile = false, id = 0) {
  const root = group(scene),
    hips = group(root, 0, 0.947, 0),
    chest = group(hips),
    head = group(chest, 0, 0.756, -0.032);
  head.scale.setScalar(1.06);
  const ink = '#13191f',
    straps = '#2d3335',
    trim = '#706e60',
    tan = '#88735a';
  const coat = hostile ? ['#514559', '#453a55', '#544656'][id % 3] : '#b95326';
  const panel = hostile ? '#2b2534' : '#77331d',
    pants = hostile ? '#343539' : '#303a42';
  const arms = [],
    legs = [],
    detail = !hostile;
  const contact = stain(scene, 0, 0, 1.16, 0.7);
  root.userData.ground = contact;
  portrait(head, hostile ? id + 1 : 0, detail);
  tailored(chest, complexion[hostile ? (id + 1) % 6 : 0], [
    [0.54, 0.076, 0.075],
    [0.62, 0.063, 0.066, -0.009],
    [0.716, 0.059, 0.06, -0.02],
  ]);
  tailored(
    hips,
    pants,
    [
      [-0.121, 0.138, 0.09],
      [-0.064, 0.179, 0.119, 0.016],
      [0.031, 0.177, 0.122],
      [0.116, 0.158, 0.108],
    ],
    16,
    0.016,
  );
  // Layered jacket, gathered at the waist and across the collarbones.
  tailored(
    chest,
    coat,
    [
      [0.009, 0.172, 0.117],
      [0.021, 0.18, 0.127],
      [0.063, 0.16, 0.112],
      [0.092, 0.172, 0.122],
      [0.11, 0.162, 0.12],
      [0.155, 0.171, 0.122],
      [0.17, 0.163, 0.121],
      [0.242, 0.169, 0.117],
      [0.327, 0.192, 0.129],
      [0.413, 0.207, 0.14, -0.008],
      [0.478, 0.211, 0.13, -0.012],
      [0.531, 0.225, 0.113, -0.003],
      [0.56, 0.207, 0.099],
      [0.604, 0.119, 0.083],
      [0.623, 0.074, 0.075],
    ],
    20,
    0.018,
    0.85,
  );
  tailored(
    chest,
    panel,
    [
      [0.519, 0.196, 0.112, 0.006],
      [0.561, 0.21, 0.105],
      [0.588, 0.155, 0.108],
      [0.612, 0.14, 0.113, 0.019],
      [0.643, 0.123, 0.102, 0.022],
      [0.646, 0.11, 0.09, 0.022],
    ],
    18,
    0.026,
  );
  tailored(
    chest,
    ink,
    [
      [0.56, 0.107, 0.104],
      [0.608, 0.113, 0.107],
      [0.632, 0.109, 0.103],
      [0.639, 0.105, 0.098],
    ],
    18,
    0.015,
  );
  tailored(
    hips,
    ink,
    [
      [0.005, 0.18, 0.126],
      [0.077, 0.18, 0.126],
    ],
    18,
    0,
    0.77,
  );
  box(hips, trim, 0, 0.046, -0.129, 0.075, 0.049, 0.017);
  // Front plate carrier and a canvas pack with side pockets, straps and hardware.
  tailored(
    chest,
    straps,
    [
      [0.189, 0.154, 0.066, -0.091],
      [0.213, 0.165, 0.073, -0.092],
      [0.432, 0.183, 0.077, -0.092],
      [0.49, 0.129, 0.067, -0.092],
    ],
    14,
    0.006,
    0.55,
  );
  const gearColour = hostile ? '#383540' : '#413f34';
  tailored(
    chest,
    gearColour,
    [
      [0.127, 0.129, 0.071, 0.172],
      [0.16, 0.165, 0.084, 0.175],
      [0.206, 0.171, 0.086, 0.178],
      [0.395, 0.164, 0.085, 0.176],
      [0.481, 0.161, 0.079, 0.17],
      [0.523, 0.121, 0.068, 0.161],
    ],
    16,
    0.008,
    0.45,
  );
  for (const s of [-1, 1]) {
    bar(chest, ink, [s * 0.134, 0.161, -0.138], [s * 0.123, 0.536, -0.115], 0.059, 0.032);
    bar(chest, straps, [s * 0.123, 0.536, -0.115], [s * 0.108, 0.602, 0.01], 0.068, 0.037);
    bar(chest, ink, [s * 0.108, 0.602, 0.01], [s * 0.102, 0.491, 0.204], 0.061, 0.038);
    box(chest, trim, s * 0.126, 0.442, -0.159, 0.051, 0.031, 0.011);
    box(chest, gearColour, s * 0.18, 0.272, 0.147, 0.061, 0.183, 0.108);
    box(chest, ink, s * 0.18, 0.307, 0.148, 0.066, 0.037, 0.114);
    box(chest, ink, s * 0.104, 0.317, 0.263, 0.031, 0.301, 0.012);
    box(chest, trim, s * 0.104, 0.235, 0.271, 0.034, 0.03, 0.011);
    box(hips, ink, s * 0.164, 0.019, 0.018, 0.074, 0.134, 0.128);
    box(hips, straps, s * 0.178, 0.033, 0.017, 0.066, 0.074, 0.135);
    for (let j = 0; j < 3; j++) {
      box(chest, ink, s * 0.076, 0.23 + j * 0.048, -0.16, 0.134, 0.019, 0.02);
      box(chest, straps, s * 0.062, 0.199 + j * 0.044, 0.266, 0.087, 0.019, 0.014);
    }
    const arm = group(chest, 0.213 * s, 0.509, -0.005),
      elbow = group(arm, 0.027 * s, -0.315, 0);
    arms.push({ arm, elbow, i: s });
    tailored(
      arm,
      coat,
      [
        [-0.335, 0.06, 0.067, 0, s * 0.027],
        [-0.294, 0.068, 0.07, 0, s * 0.027],
        [-0.263, 0.063, 0.068, 0.005, s * 0.024],
        [-0.239, 0.073, 0.077, 0, s * 0.02],
        [-0.217, 0.066, 0.069, 0, s * 0.017],
        [-0.195, 0.074, 0.076, -0.004, s * 0.016],
        [-0.124, 0.08, 0.086, 0, s * 0.01],
        [-0.057, 0.087, 0.094],
        [0.01, 0.08, 0.084],
        [0.055, 0.056, 0.063, 0, -s * 0.012],
        [0.071, 0.016, 0.025, 0, -s * 0.019],
      ],
      14,
      0.026,
    );
    box(arm, panel, s * 0.08, -0.105, 0, 0.023, 0.118, 0.127).rotation.z = -s * 0.09;
    box(arm, ink, s * 0.093, -0.087, 0, 0.009, 0.065, 0.084);
    for (let k = 0; k < 3; k++)
      box(arm, hostile ? '#dfb7f1' : '#d0b895', s * 0.099, -0.071 - k * 0.016, 0, 0.005, 0.007, 0.058);
    tailored(
      elbow,
      panel,
      [
        [-0.26, 0.046, 0.049],
        [-0.199, 0.053, 0.059],
        [-0.15, 0.057, 0.057],
        [-0.13, 0.065, 0.066],
        [-0.107, 0.062, 0.067],
        [-0.068, 0.071, 0.077],
        [-0.033, 0.065, 0.07],
        [0.019, 0.064, 0.067],
        [0.045, 0.045, 0.048],
      ],
      12,
      0.023,
    );
    tailored(
      elbow,
      ink,
      [
        [-0.277, 0.045, 0.046],
        [-0.232, 0.049, 0.051],
        [-0.213, 0.052, 0.052],
        [-0.19, 0.049, 0.054],
        [-0.16, 0.055, 0.058],
      ],
      12,
      0.008,
    );
    box(elbow, straps, s * 0.049, -0.204, 0.003, 0.019, 0.093, 0.061);
    box(elbow, '!#51bec4', s * 0.06, -0.193, 0, 0.004, 0.024, 0.029);
    tailored(
      elbow,
      '#232a2e',
      [
        [-0.383, 0.023, 0.035, -0.016],
        [-0.351, 0.031, 0.051, -0.012],
        [-0.31, 0.031, 0.047],
        [-0.272, 0.035, 0.041],
        [-0.25, 0.035, 0.037],
      ],
      12,
      0.01,
    );
    for (let k = 0; k < 4; k++)
      oval(
        elbow,
        ink,
        -s * 0.008,
        -0.378 - 0.004 * Math.sin(k),
        -0.047 + k * 0.021,
        0.023,
        0.037,
        0.012,
      ).rotation.z = -s * 0.36;
    oval(elbow, ink, -s * 0.025, -0.336, -0.045, 0.017, 0.042, 0.016).rotation.x = 0.31;
    const leg = group(hips, 0.096 * s, 0, 0),
      knee = group(leg, 0, -0.444, 0),
      ankle = group(knee, 0, -0.418, 0);
    legs.push({ leg, knee, ankle, i: s });
    tailored(
      leg,
      pants,
      [
        [-0.46, 0.064, 0.066],
        [-0.42, 0.069, 0.072],
        [-0.39, 0.077, 0.078, -0.004],
        [-0.372, 0.071, 0.077],
        [-0.354, 0.078, 0.079],
        [-0.319, 0.076, 0.081],
        [-0.258, 0.082, 0.091],
        [-0.175, 0.094, 0.108, 0.002],
        [-0.072, 0.098, 0.122, 0.012],
        [0.011, 0.083, 0.106],
        [0.035, 0.069, 0.081],
      ],
      16,
      0.024,
    );
    tailored(
      leg,
      ink,
      [
        [-0.255, 0.087, 0.098],
        [-0.222, 0.089, 0.103],
      ],
      12,
    );
    box(leg, straps, 0.085 * s, -0.213, 0.012, 0.052, 0.147, 0.141).rotation.x = 0.043;
    box(leg, ink, 0.101 * s, -0.176, 0.009, 0.032, 0.049, 0.147);
    tailored(
      knee,
      pants,
      [
        [-0.37, 0.054, 0.055],
        [-0.307, 0.062, 0.058],
        [-0.281, 0.057, 0.061],
        [-0.251, 0.067, 0.067, 0.008],
        [-0.226, 0.062, 0.062, 0.01],
        [-0.177, 0.073, 0.077, 0.017],
        [-0.113, 0.072, 0.082, 0.018],
        [-0.066, 0.066, 0.071, 0.009],
        [-0.028, 0.076, 0.075],
        [0.03, 0.069, 0.068],
      ],
      14,
      0.026,
    );
    oval(knee, ink, 0, -0.021, -0.062, 0.064, 0.092, 0.031);
    oval(knee, '#40474a', 0, -0.015, -0.078, 0.052, 0.064, 0.02);
    tailored(
      knee,
      ink,
      [
        [-0.426, 0.064, 0.069],
        [-0.378, 0.061, 0.071],
        [-0.346, 0.052, 0.067],
        [-0.29, 0.066, 0.07],
        [-0.277, 0.064, 0.069],
      ],
      14,
      0.019,
    );
    tailored(
      ankle,
      '#171c20',
      [
        [-0.066, 0.068, 0.142, -0.064],
        [-0.04, 0.068, 0.143, -0.064],
        [-0.022, 0.067, 0.131, -0.06],
        [0.013, 0.063, 0.098, -0.031],
        [0.049, 0.059, 0.072, -0.007],
        [0.082, 0.054, 0.062, 0],
      ],
      14,
      0.01,
      0.71,
    );
    tailored(
      ankle,
      '#0e1011',
      [
        [-0.087, 0.067, 0.144, -0.063],
        [-0.06, 0.07, 0.146, -0.063],
      ],
      14,
      0,
      0.68,
    );
    for (let j = 0; j < 4; j++)
      box(ankle, '#54504a', 0, 0.007 + j * 0.017, -0.135 + j * 0.017, 0.083, 0.006, 0.014);
    for (const part of [arm, elbow, leg, knee, ankle]) bake(part, 'cloth');
  }
  for (let j = 0; j < 4; j++) box(chest, straps, (j - 1.5) * 0.068, 0.349, -0.17, 0.055, 0.114, 0.049);
  box(chest, ink, 0.005, 0.411, 0.264, 0.164, 0.106, 0.03);
  box(chest, hostile ? '!#df8aff' : '!#55f5e4', 0.005, 0.422, 0.282, 0.119, 0.014, 0.005);
  box(chest, ink, -0.131, 0.518, 0.185, 0.016, 0.264, 0.017).rotation.z = 0.088;
  for (let j = 0; j < 4; j++) box(chest, tan, -0.042 + j * 0.027, 0.384, 0.282, 0.012, 0.011, 0.006);
  for (const part of [hips, chest]) bake(part, 'cloth');

  return {
    root,
    head,
    step(p, dt) {
      position(root, p, p.alt || 0);
      position(contact, p, 0.024);
      contact.material.opacity = 0.86 / (1 + (p.alt || 0));
      contact.visible = root.visible && !p.roof;
      const moving = hostile ? this.last !== p.walk : p.moving;
      if (hostile && this.x !== undefined && moving) p.face = Math.atan2(p.y - this.y, p.x - this.x);
      this.x = p.x;
      this.y = p.y;
      this.last = p.walk;
      root.rotation.y = -(p.face || 0);
      const air = p.alt > 0 && !p.roof,
        run = (p.running || hostile) && moving;
      const phase = hostile ? p.walk * 4.3 : p.walk,
        bend = p.duck ? 0.252 : 0;
      const strength = moving ? (run ? 0.72 : 0.43) : 0;
      const stride = Math.sin(phase) * strength;
      hips.position.y = 0.948 - bend - (moving ? 0.036 * Math.sin(phase) ** 2 : 0);
      hips.rotation.y = -stride * 0.115;
      hips.rotation.z = air ? 0 : 0.03 * stride;
      chest.rotation.x =
        -(p.duck ? 0.51 : run ? 0.297 : p.gliding ? 0.27 : 0.052) + 0.007 * Math.sin(worldTime * 3);
      chest.rotation.y = stride * 0.39 + (moving || air ? 0 : 0.048 * Math.sin(worldTime * 1.3));
      hips.position.x = moving || air ? 0 : 0.011 * Math.sin(worldTime * 1.17);
      if (!moving && !air) head.rotation.y = 0.102 * Math.sin(worldTime * 1.1);
      head.rotation.x = -chest.rotation.x * 0.83;
      if (moving || air) head.rotation.y = -stride * 0.25;
      for (const { leg, knee, ankle, i } of legs) {
        const lift = Math.max(0, -Math.cos(phase) * i) * strength;
        leg.rotation.z = i * 0.05 - hips.position.x;
        ankle.rotation.y = -i * 0.09;
        leg.rotation.x = air
          ? 0.32 + i * 0.19
          : stride * i + bend * 2.84 + 0.068 + lift * 0.42 + (moving ? 0 : i * 0.082);
        knee.rotation.x = air ? -0.78 - i * 0.26 : -0.108 - bend * 5.28 - lift * 1.39;
        ankle.rotation.x = -(leg.rotation.x + knee.rotation.x) * 0.79 - lift * 0.65;
        if (p.line) {
          leg.rotation.x = 0.51 + 0.36 * i * Math.sin(worldTime * 10);
          knee.rotation.x = -1.03;
        }
      }
      for (const { arm, elbow, i } of arms) {
        const shot = !hostile && firing && i > 0;
        arm.rotation.x = shot ? 1.42 : -stride * i * 0.88 - (run ? 0.35 : 0.19);
        arm.rotation.z = i * (0.042 + (air ? 0.48 : 0));
        elbow.rotation.x = shot ? 0.18 : run ? 1.1 : 0.45 + i * 0.08 + strength * 0.21;
        if (p.gliding || p.line) {
          arm.rotation.x = p.gliding ? 2.72 : 2.46 + i * 0.43 * Math.sin(worldTime * 10);
          arm.rotation.z = i * (p.gliding ? 0.23 : 0.12);
          elbow.rotation.x = 0.43;
        }
      }
    },
  };
}

// Civilian poses share geometry for each joint across the entire evacuation.
function civilianCrowd() {
  const crowd = group(scene);
  const batches = [];
  function batch(build) {
    const g = new T.Group();
    build(g);
    bake(g, 'cloth');
    const mesh = new T.InstancedMesh(g.children[0].geometry, coating('cloth'), 24);
    mesh.frustumCulled = false;
    crowd.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  const body = batch((g) => {
    tailored(
      g,
      '#e3e1de',
      [
        [-0.1, 0.169, 0.118],
        [0.02, 0.175, 0.13],
        [0.19, 0.151, 0.112],
        [0.4, 0.192, 0.129],
        [0.49, 0.22, 0.112],
        [0.54, 0.171, 0.096],
        [0.586, 0.069, 0.063],
      ],
      10,
    );
    tailored(
      g,
      '#413e3b',
      [
        [0.54, 0.13, 0.099],
        [0.599, 0.094, 0.081],
      ],
      10,
    );
  });
  const skull = batch((g) => {
    tailored(
      g,
      '#c99772',
      [
        [0.53, 0.05, 0.06],
        [0.61, 0.052, 0.057],
        [0.638, 0.067, 0.085, -0.026],
        [0.696, 0.081, 0.101, -0.014],
        [0.756, 0.076, 0.1, -0.012],
        [0.801, 0.059, 0.074],
      ],
      10,
    );
    oval(g, '#392923', 0, 0.764, 0.007, 0.086, 0.085, 0.112);
    oval(g, '#ae795d', 0, 0.688, -0.113, 0.014, 0.021, 0.02);
  });
  const thigh = batch((g) =>
    tailored(
      g,
      '#404350',
      [
        [-0.46, 0.065, 0.072],
        [-0.25, 0.082, 0.089],
        [-0.054, 0.098, 0.111],
        [0.046, 0.076, 0.093],
      ],
      9,
    ),
  );
  const shin = batch((g) => {
    tailored(
      g,
      '#404350',
      [
        [-0.42, 0.051, 0.061],
        [-0.253, 0.064, 0.071, 0.01],
        [-0.13, 0.071, 0.079, 0.012],
        [0.01, 0.064, 0.073],
      ],
      9,
    );
    oval(g, '#241e1b', 0, -0.424, -0.054, 0.065, 0.069, 0.137);
  });
  const upper = batch((g) =>
    tailored(
      g,
      '#dfdad3',
      [
        [-0.327, 0.055, 0.068],
        [-0.114, 0.078, 0.081],
        [0.01, 0.077, 0.083],
        [0.06, 0.032, 0.028],
      ],
      9,
    ),
  );
  const fore = batch((g) => {
    tailored(
      g,
      '#b48665',
      [
        [-0.263, 0.037, 0.042],
        [-0.108, 0.047, 0.054],
        [0.022, 0.054, 0.06],
      ],
      9,
    );
    oval(g, '#ac7b5c', 0, -0.306, -0.005, 0.038, 0.077, 0.042);
  });
  const palette = ['#4b756f', '#975535', '#426487', '#6b514a', '#ada294', '#716838'];
  const actor = new T.Object3D(),
    joint = new T.Object3D(),
    end = new T.Object3D(),
    mat = new T.Matrix4(),
    colour = new T.Color();
  const part = (mesh, matrix, tint = '#ffffff') => {
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, colour.set(tint));
  };
  crowd.begin = () => {
    for (const m of batches) m.count = 0;
  };
  crowd.pose = (id, x, z, face, phase, fall) => {
    const h = 1 + Math.sin(id * 47) * 0.068;
    actor.position.set(x, h * (0.932 - 0.76 * fall), z);
    actor.scale.setScalar(h);
    actor.rotation.set(-0.18 - 1.38 * fall, -face, 0, 'YXZ');
    actor.updateMatrix();
    part(body, actor.matrix, palette[id % 6]);
    part(skull, actor.matrix, id % 3 ? '#fffdfa' : '#b0a095');
    for (const s of [-1, 1]) {
      for (const arm of [false, true]) {
        joint.position.set((arm ? 0.218 : 0.09) * s, arm ? 0.47 : 0, 0);
        joint.rotation.x = arm ? -0.72 * s * Math.sin(phase) - 0.28 : 0.68 * s * Math.sin(phase) + 0.19;
        joint.updateMatrix();
        mat.multiplyMatrices(actor.matrix, joint.matrix);
        part(arm ? upper : thigh, mat, arm ? palette[id % 6] : '#ffffff');
        end.position.y = arm ? -0.308 : -0.438;
        end.rotation.x = arm ? 1.24 : -0.17 - 1.15 * Math.max(0, -s * Math.cos(phase));
        end.updateMatrix();
        part(arm ? fore : shin, mat.multiply(end.matrix));
      }
    }
  };
  crowd.finish = () => {
    for (const m of batches) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  };
  return crowd;
}
