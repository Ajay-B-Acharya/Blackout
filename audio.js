'use strict';
// Initialize only on a gesture. All sound, including the engine, passes through
// the same mute and limiter. Loops are started once and faded between scenes.
let mix;
function openAudio() {
  if (!window.AudioContext || !settings.audio) return;
  if (!ac) {
    try { ac = new AudioContext(); } catch { return; }
    const master = ac.createGain(), limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    master.connect(limiter).connect(ac.destination);
    const bus = () => {
      const g = ac.createGain();
      g.connect(master);
      return g;
    };
    const outside = ac.createBiquadFilter();
    const ambience = bus();
    outside.connect(ambience);
    mix = { master, ambience, effects: bus(), outside, loops: {}, samples: {}, step: -1 };
    for (const [name, encoded] of Object.entries(audioBank)) {
      const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0));
      ac.decodeAudioData(bytes.buffer).then(buffer => {
        mix.samples[name] = buffer;
        if (['street', 'night', 'engine'].includes(name)) startLoop(name, buffer);
      }).catch(() => console.warn('Unavailable sound', name));
    }
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return mix;
}
function startLoop(name, buffer) {
  const motor = name === 'engine', source = ac.createBufferSource(), level = ac.createGain();
  // Blend the end into the lead-in, skipping encoder padding and the rain fade.
  const rate = buffer.sampleRate, start = Math.floor(rate * 0.09);
  const fade = Math.floor(rate * (motor ? 0.24 : 1.25));
  const end = buffer.length - Math.floor(rate * (name === 'street' ? 1.5 : 0.12));
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    const data = buffer.getChannelData(i);
    for (let j = 0; j < fade; j++) {
      const angle = j / fade * Math.PI / 2;
      data[end - fade + j] = data[end - fade + j] * Math.cos(angle) + data[start + j] * Math.sin(angle);
    }
  }
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = (start + fade) / rate;
  source.loopEnd = end / rate;
  level.gain.value = 0;
  source.connect(level).connect(motor ? mix.effects : mix.outside);
  source.start(0, source.loopStart);
  mix.loops[name] = { source, level };
}
function fadeTo(param, value, seconds = 0.08) {
  if (param.destinationValue === value) return;
  param.destinationValue = value;
  param.setTargetAtTime(value, ac.currentTime, seconds);
}
function updateAudio() {
  if (!mix) return;
  const active = state === 'play' || !!shot;
  const driving = active && ride;
  const inside = active && (player.inside || player.hidden);
  const night = active ? 1 - cityClock(game.time, game.stage).day : 0;
  fadeTo(mix.master.gain, settings.audio && !document.hidden ? 1 : 0, 0.012);
  fadeTo(mix.effects.gain, settings.effects / 100);
  fadeTo(mix.ambience.gain, settings.ambience / 100 * (active ? 1 : 0.24));
  fadeTo(mix.outside.frequency, inside ? 620 : driving ? 3600 : 18000, 0.14);
  const {street, engine, night: insects} = mix.loops;
  const speed = driving ? Math.abs(ride.speed) : 0;
  const wind = active && player.gliding ? 0.43 : speed * 0.38;
  if (street) fadeTo(street.level.gain, inside ? 0.19 : (0.35 + 0.18 * Math.max(0, Math.cos(worldTime * 0.091))) - 0.16 * night + wind, 0.35);
  if (insects) fadeTo(insects.level.gain, (inside ? 0.18 : 0.57) * night, 0.55);
  if (engine) {
    const gear = speed > 0.46 ? 2 : speed > 0.24 ? 1 : 0;
    fadeTo(engine.source.playbackRate, 0.81 + speed * 3.15 - gear * 0.48, 0.11);
    fadeTo(engine.level.gain, driving ? 0.42 + speed * 0.45 : 0, 0.09);
  }
}
document.addEventListener('visibilitychange', updateAudio);
const cues = {
  zap: [1580, 43, 0.38, 0.092],
  ui: [480, 230, 0.065, 0.035],
  pick: [780, 1410, 0.16, 0.065],
  lure: [240, 1300, 0.38, 0.06],
  down: [290, 29, 0.84, 0.095],
  hit: [120, 32, 0.32, 0.13],
  step: [97, 28, 0.55, 0.36],
  blast: [107, 24, 1.7, 0.44],
  launch: [80, 620, 0.74, 0.1],
};
function sound(type, origin) {
  if (!settings.audio || !openAudio()) return;
  const now = ac.currentTime;
  let output = mix.effects;
  if (origin) {
    const pan = ac.createStereoPanner(), volume = ac.createGain(), filter = ac.createBiquadFilter();
    const angle = Math.atan2(origin.y - player.y, origin.x - player.x) - heading;
    const d = distance(player, origin);
    const blocked = player.hidden || player.inside || !clearWay(player, origin);
    pan.pan.value = Math.sin(angle) * 0.88;
    volume.gain.value = (blocked ? 0.52 : 1) / (1 + d * d * 0.88);
    filter.frequency.value = blocked ? 790 : 16000 / (1 + d);
    filter.connect(volume).connect(pan).connect(output);
    output = filter;
  }
  function sample(name, level, pitch, offset = 0, duration) {
    if (!mix.samples[name]) return;
    const source = ac.createBufferSource(), g = ac.createGain();
    source.buffer = mix.samples[name];
    source.playbackRate.value = pitch;
    g.gain.value = level;
    if (duration) g.gain.setTargetAtTime(0, now + duration / pitch * 0.77, 0.012);
    source.connect(g).connect(output);
    source.start(now, offset, duration);
  }
  if (type === 'boot') {
    const offsets = [0.21, 0.96, 1.67, 2.36, 3.75, 4.54];
    mix.step = (mix.step + 1) % offsets.length;
    sample('boots', player.duck ? 0.24 : player.running ? 0.94 : 0.65,
      (player.running ? 1.1 : 0.93) + mix.step * 0.02, offsets[mix.step], 0.41);
    return;
  }
  if (type === 'step') sample('boots', 0.87, 0.37, 0.96, 0.32);
  if (type === 'launch') sample('street', 1.1, 1.75, 12.1, 1.6);
  if (type === 'blast') sample('blast', 0.94, 0.86);
  if (type === 'hit') sample('blast', 0.29, 1.14, 0, 0.65);
  const [frequency, end, duration, gain] = cues[type];
  const osc = ac.createOscillator(), amp = ac.createGain();
  osc.type = type === 'hit' || type === 'down' ? 'triangle' : 'sine';
  osc.frequency.value = frequency;
  osc.frequency.exponentialRampToValueAtTime(end, now + duration);
  amp.gain.setValueAtTime(0, now);
  amp.gain.linearRampToValueAtTime(gain, now + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(amp).connect(output);
  osc.start();
  osc.stop(now + duration);
}
