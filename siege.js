'use strict';
// Only one salvo may occupy the district at a time. Timers use simulation time.
let attack, nextSalvo, nextSiege;
function resetSiege() {
  attack = null;
  nextSalvo = game.time + 9;
  nextSiege = game.time + 5;
  game.ruins ??= [];
  game.evacuated ??= [];
  game.casualties ??= 0;
  game.rescued ??= 0;
  for (const b of blocks) {
    b.fallen = game.ruins.includes(b.seed);
    b.breaking = 0;
  }
}
function startSalvo(bot, block) {
  const target = block ? lotPoint(block, bot.x, bot.y) : { x: player.x, y: player.y };
  attack = {
    bot,
    block,
    target,
    origin: { x: bot.x, y: bot.y },
    age: 0,
    height: block ? Math.min(13, roofHeight(block) * 0.68) : 0.25,
    impact: block ? 3.35 : 2.62,
  };
  nextSalvo = game.time + (game.stage >= 4 ? 17 : 10);
  if (block) nextSiege = game.time + (game.stage >= 4 ? 44 : 26);
  sound('lure');
}
function chooseSiege() {
  let best = Infinity,
    pair;
  for (const r of robots) {
    if (r.stun > 0 || distance(player, r) > 1.95) continue;
    for (const b of blocks) {
      if (
        b.fallen ||
        game.evacuated.includes(b.seed) ||
        b.venue ||
        b.h * 0.223 < 10 ||
        b.x < 0 ||
        b.y < 0 ||
        b.x > 10 ||
        b.y > 10
      )
        continue;
      const d = distance(player, b);
      if (d > 1.64 || distance(r, b) > 1.45) continue;
      const { x, y } = lotPoint(b, r.x, r.y);
      const l = Math.hypot(x - r.x, y - r.y);
      if (l < 0.16 || sightRange(r, (x - r.x) / l, (y - r.y) / l, l) < l - 0.005) continue;
      const angle = Math.atan2(b.y - player.y, b.x - player.x);
      const score = d + 0.23 * l - 0.52 * Math.cos(angle - heading);
      if (score < best) {
        best = score;
        pair = [r, b];
      }
    }
  }
  if (pair) startSalvo(...pair);
  else nextSiege = game.time + 1;
}
function detonate(a) {
  const b = a.block,
    p = player;
  sound('down');
  if (b) {
    game.ruins.push(b.seed);
    b.fallen = true;
    const victims = 5 + (b.seed % 5);
    game.casualties += victims;
    game.rescued += 3;
    toast('Block collapsed   /   ' + victims + ' lost   ·   3 escaped');
    if (p.roof === b || p.line?.b === b) {
      p.line = null;
      p.roof = null;
      p.anchor = null;
      if (game.glider) {
        p.gliding = { time: 0, bank: 0 };
        p.vz = 2;
      } else {
        p.vz = 0;
        p.hp = Math.max(1, p.hp - 1);
      }
    }
  }
  const d = b ? distance(p, lotPoint(b, p.x, p.y)) : distance(p, a.target);
  if (d > (b ? 0.102 : 0.137) || p.hidden || p.inside || p.immune > 0 || p.alt > 5) return;
  if (ride && ride.wear < 3) {
    ride.wear++;
    ride.impact = 0.64;
  } else p.hp = Math.max(0, p.hp - 1);
  p.immune = 2.8;
  sound('hit');
  if (p.hp === 0) lost(false);
}
function siege(dt) {
  if (!attack) {
    if (game.time >= nextSiege) chooseSiege();
    else if (
      game.time >= nextSalvo &&
      !player.hidden &&
      !player.inside &&
      player.alt < 3 &&
      !(player.cloak > 0 && !ride)
    ) {
      const bot = robots.find(
        (r) =>
          r.alert > 0 &&
          !(r.stun > 0) &&
          r.lock > 0.65 &&
          distance(player, r) < 1.3 &&
          distance(player, r) > 0.2 &&
          clearWay(r, player),
      );
      if (bot) startSalvo(bot, null);
    }
    if (!attack) return;
  }
  const a = attack;
  a.age += dt;
  if (a.age < 1.26 && a.bot.stun > 0) {
    if (a.block) {
      game.evacuated.push(a.block.seed);
      game.rescued += 8 + (a.block.seed % 5);
      toast('Strike stopped   /   Residents evacuated');
    }
    attack = null;
    return;
  }
  if (a.age < a.impact) {
    statusText =
      (a.block ? 'Building targeted' : 'Missile   ·   Move') +
      '   ' +
      (a.impact - a.age).toFixed(1) +
      's';
    return;
  }
  if (!a.hit) {
    a.hit = true;
    detonate(a);
  }
  const t = a.age - a.impact;
  if (a.block) a.block.breaking = Math.max(0, 1 - t / 2.32);
  if (t > 3.8) attack = null;
}
let ordnance;
function siegeModels() {
  const rocket = group(scene);
  tube(rocket, '#637281', 0, 0, 0, 0.24, 2.75);
  tube(rocket, '!#fb5d21', 0, 1.36, 0, 0.24, 0.27);
  at(rocket, new T.Mesh(new T.ConeGeometry(0.24, 0.93, 10), material('#222b34')), 0, 1.96, 0);
  tube(rocket, '!#ffbf56', 0, -1.85, 0, 0.17, 1.33);
  glow(rocket, 0, -1.53, 0, '#ff6225', 4, 0.95);
  const burst = glow(scene, 0, 0, 0, '#ff8236', 17, 1.35);
  const ring = stain(scene, 0, 0, 10, 10, '#ff3623', 0.9);
  const dust = Array.from({ length: 20 }, (_, i) =>
    glow(scene, 0, 0, 0, i % 4 ? '#7b6757' : '#ff8a38', 1, 0.46),
  );
  const chunks = new T.InstancedMesh(cube, new T.MeshStandardMaterial({ color: 0x4c5255 }), 58);
  scene.add(chunks);
  chunks.frustumCulled = false;
  const crowd = new T.InstancedMesh(cube, new T.MeshLambertMaterial(), 96);
  scene.add(crowd);
  crowd.frustumCulled = false;
  return { rocket, burst, ring, dust, chunks, crowd, dummy: new T.Object3D() };
}
function evacuees(a, t) {
  const { crowd, dummy } = ordnance,
    b = a.block;
  crowd.count = 0;
  const part = (x, y, z, w, h, d, tilt, col) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(tilt, 0, 0);
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    crowd.setMatrixAt(crowd.count, dummy.matrix);
    crowd.setColorAt(crowd.count++, new T.Color(col));
  };
  const angle = Math.atan2(a.origin.y - a.target.y, a.origin.x - a.target.x);
  for (let j = 0; j < 8 + (b.seed % 5); j++) {
    const escape = j < 3;
    if (!escape && t > 0.52) continue;
    const speed = escape ? 3.64 : 0.34;
    const outward = 0.72 + speed * Math.min(a.age, 1.16) + 1.3 * Math.sin(j * 4.13) ** 2;
    const across = (j - 5) * 0.83 + (escape ? (j % 2 ? -1 : 1) * a.age * 2.9 : 0);
    const x = a.target.y * BLOCK + Math.sin(angle) * outward + Math.cos(angle) * across;
    const z = -a.target.x * BLOCK - Math.cos(angle) * outward + Math.sin(angle) * across;
    const fall = escape ? 0 : clamp(t * 2.4, 0, 1),
      stride = Math.sin(a.age * 13 + j) * 0.75;
    const y = 1 - fall * 0.83;
    part(x, y * 1.06, z, 0.43, 0.75, 0.34, -0.19 - fall * 1.3, j % 2 ? '#659496' : '#b4854a');
    part(x, y * 1.61, z - 0.47 * fall, 0.32, 0.36, 0.32, 0, '#917461');
    for (const s of [-1, 1]) {
      part(
        x + s * 0.13,
        y * 0.45,
        z + s * stride * 0.26,
        0.156,
        0.85,
        0.18,
        s * stride + fall * 1.3,
        '#232a38',
      );
      part(x + s * 0.29, y * 1.1, z - s * stride * 0.25, 0.13, 0.62, 0.16, -s * stride, '#3e5466');
    }
  }
  crowd.instanceMatrix.needsUpdate = crowd.instanceColor.needsUpdate = true;
}
function renderSiege() {
  for (const b of blocks) {
    if (!b.shell) continue;
    if (!b.fallen && b.debris) b.debris.visible = false;
    const shell = b.shell;
    if (b.fallen || shell.scale.y !== 1) {
      const s = b.breaking;
      shell.scale.y = b.fallen ? Math.max(0.003, s * (2 - s)) : 1;
      shell.rotation.z = b.fallen ? 0.14 * s * (1 - s) : 0;
      shell.updateMatrix();
      if (b.fallen && !s) shell.visible = false;
      if (!b.debris && b.fallen) {
        const rubble = (b.debris = position(group(scene), b)),
          rnd = seeded(b.seed);
        rubble.rotation.y = -(b.yaw || 0);
        for (let j = 0; j < 52; j++) {
          const piece = box(
            rubble,
            j % 2 ? '#404549' : '#635b50',
            (rnd() - 0.5) * b.l * 72,
            0.04,
            (rnd() - 0.5) * b.w * 72,
            1 + rnd() * 2,
            0.12 + rnd() * 0.36,
            0.45 + rnd(),
          );
          piece.rotation.y = rnd() * PI;
        }
        bake(rubble);
      }
      if (b.debris) b.debris.visible = b.fallen && distance(b, player) < 2.6;
    }
  }
  if (!attack && !ordnance) return;
  ordnance ??= siegeModels();
  const { rocket, burst, ring, dust, chunks, dummy, crowd } = ordnance;
  for (const m of [rocket, burst, ring, ...dust, chunks, crowd]) m.visible = false;
  if (!attack) return;
  const a = attack,
    t = a.age - a.impact,
    b = a.block;
  const hit = v3(a.target.y * BLOCK, a.height, -a.target.x * BLOCK);
  if (b) {
    crowd.visible = true;
    evacuees(a, t);
  }
  if (t < 0) {
    ring.visible = true;
    position(ring, a.target, 0.21);
    ring.material.opacity = 0.66 + 0.31 * Math.sin(a.age * 14);
    burst.visible = true;
    burst.position.copy(hit);
    burst.scale.setScalar(3 + 0.78 * Math.sin(a.age * 19));
    burst.material.opacity = 0.9;
    const f = clamp((a.age - 1.26) / (a.impact - 1.26), 0, 1);
    rocket.visible = f > 0;
    const from = v3(a.origin.y * BLOCK, 10, -a.origin.x * BLOCK);
    rocket.position.lerpVectors(from, hit, f);
    rocket.position.y += 24 * f * (1 - f);
    const dir = hit.sub(from);
    dir.y += 24 - 48 * f;
    rocket.quaternion.setFromUnitVectors(v3(0, 1, 0), dir.normalize());
    return;
  }
  burst.visible = t < 0.83;
  burst.position.copy(hit);
  burst.scale.setScalar(9 + 25 * t);
  burst.material.opacity = 1.65 * (1 - t / 0.83);
  dust.forEach((m, i) => {
    const q = i * 2.4,
      r = 1 + t * (1 + (i % 4));
    m.visible = true;
    m.position.set(hit.x + Math.sin(q) * r, 1 + t * (1 + (i % 6)), hit.z + Math.cos(q) * r);
    m.scale.setScalar(3 + 6 * t);
    m.material.opacity = 0.59 * (1 - t / 3.8);
  });
  chunks.visible = t < 2.5;
  for (let i = 0; i < chunks.count; i++) {
    const q = i * 2.4,
      r = t * (1 + (i % 9));
    dummy.scale.setScalar((0.25 + (i % 5) * 0.24) * Math.max(0, 1 - t / 2.5));
    dummy.position.set(
      hit.x + Math.sin(q) * r,
      Math.max(0.08, hit.y + (i % 12) * t - 9 * t * t),
      hit.z + Math.cos(q) * r,
    );
    dummy.rotation.set(t * q, t * 3, q);
    dummy.updateMatrix();
    chunks.setMatrixAt(i, dummy.matrix);
  }
  chunks.instanceMatrix.needsUpdate = true;
}
