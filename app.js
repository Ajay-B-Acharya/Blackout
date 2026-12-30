'use strict';
const icons = {
  play: '<path fill="currentColor" stroke="none" d="M5 2.8v18.4L21 12z"/>',
  book: '<path d="M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2v15"/>',
  settings:
    '<path d="M10 2h4l.6 2.5 2.1 1.2 2.4-.7 2 3.6-1.9 1.8v3.2l1.9 1.8-2 3.6-2.4-.7-2.1 1.2L14 22h-4l-.6-2.5-2.1-1.2-2.4.7-2-3.6 1.9-1.8v-3.2L2.9 8.6l2-3.6 2.4.7 2.1-1.2z"/><circle cx="12" cy="12" r="3.6"/>',
  arrow: '<path d="m6 6 6 6-6 6m7-12 6 6-6 6" stroke-width="2.2"/>',
  audio: '<path d="M3 9h4l5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="M3 9h4l5-4v14l-5-4H3zm13 1 5 5m-5 0 5-5"/>',
  full: '<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  exit: '<path d="M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6"/>',
  close: '<path d="m5 5 14 14M5 19 19 5"/>',
  pause: '<path stroke-width="4" d="M8 5v14m8-14v14"/>',
  cell: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M10 1h4M9 12h6m-3-3v6"/>',
  chip: '<rect x="5" y="5" width="14" height="14" rx="1"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 9h6v6H9z"/>',
  decoy: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/>',
  up: '<path d="m5 15 7-7 7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  back: '<path d="M4 12h16M11 5l-7 7 7 7"/>',
  reload: '<path d="M4 11a8 8 0 1 1 2 7M4 4v7h7"/>',
  home: '<path d="M3 11 12 3l9 8v10H3z"/>',
};
const icon = (name) => '<svg aria-hidden="true" viewBox="0 0 24 24">' + icons[name] + '</svg>';
const btn = (a, name, ico, primary = false) =>
  '<button data-action="' +
  a +
  '" class="btn ' +
  (primary ? 'primary' : '') +
  '">' +
  icon(ico) +
  name +
  '<span class="arrow">' +
  icon('arrow') +
  '</span></button>';
const square = (a, name, i) =>
  '<button class="square" data-action="' +
  a +
  '" aria-label="' +
  name +
  '" title="' +
  name +
  '">' +
  icon(i) +
  '</button>';
let state = 'home',
  from = 'home',
  selected = 0,
  time = 0,
  last = 0,
  notice = 0,
  saving = true,
  saveData,
  puzzle,
  ac;
const slot = 'blackout.checkpoint.1',
  config = 'blackout.settings.1';
function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
function write(key, data) {
  try {
    if (data) localStorage.setItem(key, JSON.stringify(data));
    else localStorage.removeItem(key);
  } catch {
    saving = false;
  }
}
const settings = {
  movies: true,
  graphics: 'Auto',
  audio: true,
  ambience: 80,
  effects: 85,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  assist: false,
  ...read(config),
};
saveData = read(slot);
function save() {
  saveData = JSON.parse(JSON.stringify(game));
  for (const h of thieves) if (h.loot) saveData.stashes.push({ x: h.home.x, y: h.home.y, kind: h.loot });
  write(slot, saveData);
}
function wordmark() {
  const el = $('wordmark'),
    p = el.getContext('2d');
  document.fonts.load('400 430px Anton').then(() => {
    p.clearRect(0, 0, 1800, 430);
    p.fillStyle = '#f0efe6';
    p.font = '400 430px Anton';
    const m = p.measureText('BLACKOUT'),
      h = m.actualBoundingBoxAscent;
    p.save();
    p.scale(
      1794 / (m.actualBoundingBoxRight + m.actualBoundingBoxLeft),
      422 / (h + m.actualBoundingBoxDescent),
    );
    p.fillText('BLACKOUT', m.actualBoundingBoxLeft + 2, h + 3);
    p.restore();
    // Pitted ink, with a few horizontal cuts echoing radio interference.
    const r = seeded(48);
    p.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 19500; i++) {
      const x = r() * 1800,
        y = r() * 430,
        w = r() ** 5 * (i % 31 === 0 ? 16 : 4);
      p.fillStyle = 'rgba(0,0,0,' + (0.2 + r() * 0.78) + ')';
      p.fillRect(x, y, 0.7 + w, 0.6 + r() * 3);
      if (i % 19 === 0)
        for (let j = 0; j < 8; j++) p.fillRect(x + r() * 19, y + r() * 10, 1 + r() * 3, r() * 3);
    }
    p.globalCompositeOperation = 'source-over';
    const slice = p.getImageData(0, 186, 1800, 23);
    p.clearRect(0, 182, 1800, 30);
    p.putImageData(slice, -17, 186);
  });
}
function weather() {
  const el = $('weather'),
    p = el.getContext('2d');
  const w = innerWidth,
    h = innerHeight;
  if (el.width !== w || el.height !== h) {
    el.width = w;
    el.height = h;
  }
  p.clearRect(0, 0, w, h);
  if (settings.reduced) return;
  p.strokeStyle = '#c3eafa26';
  p.lineWidth = 0.75;
  p.beginPath();
  for (let i = 0; i < 110; i++) {
    const v = (i % 4) + 2,
      x = w - ((i * 789.36 + time * v * 19) % w),
      y = (i * i * 7.153 + time * 94 * v) % h;
    p.moveTo(x, y);
    p.lineTo(x - v * 0.7, y + v * 3.5);
  }
  p.stroke();
  for (let j = 0; j < 36; j++) {
    const x = (j * 349 + Math.sin(j + time * 0.55) * 12 + time * 11) % w,
      y = h - ((j * j * 46 + time * (8 + (j % 17))) % (h * 0.52));
    const a = Math.max(0, Math.sin(j + time * 0.9)) * 0.85;
    p.fillStyle = 'rgba(255,101,45,' + a + ')';
    p.fillRect(x, y, 1.4, 2 + (j % 3));
  }
}
function toolbar() {
  document.body.classList.toggle('reduced', settings.reduced);
  let full = document.fullscreenElement;
  $('tools').innerHTML =
    square('sound', settings.audio ? 'Mute audio' : 'Enable audio', settings.audio ? 'audio' : 'muted') +
    (document.fullscreenEnabled
      ? square('full', full ? 'Exit fullscreen' : 'Fullscreen', full ? 'exit' : 'full')
      : '') +
    (!$('play').hidden ? square('pause', 'Pause game', 'pause') : '');
}
function clearKeys() {
  keys.clear();
  stick.x = stick.y = 0;
  $('stick').firstChild.style.transform = '';
}
function home() {
  state = 'home';
  from = 'home';
  clearKeys();
  $('overlay').hidden = $('play').hidden = true;
  $('home').hidden = false;
  const checkpoint = saveData?.checkpoint || start;
  const stage = saveData?.stage || 0;
  const district = districts[centers.indexOf(nearest(checkpoint, centers))];
  $('station').textContent = district + '  /  ' + cityClock(saveData?.time || 0, stage).time;
  $('progress').textContent = (5 - stage) + ' / 5 towers online';
  $('links').innerHTML = towers.map((t, i) =>
    '<i class="' + (i < stage ? 'cut' : '') + '" title="' + t.name + '"></i>').join('');
  $('menu').innerHTML =
    (saveData ? btn('continue', 'Continue', 'play') : '') +
    btn('new', 'New Game', saveData ? 'reload' : 'play') +
    btn('guide', 'Field Manual', 'book') +
    btn('options', 'Settings', 'settings');
  select(0);
  toolbar();
  weather();
}
function select(n) {
  const list = [...$('menu').children];
  selected = (n + list.length) % list.length;
  list.forEach((el, i) => el.classList.toggle('active', i === selected));
}
function resume() {
  state = 'play';
  clearKeys();
  $('home').hidden = $('overlay').hidden = true;
  $('play').hidden = false;
  toolbar();
  updateNavigation();
  hud();
}
function launch(data) {
  if (
    !renderer &&
    !$('world').getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
  ) {
    modal(
      'confirm',
      'Graphics',
      'WebGL 2 unavailable',
      '<p>Open BLACKOUT in Chrome or Edge with graphics acceleration enabled. The Classic edition also runs without WebGL.</p>',
    );
    return;
  }
  createGame(data ? JSON.parse(JSON.stringify(data)) : null);
  if (!data) save();
  notice = 0;
  $('toast').textContent = '';
  resume();
  toast(
    !data
      ? matchMedia('(pointer:coarse)').matches
        ? 'Drag to look  ·  F Drive  ·  E Use'
        : 'WASD Move  ·  Drag to look  ·  Shift Run  ·  E Use'
      : 'Checkpoint restored',
  );
  if (!data) {
    notice = 5;
    playShot('intro', start, resume);
  }
}
function toast(msg) {
  $('toast').textContent = msg;
  notice = 2.8;
}
function modal(id, tag, title, body, closable = true, wide = false) {
  if (document.pointerLockElement) document.exitPointerLock();
  state = id;
  clearKeys();
  const el = $('panel');
  el.className = wide ? 'wide' : '';
  el.innerHTML =
    (closable ? square('close', 'Close', 'close') : '') +
    '<div class="eyebrow">' +
    tag +
    '</div><h2>' +
    title +
    '</h2>' +
    body;
  $('overlay').hidden = false;
  el.scrollTop = 0;
  if (!['puzzle', 'guide', 'options'].includes(id))
    el.querySelector('.primary')?.focus({ preventScroll: true });
}
function closePanel() {
  if (
    state === 'atlas' ||
    state === 'kit' ||
    state === 'pause' ||
    state === 'shelter' ||
    state === 'puzzle'
  )
    resume();
  else if (['guide', 'options', 'confirm'].includes(state)) from === 'pause' ? pause() : home();
}
function pause() {
  from = 'pause';
  modal(
    'pause',
    'District 0' +
      (centers.indexOf(nearest(player, centers)) + 1) +
      ' / ' +
      districts[centers.indexOf(nearest(player, centers))],
    'Paused',
    '<div class="actions">' +
      btn('resume', 'Resume', 'play', true) +
      btn('guide', 'Field Manual', 'book') +
      btn('options', 'Settings', 'settings') +
      btn('home', 'Main menu', 'home') +
      '</div><p class="keyline">' +
      (saving
        ? 'Progress saves at shelters and tower shutdowns.'
        : 'Storage unavailable. Saves last until you close this page.') +
      '</p>',
  );
}
const info = (a, b) => '<div class="info"><em>' + a + '</em><div>' + b + '</div></div>';
function manual(tab = 0) {
  const content = [
    '<p>A rogue AI controls the industrial machines. Cut the five tower links in sequence and escape through the southwest gate. Each shutdown takes a system away from both sides.</p>' +
      info(
        'Move',
        'WASD moves. Drag to look or use ← → to turn. L toggles mouse look. Scroll to zoom. Walk over supplies. M opens the street plan. K opens your kit. Craft a hook from two scrap. Press H by a building to climb, then H to rappel. Craft a glider for three scrap and press G on a roof. V blocks scans for 15 seconds every five minutes. Move quietly. Hit a charging launcher with the EMP to prevent a strike.',
      ) +
      info(
        'Shift / C',
        'Hold Shift to sprint and leave a trail. C toggles quiet crouching. Space jumps.',
      ) +
      info(
        'F',
        'Enter or exit a stopped car. W/S drive or reverse, A/D steer. Space brakes. Engines attract machines.',
      ) +
      info('E', 'Use a shelter, tower, hidden stash or exit gate.') +
      info(
        'X / Click',
        'Face a machine and fire when the teal reticle appears. The EMP consumes 38 energy and stuns it for four seconds.',
      ) +
      info('Q', 'Drop a decoy to draw nearby machines away for six seconds.') +
      info('Esc', 'Pause or close a panel.') +
      '<p class="keyline">On touchscreens use the stick and drag the view. Run brakes in a car.</p>',
    info(
      'Supplies',
      'Each tower consumes one gold access chip and one blue battery. Violet rings are decoys.',
    ) +
      info(
        'Machines',
        'Break sight behind buildings. Three hits break your armor. Machines converge for a few seconds after each shutdown.',
      ) +
      info(
        'Hunters',
        'Sprint into a fleeing hunter to reclaim stolen gear, or find the stash marked in violet and press E.',
      ) +
      info(
        'Shelters',
        'Teal shelters save your position. Hide to shake pursuit or recharge to repair armor. Each tower failure cuts the grid.',
      ) +
      info(
        'Navigation',
        'M shows your position, facing and target. The radar marks machines in red and shelters in teal. Your suit keeps your own position after Communication fails.',
      ),
    towers
      .map((t, i) =>
        info(
          '0' + (i + 1) + ' / ' + districts[i],
          '<strong>' + t.name + '</strong><br>' + t.gain + ' ' + t.cost,
        ),
      )
      .join(''),
  ];
  modal(
    'guide',
    'Agent  /  07',
    'Field Manual',
    '<div class="tabs">' +
      ['Controls', 'Survival', 'Towers']
        .map(
          (t, i) =>
            '<button data-action="tab' +
            i +
            '" class="tab ' +
            (tab === i ? 'on' : '') +
            '">' +
            t +
            '</button>',
        )
        .join('') +
      '</div>' +
      content[tab],
    true,
    true,
  );
}
function options() {
  modal(
    'options',
    'System  /  01',
    'Settings',
    [
      ['graphics', 'Graphics'],
      ['movies', 'Cinematics'],
      ['audio', 'Game audio'],
      ['reduced', 'Reduced motion'],
      ['assist', 'Slower patrols'],
    ]
      .map(
        ([k, t]) =>
          '<button class="option" data-action="pref' +
          k +
          '">' +
          t +
          '<span>' +
          (k === 'graphics' ? settings.graphics : settings[k] ? 'On' : 'Off') +
          '</span></button>',
      )
      .join('') +
      ['ambience', 'effects'].map(k =>
        '<label class="volume">' + (k === 'effects' ? 'Effects' : 'Ambience') +
        '<input type="range" data-volume="' + k + '" value="' + settings[k] +
        '" min="0" max="100"><output>' + settings[k] + '%</output></label>').join('') +
      '<p>Auto adjusts graphics to your device. Reduced motion skips camera sequences. Slower patrols reduce machine speed by 30%.</p><div class="actions">' +
      btn('close', 'Back', 'back', true) +
      '</div>',
  );
}
function showShelter(s) {
  const limited = game.stage === 4;
  modal(
    'shelter',
    'Safe zone / ' + (limited ? reserve(s) + ' charges' : 'Online'),
    'Shelter ' + String(s.id + 1).padStart(2, '0'),
    '<p>Both actions set a checkpoint.' +
      (limited ? ' Each costs one reserve charge.' : '') +
      '</p><div class="actions">' +
      btn('charge', 'Repair & recharge', 'cell', true) +
      btn('hide', 'Hide from patrols', 'home') +
      '</div>',
  );
}
function showPuzzle() {
  const n = 3 + Math.floor(game.stage / 2),
    target = [],
    value = [];
  for (let i = 0; i < n; i++) {
    target.push(Math.floor(Math.random() * 8) + 1);
    value.push((target[i] + [1, 8, 2, 7][Math.floor(Math.random() * (game.stage ? 4 : 2))]) % 9);
  }
  puzzle = { target, value, i: 0 };
  modal(
    'puzzle',
    'Tower 0' + (game.stage + 1) + '  /  ' + towers[game.stage].name,
    'Tune the signal',
    '<p>Match each dial to the frequency above it. The link will disconnect when all dials turn teal.</p><div id="dials"></div><p class="keyline">← → Select dial &nbsp; ↑ ↓ Adjust &nbsp; Esc Cancel</p><div class="tiny">Cost &nbsp; 1 chip + 1 battery</div>',
    true,
    true,
  );
  dials();
}
function dials() {
  const { target, value, i } = puzzle;
  $('dials').innerHTML = target
    .map(
      (n, j) =>
        '<div class="dial ' +
        (j === i ? 'current ' : '') +
        (n === value[j] ? 'matched' : '') +
        '"><span>0' +
        n +
        '</span><button aria-label="Raise dial ' +
        (j + 1) +
        '" data-action="inc' +
        j +
        '">' +
        icon('up') +
        '</button><b>0' +
        value[j] +
        '</b><button aria-label="Lower dial ' +
        (j + 1) +
        '" data-action="dec' +
        j +
        '">' +
        icon('down') +
        '</button></div>',
    )
    .join('');
}
function adjust(i, by) {
  const p = puzzle;
  p.i = (i + p.value.length) % p.value.length;
  p.value[p.i] = (p.value[p.i] + by + 9) % 9;
  if (p.value.every((v, j) => v === p.target[j])) shutdown();
  else dials();
}
function showShutdown(t) {
  playShot('link', t, () => shutdownReport(t));
}
function shutdownReport(t) {
  modal(
    'shutdown',
    'Link severed  /  0' + game.stage + ' of 05',
    t.name + ' offline',
    info('Machines', t.gain) +
      info('Survival', t.cost) +
      '<p>Machines are converging. ' +
      (game.stage === 5
        ? 'Patrols guard the gate. Use a decoy to draw them away.'
        : 'Leave the tower and head for ' + districts[game.stage] + '.') +
      '</p><div class="actions">' +
      btn('resume', game.stage === 5 ? 'Begin escape' : 'Move out', 'play', true) +
      '</div>',
    false,
    true,
  );
}
function lost(late) {
  modal(
    'lost',
    game.stage + ' of 5 towers offline',
    late ? 'Gate sealed' : 'Signal lost',
    '<p>' +
      (late ? 'The evacuation window closed.' : 'Your armor failed. The machines found you.') +
      ' Try again from the last checkpoint.</p><div class="actions">' +
      btn('retry', 'Retry checkpoint', 'reload', true) +
      btn('home', 'Main menu', 'home') +
      '</div>',
    false,
  );
}
function finish() {
  saveData = null;
  write(slot, null);
  sound('pick');
  attack = null;
  player.cloak = 0;
  playShot('ending', gate, winReport);
}
function winReport() {
  modal(
    'win',
    '05 / 05 towers offline',
    'City escaped',
    '<p>The last machine falls. Beyond the gate, a voice comes through your helmet. “Thank you for carrying me out.”</p>' +
      info('Relay 06', 'Your suit  /  ONLINE') +
      info('Evacuation', game.rescued + ' escaped   ·   ' + game.casualties + ' lost') +
      info('Buildings lost', String(game.ruins.length)) +
      info('Run time', Math.floor(game.time / 60) + 'm ' + Math.floor(game.time % 60) + 's') +
      info('Retries', game.deaths) +
      '<div class="actions">' +
      btn('home', 'Main menu', 'home', true) +
      '</div>',
    false,
  );
}
function setText(id, s) {
  if ($(id).dataset.last !== s) {
    $(id).innerHTML = s;
    $(id).dataset.last = s;
  }
}
function hud() {
  const g = game,
    t = towers[g.stage],
    p = player;
  const zone = centers.indexOf(nearest(player, centers));
  $('reticle').hidden = !!ride || p.hidden || !targetBot();
  $('reticle').classList.toggle('empty', p.energy < 38);
  const name = objective.name || itemNames[objective.kind];
  const task = t
    ? objective === t
      ? 'Disconnect tower'
      : game.stashes.includes(objective)
        ? 'Recover ' + name
        : 'Collect ' + name
    : 'Reach southwest gate';
  setText(
    'objective',
    '<span class="eyebrow">' +
      (t
        ? '0' + (g.stage + 1) + ' / 05 · ' + districts[zone]
        : 'Evacuation / ' + Math.ceil(g.escape) + 's') +
      '</span><h3>' +
      (t ? t.name : 'Escape the city') +
      '</h3><small>' +
      task +
      ' · ' +
      Math.round(distance(objective, p) * BLOCK) +
      'm</small>',
  );
  const clock = cityClock(g.time, g.stage);
  setText('locate', clock.time + ' · ' + clock.phase + '<b>M / Map</b>');
  setText(
    'readout',
    'Armor ' +
      p.hp +
      ' / 3 &nbsp; ' +
      (ride
        ? Math.round(Math.abs(ride.speed) * BLOCK * 3.6) + ' km/h'
        : p.duck
          ? 'Crouch'
          : p.hidden
            ? 'Hidden'
            : p.running
              ? 'Sprint'
              : p.moving
                ? 'Walk'
                : 'Still') +
      '<div class="bar"><i style="width:' +
      (p.hp / 3) * 100 +
      '%"></i></div><div class="bar"><i style="width:' +
      Math.round(ride ? (4 - ride.wear) * 25 : p.energy) +
      '%"></i></div>',
  );
  setText(
    'pack',
    ['chip', 'cell', 'decoy']
      .map(
        (k) =>
          '<span title="' +
          itemNames[k] +
          '">' +
          icon(k) +
          g.bag[k] +
          (k === 'decoy' ? '<kbd>Q</kbd>' : '') +
          '</span>',
      )
      .join(''),
  );
  let message = p.hidden ? 'Leave shelter' : '';
  if (!p.hidden && nearby) {
    message =
      nearby === gate
        ? 'Escape city'
        : safe.includes(nearby)
          ? online(nearby) && reserve(nearby)
            ? 'Enter shelter'
            : 'Shelter offline'
          : nearby.kind
            ? 'Recover ' + itemNames[nearby.kind]
            : 'Tune signal';
  }
  const traversal = kitHUD();
  const entrance = doorNearby();
  if (entrance) message = 'Enter ' + entrance.name;
  if (p.inside) message = 'Exit ' + p.inside.name;
  if (ride) message = '';
  if (traversal) setText('prompt', traversal);
  else if (ride && Math.abs(ride.speed) > 0.14)
    setText('prompt', nearby ? 'Brake and exit to interact' : '');
  else if (ride || (!message && !p.hidden && closeCar()))
    setText('prompt', '<kbd>F</kbd> ' + (ride ? 'Exit vehicle' : 'Drive vehicle'));
  else setText('prompt', message ? (message.includes('offline') ? '' : '<kbd>E</kbd> ') + message : '');
  setText(
    'alert',
    p.hidden
      ? ''
      : statusText ||
          (g.heat > 0 ? 'Machines converging' : p.running && g.stage < 5 ? 'Signal exposed' : ''),
  );
}
function action(a) {
  if (!a) return;
  if (a !== 'sound') sound('ui');
  if (a === 'atlas' && (state === 'play' || state === 'kit')) return streetMap();
  if (a === 'kit' && state === 'play') return fieldKit();
  if (a.startsWith('make-')) return craft(a.slice(5));
  if (a === 'cloak') {
    resume();
    return camouflage();
  }
  if (a === 'glide') {
    resume();
    return launchGlider();
  }
  if (a === 'rope') {
    resume();
    return grapple();
  }
  if (a.startsWith('tab')) return manual(+a[3]);
  if (a.startsWith('inc') || a.startsWith('dec')) return adjust(+a[3], a[0] === 'i' ? 1 : -1);
  if (a.startsWith('pref')) {
    const key = a.slice(4);
    settings[key] =
      key === 'graphics' ? modes[(modes.indexOf(settings.graphics) + 1) % 4] : !settings[key];
    write(config, settings);
    if (key === 'audio') openAudio();
    updateAudio();
    options();
    toolbar();
    weather();
    return;
  }
  switch (a) {
    case 'sound':
      settings.audio = !settings.audio;
      write(config, settings);
      toolbar();
      sound('ui');
      break;
    case 'full':
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => {});
      break;
    case 'new':
      if (saveData)
        modal(
          'confirm',
          'Saved run / ' + saveData.stage + ' towers offline',
          'Start over?',
          '<p>A new game will replace your current checkpoint.</p><div class="actions">' +
            btn('start', 'Start new game', 'play', true) +
            btn('close', 'Keep checkpoint', 'back') +
            '</div>',
        );
      else launch();
      break;
    case 'start':
      launch();
      break;
    case 'continue':
      launch(saveData);
      break;
    case 'retry':
      saveData.deaths++;
      launch(saveData);
      break;
    case 'guide':
      manual();
      break;
    case 'options':
      options();
      break;
    case 'home':
      home();
      break;
    case 'pause':
      pause();
      break;
    case 'resume':
      resume();
      break;
    case 'close':
      closePanel();
      break;
    case 'charge':
      useShelter(nearby, false);
      break;
    case 'hide':
      useShelter(nearby, true);
      break;
  }
}
document.addEventListener('input', e => {
  const key = e.target.dataset.volume;
  if (!key) return;
  settings[key] = e.target.valueAsNumber;
  e.target.nextElementSibling.textContent = settings[key] + '%';
  openAudio();
  updateAudio();
  write(config, settings);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (b) action(b.dataset.action);
  else if (e.target === $('overlay')) closePanel();
});
$('menu').addEventListener('pointerover', (e) => {
  const b = e.target.closest('button');
  if (b) select([...$('menu').children].indexOf(b));
});
$('menu').addEventListener('focusin', (e) => select([...$('menu').children].indexOf(e.target)));
document.addEventListener('fullscreenchange', toolbar);
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const k = e.code;
  if (shot) {
    e.preventDefault();
    if (!e.repeat && ['Escape', 'Enter', 'Space'].includes(k)) skipShot();
    return;
  }
  if (state === 'atlas' && k === 'KeyM' && !e.repeat) return resume();
  if (k === 'Escape') {
    e.preventDefault();
    if (!e.repeat) state === 'play' ? pause() : closePanel();
    return;
  }
  if (state === 'home') {
    if (['ArrowDown', 'ArrowUp', 'KeyW', 'KeyS'].includes(k)) {
      select(selected + (['ArrowDown', 'KeyS'].includes(k) ? 1 : -1));
      sound('ui');
      document.activeElement?.blur();
      e.preventDefault();
    }
    if (k === 'Enter' && !e.repeat && !$('tools').contains(e.target)) {
      e.preventDefault();
      $('menu').children[selected].click();
    }
  } else if (state === 'play') {
    if (k === 'Tab') return;
    if (k === 'Enter' && $('tools').contains(e.target)) return;
    keys.add(k);
    e.preventDefault();
    if (!e.repeat) {
      if (k === 'KeyL') {
        if (document.pointerLockElement) document.exitPointerLock();
        else if ($('world').requestPointerLock)
          $('world')
            .requestPointerLock()
            ?.catch(() => toast('Use drag to look around'));
        else toast('Use drag to look around');
      }
      if (k === 'KeyM') streetMap();
      if (k === 'KeyK') fieldKit();
      if (k === 'KeyV') camouflage();
      if (k === 'KeyG') launchGlider();
      if (k === 'KeyH') grapple();
      if (k === 'KeyF') vehicleKey();
      if (k === 'Space') jump();
      if (k === 'KeyX') pulse();
      if (k === 'KeyC' && !ride) player.duck = !player.duck;
      if (k === 'KeyE') interact();
      if (k === 'KeyQ') decoy();
      if (k === 'KeyP') pause();
    }
  } else if (state === 'puzzle' && k.startsWith('Arrow')) {
    e.preventDefault();
    sound('ui');
    adjust(
      puzzle.i + (k === 'ArrowRight' ? 1 : k === 'ArrowLeft' ? -1 : 0),
      k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0,
    );
  } else if (k === 'Enter' && !e.repeat && e.target.tagName !== 'BUTTON')
    $('panel').querySelector('.primary')?.click();
  else if (k === 'Tab') {
    const list = [...$('panel').querySelectorAll('button,input')],
      n = list.indexOf(document.activeElement);
    if (n < 0 || (n === list.length - 1 && !e.shiftKey) || (n === 0 && e.shiftKey)) {
      e.preventDefault();
      list[e.shiftKey ? list.length - 1 : 0].focus();
    }
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => {
  clearKeys();
  if (state === 'play') pause();
});
const stickEl = $('stick');
function steer(e) {
  const b = stickEl.getBoundingClientRect(),
    x = e.clientX - b.left - b.width / 2,
    y = e.clientY - b.top - b.height / 2;
  const k = Math.min(1, 35 / (Math.hypot(x, y) || 1));
  stickEl.firstChild.style.transform = 'translate(' + x * k + 'px,' + y * k + 'px)';
  stick.x = Math.abs(x) < 6 ? 0 : (x * k) / 35;
  stick.y = Math.abs(y) < 6 ? 0 : (y * k) / 35;
}
stickEl.onpointerdown = (e) => {
  stickEl.setPointerCapture(e.pointerId);
  steer(e);
};
stickEl.onpointermove = (e) => {
  if (stickEl.hasPointerCapture(e.pointerId)) steer(e);
};
stickEl.onlostpointercapture = () => {
  stick.x = stick.y = 0;
  stickEl.firstChild.style.transform = '';
};
for (const b of $('touchKeys').children) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    const k = b.dataset.key;
    if (k === 'KeyE') interact();
    else if (k === 'KeyF') vehicleKey();
    else if (k === 'KeyQ') decoy();
    else keys.add(k);
  };
  b.onlostpointercapture = () => keys.delete(b.dataset.key);
}
function animate(now) {
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  time += dt;
  if (!$('home').hidden) {
    if (!settings.reduced || $('weather').width !== innerWidth) weather();
  } else if (shot) {
    shot.elapsed += dt;
    drawCity(dt);
    if (shot.elapsed >= shot.duration) skipShot();
  } else if (state === 'play') {
    for (let step = dt; step > 0 && state === 'play'; step -= 1 / 60) tick(Math.min(step, 1 / 60));
    if ((notice -= dt) <= 0 && $('toast').textContent) $('toast').textContent = '';
    drawCity(dt);
    hud();
  }
  updateAudio();
  requestAnimationFrame(animate);
}
$('wave').innerHTML = [12, 26, 42, 22, 68, 97, 55, 28, 64, 41, 16, 29, 12]
  .map((n, i) => '<i style="height:' + n + '%;animation-delay:-' + 0.34 * i + 's"></i>')
  .join('');
wordmark();
home();
requestAnimationFrame(animate);
