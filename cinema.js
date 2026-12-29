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
      ? curve([3, 1.15, -6], [0.3, 3, -10], [-3.55, 6.28, -15], [-1.8, 14, -22])
      : curve([-3.84, 1.3, 12], [-2, 5.95, 15], [1.94, 13.5, 17], [3.6, 18, 17]);
  const aim = start
    ? curve([-3, 8, -36], [-2.67, 7, -35], [-1.63, 4.2, -29], [0.57, 1.206, -4.4])
    : end
      ? curve([0, 1.48, 0], [0, 2.2, 0], [0, 2.74, 0], [0, 5, 0])
      : curve([0, 7, 0], [0, 12, 0], [0, 19, 0], [0, 22, 0]);
  shot = { kind, path, aim, done, elapsed: 0, duration: start ? 4.1 : end ? 3.55 : 2.9, subject };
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
