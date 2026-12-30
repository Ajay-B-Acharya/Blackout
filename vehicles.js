'use strict';
// Build matching panels from common cross-sections along the longitudinal axis.
function coachPanel(parent, col, nu, nv, surface, outward) {
  const pos = [],
    uv = [],
    tri = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const u = i / nu,
        v = j / nv,
        p = j * (nu + 1) + i,
        q = p + nu + 1;
      pos.push(...surface(u, v));
      uv.push(u, v);
      if (j < nv && i < nu) tri.push(p, p + 1, q, q, p + 1, q + 1);
    }
  const mid = v3(...surface(0.5, 0.5)),
    du = v3(...surface(0.501, 0.5)).sub(mid),
    dv = v3(...surface(0.5, 0.501)).sub(mid);
  if (du.cross(dv).dot(v3(...outward)) < 0) tri.reverse();
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(tri);
  geo.computeVertexNormals();
  return at(parent, new T.Mesh(geo, material(col)));
}
function pinstripe(p, col, curve, n, width) {
  let last = curve(0);
  for (let i = 1; i <= n; i++) {
    const end = curve(i / n);
    bar(p, col, last, end, width);
    last = end;
  }
}
const carBodies = [],
  wheelMeshes = [];
const wheelRadius = 0.365,
  axles = [-1.47, 1.47];
function roadWheel(side) {
  const idx = side > 0 ? 1 : 0;
  if (wheelMeshes[idx]) return wheelMeshes[idx].clone();
  const assembly = new T.Group();
  const disk = (col, r, offset, thickness) => {
    const m = shape(
      assembly,
      new T.CylinderGeometry(1, 1, 1, 32),
      col,
      side * offset,
      0,
      0,
      r,
      thickness,
      r,
    );
    m.rotation.z = PI / 2;
  };
  const ring = (col, r, offset, thickness) => {
    const m = at(
      assembly,
      new T.Mesh(new T.TorusGeometry(r, thickness, 6, 32), material(col)),
      side * offset,
      0,
      0,
    );
    m.rotation.y = PI / 2;
  };
  disk('#171a1e', wheelRadius, 0, 0.216);
  ring('#1a1d21', 0.305, 0.071, 0.059);
  ring('#282d31', 0.317, 0.126, 0.005);
  ring('#22262a', 0.294, 0.129, 0.005);
  disk('#202228', 0.26, 0.104, 0.046);
  disk('#46484a', 0.195, 0.128, 0.009);
  ring('#a6a9ab', 0.244, 0.129, 0.009);
  ring('#626872', 0.228, 0.13, 0.006);
  disk('#788087', 0.066, 0.14, 0.042);
  disk('#191f27', 0.043, 0.163, 0.016);
  for (let j = 0; j < 5; j++) {
    const a = j * PI * 0.4;
    const point = (angle, r, d) => [side * d, Math.cos(angle) * r, Math.sin(angle) * r];
    for (const dir of [-1, 1])
      bar(assembly, '#9aa1a6', point(a, 0.054, 0.15), point(a + dir * 0.19, 0.236, 0.138), 0.024, 0.021);
    box(assembly, '#cad1d5', ...point(a, 0.051, 0.169), 0.012, 0.013, 0.013);
  }
  bake(assembly, 'steel');
  const alloy = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.46,
    roughness: 0.4,
    color: 0xffffff,
  });
  alloy.color.setScalar(1.38);
  assembly.children[0].material = alloy;
  wheelMeshes[idx] = assembly;
  return assembly.clone();
}
function buildCoach(variant) {
  const wagon = variant === 1 || variant === 3;
  const paint = ['#d5621d', '#516979', '#b7b8b2', '#862f25'][variant],
    dark = '#12181f',
    trim = '#282f35',
    silver = '#8c979f';
  const body = new T.Group(),
    shell = group(body),
    moulding = group(body),
    glazing = group(body);
  const mix = (a, b, t) => a + (b - a) * t,
    bulge = (x, s) => Math.exp(-(x * x) / (s * s));
  const shoulder = (z) =>
    0.928 +
    0.103 * bulge(Math.abs(z) - 1.49, 0.67) -
    0.134 * bulge(z + 2.4, 0.48) -
    0.016 * bulge(z - 2.4, 0.28);
  const width = (z) =>
    0.961 + 0.062 * bulge(Math.abs(z) - 1.48, 0.65) - 0.104 * bulge(Math.abs(z) - 2.38, 0.22);
  const floor = (z) => {
    const dz = Math.abs(Math.abs(z) - 1.47);
    return dz < 0.427
      ? 0.365 + Math.sqrt(0.427 ** 2 - dz ** 2)
      : 0.193 + 0.036 * bulge(Math.abs(z) - 2.36, 0.29);
  };
  const wall = (z, t) => {
    const r =
      width(z) - 0.059 * (1 - t) ** 2 + 0.016 * Math.sin(t * PI) - 0.015 * bulge(t - 0.58, 0.073);
    return [r, mix(floor(z), shoulder(z) - 0.045, t)];
  };
  box(moulding, '#10151a', 0, 0.415, 0, 1.49, 0.498, 4.42);
  box(moulding, '#191b1d', 0, 0.255, 0, 1.683, 0.149, 2.056);
  for (const s of [-1, 1])
    for (const z of axles) {
      shape(
        moulding,
        new T.CylinderGeometry(1, 1, 1, 28),
        dark,
        s * 0.73,
        0.426,
        z,
        0.428,
        0.064,
        0.428,
      ).rotation.z = PI / 2;
    }
  const endZ = (s, x) => s * (2.36 - 0.105 * (Math.abs(x) / width(s * 2.255)) ** 4);
  // Rounded shoulders, lower sill, flared arches and wheel-well returns.
  for (const s of [-1, 1]) {
    const side = [s, 0, 0];
    const surface = (u, v) => {
      const z = mix(-2.255, 2.255, u),
        [x, y] = wall(z, v);
      return [s * x, y, z];
    };
    coachPanel(shell, paint, 150, 9, surface, side);
    coachPanel(
      shell,
      paint,
      60,
      5,
      (u, v) => {
        const z = mix(-2.255, 2.255, u);
        return [
          s * (width(z) - 0.144 * (1 - Math.cos((v * PI) / 2))),
          shoulder(z) - 0.045 + 0.062 * Math.sin((v * PI) / 2),
          z,
        ];
      },
      side,
    );
    for (const center of axles) {
      const arch = (t, r, offset) => {
        const a = t * PI,
          z = center + Math.cos(a) * r;
        return [s * (width(z) - 0.01 + offset), wheelRadius + Math.sin(a) * r, z];
      };
      coachPanel(moulding, dark, 32, 1, (u, v) => arch(u, 0.434, -0.31 * v), [0, -1, 0]);
      coachPanel(
        shell,
        paint,
        32,
        2,
        (u, v) => arch(u, 0.425 + 0.046 * v, 0.012 + 0.014 * Math.sin(v * PI)),
        side,
      );
      pinstripe(moulding, dark, (t) => arch(t, 0.423, 0.014), 30, 0.017);
      for (const j of [-1, 1]) {
        const z = center + j * 0.441;
        bar(
          shell,
          paint,
          [s * (width(z) - 0.052), 0.196, z],
          arch(j < 0 ? 1 : 0, 0.445, 0.008),
          0.048,
          0.046,
        );
      }
    }
    // Two side door cuts on the estate, one long cut on the coupe.
    for (const z0 of wagon ? [-0.94, 0.14, 0.99] : [-0.94, 0.93]) {
      pinstripe(
        moulding,
        dark,
        (t) => {
          const z = z0 + 0.076 * Math.sin(t * PI),
            [x, y] = wall(z, t);
          return [s * (x + 0.006), y, z];
        },
        9,
        0.009,
      );
    }
    for (const z of wagon ? [-0.07, 0.78] : [0.694]) {
      fairing(moulding, trim, s * (width(z) + 0.005), 0.776, z, 0.032, 0.049, 0.23);
      box(moulding, silver, s * (width(z) + 0.026), 0.784, z, 0.018, 0.022, 0.18);
    }
    bar(moulding, dark, [s * 0.92, 0.175, -1.038], [s * 0.92, 0.175, 1.038], 0.097, 0.087);
    bar(moulding, trim, [s * 0.934, 0.954, -0.738], [s * 1.074, 1.032, -0.741], 0.054, 0.082);
    oval(shell, paint, s * 1.093, 1.055, -0.745, 0.124, 0.061, 0.098);
    oval(moulding, dark, s * 1.093, 1.042, -0.687, 0.113, 0.053, 0.043);
    oval(moulding, silver, s * 1.093, 1.045, -0.655, 0.094, 0.038, 0.019);
  }
  // Hood, rear deck and twin swage lines.
  const deck = (z, u) => [
    u * (width(z) - 0.14),
    shoulder(z) + 0.017 + (1 - u * u) * 0.023 + 0.015 * bulge(Math.abs(u) - 0.69, 0.07),
    z,
  ];
  coachPanel(shell, paint, 24, 64, (u, v) => deck(mix(-2.255, 2.255, v), 2 * u - 1), [0, 1, 0]);
  for (const s of [-1, 1]) {
    pinstripe(moulding, trim, (t) => deck(-2.25 + 1.21 * t, s * 0.861), 14, 0.009);
    pinstripe(moulding, dark, (t) => deck(1.84 + 0.41 * t, s * 0.879), 6, 0.009);
  }
  const roofHeight = wagon ? 1.565 : 1.39;
  const front = -0.433,
    back = wagon ? 1.468 : 0.799,
    rear = wagon ? 1.92 : 1.764;
  const roofWidth = (z) => (wagon ? 0.761 : 0.714) + 0.034 * bulge(z - 0.272, 0.6);
  const roofY = (z, t) =>
    roofHeight - 0.032 * (t * t) - 0.039 * ((z - (front + back) / 2) / ((back - front) * 0.5)) ** 2;
  const top = (x, t) => {
    const z = mix(front, back, t);
    return [x * roofWidth(z), roofY(z, x), z];
  };
  coachPanel(shell, paint, 16, 16, (u, v) => top(u * 2 - 1, v), [0, 1, 0]);
  for (const sign of [-1, 1]) {
    const wind = (u, v) => {
      const x = u * 2 - 1;
      const bottom = sign < 0 ? -1.154 : rear;
      const zz = mix(bottom, sign < 0 ? front : back, v);
      const z = zz + sign * 0.104 * (1 - x * x) * (1 - v);
      const y =
        mix(shoulder(bottom) + 0.009 + (1 - x * x) * 0.04, roofY(zz, x), v) + Math.sin(v * PI) * 0.032;
      return [x * mix(0.872, roofWidth(zz), v), y, z];
    };
    coachPanel(glazing, dark, 15, 8, wind, [0, 1, sign]);
    for (const edge of [0, 1]) {
      pinstripe(shell, paint, (t) => wind(edge, t), 8, sign < 0 ? 0.06 : 0.093);
      pinstripe(moulding, dark, (t) => wind(t, edge), 12, 0.026);
    }
    const sideWindow = (u, v) => {
      const a = windEdge(-1, v),
        b = windEdge(1, v);
      function windEdge(e, t) {
        const z0 = e < 0 ? -1.154 : rear;
        const z = mix(z0, e < 0 ? front : back, t);
        return [
          mix(0.872, roofWidth(z), t),
          mix(shoulder(z0) + 0.009, roofY(z, 1), t) + Math.sin(t * PI) * 0.032,
          z,
        ];
      }
      const z = mix(a[2], b[2], u);
      return [
        sign * (mix(a[0], b[0], u) + Math.sin(u * PI) * (0.045 - 0.021 * v)),
        mix(a[1], b[1], u) + Math.sin(u * PI) * mix(-0.075, 0.045, v),
        z,
      ];
    };
    coachPanel(glazing, dark, 22, 6, sideWindow, [sign, 0, 0]);
    for (const v of [0, 1]) pinstripe(shell, paint, (t) => sideWindow(t, v), 20, v ? 0.059 : 0.046);
    coachPanel(
      shell,
      paint,
      24,
      1,
      (u, v) => {
        const [x, y, z] = sideWindow(u, 0);
        return [x, y - v * 0.106, z];
      },
      [sign, 0, 0],
    );
    for (const u of wagon ? [0.431, 0.798] : [0.592])
      pinstripe(moulding, trim, (t) => sideWindow(u, t), 6, 0.069);
    for (const u of [0, 1]) pinstripe(moulding, trim, (t) => sideWindow(u, t), 7, u ? 0.068 : 0.048);
    if (wagon)
      bar(moulding, trim, [sign * 0.635, 1.552, -0.23], [sign * 0.635, 1.552, 1.29], 0.045, 0.043);
  }

  // Curved front and rear valances. Lighting follows the fascia contour.
  for (const e of [-1, 1]) {
    const frontEnd = e < 0;
    const f = (x, y, d = 0) => [x, y, endZ(e, x) + e * d];
    const normal = [0, 0, e];
    const z = e * 2.255;
    coachPanel(
      shell,
      paint,
      28,
      12,
      (u, v) => {
        const [w, y] = wall(z, v),
          x = (2 * u - 1) * w;
        const k = 1 - Math.abs(2 * u - 1) ** 10;
        return [x, y + v ** 4 * (0.065 + 0.041 * (1 - x * x)) * k, z + e * 0.105 * (1 - (x / w) ** 4)];
      },
      normal,
    );
    coachPanel(
      shell,
      paint,
      22,
      3,
      (u, v) => {
        const x = 2 * u - 1,
          w = width(z);
        const p = deck(z, x);
        const q = f(x * w, shoulder(z) - 0.045 + (0.065 + 0.041 * (1 - x * x * w * w)) * (1 - x ** 10));
        return [mix(p[0], q[0], v), mix(p[1], q[1], v), mix(p[2], q[2], v)];
      },
      [0, 1, 0],
    );
    // Close the fillet where the rounded shoulder meets each bumper.
    for (const sign of [-1, 1]) {
      coachPanel(
        shell,
        paint,
        7,
        1,
        (u, v) => {
          const w = width(z);
          const x = w - 0.144 * (1 - Math.cos((u * PI) / 2));
          const y = shoulder(z) - 0.045 + 0.062 * Math.sin((u * PI) / 2);
          return [sign * x, mix(y, shoulder(z) - 0.045 + 0.062 * u, v), z];
        },
        normal,
      );
    }
    const band = (parent, colour, start, end, low, high, off, slope = 0) => {
      coachPanel(
        parent,
        colour,
        16,
        1,
        (u, v) => {
          const x = mix(start, end, u);
          return f(x, mix(low, high, v) + slope * Math.abs(x), off);
        },
        normal,
      );
    };
    band(moulding, dark, -0.858, 0.858, 0.18, 0.285, 0.024);
    band(moulding, trim, -0.855, 0.855, 0.186, 0.205, 0.039);
    for (const s of [-1, 1]) {
      box(moulding, trim, 0.119 * s, 0.665, e * 2.397, 0.157, 0.019, 0.012);
      bar(moulding, silver, [s * 0.075, 0.685, e * 2.406], [0, 0.635, e * 2.41], 0.016);
    }
    band(moulding, dark, -0.843, 0.843, frontEnd ? 0.573 : 0.671, frontEnd ? 0.737 : 0.841, 0.024);
    if (frontEnd) {
      band(moulding, dark, -0.518, 0.518, 0.3, 0.535, 0.028);
      for (let i = 0; i < 7; i++)
        band(moulding, '#3a4146', -0.496, 0.496, 0.315 + i * 0.031, 0.326 + i * 0.031, 0.056);
      for (let i = 0; i < 4; i++)
        band(moulding, trim, -0.485, 0.485, 0.589 + i * 0.036, 0.6 + i * 0.036, 0.03);
    } else {
      band(moulding, '#232932', -0.717, 0.717, 0.332, 0.39, 0.018);
      for (let i = -4; i <= 4; i++) box(moulding, trim, i * 0.105, 0.242, 2.309, 0.018, 0.133, 0.227);
      band(moulding, '!#f52c12', -0.845, 0.845, 0.734, 0.757, 0.035, 0.032);
      if (!wagon) band(moulding, trim, -0.842, 0.842, 0.953, 0.983, 0.031);
      box(moulding, silver, 0, 0.812, 2.401, 0.104, 0.018, 0.017);
    }
    for (const s of [-1, 1]) {
      if (frontEnd) {
        band(moulding, dark, s * 0.63, s * 0.888, 0.311, 0.501, 0.021, 0.025);
        band(moulding, '!#d8f5ff', s * 0.527, s * 0.861, 0.624, 0.666, 0.039, 0.056);
        band(moulding, '!#d0eaff', s * 0.522, s * 0.862, 0.606, 0.614, 0.04, 0.056);
        band(moulding, '!#ff8228', s * 0.823, s * 0.856, 0.555, 0.582, 0.04, 0.056);
      } else {
        band(moulding, '#812521', s * 0.41, s * 0.874, 0.661, 0.783, 0.03, 0.03);
        band(moulding, '!#ff2210', s * 0.42, s * 0.856, 0.688, 0.711, 0.04, 0.031);
        band(moulding, '!#ff3018', s * 0.41, s * 0.864, 0.747, 0.778, 0.041, 0.031);
        band(moulding, '!#ff240c', s * 0.786, s * 0.849, 0.688, 0.777, 0.043, 0.031);
        band(moulding, '#b93622', s * 0.676, s * 0.842, 0.391, 0.416, 0.026);
        tube(moulding, silver, s * 0.686, 0.26, 2.304, 0.084, 0.17).rotation.x = PI / 2;
        tube(moulding, dark, s * 0.686, 0.26, 2.342, 0.066, 0.117).rotation.x = PI / 2;
      }
    }
  }
  // Merge rigid paint, rubber and lamps separately. Keep the windows smooth.
  bake(shell, 'paint');
  const enamel = coating('paint').clone();
  enamel.map = enamel.normalMap = enamel.roughnessMap = null;
  enamel.color.setScalar(1.58);
  enamel.roughness = 0.315;
  enamel.metalness = 0.34;
  enamel.side = T.DoubleSide;
  rimMaterial(enamel);
  for (const m of shell.children) m.material = enamel;
  bake(moulding, 'steel');
  bake(glazing, 'steel');
  const windows = new T.MeshStandardMaterial({
    color: '#152531',
    roughness: 0.146,
    metalness: 0.42,
    envMapIntensity: 1.52,
    side: T.DoubleSide,
  });
  windows.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 d=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    vec3 R=d/max(.22,max(abs(d.x),abs(d.z)));
    float a=abs(d.x)>abs(d.z)?R.z:R.x;
    vec2 pane=vec2(a,R.y)*vec2(7.2,4.1);
    float skyline=.75+.21*sin(floor(a*3.4)*6.73);
    float windows=step(.2,fract(pane.x))*step(.34,fract(pane.y));
    float reflection=1.-smoothstep(skyline-.085,skyline+.08,R.y);
    float edge=smoothstep(-.12,.17,R.y);
    outgoingLight*=1.-reflection*edge*.68;
    outgoingLight+=vec3(.03,.048,.064)*edge*(1.-reflection*(.46+.34*windows));
    #include <opaque_fragment>`,
    );
  };
  for (const m of glazing.children) m.material = windows;
  return body;
}
function automobile(i) {
  const variant = i % 4;
  carBodies[variant] ??= buildCoach(variant);
  const root = group(scene),
    body = at(root, carBodies[variant].clone()),
    tires = [];
  const plate = texture(256, 72, (c, w, h) => {
    c.fillStyle = '#171e25';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#e8ddc1';
    c.fillRect(4, 4, w - 8, h - 8);
    c.fillStyle = '#18212c';
    c.font = 'bold 52px monospace';
    c.textAlign = 'center';
    c.fillText('SB ' + (4801 + i * 153), 128, 54);
  });
  shape(body, flat, new T.MeshBasicMaterial({ map: plate }), 0, 0.532, 2.395, 0.482, 0.136, 1);
  shape(
    body,
    flat,
    new T.MeshBasicMaterial({ map: plate }),
    0,
    0.419,
    -2.425,
    0.468,
    0.124,
    1,
  ).rotation.y = PI;
  stain(root, 0, 0, 3.47, 6.49);
  const tail = [];
  for (const s of [-1, 1]) {
    tail.push(glow(body, s * 0.675, 0.759, 2.388, '#ff270b', 1.3, 0.66, 0.33));
    glow(body, s * 0.704, 0.687, -2.38, '#cbe9ff', 1.46, 0.56, 0.43);
    stain(body, s * 0.72, -4.1, 2.78, 7, '#bbf8ff', 0.26);
    for (const z of axles) {
      const hub = at(root, roadWheel(s), s * 0.885, wheelRadius, z);
      tires.push(hub);
      stain(root, s * 0.885, z, 0.78, 1.18, null, 0.93);
    }
  }
  return {
    root,
    body,
    tires,
    step(car) {
      const driving = car === ride;
      position(root, car);
      root.rotation.y = -car.angle;
      body.rotation.z = driving ? car.steer * car.speed * 0.052 : 0;
      const braking = driving && (keys.has('Space') || keys.has('ShiftLeft'));
      for (const light of tail) light.material.opacity = braking ? 1.22 : 0.58;
      for (const t of tires) {
        t.rotation.order = 'YXZ';
        t.rotation.x = driving ? (-flywheel * 0.41) / wheelRadius : 0;
        t.rotation.y = driving && t.position.z < 0 ? -car.steer * 0.46 : 0;
      }
    },
  };
}
