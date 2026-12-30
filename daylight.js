'use strict';
// Eight minutes of simulation time per day. Checkpoints already store game.time.
function cityClock(seconds, stage) {
  const hour = (16 + seconds / 20) % 24;
  const angle = (hour - 6) * Math.PI / 12;
  const height = Math.sin(angle);
  const t = clamp((height + 0.27) / 0.58, 0, 1);
  const day = t * t * (3 - 2 * t);
  const dusk = 4 * day * (1 - day);
  const minute = Math.floor(hour * 60);
  const two = n => String(n).padStart(2, '0');
  return {
    hour, angle, height, day, dusk,
    darkness: 1 - day * (stage >= 2 ? 0.48 : 1),
    time: two(Math.floor(minute / 60)) + ':' + two(minute % 60),
    phase: day < 0.05 ? 'Night' : day > 0.95 ? 'Day' : hour < 12 ? 'Dawn' : 'Dusk',
  };
}
const atmosphere = {
  fog: [0x0b1b31, 0x91bbcd, 0xd88d71],
  sky: [0x263c5a, 0xffffff, 0xffaa79],
  sun: [0x9fc6ff, 0xffe2ba, 0xff8750],
  ambient: [0x93bcff, 0xc4e5ff, 0xffc6ae],
};
for (const key in atmosphere) atmosphere[key] = atmosphere[key].map(hex => new T.Color(hex));
function lightCity(clock) {
  const { darkness, dusk, height, angle } = clock;
  function tint(target, [night, noon, horizon]) {
    target.copy(noon).lerp(night, darkness).lerp(horizon, dusk * (game.stage >= 2 ? 0.32 : 0.86));
  }
  tint(scene.fog.color, atmosphere.fog);
  tint(sky.material.color, atmosphere.sky);
  tint(sun.color, atmosphere.sun);
  tint(ambient.color, atmosphere.ambient);
  scene.fog.density = 0.0159 + 0.0071 * darkness;
  renderer.toneMappingExposure = 1.02 + 0.24 * darkness;
  scene.environmentIntensity = 0.65 - 0.545 * darkness;
  ambient.intensity = 0.52 + (scene.environment ? 0.62 : 1.06) * (1 - darkness);
  sun.intensity = 0.26 + 1.57 * (1 - darkness);
  pool.intensity = 7 + 32 * darkness;
  for (const lamp of powerLights) lamp.visible = game.stage < 2 && darkness > 0.19;
  // Sun and moon share one shadow map. Keep the projection above the horizon.
  sunlight.set(Math.cos(angle), 0.38 + Math.abs(height), -0.46).normalize();
  axisX.set(sunlight.z, 0, -sunlight.x).normalize();
  axisY.crossVectors(sunlight, axisX);
  sky.rotation.y = -Math.atan2(sunlight.x, -sunlight.z) - 0.735;
}
