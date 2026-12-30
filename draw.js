'use strict';
const $ = (id) => document.getElementById(id);
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const PI = Math.PI;
let arc,
  renderer,
  scene,
  camera,
  sky,
  ambient,
  sun,
  pool,
  asphalt,
  hero,
  rain,
  worldTime = 0;
const pieces = [],
  bots = [],
  runners = [],
  fleet = [],
  landmarks = [],
  powerLights = [],
  dropModels = [],
  pings = [],
  materials = new Map();
const cube = new T.BoxGeometry(),
  ball = new T.SphereGeometry(1, 12, 9),
  cyl = new T.CylinderGeometry(1, 1, 1, 12);
const lit = emitMaterial(true);
const moveTo = (obj, x, y, z) => {
  obj.position.set(x, y, z);
  return obj;
};
function at(parent, obj, x = 0, y = 0, z = 0) {
  parent.add(obj);
  return moveTo(obj, x, y, z);
}
const group = (p, x, y, z) => at(p, new T.Group(), x, y, z);
const position = (obj, o, h = 0) => moveTo(obj, o.y * BLOCK, h, -o.x * BLOCK);
function material(color) {
  if (typeof color === 'object') return color;
  if (!materials.has(color))
    materials.set(
      color,
      color[0] === '!'
        ? new T.MeshBasicMaterial({ color: color.slice(1) })
        : new T.MeshLambertMaterial({ color }),
    );
  return materials.get(color);
}
function shape(parent, geo, col, x, y, z, w, h, d) {
  const mesh = at(parent, new T.Mesh(geo, material(col)), x, y, z);
  mesh.scale.set(w, h, d);
  return mesh;
}
const box = (p, ...a) => shape(p, cube, ...a);
const oval = (p, ...a) => shape(p, ball, ...a);
const tube = (p, col, x, y, z, r, h) => shape(p, cyl, col, x, y, z, r, h, r);
function bar(p, col, a, b, width, depth = width) {
  const d = v3(...b).sub(v3(...a)),
    mid = v3(...a).lerp(v3(...b), 0.5);
  const mesh = box(p, col, mid.x, mid.y, mid.z, width, d.length(), depth);
  mesh.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize());
  return mesh;
}
// Bake rigid parts into two draw calls, retaining separate pivots for joints.
function bake(p, kind = 'cement') {
  if (batching) return p;
  for (const bright of [false, true]) {
    const parts = p.children.filter(
      (m) =>
        m.isMesh &&
        m.geometry.index &&
        !m.material.map &&
        !m.material.transparent &&
        !m.material.vertexColors &&
        !!m.material.isMeshBasicMaterial === bright,
    );
    if (!parts.length) continue;
    const occlusion = bright ? null : contactBake(parts);
    const geos = parts.map((m, k) => {
      m.updateMatrix();
      const geo = m.geometry.clone().applyMatrix4(m.matrix);
      const col = new Float32Array(geo.attributes.position.count * 3);
      const tint = m.material.color.clone().multiplyScalar(occlusion ? occlusion[k] : 1);
      for (let i = 0; i < col.length; i += 3) tint.toArray(col, i);
      geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      return geo;
    });
    p.remove(...parts);
    const merged = T.mergeGeometries(geos);
    p.add(new T.Mesh(merged, bright ? lit : coating(kind)));
    geos.forEach((g) => g.dispose());
  }
  return p;
}
function texture(w, h, draw) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d'), w, h);
  const t = new T.CanvasTexture(el);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function gradient(black) {
  return texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64),
      rgb = black ? '0,5,10' : '255,255,255';
    for (const [n, a] of [
      [0, 1],
      [0.18, black ? 0.98 : 0.65],
      [0.58, black ? 0.69 : 0.13],
      [1, 0],
    ])
      g.addColorStop(n, 'rgba(' + rgb + ',' + a + ')');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
const flare = gradient(false),
  shade = gradient(true);
function glow(p, x, y, z, color, size, alpha = 0.75, ratio = 1) {
  const s = at(
    p,
    new T.Sprite(
      new T.SpriteMaterial({
        map: flare,
        color,
        opacity: alpha,
        depthWrite: false,
        blending: T.AdditiveBlending,
        transparent: true,
      }),
    ),
    x,
    y,
    z,
  );
  s.scale.set(size, size * ratio, 1);
  return s;
}
const flat = new T.PlaneGeometry(1, 1);
function stain(p, x, z, w, l, color = null, a = 0.88) {
  const m = new T.MeshBasicMaterial({
    map: color ? flare : shade,
    color: color || '#ffffff',
    transparent: true,
    opacity: a,
    depthWrite: false,
  });
  if (color) m.blending = T.AdditiveBlending;
  const s = shape(p, flat, m, x, 0.022, z, w, l, 1);
  s.rotation.x = -PI / 2;
  return s;
}
function makeSign(text, col, width, sub = '') {
  const map = texture(512, 160, (c) => {
    c.fillStyle = '#0b1a20';
    c.fillRect(0, 0, 512, 160);
    c.fillStyle = col;
    c.fillRect(0, 0, 8, 160);
    c.fillRect(502, 0, 10, 160);
    c.font = 'bold 74px Barlow, sans-serif';
    c.textAlign = 'center';
    c.fillText(text, 256, sub ? 87 : 106, 450);
    if (sub) {
      c.font = '26px Plex, monospace';
      c.fillText(sub, 256, 131, 454);
    }
  });
  return shape(new T.Group(), flat, new T.MeshBasicMaterial({ map }), 0, 0, 0, width, width * 0.3125, 1);
}
function roadTexture() {
  const r = seeded(991);
  return texture(1024, 1024, (c, w, h) => {
    c.fillStyle = '#3b4854';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 245; i++) {
      c.beginPath();
      c.moveTo(r() * w, r() * h);
      const x = r() * w,
        y = r() * h;
      c.beginPath();
      c.moveTo(x, y);
      for (let j = 0; j < 10; j++) c.lineTo(x + j * 7 + r() * 10, y + r() * 26 + j * 1.5);
      c.lineWidth = r() * 2;
      c.strokeStyle = '#0c1827a8';
      c.stroke();
    }
    c.translate(512, 512);
    for (let a = 0; a < 4; a++) {
      c.fillStyle = '#cfad64';
      c.fillRect(199, -5, 315, 2);
      c.fillRect(199, 3, 315, 2);
      c.fillStyle = '#9eaaaa';
      c.fillRect(203, -140, 315, 3);
      for (let i = 0; i < 13; i++) c.fillRect(152, i * 21 - 131, 33, 11);
      c.fillRect(195, -128, 5, 114);
      for (let i = 0; i < 3; i++) {
        c.fillRect(255 + i * 91, -79, 48, 2);
        c.fillRect(255 + i * 91, 79, 48, 2);
      }
      c.rotate(PI / 2);
    }
    c.resetTransform();
    damageRoad(c, r);
    const img = c.getImageData(0, 0, w, h),
      d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = r() * 0.79 + 0.56;
      for (let k = 0; k < 3; k++) d[i + k] *= a;
    }
    c.putImageData(img, 0, 0);
  });
}
function facade(n) {
  const r = seeded(156 + n);
  const tex = texture(768, 1024, (c, w, h) => {
    c.fillStyle = ['#50606b', '#365465', '#594e49', '#485a56', '#374456'][n];
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 6; i++) {
        const x = i * 128,
          y = j * 128;
        c.fillStyle = '#141f2699';
        c.fillRect(x, y + 121, 128, 7);
        c.fillStyle = '#a0b3bb77';
        c.fillRect(x, y + 117, 128, 4);
        c.fillStyle = '#0a141d';
        c.fillRect(x + 10, y + 10, 108, 79);
        c.fillStyle = r() < 0.08 ? '#ae8e69' : r() < 0.48 ? '#253c48' : '#182b37';
        c.fillRect(x + 16, y + 19, 98, 66);
        c.fillStyle = '#000c14';
        c.fillRect(x + 62, y + 10, 5, 78);
        c.fillRect(x + 10, y + 34, 108, 4);
        for (let k = 0; k < 3; k++) {
          c.fillStyle = '#08182440';
          c.fillRect(x + 10 + r() * 94, y + 85, r() * 10, 30 + r() * 40);
        }
        if (r() < 0.26) {
          c.beginPath();
          c.moveTo(x + 12, y + 85);
          for (let k = 0; k < 9; k++) c.lineTo(x + 12 + k * 12, y + 28 + r() * 56);
          c.lineTo(x + 110, y + 85);
          c.fillStyle = '#08131c';
          c.fill();
        }
      }
    for (let i = 0; i < 45000; i++) {
      c.fillStyle = r() < 0.5 ? '#00071222' : '#b2ccd315';
      c.fillRect(r() * w, r() * h, 1 + r() * 3, 2 + r() * 8);
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return coating('cement', tex);
}
const signs = ['TRANSIT', 'OPTICAL', 'FOUNDRY', 'POWER', 'NEXUS'];
function buildings() {
  const faces = districts.map((_, i) => facade(i)),
    r = seeded(117);
  const adverts = districts.map((s, i) =>
    makeSign(s.toUpperCase(), i % 2 ? '#ff9963' : '#8de8f4', 5.4, 'D I S T R I C T   /   0' + (i + 1)),
  );
  const shutterTex = texture(512, 512, (c) => {
    const dust = seeded(45);
    c.fillStyle = '#4e5d6a';
    c.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 13) {
      c.fillStyle = '#242d34';
      c.fillRect(0, y, 512, 4);
      c.fillStyle = '#819291';
      c.fillRect(0, y + 4, 512, 1);
    }
    for (let i = 0; i < 8000; i++) {
      c.fillStyle = '#180f0a28';
      c.fillRect(dust() * 512, dust() * 512, dust() * 8, dust() * 32);
    }
    c.fillStyle = '#151f29';
    c.fillRect(0, 402, 512, 40);
    c.fillStyle = '#c38140';
    for (let x = 0; x < 530; x += 53) {
      c.beginPath();
      c.moveTo(x, 404);
      c.lineTo(x + 22, 404);
      c.lineTo(x - 10, 440);
      c.lineTo(x - 32, 440);
      c.fill();
    }
  });
  const shutter = coating('steel', shutterTex);
  const baseFinish = coating('cement', surfaceSet('cement').map);
  baseFinish.color.set('#263843');
  const panel = signs.map((s, i) => makeSign(s, '#dbba84', 6, 'SECTOR   /   0' + (i + 1)));
  for (const b of blocks) {
    const root = position(group(scene), b);
    root.rotation.y = -(b.yaw || 0);
    pieces.push(root);
    const n = centers.indexOf(nearest(b, centers)),
      w = b.l * 72,
      l = b.w * 72,
      h = b.h * 0.223,
      ruin = h < 9;
    box(root, '#485660', 0, 0.07, 0, w + 2.2, 0.18, l + 2.2);
    shape(root, cube.clone(), baseFinish, 0, 2.2, 0, w, 4.3, l);
    if (!ruin) {
      const wall = cube.clone(),
        uv = wall.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, (uv.getY(i) * (h - 4)) / 26);
      shape(root, wall, faces[n], 0, 2 + h * 0.5, 0, w, h - 4, l);
      box(root, '#263741', 0, h + 0.26, 0, w + 0.45, 0.55, l + 0.45);
      box(root, '#394851', 1, h + 1.74, -1, 5, 3, 6);
      if (r() < 0.75) {
        const ht = 6 + r() * 11;
        tube(root, '#27313c', 2, h + ht * 0.5, -2, 0.1, ht);
        box(root, '!#ff4931', 2, h + ht, -2, 0.24, 0.4, 0.24);
      }
      if (n === 2 || n === 3)
        for (let k = -1; k <= 1; k++) {
          tube(root, '#443a38', k * 3, h + 4.5, 4, 0.89, 10);
          tube(root, '#b87757', k * 3, h + 7.5, 4, 0.91, 1);
        }
    }
    for (let j = 0; j < 4; j++) {
      const side = group(root);
      side.rotation.y = (j * PI) / 2;
      const a = j % 2 ? l : w,
        d = (j % 2 ? w : l) / 2;
      box(side, '#111f27', 0, 1.7, d + 0.01, a - 0.8, 2.99, 0.16);
      box(side, '#4a5a60', 0, 3.7, d + 0.24, a + 0.27, 0.46, 0.71);
      for (let k = -3; k <= 3; k++) {
        box(side, '#32414b', (k * a) / 7, 1.7, d + 0.15, 0.19, 3.4, 0.3);
        if (r() < 0.44) box(side, '#43515b', (k * a) / 7, 1.5, d + 0.08, a / 7 - 0.08, 2.8, 0.16);
      }
      if ((j + b.seed) % 3 !== 0) {
        shape(side, flat, shutter, -a * 0.192, 1.746, d + 0.313, a * 0.323, 3.15, 1);
        box(side, '#151e28', -a * 0.19, 3.312, d + 0.48, a * 0.351, 0.146, 0.49);
      }
      if ((b.seed + j) % 3 === 1 && !ruin) {
        const led = group(side, a * 0.381, 7.33, d + 0.68);
        led.rotation.z = PI / 2;
        box(led, '#142029', 0, 0, 0, 5.87, 1.93, 0.22);
        at(led, adverts[n].clone(), 0, 0, 0.132);
        box(led, n % 2 ? '!#ff844a' : '!#60dbe5', 0, 0.869, 0.134, 5.71, 0.081, 0.09);
      }
      if ((j + b.seed) % 4 === 0) {
        at(side, panel[n].clone(), 0, 3.52, d + 0.65);
      }
      if (!ruin) {
        for (const x of [-a / 2 + 0.24, a / 2 - 0.24]) box(side, '#384852', x, h / 2, d, 0.48, h, 0.41);
        for (let y = 4.3; y < h - 1; y += 9.6) box(side, '#25323b', 0, y, d + 0.17, a, 0.23, 0.34);
      }
      for (let i = 0; i < (ruin ? 17 : 5); i++) {
        const s = r() * (ruin ? 1.45 : 0.62) + 0.09;
        const debris = box(
          side,
          r() > 0.5 ? '#34434b' : '#53616a',
          (r() - 0.5) * a,
          s * 0.39,
          d + r() * 1.36,
          s * 1.6,
          s,
          s * 0.92,
        );
        debris.rotation.set(r() * 0.6, r() * 4, r() * 0.6);
      }
      bake(side);
    }
    if (ruin) {
      for (let k = 0; k < 28; k++) {
        const ht = r() * 7 + 2,
          x = (r() - 0.5) * w,
          z = (r() - 0.5) * l;
        box(root, '#43535b', x, 3 + ht * 0.5, z, 0.46, ht, 0.5);
        bar(root, '#1c2a33', [x, ht + 3, z], [x + r(), ht + 4.7, z + r()], 0.056);
      }
    }
    blockDetails(root, b, h, w, l, ruin);
    b.shell = root;
    collectStatic(root, b);
    bake(root);
  }
}
function streetFurniture() {
  const cable = [];
  for (let i = 0; i <= 10; i++)
    for (let j = 0; j <= 10; j++) {
      if (avenueGap({ x: i - 0.16, y: j + 0.156 }) < 0.19) continue;
      const a = group(scene, j * BLOCK + 5.64, 0, -i * BLOCK + 5.8);
      pieces.push(a);
      const pole = '#283842';
      tube(a, pole, 0, 3.62, 0, 0.086, 7.25);
      tube(a, '#44545e', 0, 0.45, 0, 0.19, 0.9);
      bar(a, pole, [0, 6, 0], [-1.03, 7.14, 0], 0.094);
      box(a, pole, -1.34, 7.1, 0, 2.7, 0.16, 0.16);
      box(a, pole, -2.38, 7.06, 0, 1.08, 0.23, 0.43);
      if ((i + j) % 3) {
        const lamps = group(a);
        box(lamps, '!#e1faff', -2.4, 6.94, 0, 0.97, 0.06, 0.34);
        glow(lamps, -2.4, 6.82, 0, '#bbecff', 3, 0.6);
        stain(lamps, -2.4, 0, 9, 9, '#b2edff', 0.175);
        powerLights.push(lamps);
      }
      if (i % 3 === 1) {
        box(a, '#1d292e', -1.71, 5.38, 0.14, 3.5, 0.073, 0.093);
        box(a, '#162328', -2.86, 4.89, 0.18, 0.52, 1.13, 0.46);
        for (let k = 0; k < 3; k++)
          tube(a, k ? '#263541' : '!#f63d24', -2.86, 5.24 - k * 0.35, 0.42, 0.126, 0.062).rotation.x =
            PI / 2;
        glow(a, -2.86, 5.24, 0.5, '#ff4026', 1.56, 0.72);
      }
      if (j < 10 && avenueGap({ x: i - 0.16, y: j + 1.156 }) >= 0.19) {
        for (let k = 0; k < 2; k++)
          for (let s = 0; s < 12; s++)
            for (const u of [s / 12, (s + 1) / 12]) {
              cable.push(
                a.position.x + 36 * u,
                6.76 - k * 0.19 - Math.sin(PI * u) * (1.2 + k * 0.26),
                a.position.z + k * 0.29,
              );
            }
      }
      if ((i * 4 + j) % 5 === 0) {
        box(a, '#364c57', 0, 1.2, -1.32, 1.6, 2.4, 0.78);
        for (let k = -2; k < 3; k++) box(a, '#18222b', 0, 1.62 + k * 0.108, -0.915, 1.21, 0.06, 0.025);
      }
      collectStatic(a, null);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(cable, 3));
  scene.add(new T.LineSegments(geo, new T.LineBasicMaterial({ color: '#0e2029' })));
  const border = group(scene);
  for (let j = 0; j < 4; j++) {
    const wall = group(border, 180, 0, -180);
    wall.rotation.y = (j * PI) / 2;
    box(wall, '#36404b', 0, 1, 187, 377, 2, 0.48);
    for (let k = -18; k <= 18; k++) {
      box(wall, '#54606b', k * 10, 2, 187, 0.4, 4, 0.69);
      box(wall, '!#ff552c', k * 10, 3.89, 187, 0.41, 0.19, 0.71);
    }
    collectStatic(wall, null);
  }
}
function character(hostile = false) {
  const root = group(scene),
    hips = group(root, 0, 0.91, 0),
    chest = group(hips),
    head = group(chest, 0, 0.78, 0);
  const coat = hostile ? '#8829b9' : '#e55913',
    accent = hostile ? '#e169ff' : '#ff862b',
    dark = '#17212a',
    ink = '#0c141c',
    metal = '#44515b';
  const arms = [],
    legs = [];
  const contact = stain(scene, 0, 0, 1.65, 1.04);
  root.userData.ground = contact;
  oval(hips, dark, 0, 0.013, 0, 0.216, 0.2, 0.153);
  oval(chest, coat, 0, 0.38, 0, 0.272, 0.375, 0.18);
  oval(chest, accent, 0, 0.524, 0, 0.32, 0.148, 0.21);
  oval(head, coat, 0, 0.029, 0.034, 0.208, 0.254, 0.217);
  oval(head, ink, 0, 0.017, -0.108, 0.176, 0.18, 0.141);
  box(head, '!#80fdff', 0, 0.047, -0.246, 0.174, 0.025, 0.012);
  oval(head, coat, 0, 0.165, -0.051, 0.19, 0.103, 0.195);
  oval(chest, coat, 0, 0.61, 0.09, 0.228, 0.112, 0.19);
  // Faceted storm cape, with a short split and a reinforced hem.
  const cape = group(chest, 0, 0.46, 0.114);
  for (const i of [-1, 1]) {
    const flap = shape(
      cape,
      new T.CylinderGeometry(0.64, 1, 1, 8),
      coat,
      i * 0.117,
      -0.31,
      0.058,
      0.19,
      0.74,
      0.082,
    );
    flap.rotation.set(-0.14, 0, i * 0.165);
    const lineColor = hostile ? '#532464' : '#943310';
    bar(head, lineColor, [i * 0.045, 0.275, 0.053], [i * 0.123, 0.132, 0.208], 0.016);
    bar(head, lineColor, [i * 0.123, 0.132, 0.208], [i * 0.137, -0.071, 0.18], 0.016);
    box(chest, metal, i * 0.164, 0.353, 0.332, 0.043, 0.33, 0.034);
    for (let k = 0; k < 3; k++) box(chest, ink, i * 0.154, 0.263 + k * 0.087, 0.355, 0.08, 0.027, 0.027);
    box(chest, ink, i * 0.241, 0.117, 0.109, 0.08, 0.119, 0.145);
    const strap = box(chest, ink, 0.148 * i, 0.39, 0.132, 0.061, 0.427, 0.124);
    strap.rotation.z = -i * 0.11;
    const arm = group(chest, 0.284 * i, 0.475, 0),
      elbow = group(arm, 0.043 * i, -0.284, 0);
    arms.push({ arm, elbow, i });
    oval(arm, coat, 0, -0.108, 0, 0.106, 0.207, 0.108);
    tube(arm, ink, 0.023 * i, -0.162, 0, 0.11, 0.053);
    box(arm, metal, i * 0.095, -0.118, 0, 0.041, 0.102, 0.116);
    if (!hostile && i > 0) {
      box(elbow, ink, 0, -0.404, -0.061, 0.104, 0.255, 0.124);
      box(elbow, metal, 0, -0.494, -0.06, 0.116, 0.079, 0.137);
      box(elbow, '!#42fff1', 0, -0.533, -0.06, 0.075, 0.034, 0.084);
    }
    tube(arm, dark, 0.033 * i, -0.239, 0, 0.092, 0.085);
    oval(elbow, dark, 0, -0.13, 0, 0.082, 0.192, 0.088);
    tube(elbow, metal, 0, -0.185, 0, 0.086, 0.083);
    oval(elbow, ink, 0, -0.322, 0, 0.073, 0.105, 0.072);
    if (i < 0) box(elbow, '!#44fbdc', -0.073, -0.18, -0.031, 0.04, 0.049, 0.047);
    const leg = group(hips, 0.127 * i, 0, 0),
      knee = group(leg, 0, -0.417, 0);
    legs.push({ leg, knee, i });
    oval(leg, dark, 0, -0.196, 0, 0.123, 0.283, 0.128);
    tube(leg, ink, 0, -0.231, 0, 0.131, 0.068);
    box(leg, metal, 0.096 * i, -0.253, 0.01, 0.072, 0.139, 0.118);
    oval(knee, metal, 0, 0, -0.054, 0.093, 0.13, 0.078);
    oval(knee, '#202c34', 0, -0.165, 0.013, 0.097, 0.221, 0.114);
    tube(knee, ink, 0, -0.277, 0, 0.106, 0.12);
    box(knee, ink, 0, -0.407, -0.066, 0.187, 0.156, 0.332);
    box(knee, metal, 0, -0.447, -0.06, 0.193, 0.06, 0.347);
    for (const part of [arm, elbow, leg, knee]) bake(part, 'cloth');
  }
  box(chest, ink, 0, 0.347, 0.242, 0.346, 0.426, 0.183);
  box(chest, metal, 0, 0.437, 0.339, 0.303, 0.176, 0.042);
  box(chest, dark, 0, 0.424, 0.364, 0.274, 0.12, 0.021);
  box(chest, '!#44ffeb', 0, 0.422, 0.381, 0.03, 0.137, 0.014);
  box(chest, metal, 0, 0.218, 0.341, 0.254, 0.09, 0.037);
  box(chest, ink, -0.118, 0.598, 0.27, 0.032, 0.296, 0.032);
  glow(chest, 0, 0.422, 0.39, '#00ebff', 0.36, 0.47);
  for (const part of [head, chest, cape, hips]) bake(part, 'cloth');
  return {
    root,
    step(p, dt) {
      position(root, p, p.alt || 0);
      position(contact, p, 0.024);
      contact.material.opacity = 0.89 / (1 + (p.alt || 0));
      contact.visible = root.visible;
      const striding = hostile ? this.last !== p.walk : p.moving;
      if (hostile && this.x !== undefined && striding) p.face = Math.atan2(p.y - this.y, p.x - this.x);
      this.x = p.x;
      this.y = p.y;
      this.last = p.walk;
      root.rotation.y = -(p.face || 0);
      const air = p.alt > 0 && !p.roof,
        run = p.running || hostile;
      const phase = hostile ? p.walk * 4.3 : p.walk,
        bend = p.duck ? 0.27 : 0;
      const power = air ? 0.34 : striding ? (run ? 0.79 : 0.48) : 0.035,
        swing = air ? 0.51 : Math.sin(phase) * power;
      hips.position.y = 0.91 - bend + Math.abs(swing) * 0.074;
      chest.rotation.x =
        -(p.duck ? 0.46 : run && striding ? 0.28 : 0.073) + 0.014 * Math.sin(worldTime * 3);
      chest.rotation.y = swing * 0.19;
      cape.rotation.x = -(0.09 + Math.abs(swing) * 0.42);
      for (const { leg, knee, i } of legs) {
        leg.rotation.x = swing * i + bend * 2.95 + (air ? 0.45 : 0);
        knee.rotation.x = -(air ? 0.95 : bend * 5 + Math.max(0.04, -Math.cos(phase) * i * power * 1.24));
      }
      for (const { arm, elbow, i } of arms) {
        arm.rotation.x = !hostile && firing && i > 0 ? 1.31 : -swing * i - 0.27;
        arm.rotation.z = i * (0.09 + (air ? 0.65 : 0));
        if (p.gliding) {
          arm.rotation.x = 2.44;
          arm.rotation.z = i * 0.24;
        }
        if (p.line) arm.rotation.x = 2.45 + i * 0.46 * Math.sin(worldTime * 10);
        elbow.rotation.x = !hostile && firing && i > 0 ? 0.3 : run && striding ? 1.29 : 0.53;
      }
    },
  };
}
function scannerFan(root) {
  const n = 72;
  const sheet = (opacity) => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(n * 9), 3));
    const m = at(
      root,
      new T.Mesh(
        g,
        new T.MeshBasicMaterial({
          color: 0xff321b,
          transparent: true,
          opacity,
          depthWrite: false,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
        }),
      ),
    );
    m.frustumCulled = false;
    return m;
  };
  const cone = sheet(0.054),
    ground = sheet(0.108),
    ranges = new Float32Array(n + 1);
  return (o, h) => {
    cone.visible = ground.visible = game.stage < 2 && !(o.stun > 0);
    if (!cone.visible) return;
    const walls = blocks.filter((b) => Math.abs(b.x - o.x) < 1.9 && Math.abs(b.y - o.y) < 1.9);
    const a = cone.geometry.attributes.position,
      b = ground.geometry.attributes.position;
    for (let j = 0; j <= n; j++) {
      const t = o.angle - 0.493 + (j * 0.986) / n;
      ranges[j] = Math.max(0, sightRange(o, Math.cos(t), Math.sin(t), 1.38, walls) * BLOCK - 0.12);
    }
    // Each strip ends at the nearer edge to avoid bridging corners.
    for (let j = 0; j < n; j++) {
      const d = Math.min(ranges[j], ranges[j + 1]),
        i = j * 3;
      a.setXYZ(i, 0, h, -Math.min(2.43, d));
      b.setXYZ(i, 0, 0.045, 0);
      for (let k = 0; k < 2; k++) {
        const t = -0.493 + ((j + k) * 0.986) / n,
          x = d * Math.sin(t),
          z = -d * Math.cos(t);
        a.setXYZ(i + 1 + k, x, Math.max(0.05, h * (1 - d / 49.7)), z);
        b.setXYZ(i + 1 + k, x, 0.045, z);
      }
    }
    a.needsUpdate = b.needsUpdate = true;
  };
}
function mech(i) {
  const root = group(scene),
    hull = group(root, 0, 8, 0);
  const dark = '#101c26',
    iron = '#344451',
    steel = '#63727a',
    rust = '#b95b31';
  stain(root, 0, 0, 12, 7);
  box(hull, dark, 0, 0, 0, 6, 2.06, 3.85);
  box(hull, iron, 0, 0.9, 0, 4.85, 1.14, 3.39);
  box(hull, steel, 0, 1.48, 0, 3.22, 0.19, 2.4);
  box(hull, dark, 0, 0.12, -1.86, 4, 1.21, 0.8);
  box(hull, '!#fb290e', 0, 0.04, -2.32, 2.9, 0.34, 0.18);
  box(hull, '!#fff3b2', 0, 0.04, -2.43, 2.18, 0.111, 0.07);
  glow(hull, 0, 0.04, -2.49, '#ff2413', 8, 1.12, 0.62);
  glow(hull, 0, 0.04, -2.48, '#ff3615', 13, 0.87, 0.04);
  const legs = [];
  for (let s of [-1, 1]) {
    mechDetails(hull, s, i);
    const armor = fairing(hull, iron, s * 3.19, 0.22, 0, 2.14, 2, 4.6);
    armor.rotation.z = -s * 0.27;
    box(hull, steel, s * 3.36, 1.17, 0, 1.93, 0.19, 4.63).rotation.z = -s * 0.27;
    box(hull, dark, s * 3.61, 0.05, -2.26, 1.33, 0.79, 0.24);
    tube(hull, dark, s * 2.65, 2, 1, 0.055, 3.61);
    box(hull, '!#ff3820', s * 2.65, 3.82, 1, 0.13, 0.15, 0.13);
    for (let j = 0; j < 6; j++)
      box(
        hull,
        j % 2 ? steel : rust,
        s * (3.04 + 0.216 * j),
        0.14,
        -2.41,
        0.117,
        0.53,
        0.093,
      ).rotation.z = -0.26;
    for (let j = 0; j < 6; j++) box(hull, dark, s * 4.19, 0.25, j * 0.52 - 1.43, 0.22, 0.76, 0.22);
    const claw = group(hull, s * 3.9, -0.05, 0);
    bar(claw, dark, [0, 0, 0], [s * 1.2, -2.4, -0.2], 0.51);
    bar(claw, steel, [s * 0.33, 0, 0], [s * 1.6, -2.34, -0.2], 0.18);
    bar(claw, iron, [s * 1.24, -2.2, -0.2], [s * 1.53, -4.37, -0.92], 0.83);
    for (const i of [-1, 1])
      bar(claw, dark, [s * 1.53 + i * 0.34, -4.2, -0.92], [s * 1.61 + i * 0.23, -5.31, -1.25], 0.2);
    const hip = group(root, s * 1.82, 6.95, 0),
      joint = group(hip, s * 0.7, -3.05, -0.86);
    bar(hip, dark, [0, 0.25, 0], [s * 0.7, -3.05, -0.86], 1.21, 1.45);
    bar(hip, iron, [s * 0.51, -0.32, 0], [s * 1.05, -2.66, -0.76], 0.92, 1.5);
    bar(hip, steel, [0, 0, 0.82], [s * 0.75, -3, 0.32], 0.27);
    for (const t of [-1, 1]) {
      tube(joint, steel, t * 0.88, 0, 0, 0.54, 0.19).rotation.z = PI / 2;
      bar(hip, steel, [s * 0.33, 0, -0.74], [s * 0.9, -2.77, -1.4], 0.17);
      box(joint, dark, t * 0.49, -3.6, -0.55, 0.34, 0.55, 0.54);
    }
    tube(joint, iron, 0, 0, 0, 0.75, 1.8).rotation.z = PI / 2;
    box(joint, rust, 0, 0, -0.76, 1.36, 0.23, 0.123);
    bar(joint, dark, [0, 0, 0], [0, -3.7, 0.93], 0.76);
    for (const j of [-1, 1]) bar(joint, steel, [j * 0.44, 0, 0], [j * 0.44, -3.52, 0.88], 0.157);
    box(joint, iron, 0, -2.42, 0.65, 1.09, 1.63, 1.31).rotation.x = -0.23;
    box(joint, dark, 0, -3.59, 0.61, 1.55, 0.77, 2.48);
    const footprint = stain(root, s * 2.52, 0, 3.6, 4.66, null, 0.87);
    legs.push({ hip, joint, claw, s, footprint });
    for (const part of [claw, hip, joint]) bake(part, 'steel');
  }
  for (const s of [-1, 1]) {
    const pod = box(hull, iron, s * 3.31, 1.82, 0.25, 1.32, 1.15, 2.94);
    pod.rotation.x = 0.19;
    for (const j of [-1, 1]) {
      tube(hull, dark, s * 3.31 + j * 0.31, 2.09, -1.25, 0.28, 0.34).rotation.x = PI * 0.5;
      tube(hull, '!#ff4c29', s * 3.31 + j * 0.31, 2.09, -1.46, 0.14, 0.12).rotation.x = PI * 0.5;
    }
  }
  bake(hull, 'steel');
  const charge = glow(hull, 0, 2.1, -0.7, '#ffa441', 9, 1);
  const sparks = glow(hull, 0, 0.9, 0, '#4cffff', 15, 1);
  const fan = scannerFan(root);
  return {
    root,
    step(o) {
      position(root, o);
      root.rotation.y = -o.angle;
      const stride = Math.sin(o.walk * 0.596);
      hull.position.y = 8 + 0.23 * Math.abs(stride);
      hull.rotation.z = stride * 0.039;
      charge.visible = attack?.bot === o && attack.age < 1.26;
      if (charge.visible) charge.material.opacity = 0.55 + attack.age * 0.67;
      sparks.visible = o.stun > 0;
      sparks.material.opacity = 0.73 + 0.27 * Math.sin(worldTime * 40);
      hull.rotation.x = o.stun > 0 ? -0.29 : 0;
      fan(o, hull.position.y);
      for (const { hip, joint, claw, s, footprint } of legs) {
        hip.rotation.x = stride * s * 0.31;
        joint.rotation.x = -s * stride * 0.22;
        const lift = o.walk ? Math.max(0, s * Math.cos(o.walk * 0.596)) * 0.66 : 0;
        hip.position.y = 6.96 + lift - 0.86 * Math.sin(hip.rotation.x);
        footprint.position.z = -stride * s * 1.39;
        footprint.material.opacity = 0.84 - lift;
        claw.rotation.x = -s * stride * 0.22;
      }
    },
  };
}
function automobile(i) {
  const root = group(scene),
    body = group(root),
    tires = [];
  const shell = ['#d76a24', '#637b80', '#a0a7a6', '#9a3824'][i % 4],
    rubber = '#10141b',
    chrome = '#879299',
    glass = coating('glass', surfaceSet('glass').map);
  glass.color.set('#1d3748');
  stain(root, 0, 0, 3.3, 6.15);
  box(body, rubber, 0, 0.45, 0, 2.01, 0.3, 4.62);
  carDetails(body, i, shell);
  fairing(body, shell, 0, 0.765, 0, 2.14, 0.47, 4.67);
  box(body, shell, 0, 1.003, -1.37, 2.08, 0.13, 1.77).rotation.x = -0.059;
  box(body, glass, 0, 1.227, 0.264, 1.898, 0.618, 2.07);
  box(body, glass, 0, 1.266, -0.786, 1.908, 0.79, 0.19).rotation.x = 0.873;
  box(body, glass, 0, 1.259, 1.33, 1.917, 0.81, 0.19).rotation.x = -0.96;
  fairing(body, shell, 0, 1.562, 0.25, 1.955, 0.122, 1.687);
  box(body, rubber, 0, 1.118, 2.069, 2.157, 0.068, 0.286);
  for (let j = -1; j < 2; j++) box(body, chrome, j * 0.793, 1.031, 2.068, 0.056, 0.173, 0.112);
  for (let j = 0; j < 6; j++)
    box(body, '#33495b', 0, 1.066 + j * 0.073, 1.756 - j * 0.105, 1.684, 0.012, 0.029);
  box(body, rubber, 0, 0.74, -2.353, 1.31, 0.32, 0.09);
  box(body, rubber, 0, 0.763, 2.349, 2.1, 0.278, 0.07);
  box(body, chrome, 0, 0.45, 2.37, 1.8, 0.061, 0.079);
  box(body, '!#ffe3c4', 0, 0.65, 2.407, 0.474, 0.135, 0.014);
  for (const s of [-1, 1]) {
    box(body, rubber, s * 0.977, 1.32, 0.18, 0.046, 0.48, 0.117);
    bar(body, shell, [s * 0.958, 1.005, -1.14], [s * 0.94, 1.546, -0.54], 0.104);
    bar(body, shell, [s * 0.961, 1.01, 1.74], [s * 0.942, 1.55, 1.043], 0.156);
    box(body, rubber, s * 1.068, 0.73, 0, 0.044, 0.14, 4.49);
    box(body, rubber, s * 1.09, 1.18, -0.68, 0.254, 0.124, 0.2);
    box(body, rubber, s * 0.166, 1.632, 0.25, 0.242, 0.024, 1.693);
    box(body, rubber, s * 0.166, 1.073, -1.4, 0.242, 0.022, 1.79).rotation.x = -0.059;
    box(body, '!#ff3622', s * 0.621, 0.773, 2.398, 0.748, 0.126, 0.048);
    box(body, '!#cefbff', s * 0.789, 0.804, -2.381, 0.467, 0.17, 0.034);
    glow(body, s * 0.617, 0.77, 2.456, '#ff3110', 1.8, 0.85, 0.6);
    glow(body, s * 0.789, 0.81, -2.421, '#b3e7ff', 2, 0.92, 0.66);
    stain(body, s * 0.69, -4, 2.6, 7, '#bbf8ff', 0.3);
    for (const z of [-1.51, 1.51]) {
      const hub = group(root, s * 1.014, 0.419, z);
      tube(hub, rubber, 0, 0, 0, 0.432, 0.28).rotation.z = PI / 2;
      tube(hub, chrome, 0, 0, 0, 0.267, 0.29).rotation.z = PI / 2;
      tube(hub, rubber, 0, 0, 0, 0.207, 0.307).rotation.z = PI / 2;
      for (let j = 0; j < 5; j++)
        box(hub, chrome, s * 0.165, 0, 0, 0.035, 0.437, 0.04).rotation.x = (j * PI) / 5;
      stain(root, s * 1.014, z, 0.84, 1.37, null, 0.94);
      tires.push(bake(hub, 'steel'));
    }
  }
  bake(body, 'paint');
  return {
    root,
    step(car) {
      position(root, car);
      root.rotation.y = -car.angle;
      body.rotation.z = car === ride ? car.steer * car.speed * 0.063 : 0;
      for (const t of tires) {
        t.rotation.x = car === ride ? -flywheel : 0;
        t.rotation.y = car === ride && t.position.z < 0 ? -car.steer * 0.46 : 0;
      }
    },
  };
}
function landmark(o, n, type) {
  const root = position(group(scene), o),
    shell = '#1e2d39',
    metal = '#596873',
    litGroup = group(root);
  const color = type === 'tower' ? '#ff5924' : '#48fede';
  if (type === 'tower') {
    towerDetails(root, n);
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        bar(root, shell, [s * 2, 0, t * 2], [s * 0.34, 29, t * 0.34], 0.31);
        for (let j = 0; j < 6; j++) {
          const a = 2 - j * 0.262;
          bar(
            root,
            metal,
            [s * a, j * 4.5, t * a],
            [-s * (a - 0.262), j * 4.5 + 4.5, t * (a - 0.262)],
            0.105,
          );
        }
      }
    for (let i = 1; i < 7; i++) {
      const w = 5 - i * 0.506;
      box(root, shell, 0, i * 4.5, 0, w, 0.72, w);
      box(litGroup, '!' + color, 0, i * 4.5, 0, w + 0.12, 0.114, w + 0.12);
    }
    tube(root, shell, 0, 30, 0, 0.175, 13);
    tube(litGroup, '!' + color, 0, 36, 0, 0.224, 2);
    glow(litGroup, 0, 37, 0, color, 12);
    for (let i = 0; i < 4; i++) {
      const sign = group(root);
      sign.rotation.y = (i * PI) / 2;
      at(sign, makeSign('RELAY 0' + (n + 1), color, 4, o.name.toUpperCase()), 0, 4.5, 2.47);
    }
  } else {
    const w = type === 'gate' ? 10 : 4.5;
    shelterDetails(root, w);
    for (const s of [-1, 1]) {
      box(root, shell, s * w * 0.5, 1.83, 0, 0.72, 3.66, 1.13);
      for (const d of [-1, 1])
        box(litGroup, '!' + color, s * w * 0.5, 1.85, d * 0.582, 0.17, 3.49, 0.068);
      glow(litGroup, s * w * 0.5, 2, 0.686, color, 3, 0.67);
    }
    box(root, shell, 0, 3.65, 0, w + 1.28, 0.63, 1.41);
    for (const s of [-1, 1]) {
      const sign = at(
        root,
        makeSign(type === 'gate' ? 'EXIT  /  SW' : 'SHELTER', color, 3.3),
        0,
        3.7,
        s * 0.735,
      );
      sign.rotation.y = s > 0 ? 0 : PI;
    }
  }
  stain(litGroup, 0, 0, 10, 9, color, 0.48);
  const ring = shape(
    litGroup,
    new T.TorusGeometry(1, 0.018, 4, 48),
    '!' + color,
    0,
    0.053,
    0,
    2.65,
    2.65,
    2.65,
  );
  ring.rotation.x = PI / 2;
  bake(root, 'steel');
  bake(litGroup);
  landmarks.push({ root, litGroup, o, n, type });
}
function pickup() {
  const root = group(scene);
  const gem = shape(
    root,
    new T.IcosahedronGeometry(0.31, 0),
    new T.MeshBasicMaterial({ color: 0xffffff }),
    0,
    1,
    0,
    1,
    1,
    1,
  );
  const glowGem = glow(root, 0, 1, 0, '#ffffff', 2.4);
  const foot = stain(root, 0, 0, 3, 3, '#ffffff', 0.51);
  const ring = shape(root, new T.TorusGeometry(0.68, 0.028, 5, 24), gem.material, 0, 0.033, 0, 1, 1, 1);
  ring.rotation.x = -PI / 2;
  return {
    root,
    step(o) {
      const color = game.stashes.includes(o)
        ? '#e177ff'
        : o.kind === 'cell'
          ? '#60ebff'
          : o.kind === 'decoy'
            ? '#a593ff'
            : '#ffd151';
      position(root, o);
      gem.material.color.set(color);
      glowGem.material.color.set(color);
      foot.material.color.set(color);
      gem.rotation.y = worldTime;
      gem.position.y = 1.05 + Math.sin(worldTime * 2.3) * 0.13;
    },
  };
}
function initWorld() {
  heightFog();
  renderer = new T.WebGLRenderer({
    canvas: $('world'),
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  film();
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(60, 1, 0.075, 440);
  scene.fog = new T.FogExp2('#93b0c0', 0.0139);
  ambient = at(scene, new T.HemisphereLight(0xc4e5ff, 0x68707e, 1.65));
  sun = at(scene, new T.DirectionalLight(0xffe2ba, 1.7), -42, 69, -35);
  pool = at(scene, new T.PointLight(0xdaf3ff, 10, 16, 1.45));
  makeSky();
  makePavement();
  batching = true;
  buildings();
  streetFurniture();
  cityLandmarks();
  batching = false;
  finalizeStatic();
  buildRooms();
  towers.forEach((o, n) => landmark(o, n, 'tower'));
  safe.forEach((o, n) => landmark(o, n, 'safe'));
  landmark(gate, 0, 'gate');
  for (const k of ['cloth', 'steel', 'paint']) rimMaterial(coating(k));
  hero = character();
  for (let i = 0; i < 8; i++) runners.push(character(true));
  for (let i = 0; i < parked.length; i++) fleet.push(automobile(i));
  for (let i = 0; i < 22; i++) bots.push(mech(i));
  initShadows();
  rain = weatherPool();
  renderer.info.autoReset = false;
}
function cameraRig(dt) {
  const a = heading,
    u = Math.sin(a),
    v = Math.cos(a);
  const arm = (player.gliding ? 8.5 : ride ? 8.25 : 4.68) + camOffset,
    shoulder = ride ? 0 : 0.57;
  const height = (player.gliding ? 1.98 : ride ? 1.77 : player.duck ? 1.025 : 1.31) + (player.alt || 0);
  const x = player.y * BLOCK,
    z = -player.x * BLOCK,
    co = Math.cos(tilt);
  const dx = -u * arm * co + v * shoulder,
    dz = v * arm * co + u * shoulder;
  let scale = 1;
  for (let i = 1; i < 25; i++) {
    const k = i / 24;
    const cx = -(z + dz * k) / BLOCK,
      cy = (x + dx * k) / BLOCK;
    if (player.inside ? roomWall(cx, cy, 0.014) : wallAt(cx, cy, player.alt + 0.6, 0.011)) {
      scale = Math.max(0.07, (i - 1.5) / 24);
      break;
    }
  }
  const h = Math.max(player.alt + 0.32, height + Math.sin(tilt) * arm * scale);
  camera.position.set(x + dx * scale, player.inside ? Math.min(3.68, h) : h, z + dz * scale);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = -a;
  camera.rotation.x = -tilt + 0.081;
  if (h < 0.35) camera.rotation.x = Math.min(camera.rotation.x, 0.26);
  camera.rotation.z = ride && !settings.reduced ? ride.steer * ride.speed * 0.053 : 0;
  const fov =
    (innerWidth < innerHeight ? 74 : 57) +
    (settings.reduced ? 0 : ride ? Math.abs(ride.speed) * 14 : player.running ? 5 : 0);
  camera.fov += (fov - camera.fov) * (1 - Math.exp(-dt * 6));
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  hero.root.visible = !ride && !player.hidden && scale > 0.32;
  sky.position.copy(camera.position);
  pool.position.set(x + u * 2.44, 2.85, z - v * 2.44);
}
function updateMarkers() {
  const p = player,
    a = heading,
    dx = objective.x - p.x,
    dy = objective.y - p.y;
  const relative = wrapAngle(Math.atan2(dy, dx) - a);
  const label = objective.name || itemNames[objective.kind];
  const projected = v3(objective.y * BLOCK, 2.25, -objective.x * BLOCK).project(camera);
  const bearing = $('bearing');
  const visible =
    projected.z < 1 && projected.z > 0 && Math.abs(projected.x) < 0.79 && Math.abs(projected.y) < 0.55;
  bearing.style.left = (visible ? 50 + projected.x * 50 : clamp(50 + relative * 35, 16, 84)) + '%';
  bearing.style.top = (visible ? 50 - projected.y * 50 : 32) + '%';
  bearing.hidden = !!player.inside || distance(objective, p) < (objective.name ? 0.142 : 0.064);
  setText(
    'bearing',
    '<span>' +
      (visible ? '' : relative < 0 ? '◀ ' : '') +
      label +
      ' · ' +
      Math.round(distance(objective, p) * BLOCK) +
      ' m' +
      (!visible && relative >= 0 ? ' ▶' : '') +
      '</span>' +
      (visible ? '<i></i>' : ''),
  );
  $('radar').hidden = game.stage !== 0;
  if (game.stage) return;
  const c = $('radar').getContext('2d');
  c.clearRect(0, 0, 320, 320);
  c.save();
  c.translate(160, 160);
  c.beginPath();
  c.arc(0, 0, 155, 0, 2 * PI);
  c.clip();
  c.fillStyle = '#0b1821e0';
  c.fillRect(-160, -160, 320, 320);
  c.rotate(-a);
  const sc = 44;
  c.translate(-p.y * sc, p.x * sc);
  c.fillStyle = '#344854';
  c.fillRect(-7, -447, 454, 454);
  traceAvenues(c, sc, [
    [0.36, '#94c3bd'],
    [0.285, '#466363'],
  ]);
  for (const b of blocks) {
    c.fillStyle = b.fallen ? '#563837' : b.venue ? '#805638' : '#101e28';
    drawLot(c, b, sc);
  }
  function dot(o, col, r) {
    c.beginPath();
    c.arc(o.y * sc, -o.x * sc, r, 0, PI * 2);
    c.fillStyle = col;
    c.fill();
  }
  for (const r of robots) dot(r, '#ff5647', 5);
  for (const s of safe) if (online(s)) dot(s, '#42ffcf', 5);
  for (const car of cars) if (car !== ride && car.wear < 4) dot(car, '#b9cddd', 3);
  dot(towers[0], '#ff6d2e', 8);
  dot(objective, '#ffca77', 6);
  c.restore();
  c.fillStyle = '#fff';
  c.beginPath();
  c.moveTo(160, 146);
  c.lineTo(169, 171);
  c.lineTo(160, 166);
  c.lineTo(151, 171);
  c.fill();
  c.strokeStyle = '#a7bdc980';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(160, 160, 155, 0, PI * 2);
  c.stroke();
}
function drawCity(dt) {
  if (!innerWidth || !innerHeight) return;
  if (!renderer) initWorld();
  worldTime += dt;
  const res = resolution();
  const w = Math.floor(innerWidth * res),
    h = Math.floor(innerHeight * res);
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false);
  camera.aspect = innerWidth / innerHeight;
  cameraRig(dt);
  if (shot) frameShot();
  visibility();
  updateShadows();
  const night = game.stage >= 2;
  renderer.toneMappingExposure = night ? 1.26 : 1.02;
  scene.fog.color.set(night ? '#0b1b31' : '#91bbcd');
  scene.fog.density = night ? 0.023 : 0.0159;
  sky.material.color.set(night ? '#263c5a' : '#ffffff');
  scene.environmentIntensity = night ? 0.105 : 0.65;
  ambient.intensity = night ? 0.52 : scene.environment ? 1.14 : 1.58;
  sun.intensity = night ? 0.26 : 1.83;
  pool.intensity = night ? 39 : 7;

  for (const l of powerLights) l.visible = !night;
  for (const m of pieces)
    m.visible = m.position.distanceToSquared(camera.position) < (m.userData.contact ? 1800 : 16500);
  for (const m of landmarks) {
    m.root.visible = distance(player, m.o) < 4.2;
    m.litGroup.visible =
      m.type === 'safe'
        ? !!(online(m.o) && reserve(m.o))
        : m.type === 'gate'
          ? game.stage === 5
          : m.n >= game.stage;
  }
  if (shot?.kind === 'link') {
    const stage = shot.elapsed / shot.duration;
    landmarks.find((m) => m.o === shot.subject).litGroup.visible =
      stage < 0.32 || (stage > 0.38 && stage < 0.43);
  }
  luminous();
  rimSources(night);
  hero.step(player, dt);
  for (const [models, actors, limit] of [
    [bots, robots, 3.7],
    [fleet, cars, 2.6],
    [runners, thieves, 2.18],
  ]) {
    models.forEach((m, i) => {
      const o = actors[i];
      m.root.visible =
        !!o && distance(player, o) < limit && !(actors === thieves && i === 7 && game.stage < 3);
      if (m.root.userData.ground) m.root.userData.ground.visible = m.root.visible;
      if (m.root.visible) m.step(o, dt);
    });
  }
  const drops = [...items.filter((it) => !game.taken.includes(it.id)), ...game.stashes].filter(
    (it) => distance(it, player) < 2.22,
  );
  while (dropModels.length < drops.length) dropModels.push(pickup());
  dropModels.forEach((m, i) => {
    m.root.visible = i < drops.length;
    if (m.root.visible) m.step(drops[i]);
  });
  const signals = [...trails, ...lures];
  while (pings.length < signals.length) pings.push(glow(scene, 0, 0, 0, '#ff6322', 1));
  pings.forEach((s, i) => {
    const o = signals[i];
    s.visible = !!o;
    if (!o) return;
    const lure = i >= trails.length;
    position(s, o, lure ? 0.63 : 0.11);
    s.material.color.set(lure ? '#778aff' : '#ff5e21');
    s.scale.setScalar(lure ? 4 + Math.sin(worldTime * 8) : 1.4);
    s.material.opacity = lure ? 0.9 : o.life * 0.36;
  });
  renderRooms();
  drawKit();
  renderSiege();
  finalSignal();
  rain(dt);
  if (!arc) {
    const discharge = emitMaterial(false);
    discharge.emissive.set('#77fff7');
    arc = box(scene, discharge, 0, 0, 0, 1, 1, 1);
  }
  arc.visible = !!firing;
  if (firing) {
    const a = v3(
      player.y * BLOCK + Math.sin(heading) * 0.82 + Math.cos(heading) * 0.3,
      1.42 + player.alt,
      -player.x * BLOCK - Math.cos(heading) * 0.82 + Math.sin(heading) * 0.3,
    );
    const b = v3(firing.bot.y * BLOCK, 7.5, -firing.bot.x * BLOCK);
    arc.position.lerpVectors(a, b, 0.5);
    arc.scale.set(firing.ttl * 0.119, a.distanceTo(b), firing.ttl * 0.119);
    arc.quaternion.setFromUnitVectors(v3(0, 1, 0), b.sub(a).normalize());
  }
  renderer.info.reset();
  renderWorld(w, h, night);
  updateMarkers();
}
