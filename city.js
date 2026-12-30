'use strict';
// Grid units are city blocks. Actors move in the street plane before projection.
const districts = ['Southbank', 'Glassworks', 'The Foundry', 'Gridworks', 'The Core'];
const towers = [
  {
    name: 'Communication',
    x: 3,
    y: 7,
    gain: 'Patrols can no longer share your position.',
    cost: 'Live navigation is offline. Follow the orange bearing to supplies and towers.',
  },
  {
    name: 'Optics',
    x: 1,
    y: 2,
    gain: 'The machines are blind. They can still hear your steps and trace a sprint.',
    cost: 'The streetlights have failed. Your suit lamp is all you have.',
  },
  {
    name: 'Cognition',
    x: 8,
    y: 1,
    gain: 'Machines can no longer predict your route. Their patrols now wander at random.',
    cost: 'Hunters have lost their restraints. They pursue you from farther away.',
  },
  {
    name: 'Power',
    x: 9,
    y: 8,
    gain: 'Machine drives are running at half power.',
    cost: 'Only two shelters have reserve power. Each charge can hide you or restore your suit.',
  },
  {
    name: 'Central Intelligence',
    x: 5,
    y: 5,
    gain: 'The machines have lost signal tracking.',
    cost: 'All shelters are dead. Reach the southwest gate before the city seals in 75 seconds.',
  },
];
const gate = { x: 0, y: 10, name: 'Southwest gate' };
const start = { x: 1, y: 9 };
const centers = [start, { x: 1, y: 1 }, { x: 9, y: 1 }, { x: 9, y: 9 }, towers[4]];
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function nearest(a, arr) {
  return arr.reduce((p, q) => (!p || distance(a, q) < distance(a, p) ? q : p), null);
}
function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const rand = seeded(83);
const blocks = [],
  items = [],
  safe = [],
  poles = [];
for (let i = -2; i < 12; i++)
  for (let j = -2; j < 12; j++) {
    const outer = i < 0 || j < 0 || i >= 10 || j >= 10;
    const b = {
      x: i + 0.5,
      y: j + 0.5,
      w: 0.21 + rand() * 0.115,
      l: 0.215 + rand() * 0.11,
      h: outer ? 150 + rand() * 280 : 48 + rand() * 175,
      seed: blocks.length + 41,
    };
    if (!outer && rand() < 0.19) b.h = 15 + rand() * 21;
    blocks.push(b);
    poles.push({ x: i + 0.15, y: j + 0.18, seed: b.seed });
  }
function place(arr, pts, extra) {
  for (const [x, y] of pts) arr.push({ x, y, ...extra, id: arr.length });
}
place(
  safe,
  [
    [1, 9.37],
    [2, 6],
    [1, 3],
    [6, 1],
    [9, 6],
    [5, 6],
    [4, 0],
    [7, 9],
    [0, 5],
    [10, 3],
  ],
  {},
);
// Each index gives the shutdown at which this shelter loses power.
const dropout = [2, 3, 4, 4, 5, 5, 2, 4, 3, 1];
const itemNames = { chip: 'Access chip', cell: 'Battery', decoy: 'Decoy' };
place(
  items,
  [
    [1.62, 9],
    [3, 6.4],
    [2, 4.3],
    [1, 1.3],
    [3.5, 2],
    [6.4, 1],
    [8.5, 2],
    [9, 4.6],
    [9, 7.35],
    [8, 9.45],
    [7.5, 6],
    [5.65, 5],
    [0.6, 6],
    [4, 8.4],
    [5, 3.55],
    [7, 3.4],
  ],
  { kind: 'chip' },
);
place(
  items,
  [
    [2, 8.33],
    [2.45, 7],
    [1, 4.5],
    [0.4, 2],
    [2.6, 3],
    [4.6, 1],
    [7, 1.55],
    [8, 3.56],
    [9.38, 5],
    [8.5, 7],
    [6.55, 8],
    [5, 5.45],
    [4.36, 4],
    [5.4, 9],
    [3.6, 6],
    [0.5, 8],
  ],
  { kind: 'cell' },
);
place(
  items,
  [
    [1, 8.25],
    [3, 7.5],
    [2.6, 5],
    [1.45, 2],
    [4, 1.45],
    [7.65, 1],
    [9.45, 3],
    [8, 4.5],
    [9, 8.45],
    [7, 6.5],
    [5, 4.4],
    [3, 3.5],
    [6, 3.5],
  ],
  { kind: 'decoy' },
);
const blocked = (a, r = 0.045) => {
  if (a.x < -0.16 || a.x > 10.16 || a.y < -0.16 || a.y > 10.16) return true;
  return parcelsAt(a.x, a.y).some((b) => !b.fallen && insideLot(b, a.x, a.y, r));
};
function clearWay(a, b, r = 0.025) {
  const n = Math.ceil(distance(a, b) * 16);
  for (let i = 1; i < n; i++)
    if (blocked({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n }, r)) return false;
  return true;
}
function move(a, dx, dy, r = 0.045) {
  const ox = a.x,
    oy = a.y;
  if (!blocked({ x: a.x + dx, y: a.y }, r)) a.x += dx;
  if (!blocked({ x: a.x, y: a.y + dy }, r)) a.y += dy;
  a.walk = (a.walk || 0) + Math.hypot(ox - a.x, oy - a.y) * 22;
}
function follow(a, t, speed) {
  if (!clearWay(a, t, 0.06)) {
    // Corners of each block form a connected street graph.
    const corners = [];
    for (let i = Math.floor(a.x) - 1; i <= Math.ceil(a.x) + 1; i++)
      for (let j = Math.floor(a.y) - 1; j <= Math.ceil(a.y) + 1; j++) {
        const p = { x: i, y: j };
        if (i < 0 || i > 10 || j < 0 || j > 10 || distance(a, p) < 0.04 || !clearWay(a, p, 0.058))
          continue;
        p.score =
          distance(a, p) + Math.abs(t.x - i) + Math.abs(t.y - j) - (clearWay(p, t, 0.06) ? 1 : 0);
        corners.push(p);
      }
    t = corners.sort((p, q) => p.score - q.score)[0] || t;
  }
  const d = distance(a, t) || 1,
    k = Math.min(speed / d, 1);
  move(a, (t.x - a.x) * k, (t.y - a.y) * k, 0.05);
}
const roboStarts = [
  [3, 8],
  [1, 6],
  [2, 2],
  [0, 3],
  [4, 1],
  [7, 2],
  [9, 1],
  [8, 5],
  [9, 9],
  [8, 7],
  [4, 5],
  [6, 4],
  [6, 7],
  [3, 3],
  [4, 9],
  [10, 5],
];
const gatePatrols = [
  [2, 10],
  [0, 8],
  [2, 7],
  [3, 9],
  [1, 9],
  [1, 6],
];
function deployGatePatrols() {
  for (const [x, y] of gatePatrols) {
    robots.push({
      x,
      y,
      home: { x, y },
      id: robots.length,
      angle: 0,
      patrol: 0,
      alert: 0,
      lock: 0,
      walk: 0,
    });
  }
}
const hunters = [
  [3, 5],
  [0, 1],
  [6, 2],
  [9, 3],
  [7, 8],
  [4, 6],
  [6, 5],
  [2, 8],
];
let game, player, robots, thieves, trails, lures, nearby, objective, statusText;
const keys = new Set(),
  stick = { x: 0, y: 0 };
function createGame(data) {
  game = data || {
    stage: 0,
    bag: { chip: 0, cell: 0, decoy: 1 },
    taken: [],
    checkpoint: { ...start },
    time: 0,
    charges: [2, 2],
    stashes: [],
    deaths: 0,
    escape: 75,
  };
  game.scrap ??= 0;
  game.salvaged ??= [];
  player = {
    ...game.checkpoint,
    hp: 3,
    energy: 100,
    walk: 0,
    immune: 4,
    hidden: false,
    face: 1,
    step: 0,
  };
  resetDriver();
  resetSiege();
  robots = roboStarts.map(([x, y], i) => ({
    x,
    y,
    home: { x, y },
    id: i,
    angle: i * 2.1 + 1.2,
    patrol: 0,
    alert: 0,
    lock: 0,
    walk: 0,
  }));
  // A machine crosses the opening street on its way back to its route.
  robots[0].x = 2;
  robots[0].y = 8.91;
  robots[0].angle = Math.PI - 0.35;
  robots[0].sweep = 6;
  if (game.stage === 5) deployGatePatrols();
  thieves = hunters.map(([x, y], i) => ({ x, y, home: { x, y }, id: i, loot: null, cool: 0, walk: 0 }));
  trails = [];
  lures = [];
  nearby = null;
  statusText = '';
  game.heat = 0;
  if (game.stage === 5) game.escape = 75;
  updateNavigation();
}
const online = (s) => dropout[s.id] > game.stage;
const reserve = (s) => (game.stage < 4 ? Infinity : game.charges[s.id - 4] || 0);
function updateNavigation() {
  const g = game;
  if (g.stage === 5) objective = gate;
  else if (g.bag.chip && g.bag.cell) objective = towers[g.stage];
  else
    objective =
      nearest(player, [
        ...items.filter((it) => !g.taken.includes(it.id) && it.kind !== 'decoy' && !g.bag[it.kind]),
        ...g.stashes.filter((it) => !g.bag[it.kind] && it.kind !== 'decoy'),
      ]) || towers[g.stage];
  const options = [...g.stashes, ...safe, towers[g.stage] || gate].filter(
    (p) => distance(p, player) < 0.155 && clearWay(p, player),
  );
  nearby = nearest(player, options);
}
function take(it) {
  game.bag[it.kind]++;
  sound('pick');
  toast('+1  ' + itemNames[it.kind]);
  updateNavigation();
}
function decoy() {
  if (player.hidden) return;
  if (!game.bag.decoy) {
    toast('No decoys left');
    return;
  }
  game.bag.decoy--;
  lures.push({ x: player.x, y: player.y, life: 6 });
  sound('lure');
  toast('Decoy active  /  Move away');
}
function interact() {
  if (player.line || player.roof || player.gliding) return;
  if (useDoor()) return;
  if (ride) {
    toast('Press F to get out first');
    return;
  }
  if (player.hidden) {
    leaveShelter();
    return;
  }
  updateNavigation();
  if (!nearby) {
    toast('Move closer to a shelter, stash or tower');
    return;
  }
  if (nearby === gate) {
    finish();
    return;
  }
  if (game.stashes.includes(nearby)) {
    take(nearby);
    game.stashes.splice(game.stashes.indexOf(nearby), 1);
    updateNavigation();
    return;
  }
  if (safe.includes(nearby)) {
    if (!online(nearby) || !reserve(nearby)) {
      toast('Shelter offline');
      return;
    }
    showShelter(nearby);
    return;
  }
  if (!game.bag.chip || !game.bag.cell) {
    toast('Requires one chip and one battery');
    return;
  }
  showPuzzle();
}
function useShelter(s, hide) {
  if (game.stage === 4) game.charges[s.id - 4]--;
  game.checkpoint = { x: s.x, y: s.y };
  player.hidden = hide;
  player.immune = 3;
  if (!hide) {
    player.hp = 3;
    player.energy = 100;
  }
  trails = [];
  save();
  resume();
  sound('pick');
  toast(hide ? 'Hidden  /  Checkpoint saved' : 'Suit restored  /  Checkpoint saved');
}
function leaveShelter() {
  player.hidden = false;
  player.immune = 3;
  toast('Leaving shelter');
}
function shutdown() {
  const g = game,
    t = towers[g.stage++];
  g.bag.chip--;
  g.bag.cell--;
  g.checkpoint = { x: t.x, y: t.y };
  g.heat = 8;
  player.hp = 3;
  player.energy = 100;
  player.immune = 3.2;
  for (const r of robots) {
    if (distance(t, r) < 3.4) {
      r.target = { ...g.checkpoint };
      r.alert = 6;
      r.lock = 0;
    }
  }
  if (g.stage === 5) deployGatePatrols();
  for (const h of thieves) dropLoot(h);
  updateNavigation();
  save();
  sound('down');
  showShutdown(t);
}
function dropLoot(h) {
  if (h.loot) {
    game.stashes.push({ x: h.home.x, y: h.home.y, kind: h.loot });
    h.loot = null;
    h.cool = 8;
  }
}
function runHunter(h, dt) {
  if (player.inside || player.alt > 2) return;
  if (h.id === 7 && game.stage < 3) return;
  if (ride) {
    follow(h, h.home, 0.1 * dt);
    return;
  }
  const d = distance(player, h),
    agg = game.stage >= 3;
  h.cool -= dt;
  if (h.loot) {
    if (d < 0.092 && h.cool <= 0 && !player.hidden) {
      take({ kind: h.loot });
      h.loot = null;
      h.cool = 19;
      return;
    }
    follow(h, h.home, 0.145 * dt);
    if (distance(h, h.home) < 0.07) {
      dropLoot(h);
      toast('Gear stashed  /  Find the violet stash');
    }
  } else if (
    !player.hidden &&
    h.cool < 0 &&
    d < (agg ? 1.45 : 0.85) &&
    player.immune < 1 &&
    Object.values(game.bag).some(Boolean)
  ) {
    follow(h, player, (agg ? 0.152 : 0.099) * dt);
    if (d < 0.072) {
      h.loot = ['chip', 'cell', 'decoy'].find((k) => game.bag[k]);
      game.bag[h.loot]--;
      h.cool = 0.85;
      sound('hit');
      toast(itemNames[h.loot] + ' stolen  /  Sprint after the hunter');
    }
  } else follow(h, h.home, 0.073 * dt);
}
// Intersect a normalized scanner ray with the solid footprint of each facade.
function sightRange(o, dx, dy, limit, walls = blocks) {
  const ix = 1 / (dx || 1e-10),
    iy = 1 / (dy || 1e-10);
  for (const b of walls) {
    if (b.fallen && !b.breaking) continue;
    const u = b.x - o.x,
      v = b.y - o.y;
    if (Math.abs(u) > limit + 0.5 || Math.abs(v) > limit + 0.5) continue;
    const ax = b.yaw ? 1 / (dx * b.cos + dy * b.sin || 1e-10) : ix;
    const ay = b.yaw ? 1 / (dy * b.cos - dx * b.sin || 1e-10) : iy;
    const x = (b.yaw ? u * b.cos + v * b.sin : u) * ax,
      y = (b.yaw ? v * b.cos - u * b.sin : v) * ay,
      rx = b.w * Math.abs(ax),
      ry = b.l * Math.abs(ay);
    const near = Math.max(0, x - rx, y - ry);
    if (near <= Math.min(x + rx, y + ry)) limit = Math.min(limit, near);
  }
  return limit;
}
function scannerClear(r, p, d) {
  return d < 0.0001 || sightRange(r, (p.x - r.x) / d, (p.y - r.y) / d, d) >= d;
}
function patrol(r, dt) {
  if (r.stun > 0) {
    r.stun -= dt;
    return;
  }
  if (attack?.bot === r && attack.age < 1.26) {
    const aim = attack.target;
    r.angle += clamp(wrapAngle(Math.atan2(aim.y - r.y, aim.x - r.x) - r.angle), -dt * 4, dt * 4);
    return;
  }
  const g = game,
    stage = g.stage,
    p = player,
    d = distance(p, r);
  const blind =
      (p.cloak > 0 && !ride) ||
      p.alt > 8 ||
      p.inside ||
      stage >= 2 ||
      (stage === 0 && distance(player, start) < 0.19 && game.taken.length === 0 && !ride),
    canSee =
      !p.hidden &&
      !blind &&
      d < 1.38 &&
      Math.cos(Math.atan2(p.y - r.y, p.x - r.x) - r.angle) > 0.88 &&
      scannerClear(r, p, d);
  const heard =
    p.alt < 3 &&
    !p.inside &&
    !p.hidden &&
    d < (ride ? 1.72 : p.running ? 0.82 : p.moving && !p.duck ? 0.23 : 0.106);
  const trail = stage < 5 && trails.findLast((a) => distance(r, a) < (stage >= 3 ? 1.55 : 1.18));
  const lure = nearest(
    r,
    lures.filter((a) => distance(r, a) < 2.35),
  );
  r.lock = clamp(r.lock + dt * (canSee ? 1.15 : heard ? 2.4 : -1.6), 0, 1);
  r.alert -= dt;
  if (lure) {
    r.target = lure;
    r.alert = 0.45;
    r.lock = 0;
  } else if (!p.hidden && (r.lock >= 1 || heard || trail)) {
    if (r.alert <= 0 && stage === 0) {
      for (const ally of robots)
        if (ally !== r && distance(r, ally) < 2.4) {
          ally.target = { x: p.x, y: p.y };
          ally.alert = 3;
        }
    }
    const goal = heard || r.lock >= 1 ? p : trail;
    const ahead = stage < 3 && goal === p ? 0.84 : 0;
    r.target = { x: goal.x + p.dx * ahead, y: goal.y + p.dy * ahead };
    if (blocked(r.target, 0.06)) r.target = { x: goal.x, y: goal.y };
    r.alert = stage >= 3 ? 2.3 : 4;
  }
  if (r.alert <= 0) {
    if (!r.way || distance(r, r.way) < 0.055) {
      const n = stage >= 3 ? Math.floor(Math.random() * 4) : (r.patrol++ + r.id) % 4;
      const a = (n * Math.PI) / 2;
      r.way = {
        x: clamp(r.home.x + Math.round(Math.cos(a)), 0, 10),
        y: clamp(r.home.y + Math.round(Math.sin(a)), 0, 10),
      };
      if (stage >= 3 && Math.random() < 0.35)
        r.way = {
          x: clamp(r.home.x + Math.round(Math.cos(a)) * 2, 0, 10),
          y: clamp(r.home.y + Math.round(Math.sin(a)) * 2, 0, 10),
        };
    }
    r.target = r.way;
  }
  if (r.sweep > 0 && r.alert <= 0) {
    r.sweep -= dt;
    r.angle = Math.PI + Math.cos(g.time * 1.15) * 0.83;
    if (canSee && !statusText) statusText = 'Scanning  ' + Math.round(r.lock * 100) + '%';
    return;
  }
  const ox = r.x,
    oy = r.y;
  const speed = (r.alert > 0 ? 0.92 : 0.33) * (stage >= 4 ? 0.53 : 1) * (settings.assist ? 0.7 : 1);
  if (distance(r, r.target) > 0.025) follow(r, r.target, speed * dt * 0.145);
  if (Math.hypot(r.x - ox, r.y - oy) > 0.0001) {
    const delta = Math.atan2(r.y - oy, r.x - ox) - r.angle;
    r.angle += clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -dt * 3, dt * 3);
  } else r.angle += dt;
  if (r.alert > 0 && !lure && d < 1.7) statusText = 'Machine pursuit';
  else if (canSee && !lure && !statusText) statusText = 'Scanning  ' + Math.round(r.lock * 100) + '%';
  if (p.alt < 6 && !p.inside && !p.hidden && p.immune <= 0 && d < (ride ? 0.174 : 0.122)) {
    if (ride && ride.wear < 3) {
      ride.wear++;
      ride.impact = 0.65;
      p.immune = 2;
      sound('hit');
      toast('Hull damaged');
      return;
    }
    p.hp--;
    p.immune = 4.1;
    sound('hit');
    toast('Impact  /  ' + p.hp + ' armor remaining');
    if (p.hp === 0) lost(false);
  }
}
function tick(dt) {
  const g = game,
    p = player;
  g.time += dt;
  g.heat -= dt;
  p.immune -= dt;
  if (p.cloak > 0) p.cloak = Math.max(0, p.cloak - dt);
  if (g.stage === 5 && (g.escape -= dt) <= 0) {
    lost(true);
    return;
  }
  const held = (a, b) => Number(keys.has(a) || keys.has(b));
  const x = Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + stick.x;
  const y = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp') + stick.y;
  travel(dt, x, y);
  collectScrap();
  if (p.moving && !p.inside && p.alt < 2) {
    if (p.running && (p.step -= dt) <= 0) {
      trails.push({ x: p.x, y: p.y, life: 3.3 });
      p.step = 0.075;
    }
    for (const it of items)
      if (!g.taken.includes(it.id) && distance(it, p) < (ride ? 0.106 : 0.071)) {
        g.taken.push(it.id);
        take(it);
      }
  }
  for (const arr of [lures, trails])
    for (let i = arr.length - 1; i >= 0; i--) if ((arr[i].life -= dt) <= 0) arr.splice(i, 1);
  statusText = '';
  for (const h of thieves) runHunter(h, dt);
  let rumble = 0;
  for (const r of robots) {
    const step = Math.floor((r.walk * 0.45) / Math.PI);
    patrol(r, dt);
    if (p.hp === 0) return;
    if (Math.floor((r.walk * 0.45) / Math.PI) !== step && distance(p, r) < 1.7) rumble++;
  }
  siege(dt);
  if (rumble) sound('step');
  updateNavigation();
}
