'use strict';
// Angles are clockwise from the city grid's positive X axis (north).
const BLOCK = 36;
const parked = [
  [1.103, 9.096, 0],
  [3.1, 6.85, 1],
  [1.16, 2.1, 1],
  [2.9, 2.34, -1],
  [6.16, 1.09, 0],
  [8.13, 1.15, 1],
  [9.08, 4.7, 1],
  [8.87, 7.87, -1],
  [6.9, 7.7, 0],
  [5.14, 5.16, -1],
  [3.84, 6.1, 2],
  [1.92, 8.23, -1],
  [0.1, 5.87, 2],
  [5.86, 3.1, 0],
  [4.42, 9.09, 0],
  [6.14, 6.6, 2],
];
let cars,
  ride,
  heading = 0,
  tilt = 0.19,
  lookTime = 0,
  camOffset = 0,
  dragId = null,
  flywheel = 0;
function resetDriver() {
  cars = parked.map(([x, y, f], i) => ({ x, y, angle: (f * Math.PI) / 2, id: i, wear: 0 }));
  ride = null;
  firing = null;
  heading = player.face = 0;
  tilt = 0.19;
  lookTime = 0;
  camOffset = 0;
  player.alt = player.vz = 0;
  player.duck = false;
}
function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
function closeCar() {
  const car = nearest(
    player,
    cars.filter((c) => c.wear < 4),
  );
  return car && distance(player, car) < 0.164 && clearWay(player, car) ? car : null;
}
function solid(x, y, r, skip) {
  if (player.inside) return roomWall(x, y, r);
  const pos = { x, y };
  if (blocked(pos, r)) return true;
  for (const car of cars) {
    if (skip === car) continue;
    const dx = x - car.x,
      dy = y - car.y;
    const ca = Math.cos(car.angle),
      sa = Math.sin(car.angle);
    if (Math.abs(dx * ca + dy * sa) < 0.065 + r && Math.abs(dy * ca - dx * sa) < 0.029 + r) return true;
  }
  return false;
}
function dismount() {
  for (let i = 0; i < 12; i++) {
    const a = ride.angle - Math.PI / 2 + (i * Math.PI) / 6;
    const x = ride.x + Math.cos(a) * 0.097,
      y = ride.y + Math.sin(a) * 0.097;
    if (solid(x, y, 0.017, null)) continue;
    player.x = x;
    player.y = y;
    player.face = heading;
    ride = null;
    player.immune = Math.max(0.65, player.immune);
    updateNavigation();
    return true;
  }
  return false;
}
function vehicleKey() {
  if (player.inside || player.line) return;
  if (player.hidden || player.alt > 0) return;
  if (ride) {
    if (Math.abs(ride.speed) > 0.14) {
      toast('Brake before getting out');
      return;
    }
    if (!dismount()) toast('Move away from the wall');
    else toast('On foot');
    return;
  }
  const car = closeCar();
  if (!car) {
    toast('Move closer to a vehicle');
    return;
  }
  ride = car;
  ride.speed = ride.steer = 0;
  ride.slip = ride.angle;
  ride.impact = 0;
  lookTime = 0;
  player.x = car.x;
  player.y = car.y;
  player.duck = false;
  heading = ride.angle;
  tilt = 0.2;
  toast('W / S Throttle & reverse   ·   Space Brake   ·   F Exit');
  sound('pick');
}
function jump() {
  if (ride || player.hidden || player.alt > 0) return;
  player.duck = false;
  player.vz = 5.3;
}
function drive(dt, x, y) {
  const c = ride,
    oldAngle = c.angle;
  c.impact = Math.max(0, c.impact - dt);
  const brake = keys.has('Space') || keys.has('ShiftLeft');
  const rate = brake ? 1.1 : !y ? 0.115 : Math.sign(y) === Math.sign(c.speed) ? 0.74 : 0.29;
  const target = brake ? 0 : -y * (y > 0 ? 0.25 : 0.68);
  c.speed += clamp(target - c.speed, -rate * dt, rate * dt);
  c.steer += (clamp(x, -1, 1) - c.steer) * (1 - Math.exp(-9 * dt));
  c.angle +=
    dt * c.steer * clamp(c.speed * 6, -1, 1) * (2.55 - 1.48 * Math.abs(c.speed)) * (brake ? 1.5 : 1);
  c.slip += wrapAngle(c.angle - c.slip) * (1 - Math.exp(-dt * (brake ? 3 : 12)));
  if (lookTime <= 0) heading += wrapAngle(c.angle - heading) * (1 - Math.exp(-dt * 5));
  const u = Math.cos(c.slip),
    v = Math.sin(c.slip);
  const nx = c.x + u * c.speed * dt,
    ny = c.y + v * c.speed * dt;
  const hit = [-0.039, 0, 0.039].some((k) =>
    solid(nx + k * Math.cos(c.angle), ny + k * Math.sin(c.angle), 0.033, c),
  );
  if (hit) {
    if (Math.abs(c.speed) > 0.285 && !c.impact) {
      c.wear++;
      c.impact = 0.75;
      sound('hit');
      toast('Collision  /  ' + (4 - c.wear) + ' hull remaining');
    }
    c.angle = oldAngle;
    c.slip = oldAngle;
    c.speed *= -0.25;
  } else {
    c.x = nx;
    c.y = ny;
  }
  if (c.wear >= 4) {
    if (dismount()) {
      toast('Vehicle disabled');
      return;
    }
    c.wear = 3;
  }
  player.dx = u * c.speed;
  player.dy = v * c.speed;
  player.x = c.x;
  player.y = c.y;
  player.face = c.angle;
  player.moving = Math.abs(c.speed) > 0.006;
  player.running = player.moving;
  flywheel += (Math.abs(c.speed) * dt * BLOCK) / 0.41;
}
function travel(dt, x, y) {
  const p = player;
  lookTime -= dt;
  if (firing && (firing.ttl -= dt) <= 0) firing = null;
  const turn = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
  if (!ride && turn) heading += turn * dt * 2.35;
  if (ride) {
    drive(dt, x + turn, y);
    return;
  }
  if (traverse(dt, x, y)) return;
  p.alt = Math.max(0, p.alt + (p.vz -= dt * 13) * dt);
  if (!p.alt) p.vz = 0;
  const len = Math.hypot(x, y);
  const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  p.moving = len > 0.02 && !p.hidden;
  if (!sprint || p.energy > 25) p.tired = false;
  p.running = sprint && p.moving && !p.tired && !p.duck;
  p.energy = clamp(p.energy + dt * (p.running ? -9 : 8), 0, 100);
  if (!p.energy) p.tired = true;
  const k = p.moving ? (p.running ? 0.25 : p.duck ? 0.066 : 0.131) / Math.max(len, 0.84) : 0;
  const ca = Math.cos(heading),
    sa = Math.sin(heading);
  p.dx = (-y * ca - x * sa) * k;
  p.dy = (-y * sa + x * ca) * k;
  if (p.moving) {
    const ox = p.x,
      oy = p.y;
    if (!solid(p.x + p.dx * dt, p.y, 0.014)) p.x += p.dx * dt;
    if (!solid(p.x, p.y + p.dy * dt, 0.014)) p.y += p.dy * dt;
    p.walk += Math.hypot(p.x - ox, p.y - oy) * BLOCK * (p.running ? 1.92 : 2.93);
    p.face += wrapAngle(Math.atan2(p.dy, p.dx) - p.face) * (1 - Math.exp(-dt * 17));
    if (ox === p.x && oy === p.y) p.moving = p.running = false;
  }
}
function setupLook() {
  const el = document.getElementById('world');
  let cx = 0,
    cy = 0,
    total = 0;
  el.onpointerdown = (e) => {
    if (state !== 'play' || dragId !== null) return;
    if (document.pointerLockElement === el) {
      if (e.button === 0) pulse();
      return;
    }
    total = 0;
    dragId = e.pointerId;
    el.setPointerCapture(dragId);
    cx = e.clientX;
    cy = e.clientY;
  };
  el.onpointermove = (e) => {
    if (document.pointerLockElement === el && state === 'play') {
      heading += e.movementX * 0.0037;
      tilt = clamp(tilt + e.movementY * 0.0026, -0.68, 0.96);
      lookTime = 1.6;
      return;
    }
    if (e.pointerId !== dragId || state !== 'play') return;
    const factor = (e.pointerType === 'touch' ? 5 : 4) / Math.min(innerHeight, 900);
    total += Math.hypot(e.clientX - cx, e.clientY - cy);
    heading += (e.clientX - cx) * factor;
    tilt = clamp(tilt + (e.clientY - cy) * factor * 0.66, -0.68, 0.96);
    cx = e.clientX;
    cy = e.clientY;
    lookTime = 1.6;
  };
  el.onpointerup = (e) => {
    if (e.pointerId === dragId && state === 'play' && total < 5 && e.button === 0) pulse();
  };
  el.onlostpointercapture = () => (dragId = null);
  el.oncontextmenu = (e) => e.preventDefault();
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement && state === 'play') clearKeys();
  });
  document.addEventListener('pointerlockerror', () => toast('Use drag to look around'));
  el.onwheel = (e) => (camOffset = clamp(camOffset + Math.sign(e.deltaY) * 0.55, -1.6, 3.5));
}
setupLook();
let motor;
function updateAudio() {
  if (!ac) return;
  if (ride && settings.audio && state === 'play') {
    if (!motor) {
      const wave = ac.createOscillator(),
        gain = ac.createGain(),
        filter = ac.createBiquadFilter();
      wave.type = 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      wave.connect(filter).connect(gain).connect(ac.destination);
      wave.start();
      motor = { wave, gain };
    }
    const rpm = Math.abs(ride.speed);
    motor.wave.frequency.setTargetAtTime(29 + rpm * 84, ac.currentTime, 0.07);
    motor.gain.gain.setTargetAtTime(0.035 + rpm * 0.05, ac.currentTime, 0.05);
  } else if (motor) {
    motor.wave.stop();
    motor = null;
  }
}

// The emitter locks to a visible machine near the center of the view.
let firing = null;
function targetBot() {
  if (player.inside) return null;
  let best = null,
    score = Infinity;
  for (const r of robots) {
    const d = distance(player, r);
    if (d > 1.48 || r.stun > 0) continue;
    const off = Math.abs(wrapAngle(Math.atan2(r.y - player.y, r.x - player.x) - heading));
    if (
      off > Math.min(1.1, 0.181 + 0.123 / (d + 0.04)) ||
      off + d * 0.07 >= score ||
      !clearWay(player, r)
    )
      continue;
    best = r;
    score = off + d * 0.07;
  }
  return best;
}
function pulse() {
  if (ride || player.hidden) return;
  if (player.energy < 38) {
    toast('EMP  /  38 energy required');
    return;
  }
  const bot = targetBot();
  if (!bot) {
    toast('Face a machine within 53 m');
    return;
  }
  bot.stun = 4;
  bot.lock = 0;
  bot.alert = 0;
  player.energy -= 38;
  player.face = heading;
  firing = { bot, ttl: 0.5 };
  sound('zap');
  toast('EMP  /  Machine disabled for 4s');
}
