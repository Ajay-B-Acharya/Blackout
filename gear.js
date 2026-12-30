'use strict';
const salvage = [
  [1.24, 9],
  [1.45, 9],
  [2, 8.62],
  [2, 7.5],
  [2.26, 7],
  [1, 8.58],
  [1, 9.65],
  ...items.map((o) => [
    o.x + (Number.isInteger(o.x) ? 0 : 0.14),
    o.y + (Number.isInteger(o.x) ? 0.14 : 0),
  ]),
  ...venues.map((o) => [o.b.x + 0.055, o.b.y]),
].map(([x, y], id) => ({ x, y, id, amount: id >= items.length + 7 ? 4 : 1 }));
function collectScrap() {
  if (ride || player.alt || player.hidden) return;
  for (const s of salvage) {
    if (distance(player, s) > 0.075 || game.salvaged.includes(s.id)) continue;
    game.salvaged.push(s.id);
    game.scrap += s.amount;
    toast('+' + s.amount + ' scrap   /   K  Field kit');
    sound('pick');
  }
}
const recipes = { hook: ['Grapple hook', 2], glider: ['Glider', 3] };
function fieldKit() {
  let html =
    '<p>Walk over the orange salvage crates. Search marked buildings for larger caches. Tools are reusable.</p>';
  for (const [id, [name, cost]] of Object.entries(recipes)) {
    html += game[id]
      ? info(name, 'Equipped')
      : btn('make-' + id, 'Build ' + name + ' · ' + cost + ' scrap', 'reload', game.scrap >= cost);
  }
  if (game.hook)
    html += btn('rope', player.roof ? 'H   /   Rappel' : 'H   /   Grapple nearby roof', 'play');
  if (game.glider && player.roof) html += btn('glide', 'G   /   Launch glider', 'play', true);
  html += btn('cloak', 'V   /   Camouflage   ·   ' + cloakStatus(), 'play');
  html += btn('atlas', 'M    /    District map', 'book');
  modal(
    'kit',
    'Workshop   /   ' + game.scrap + ' scrap',
    'Field kit',
    '<div class="workshop">' +
      html +
      '</div><div class="actions">' +
      btn('resume', 'Return', 'back') +
      '</div>',
  );
}
function craft(id) {
  const recipe = recipes[id];
  if (!recipe || game[id]) return;
  if (game.scrap >= recipe[1]) {
    game.scrap -= recipe[1];
    game[id] = true;
    sound('pick');
    fieldKit();
  } else
    $('panel').querySelector('p').textContent =
      'Find ' +
      (recipe[1] - game.scrap) +
      ' more scrap. Look for orange crates on streets and inside marked buildings.';
}
function kitHUD() {
  const p = player;
  setText('kitButton', 'K  /  KIT &nbsp; ' + game.scrap + ' SCRAP<br>V   /   ' + cloakStatus());
  if (p.line) return p.line.down ? 'Descending' : 'Grappling';
  if (p.gliding) return 'Glider   /   ' + Math.ceil(p.alt) + ' m';
  if (p.roof) return game.glider ? 'G glide   /   H rappel' : 'Roof   /   H rappel';
  return '';
}
function roofHeight(b) {
  return b.h * 0.223 + 0.57;
}
function wallAt(x, y, alt, r = 0.016) {
  return parcelsAt(x, y).find((b) => !b.fallen && insideLot(b, x, y, r) && alt < roofHeight(b) - 0.01);
}
function hookTarget() {
  let best = null;
  for (const b of blocks) {
    if (b.fallen || b.x < 0 || b.x > 10 || b.y < 0 || b.y > 10 || b.h * 0.223 < 9) continue;
    const { x, y } = lotPoint(b, player.x, player.y);
    const d = distance({ x, y }, player);
    if (
      d > 0.48 ||
      d < 0.001 ||
      sightRange(player, (x - player.x) / d, (y - player.y) / d, d) < d - 0.002
    )
      continue;
    const direction = Math.atan2(y - player.y, x - player.x);
    const score = d - 0.21 * Math.cos(direction - heading);
    if (best && score >= best.score) continue;
    const edge = lotPoint(b, x, y, 0.052);
    best = { b, edge, base: { x: player.x, y: player.y }, score, direction };
  }
  return best;
}
function grapple() {
  const p = player;
  if (!game.hook) return toast('Craft the hook in your field kit  /  K');
  if (ride || p.inside || p.hidden || p.line || p.gliding) return toast('Use the hook outdoors on foot');
  const target = p.roof ? p.anchor : hookTarget();
  if (!target) return toast('Move within 17 m of an intact building');
  p.line = {
    ...target,
    from: { x: p.x, y: p.y },
    down: !!p.roof,
    elapsed: 0,
    duration: 0.83 + roofHeight(target.b) / 13,
  };
  p.face = heading = target.direction;
  tilt = 0.14;
  p.duck = false;
  p.vz = 0;
  p.moving = p.running = false;
  p.dx = p.dy = 0;
  sound('zap');
}
function traverse(dt, x, y) {
  const p = player;
  if (p.line) {
    const a = p.line;
    a.elapsed += dt;
    if (a.down && a.elapsed < 0.64) {
      const blend = a.elapsed / 0.64;
      p.x = a.from.x + (a.edge.x - a.from.x) * blend;
      p.y = a.from.y + (a.edge.y - a.from.y) * blend;
      return true;
    }
    const f = clamp((a.elapsed - (a.down ? 0.64 : 0.2)) / a.duration, 0, 1);
    const t = a.down ? 1 - f : f;
    const approach = Math.min(1, t * 2.2),
      mantle = clamp((t - 0.84) / 0.16, 0, 1);
    for (const axis of ['x', 'y']) {
      const b = a.b,
        dir = axis === 'x' ? Math.cos(a.direction) : Math.sin(a.direction);
      const hold = lotPoint(b, a.base.x, a.base.y)[axis] - dir * 0.049;
      p[axis] = (a.base[axis] + (hold - a.base[axis]) * approach) * (1 - mantle) + a.edge[axis] * mantle;
    }
    p.alt = roofHeight(a.b) * Math.min(1, t / 0.84) + Math.sin(mantle * PI) * 0.62;
    if (f >= 1) {
      p.line = null;
      p.roof = a.down ? null : a.b;
      p.anchor = a.down ? null : a;
      p.alt = p.roof ? roofHeight(p.roof) : 0;
      p.vz = 0;
      heading = p.face = a.direction + PI;
      tilt = 0.33;
      toast(p.roof ? 'Roof reached   /   H to rappel' : 'Back on the street');
    }
    return true;
  }
  if (p.gliding) {
    glide(p, dt, x, y);
    return true;
  }
  if (!p.roof) return false;
  const b = p.roof;
  const k = (0.14 * dt) / Math.max(1, Math.hypot(x, y));
  const u = (-y * Math.cos(heading) - x * Math.sin(heading)) * k,
    v = (-y * Math.sin(heading) + x * Math.cos(heading)) * k;
  Object.assign(p, lotPoint(b, p.x + u, p.y + v, 0.025));
  p.moving = !!(u || v);
  p.running = false;
  if (p.moving) {
    p.walk += k * 90;
    p.face = Math.atan2(v, u);
  }
  return true;
}
let hookLine;
function drawKit() {
  showGlider();
  showCloak();
  const p = player;
  if (!hookLine) hookLine = box(scene, '!#ffce7a', 0, 0, 0, 0.037, 1, 0.037);
  hookLine.visible = !!p.line;
  if (p.line) {
    const l = p.line,
      start = v3(p.y * BLOCK, 1.53 + p.alt, -p.x * BLOCK);
    const delta = v3(l.edge.y * BLOCK, roofHeight(l.b) + 0.25, -l.edge.x * BLOCK).sub(start);
    const t = Math.min(1, l.elapsed / 0.2);
    hookLine.position.copy(start).addScaledVector(delta, 0.5 * t);
    hookLine.scale.y = delta.length() * t;
    hookLine.quaternion.setFromUnitVectors(v3(0, 1, 0), delta.normalize());
  }
  for (const o of salvage) {
    const near = distance(p, o) < 1.42 && !game.salvaged.includes(o.id);
    if (near && !o.mesh) {
      const m = (o.mesh = position(group(scene), o));
      box(m, '#cb5b26', 0, 0.26, 0, 0.87, 0.51, 0.63);
      for (const s of [-1, 1]) box(m, '#2e3438', s * 0.29, 0.27, 0, 0.085, 0.54, 0.67);
      box(m, '!#ffa342', 0, 0.36, 0, 0.94, 0.082, 0.68);
      bake(m, 'steel');
      glow(m, 0, 0.58, 0, '#ffa331', 1.43, 0.72);
    }
    if (o.mesh) o.mesh.visible = near;
  }
}

function launchGlider() {
  const p = player;
  if (!game.glider) return toast('Craft the glider in your field kit  /  K');
  if (!p.roof || p.line) return toast('Launch from a rooftop');
  p.roof = null;
  p.gliding = { bank: 0, time: 0 };
  p.alt += 0.66;
  p.vz = 3;
  p.duck = false;
  tilt = 0.31;
  sound('lure');
  toast('Gliding   /   Steer with A and D or drag   /   W to dive');
}
function glide(p, dt, x, y) {
  const g = p.gliding;
  g.time += dt;
  g.bank += (x - g.bank) * Math.min(1, dt * 5);
  heading += g.bank * dt * 1.98;
  p.face = heading;
  const speed = 0.319 - y * 0.086;
  p.dx = Math.cos(heading) * speed;
  p.dy = Math.sin(heading) * speed;
  const tx = p.x + dt * p.dx,
    ty = p.y + dt * p.dy;
  if (tx < -0.14 || tx > 10.14 || ty < -0.14 || ty > 10.14 || wallAt(tx, ty, p.alt)) {
    heading += PI * 0.65;
  } else {
    p.x = tx;
    p.y = ty;
  }
  p.vz = Math.max(-3.45 + y * 1.54, p.vz - 6 * dt);
  const floor = wallAt(p.x, p.y, 0, 0.017);
  const base = floor ? roofHeight(floor) : 0;
  p.alt += dt * p.vz;
  // Stay aloft over a roof until clear of its edge. Never strand a glider inside a wall.
  if (floor && p.alt < base + 0.16) {
    p.alt = base + 0.16;
    p.vz = 0;
  }
  if (!floor && p.alt <= 0) {
    p.gliding = null;
    p.alt = p.vz = 0;
    p.dx = p.dy = 0;
    p.immune = Math.max(0.75, p.immune);
    tilt = 0.19;
    toast('Landed');
  }
}
let wing;
function showGlider() {
  if (!wing && player.gliding) {
    wing = group(scene);
    for (const side of [-1, 1]) {
      const shell = new T.BufferGeometry();
      shell.setAttribute(
        'position',
        new T.Float32BufferAttribute(
          [
            0,
            0,
            -1.52,
            side * 3.54,
            -0.28,
            1.14,
            0,
            0.16,
            0.55,
            0,
            0.16,
            0.55,
            side * 3.54,
            -0.28,
            1.14,
            side * 1.24,
            0.03,
            1.06,
          ],
          3,
        ),
      );
      shell.computeVertexNormals();
      at(
        wing,
        new T.Mesh(
          shell,
          new T.MeshStandardMaterial({ color: '#c85824', side: T.DoubleSide, roughness: 0.91 }),
        ),
      );
      bar(wing, '#142230', [0, 0, -1.52], [side * 3.54, -0.28, 1.14], 0.094);
      bar(wing, '#20333b', [0, 0.01, -1.5], [side * 1.24, 0.08, 1.06], 0.094);
      bar(wing, '!#70eade', [side * 3.54, -0.28, 1.14], [side * 2.91, -0.2, 0.66], 0.057);
      bar(wing, '#24303a', [side * 1.27, 0, -0.52], [side * 0.34, -1.07, 0], 0.047);
    }
    bake(wing, 'steel');
  }
  if (!wing) return;
  const p = player;
  wing.visible = !!p.gliding;
  if (wing.visible) {
    position(wing, p, p.alt + 2.61);
    wing.rotation.set(-p.vz * 0.032, -heading, -p.gliding.bank * 0.47, 'YXZ');
    wing.scale.x = Math.min(1, 0.03 + p.gliding.time * 3.4);
  }
}

function cloakSeconds() {
  return Math.max(0, Math.ceil(((game.cloakUntil || 0) - Date.now()) / 1000));
}
function cloakStatus() {
  if (player.cloak > 0) return 'HIDDEN  ' + Math.ceil(player.cloak) + 's';
  const sec = cloakSeconds();
  return sec ? 'CAMO  ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : 'CAMO READY';
}
function camouflage() {
  if (ride || player.hidden) return toast('Activate camouflage on foot');
  if (cloakSeconds()) return toast(cloakStatus());
  player.cloak = 15;
  game.cloakUntil = Date.now() + 300000;
  if (saveData) {
    saveData.cloakUntil = game.cloakUntil;
    write(slot, saveData);
  }
  for (const r of robots) r.lock = 0;
  toast('Camouflage   /   Scanners blocked for 15s   ·   Stay quiet');
  sound('lure');
}
let hologram;
function showCloak() {
  const enabled = player.cloak > 0 && !ride;
  if (!hologram && enabled) {
    hologram = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { phase: { value: 0 } },
      vertexShader: `varying float rim;varying float h;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(mv.xyz)));
        h=(modelMatrix*vec4(position,1.)).y;
        gl_Position=projectionMatrix*mv;
      }`,
      fragmentShader: `uniform float phase;varying float rim;varying float h;
      void main(){
        float wave=smoothstep(.55,1.,sin(h*61.-phase));
        gl_FragColor=vec4(.04,.82,.91,.042+.32*rim*rim+.093*wave);
        #include <colorspace_fragment>
      }`,
    });
  }
  if (hologram) hologram.uniforms.phase.value = settings.reduced ? 0 : worldTime * 8;
  if (!!hero.cloaked === enabled) return;
  hero.cloaked = enabled;
  hero.root.traverse((m) => {
    if (!m.isMesh) return;
    if (enabled) {
      m.userData.normalFinish = m.material;
      m.material = hologram;
    } else if (m.userData.normalFinish) m.material = m.userData.normalFinish;
  });
}
