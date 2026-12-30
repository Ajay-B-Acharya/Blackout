'use strict';
// Shared city coordinates for the pavement, radar and collision lots.
const avenues = [
  [
    [2, 9],
    [2.72, 8.38],
    [3.35, 7.72],
    [4.28, 6.89],
    [4.6, 5.61],
    [5, 5],
    [6.5, 3.5],
    [7.57, 2.4],
    [8, 1],
    [8, 0],
  ],
  [
    [0, 3],
    [1.6, 3.5],
    [2.38, 4.45],
    [3.54, 4.65],
    [5, 5],
    [6.4, 5.42],
    [7.5, 6.47],
    [8.5, 6.65],
    [10, 6],
  ],
  [
    [5, 10],
    [5.48, 8.47],
    [6.61, 7.56],
    [7.5, 6.47],
    [8.53, 5.47],
    [9.52, 3.51],
    [10, 3],
  ],
].map((points) =>
  new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, 0))).getSpacedPoints(144),
);
const lots = new Map(),
  greens = [];
const keyOf = (x, y) => Math.floor(x) * 20 + Math.floor(y);
const parcelsAt = (x, y) => lots.get(keyOf(x, y)) || [];
function avenueGap(b) {
  let gap = Infinity;
  for (const road of avenues) for (const p of road) gap = Math.min(gap, distance(p, b));
  return gap;
}
function faceAvenue(b) {
  let gap = Infinity;
  for (const route of avenues)
    for (let i = 1; i < route.length; i++) {
      const p = route[i],
        d = distance(b, p);
      if (d >= gap) continue;
      gap = d;
      const angle = Math.atan2(p.y - route[i - 1].y, p.x - route[i - 1].x);
      b.yaw = angle - (Math.round(angle / (Math.PI / 2)) * Math.PI) / 2;
      b.cos = Math.cos(b.yaw);
      b.sin = Math.sin(b.yaw);
    }
}
function insideLot(b, x, y, pad) {
  const u = x - b.x,
    v = y - b.y;
  if (!b.yaw) return Math.abs(u) < b.w + pad && Math.abs(v) < b.l + pad;
  return Math.abs(u * b.cos + v * b.sin) < b.w + pad && Math.abs(v * b.cos - u * b.sin) < b.l + pad;
}
function lotPoint(b, x, y, inset = 0) {
  const c = b.cos ?? 1,
    s = b.sin ?? 0,
    u = x - b.x,
    v = y - b.y;
  const i = clamp(u * c + v * s, -b.w + inset, b.w - inset),
    j = clamp(v * c - u * s, -b.l + inset, b.l - inset);
  return { x: b.x + i * c - j * s, y: b.y + j * c + i * s };
}
function planDistricts() {
  const rng = seeded(392),
    old = blocks.splice(0);
  function placeLot(b) {
    blocks.push(b);
    const key = keyOf(b.x, b.y);
    if (!lots.has(key)) lots.set(key, []);
    lots.get(key).push(b);
  }
  for (const b of old) {
    const i = Math.floor(b.x),
      j = Math.floor(b.y);
    if (i < 0 || j < 0 || i >= 10 || j >= 10) {
      placeLot(b);
      continue;
    }
    const gap = avenueGap(b);
    if (gap < 0.51) {
      const opts = [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]
        .map(([u, v]) => ({ x: b.x + 0.185 * u, y: b.y + 0.185 * v }))
        .sort((a, b) => avenueGap(b) - avenueGap(a));
      if (avenueGap(opts[0]) > 0.401 && b.seed % 3) {
        Object.assign(b, opts[0], { w: 0.134, l: 0.139, h: 52 + rng() * 64 });
        faceAvenue(b);
        placeLot(b);
      } else greens.push(b);
      continue;
    }
    if (distance(b, towers[4]) < 2.2 || (i < 3 && j < 3)) b.h = 128 + rng() * 248;
    else if (i > 6 && j > 5) b.h = 40 + rng() * 92;
    else if (b.seed % 7 === 1) b.h = 64 + rng() * 212;
    if (b.seed % 4 === 2 && gap > 0.79 && i !== 0 && j !== 0) {
      placeLot({ ...b, x: b.x + 0.192, w: 0.124, h: 50 + rng() * 110, seed: b.seed + 500 });
      b.x -= 0.192;
      b.w = 0.124;
    } else {
      b.x += (rng() - 0.5) * 0.075;
      b.y += (rng() - 0.5) * 0.08;
      b.l = Math.min(0.322, b.l + (rng() - 0.5) * 0.125);
      b.w = Math.min(0.325, b.w + (rng() - 0.5) * 0.121);
      if (gap < 0.7) {
        b.l = Math.min(0.193, b.l);
        b.w = Math.min(0.193, b.w);
        faceAvenue(b);
      }
    }
    placeLot(b);
  }
}
planDistricts();
function traceAvenues(c, scale, palette) {
  c.lineJoin = c.lineCap = 'round';
  for (const road of avenues) {
    c.beginPath();
    for (const p of road) c.lineTo(p.y * scale, -p.x * scale);
    for (const [w, color, dash] of palette) {
      c.lineWidth = w * scale;
      c.strokeStyle = color;
      c.setLineDash(dash ? [scale * 0.117, scale * 0.08] : []);
      c.stroke();
    }
  }
  c.setLineDash([]);
}
function boulevardMap() {
  return texture(2048, 2048, (c, w) => {
    const scale = w / 12;
    c.translate(scale, 11 * scale);
    traceAvenues(c, scale, [
      [0.35, '#485058'],
      [0.303, '#a9b1ae'],
      [0.292, '#293640'],
      [0.022, '#ad8a52'],
      [0.008, '#3d4446'],
      [0.009, '#eed28a', true],
    ]);
    const rng = seeded(218);
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 95000; i++) {
      c.fillStyle = i % 2 ? '#161c2655' : '#99a09922';
      c.fillRect((rng() * 11 - 0.5) * scale, -(rng() * 11 - 0.5) * scale, 1 + rng() * 4, 1 + rng() * 2);
    }
  });
}
function cityLandmarks() {
  const rng = seeded(77);
  for (const b of greens) {
    const park = position(group(scene), b);
    pieces.push(park);
    for (let k = 0; k < 10; k++) {
      const dx = rng() * 0.62 - 0.31,
        dy = rng() * 0.62 - 0.31;
      if (avenueGap({ x: b.x + dx, y: b.y + dy }) < 0.208) continue;
      const x = dy * BLOCK,
        z = -dx * BLOCK,
        h = 3 + rng() * 4;
      tube(park, '#463937', x, h * 0.49, z, 0.16, h);
      for (let i = 0; i < 4; i++) {
        const a = rng() * PI * 2;
        bar(
          park,
          '#4c4141',
          [x, h * 0.51, z],
          [x + Math.sin(a) * 1.9, h + 0.6, z + Math.cos(a) * 1.9],
          0.117,
        );
        box(
          park,
          i % 2 ? '#425643' : '#334e47',
          x + Math.sin(a),
          h + 0.25 * rng(),
          z + Math.cos(a),
          2.2,
          1 + rng() * 1.3,
          2.1,
        ).rotation.y = a;
      }
      box(park, '#4a5147', x, 0.07, z, 3.5, 0.16, 3.4);
    }
    collectStatic(park, null);
  }
  for (const [i, road] of avenues.entries()) {
    for (const idx of [9, 66, 116]) {
      const b = road[idx],
        d = road[idx + 1],
        arch = position(group(scene), b);
      arch.rotation.y = -Math.atan2(d.y - b.y, d.x - b.x);
      for (const s of [-1, 1]) {
        box(arch, '#434f55', s * 6.42, 3.48, 0, 0.41, 7, 0.41);
        bar(arch, '#8f6d4e', [s * 6.42, 5, 0], [s * 4.22, 7, 0], 0.23);
      }
      box(arch, '#293641', 0, 7, 0, 13.5, 0.43, 0.63);
      const name = ['MERIDIAN', 'CANAL ROAD', 'FOUNDRY'][i];
      const sign = makeSign(name, '#75e3d9', 6.8, 'EXPRESS   /   0' + (i + 1));
      at(arch, sign, 0, 7, 0.4);
      at(arch, sign.clone(), 0, 7, -0.4).rotation.y = PI;
      pieces.push(arch);
      collectStatic(arch, null);
    }
  }
}

// Enter through the south entrance. Only the occupied interior is rendered.
const venues = ['REPAIR BAY', 'ARCHIVES', 'MACHINE SHOP', 'SUBSTATION', 'BROADCAST'].map((name, i) => {
  const b = nearest(
    centers[i],
    blocks.filter(
      (b) => b.x > 0.1 && b.x < 10 && b.y > 0 && b.y < 10 && b.w > 0.2 && b.l > 0.2 && b.h > 45,
    ),
  );
  b.venue = name;
  return { x: b.x - b.w - 0.06, y: b.y, b, name };
});
function doorNearby() {
  return (
    !ride &&
    !player.hidden &&
    !player.alt &&
    venues.find((d) => distance(player, d) < 0.102 && player.x < d.b.x - d.b.w)
  );
}
function roomWall(x, y, r) {
  const { b } = player.inside;
  return Math.abs(x - b.x) > b.w - r - 0.017 || Math.abs(y - b.y) > b.l - r - 0.054;
}
function useDoor() {
  const d = player.inside || doorNearby();
  if (!d) return false;
  if (player.inside) {
    player.x = d.x;
    player.y = d.y;
    heading = PI;
    player.inside = null;
  } else {
    player.inside = d;
    player.x = d.b.x - d.b.w + 0.139;
    player.y = d.y;
    heading = 0;
  }
  player.face = heading;
  player.vz = player.alt = 0;
  tilt = 0.15;
  player.immune = 1.2;
  clearKeys();
  sound('ui');
  updateNavigation();
  return true;
}
function buildRooms() {
  for (const [i, d] of venues.entries()) {
    const b = d.b,
      W = b.l * BLOCK,
      D = b.w * BLOCK;
    const door = (d.door = position(group(scene), { x: b.x - b.w - 0.027, y: b.y }));
    const trim = ['#ffbc66', '#83ebff', '#fc8b60', '#caaaef', '#86fbd2'][i];
    box(door, '#10191f', 0, 1.63, 0, 3.4, 3.26, 0.4);
    for (const s of [-1, 1]) {
      box(door, '#52636c', s * 0.66, 1.39, 0.21, 1.22, 2.78, 0.11);
      box(door, '!' + trim, s * 1.47, 1.47, 0.25, 0.078, 2.94, 0.12);
    }
    at(door, makeSign(d.name, trim, 3.46, 'PUBLIC ACCESS'), 0, 3.19, 0.32);
    bake(door, 'steel');
    const room = (d.room = position(group(scene), b));
    box(room, '#647078', 0, 0.021, 0, W * 2, 0.08, D * 2);
    box(room, '#313b44', 0, 4.06, 0, W * 2, 0.19, D * 2);
    for (const s of [-1, 1]) {
      box(room, '#586773', 0, 2, s * (D - 0.11), 2 * W, 4, 0.21);
      box(room, '#435663', s * (W - 0.11), 2, 0, 0.21, 4, 2 * D);
      box(room, '!' + trim, s * 2.5, 3.89, 0, 0.12, 0.06, D * 1.8);
      box(room, '#b68956', s * 1.56, 0.07, 0, 0.062, 0.01, D * 1.9);
      for (let z = -D + 2; z < D - 1; z += 2.4) {
        box(room, '#25343e', s * (W - 0.93), 1.49, z, 1.52, 2.98, 2.22);
        for (let j = 0; j < 4; j++) {
          box(room, '#839091', s * (W - 1.7), 0.3 + j * 0.7, z, 0.065, 0.1, 2.15);
          box(room, j % 2 ? '#854e3a' : '#414e5c', s * (W - 1.55), 0.63 + j * 0.7, z, 0.3, 0.51, 1.34);
          box(room, '!' + trim, s * (W - 1.76), 0.63 + j * 0.7, z, 0.05, 0.06, 0.3);
        }
      }
    }
    at(room, makeSign(d.name, trim, 6, 'DISTRICT    /    0' + (i + 1)), 0, 2.07, -D + 0.25);
    at(room, makeSign('EXIT', trim, 3), 0, 2.2, D - 0.25).rotation.y = PI;
    bake(room, 'steel');
  }
}
function renderRooms() {
  for (const d of venues) {
    d.door.visible = distance(player, d) < 2 && !player.inside;
    d.room.visible = player.inside === d;
  }
  if (player.inside) {
    pool.position.copy(hero.root.position);
    pool.position.y = 3.18;
    pool.intensity = 66;
  }
}

function drawLot(c, b, scale) {
  c.save();
  c.translate(b.y * scale, -b.x * scale);
  c.rotate(-(b.yaw || 0));
  c.fillRect(-b.l * scale, -b.w * scale, b.l * scale * 2, b.w * scale * 2);
  c.restore();
}
// The suit keeps its own bearing when the network stops reporting other actors.
function playerPin(c, x, y, angle, size) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(size, size);
  c.beginPath();
  c.arc(0, 0, 23, 0, 2 * PI);
  c.fillStyle = '#091c28';
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#55ffdf';
  c.stroke();
  c.beginPath();
  c.moveTo(0, -17);
  c.lineTo(13, 13);
  c.lineTo(0, 7);
  c.lineTo(-13, 13);
  c.closePath();
  c.fillStyle = '#fff';
  c.fill();
  c.restore();
}
function streetMap() {
  const live = game.stage === 0;
  const clock = cityClock(game.time, game.stage);
  const district = districts[centers.indexOf(nearest(player, centers))];
  const bearing = ['N','NE','E','SE','S','SW','W','NW'][(Math.round(heading / (PI / 4)) % 8 + 8) % 8];
  const place = player.inside?.name || (ride ? 'Driving' : player.gliding ? 'Gliding' : player.roof ? 'Rooftop' : 'On foot');
  const meters = o => Math.round(distance(o, player) * BLOCK) + ' m';
  const shelter = nearest(player, safe.filter(s => online(s) && reserve(s)));
  modal(
    'atlas',
    (live ? 'Live tracking' : 'Tracking offline') + ' / ' + clock.time + ' ' + clock.phase,
    'District map',
    '<div class="atlasLayout"><canvas id="atlas" aria-label="City map, north up" width="900" height="900"></canvas>' +
    '<section class="atlasInfo"><div class="eyebrow">Current location</div><h3>' + district +
    '</h3><div class="bearingText">' + place + ' · Facing ' + bearing + '</div>' +
    info('Target', (objective.name || itemNames[objective.kind]) + ' · ' + meters(objective)) +
    info('Shelter', shelter ? String(shelter.id + 1).padStart(2, '0') + ' · ' + meters(shelter) : 'None online') +
    '<div class="legend"><span>▲ You</span><span>◎ Target</span><span>● Tower</span><span>+ Shelter</span><span>■ Interior</span>' +
    (live ? '<span>● Machine</span><span>◆ Car</span>' : '<span>◌ No radar</span>') +
    '</div>' + btn('resume', 'Return', 'back', true) + '</section></div>',
  );
  $('panel').classList.add('atlasPanel');
  const c = $('atlas').getContext('2d');
  c.fillStyle = '#091821';
  c.fillRect(0, 0, 900, 900);
  c.translate(50, 850);
  c.fillStyle = '#2e454f';
  c.fillRect(-16, -816, 832, 832);
  for (const b of greens) {
    c.fillStyle = '#2c564d';
    drawLot(c, b, 80);
  }
  c.strokeStyle = '#59727b';
  c.lineWidth = 1.1;
  for (let j = 0; j <= 10; j++) {
    c.beginPath();
    c.moveTo(0, -j * 80);
    c.lineTo(800, -j * 80);
    c.moveTo(j * 80, 0);
    c.lineTo(j * 80, -800);
    c.stroke();
  }
  traceAvenues(c, 80, [
    [0.36, '#799699'],
    [0.31, '#516972'],
    [0.012, '#c3cbaf', true],
  ]);
  for (const b of blocks) {
    if (b.x < 0 || b.x > 10 || b.y < 0 || b.y > 10) continue;
    c.fillStyle = b.fallen ? '#744339' : b.venue ? '#187669' : b.h > 190 ? '#09161f' : '#162933';
    drawLot(c, b, 80);
  }
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  function label(o, str, col, size) {
    c.font = 'bold ' + size + 'px Barlow, sans-serif';
    c.lineWidth = 6;
    c.strokeStyle = '#091920';
    c.strokeText(str, o.y * 80, -o.x * 80);
    c.fillStyle = col;
    c.fillText(str, o.y * 80, -o.x * 80);
  }
  function pin(o, color, r) {
    c.beginPath();
    c.arc(o.y * 80, -o.x * 80, r, 0, 2 * PI);
    c.fillStyle = color;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#051218';
    c.stroke();
  }
  for (const [j, d] of venues.entries()) {
    pin(d, '#76fbd5', 9);
    label(d.b, d.name, '#86f9df', 19);
  }
  for (const s of safe) {
    const open = online(s) && reserve(s);
    label(s, open ? '+' + (s.id + 1) : '×', open ? '#8ee7ff' : '#90989e', 28);
  }
  for (const [j, t] of towers.entries()) {
    pin(t, j < game.stage ? '#566269' : '#ff7b39', 18);
    label(t, String(j + 1), '#fff2da', 21);
  }
  label(gate, 'EXIT', '#eade99', 22);
  for (const [j, p] of [
    [0, [0.18, 8.4]],
    [1, [0.18, 1.36]],
    [2, [9.77, 1.43]],
    [3, [9.77, 8.47]],
    [4, [5.66, 5]],
  ])
    label({ x: p[0], y: p[1] }, districts[j].toUpperCase(), '#ccdae0', 28);
  if (live) {
    for (const car of cars) if (car !== ride && car.wear < 4) label(car, '◆', '#c4d7e4', 19);
    for (const r of robots) pin(r, '#ff4940', 9);
  }
  label({x: 10.31, y: 5}, '↑ N', '#fff', 26);
  const x = player.y * 80, y = -player.x * 80;
  const tx = objective.y * 80, ty = -objective.x * 80;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(tx, ty);
  c.setLineDash([7, 6]);
  c.lineWidth = 4;
  c.strokeStyle = '#ffe47c';
  c.stroke();
  c.setLineDash([]);
  c.beginPath();
  c.arc(tx, ty, 26, 0, 2 * PI);
  c.stroke();
  if (objective.kind) pin(objective, '#ffe47c', 10);
  playerPin(c, x, y, heading, 1.04);
}
