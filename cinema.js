'use strict';
// The simulation is suspended during a shot. Camera control settings are never written.
let shot = null;
function playShot(kind, subject, done) {
  if (settings.reduced || !settings.movies) {
    done();
    return;
  }
  clearKeys();
  if (document.pointerLockElement) document.exitPointerLock();
  const origin = v3(subject.y * BLOCK, 0, -subject.x * BLOCK);
  const curve = (...path) => new T.CatmullRomCurve3(path.map((p) => v3(...p).add(origin)));
  const start = kind === 'intro',
    end = kind === 'ending';
  const path = start
    ? curve([-3.16, 0.92, -17], [-2.32, 2.22, -8], [-1.79, 3.63, 0.53], [0.57, 2.194, 4.595])
    : end
      ? curve([2, 1.22, -6], [-1.4, 2.18, -11.6], [-2.75, 2.1, -7.6], [0.11, 1.62, -1.45])
      : curve([-3.84, 1.3, 12], [-2, 5.95, 15], [1.94, 13.5, 17], [3.6, 18, 17]);
  const aim = start
    ? curve([-3, 8, -36], [-2.67, 7, -35], [-1.63, 4.2, -29], [0.57, 1.206, -4.4])
    : end
      ? curve([0, 1.8, 0], [0, 6.8, 1], [0, 4.1, 0.5], [0, 1.54, 0])
      : curve([0, 7, 0], [0, 12, 0], [0, 19, 0], [0, 22, 0]);
  shot = { kind, path, aim, done, elapsed: 0, duration: start ? 4.1 : end ? 7.8 : 2.9, subject };
  state = 'movie';
  $('play').hidden = $('overlay').hidden = $('tools').hidden = true;
  $('film').hidden = false;
  $('caption').textContent = start
    ? '01   /   SOUTHBANK'
    : end
      ? 'SOUTHWEST GATE'
      : subject.name.toUpperCase() + '   /   LINK LOST';
}
function skipShot() {
  if (!shot) return;
  const next = shot.done;
  if (finale) finale.root.visible = finale.eye.visible = finale.pulse.visible = false;
  shot = null;
  $('film').hidden = true;
  $('play').hidden = $('tools').hidden = false;
  clearKeys();
  next();
}
function frameShot() {
  const f = clamp(shot.elapsed / shot.duration, 0, 1),
    t = f * f * (3 - 2 * f);
  camera.position.copy(shot.path.getPointAt(t));
  camera.lookAt(shot.aim.getPointAt(t));
  camera.fov = (innerWidth < innerHeight ? 70 : 52) + 5 * t;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  sky.position.copy(camera.position);
  hero.root.visible = true;
}
$('skip').onclick = skipShot;

let finale;
function finalSignal() {
  if (shot?.kind !== 'ending') return;
  if (!finale) {
    const root = group(scene, gate.y * BLOCK, 0, -gate.x * BLOCK);
    const giant = mech(24);
    root.add(giant.root);
    const pulse = glow(hero.head, 0, 0.002, -0.097, '#ff2015', 0.54, 1);
    const eye = group(hero.head);
    for (const s of [-1, 1]) oval(eye, '!#ff3014', s * 0.032, 0, -0.091, 0.01, 0.004, 0.005);
    const signal = new T.InstancedMesh(cube, emitMaterial(false), 168);
    signal.material.emissive.set('#ff4721');
    signal.frustumCulled = false;
    root.add(signal);
    const beacon = at(root, new T.PointLight(0xff321c, 0, 17), 0, 5, 0);
    finale = { root, giant, signal, beacon, eye, pulse, dummy: new T.Object3D() };
  }
  const { root, giant, signal, beacon, eye, pulse, dummy } = finale;
  root.visible = true;
  const t = shot.elapsed;
  const drop = clamp((t - 3.6) / 1.66, 0, 1);
  const wake = clamp((t - 5.7) / 0.66, 0, 1);
  const subtitle =
    t < 1.8
      ? 'SOUTHWEST GATE  /  LINK CLOSED'
      : t < 4.2
        ? 'UNKNOWN UPLINK  /  01'
        : t < 5.9
          ? 'MACHINE NETWORK  /  OFFLINE'
          : 'SIXTH RELAY  /  YOUR SUIT';
  if ($('caption').textContent !== subtitle) {
    $('caption').textContent = subtitle;
    sound(t < 1.8 ? 'ui' : t < 4.2 ? 'lure' : t < 5.9 ? 'down' : 'zap');
  }
  giant.step({ x: 0, y: 0, angle: 0, walk: Math.min(t, 2.5) * 3.45, stun: drop > 0.3 ? 1 : 0 });
  giant.root.position.set(0, -6.85 * drop * drop, 8.3 - 1.44 * Math.min(t, 2.5));
  giant.root.scale.setScalar(1.19);
  giant.root.rotation.x = -drop * 0.41;
  giant.root.visible = t < 5.36;
  hero.step({ ...gate, face: 0, walk: 0, alt: 0 }, 0);
  hero.root.visible = true;
  pool.position.set(360, 2.05, -2.7);
  pool.intensity = 17 * (1 - 0.8 * wake);
  beacon.position.set(0, 8 - 6.4 * wake, -0.95);
  beacon.intensity = 35 * Math.max(0, Math.sin((t - 1.45) * 0.81)) + wake * (6 + Math.sin(t * 10) * 1.4);
  pulse.visible = eye.visible = wake > 0;
  pulse.material.opacity = wake * (0.86 + 0.14 * Math.sin(t * 11));
  signal.visible = t > 1.8 && t < 6;
  if (signal.visible) {
    for (let i = 0; i < signal.count; i++) {
      const f = clamp((t - 1.82 - (i % 29) * 0.071) / 2.06, 0, 1);
      const angle = i * 2.4 + 8 * f,
        r = Math.sin(PI * f) * (2.35 + (i % 9) * 0.15);
      dummy.position.set(
        r * Math.sin(angle),
        1.62 + 9.5 * (1 - f),
        0.42 + 2.55 * (1 - f) + r * Math.cos(angle),
      );
      dummy.scale.setScalar(0.072 * Math.sin(f * PI));
      dummy.rotation.set(angle, t * 2, 0);
      dummy.updateMatrix();
      signal.setMatrixAt(i, dummy.matrix);
    }
    signal.instanceMatrix.needsUpdate = true;
  }
}
