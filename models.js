'use strict';
// Visual modules only. All dimensions are in metres inside the existing street grid.
function bevelGeometry() {
  const g = new T.BoxGeometry(1, 1, 1, 5, 5, 5),
    a = g.attributes.position,
    n = g.attributes.normal;
  const v = new T.Vector3(),
    p = new T.Vector3();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i);
    for (const axis of ['x', 'y', 'z'])
      v[axis] =
        Math.sign(v[axis]) * (Math.abs(v[axis]) > 0.4 ? 0.5 : Math.abs(v[axis]) > 0.2 ? 0.474 : 0.403);
    p.copy(v).clampScalar(-0.403, 0.403);
    v.sub(p).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(0.097).add(p);
    a.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
const bevel = bevelGeometry();
const fairing = (p, ...args) => shape(p, bevel, ...args);
function damageRoad(c, r) {
  for (let i = 0; i < 48; i++) {
    const x = r() * 1024,
      y = r() * 1024;
    c.beginPath();
    c.moveTo(x, y);
    let a = r() * PI * 2,
      dx = x,
      dy = y;
    for (let j = 0; j < 18; j++) {
      dx += Math.cos(a) * 6;
      dy += Math.sin(a) * 6;
      a += (r() - 0.5) * 1.84;
      c.lineTo(dx, dy);
      if (r() < 0.18) {
        c.lineTo(dx + 12 * r(), dy + 14 * r());
        c.moveTo(dx, dy);
      }
    }
    c.strokeStyle = '#85919365';
    c.lineWidth = 3;
    c.stroke();
    c.strokeStyle = '#0b151ee3';
    c.lineWidth = 1.55;
    c.stroke();
  }
  for (let i = 0; i < 2100; i++) {
    const x = r() * 1024,
      y = r() * 1024;
    c.fillStyle = r() < 0.4 ? '#10191ea8' : '#3a434b8f';
    c.fillRect(x, y, r() * 7, r() * 2);
  }
  for (let k = 0; k < 4; k++) {
    c.save();
    c.translate(512, 512);
    c.rotate(PI * k * 0.5);
    c.fillStyle = '#121c23';
    c.fillRect(-129, 244, 25, 49);
    c.fillStyle = '#535e63';
    for (let j = 0; j < 11; j++) c.fillRect(-126, 246 + j * 4, 19, 2);
    c.restore();
  }
}
function towerDetails(p, n) {
  for (const i of [-1, 1]) {
    box(p, '#2b3941', i * 2, 0.47, 2, 0.87, 0.94, 0.86);
    for (let j = 0; j < 6; j++) box(p, '#09151d', i * 2, 0.22 + j * 0.105, 2.44, 0.58, 0.045, 0.03);
    bar(p, '#be7646', [i * 1.83, 0.66, 2.36], [i * 1.83, 1.61, 2.36], 0.09);
    for (let h = 9; h < 27; h += 9) {
      box(p, '#3e4953', 0, h, i * 1.91, 4.49, 0.2, 0.84);
      bar(p, '#9c7653', [-2.2, h + 0.83, i * 2.24], [2.2, h + 0.83, i * 2.24], 0.069);
      for (let j = -2; j <= 2; j++) box(p, '#46545f', j, h + 0.41, i * 2.24, 0.05, 0.88, 0.05);
    }
    tube(p, '#32444e', i * 0.73, 23, 0, 0.19, 16 + n);
    for (let j = 0; j < 3; j++)
      box(p, '#99a1a3', i * (1.6 + j * 0.26), 24 + j * 0.48, 0, 0.18, 4 + n * 0.35, 0.86);
  }
}
function shelterDetails(p, w) {
  box(p, '#303c44', 0, 4.15, 0, w + 1.54, 0.46, 3.14);
  for (let s of [-1, 1]) {
    for (let d of [-1, 1]) {
      box(p, '#222e39', (s * w) / 2, 1.81, d * 0.97, 0.42, 3.66, 0.37);
      bar(p, '#64757b', [(s * w) / 2, 2.45, d * 0.99], [s * (w / 2 - 0.91), 3.74, d * 0.99], 0.18);
      for (let j = 0; j < 4; j++)
        box(p, j % 2 ? '#e19740' : '#17232c', (s * w) / 2, 0.41 + 0.17 * j, d * 1.17, 0.41, 0.15, 0.063);
    }
    for (let j = -3; j <= 3; j++) box(p, '#192a33', (j * w) / 8, 4.16, s * 1.57, w * 0.087, 0.25, 0.06);
  }
}
function mechDetails(hull, s, i) {
  const steel = '#74818a',
    black = '#0e1821',
    rust = '#bc6837';
  fairing(hull, '#495c67', s * 1.61, 0.76, -2.05, 1.78, 0.75, 1.06).rotation.z = -s * 0.18;
  for (let j = 0; j < 7; j++) {
    box(hull, black, s * (1.18 + j * 0.142), 0.77, -2.58, 0.078, 0.41, 0.091).rotation.z = -s * 0.18;
    box(hull, steel, s * (0.29 + j * 0.31), -0.87, -1.99, 0.14, 0.08, 0.092);
  }
  for (let k = 0; k < 3; k++) {
    const x = s * (2.13 + k * 0.254);
    tube(hull, steel, x, 1.59, 1, 0.117, 1.46 + k * 0.36);
    tube(hull, black, x, 2.31 + k * 0.18, 1, 0.12, 0.26);
  }
  const y = i % 3 === 1 ? 1.09 : 0;
  bar(hull, '#23313a', [s * 1.4, 1, 0], [s * 1.9, 2.1 + y, 0], 0.36);
  box(hull, rust, s * 1.88, 2.25 + y, 0, 0.22, 0.09, 0.74);
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 9; j++) {
      const pt = (u) => [
        s * (1.41 + u * 2),
        -0.76 - (1.08 + k * 0.28) * Math.sin(PI * u),
        -1.3 + k * 0.24,
      ];
      bar(hull, black, pt(j / 9), pt((j + 1) / 9), 0.054);
    }
}
function carDetails(b, i, col) {
  for (let s of [-1, 1]) {
    for (let t of [-1, 1]) {
      for (let k = 0; k < 8; k++) {
        const pt = (a) => [s * 1.081, 0.425 + 0.526 * Math.sin(a), t * 1.51 + 0.538 * Math.cos(a)];
        bar(b, '#141c24', pt((PI * k) / 8), pt((PI * (k + 1)) / 8), 0.084, 0.076);
      }
      box(b, '#ff9e4d', s * 1.056, 0.76, t * 2.18, 0.031, 0.091, 0.164);
    }
    box(b, '#465862', s * 1.08, 0.92, 0.51, 0.039, 0.051, 0.26);
    tube(b, '#303c41', s * 0.734, 0.289, 2.24, 0.096, 0.37).rotation.x = PI / 2;
    for (let k = 0; k < 3; k++)
      box(b, '#19232a', s * (0.4 + 0.18 * k), 0.77, 2.427, 0.029, 0.139, 0.056);
    if (i % 2) box(b, '#161f26', s * 0.68, 1.683, 0.27, 0.071, 0.092, 1.62);
  }
  for (let j = -4; j <= 4; j++) box(b, '#1a262e', j * 0.126, 0.414, 2.386, 0.073, 0.17, 0.096);
  if (i % 2) fairing(b, col, 0, 1.78, 0.24, 1.22, 0.214, 1.21);
}
function blockDetails(root, b, h, w, l, ruin) {
  const r = seeded(316 * b.seed),
    c = '#4d5960',
    d = '#192935';
  const ext = group(root);
  if (!ruin) {
    const height = 1.5 + r() * 5;
    box(ext, c, w * 0.18, h + height * 0.5, 0, w * 0.58, height, l * 0.71);
    for (let i = 0; i < 6; i++)
      box(ext, d, w * 0.18, h + height * 0.5, l * 0.36 + i * 0.04, w * 0.47, 0.093, 0.09).position.y +=
        i * 0.18;
    if (b.seed % 3 === 2)
      for (let j = 0; j < 3; j++) tube(ext, c, -w * 0.29, h + 2.7, j * 2.05 - 2, 1, 5 + r() * 4);
  } else {
    for (let i = 0; i < 6; i++) {
      const slab = box(
        ext,
        c,
        (r() - 0.5) * w * 0.52,
        5 + r() * 2,
        (r() - 0.5) * l * 0.56,
        w * 0.43,
        0.36,
        l * 0.34,
      );
      slab.rotation.set(r() - 0.5, r() * 3, r() - 0.5);
    }
  }
  for (let j = 0; j < 4; j++) {
    const g = group(ext);
    g.rotation.y = (j * PI) / 2;
    const width = j % 2 ? l : w,
      depth = (j % 2 ? w : l) / 2;
    for (let k = 0; k < 6; k++) {
      const x = ((k - 2.5) * width) / 6;
      box(g, d, x, 2.69, depth + 0.2, width * 0.153, 0.069, 0.1);
      if (r() < 0.38)
        bar(g, '#5f5349', [x - 1.1, 1.07, depth + 0.326], [x + 0.91, 2.31, depth + 0.326], 0.177, 0.079);
      if (!ruin) {
        for (let y = 5.4; y < h - 0.6; y += 3.25) {
          box(g, '#435866', x, y, depth + 0.065, width * 0.15, 0.103, 0.183);
          if (k % 2 === 0)
            box(g, '#273844', x - width * 0.078, y + 0.97, depth + 0.049, 0.071, 2.08, 0.106);
        }
      }
      if (!ruin && r() < 0.66) {
        const y = 4.78 + 3.25 * Math.floor(r() * Math.min(4, (h - 5) / 3.25));
        box(g, c, x, y, depth + 0.24, 1.42, 0.77, 0.63);
        box(g, d, x, y, depth + 0.566, 1.17, 0.46, 0.037);
        for (let j = -1; j <= 1; j++) box(g, c, x, y + j * 0.125, depth + 0.596, 1.13, 0.061, 0.047);
      }
    }
    for (const s of [-1, 1]) {
      const x = s * (width * 0.5 - 0.83);
      box(g, c, x, h * 0.43, depth + 0.14, 0.124, h * 0.86, 0.19);
      box(g, '#925635', x + 0.18, h * 0.42, depth + 0.136, 0.082, h * 0.84, 0.135);
      for (let y = 2; y < h * 0.84; y += 3.3) box(g, d, x + 0.09, y, depth + 0.21, 0.39, 0.106, 0.142);
    }
    if (ruin || r() > 0.53) {
      for (let i = 0; i < 4; i++)
        bar(
          g,
          c,
          [i * 0.46, 3.8, depth + 0.42],
          [i * 0.46 + r() - 0.52, 5.3 + r() * 2, depth + 0.83],
          0.088,
        );
    }
    bake(g);
  }
  bake(ext);
}
