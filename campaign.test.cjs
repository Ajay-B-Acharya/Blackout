const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e));
    await page.goto(
      require('node:url').pathToFileURL(require('node:path').resolve(process.argv[2] || 'index.html'))
        .href,
    );
    const click = (action) => page.click('[data-action="' + action + '"]', { timeout: 18000 });
    const press = (k) => page.keyboard.press(k);
    const state = () => page.evaluate(() => state);
    const testState = async (s) => assert.equal(await state(), s);
    await click('guide');
    await click('tab1');
    await click('tab2');
    await press('Escape');
    await click('options');
    await click('prefreduced');
    await click('prefaudio');
    await click('close');
    await click('new');
    await testState('play');
    await page.waitForFunction(() => renderer && worldTime > 0.16);
    await press('x');
    assert.ok(await page.evaluate(() => robots[0].stun > 0 && player.energy < 75));
    await press('f');
    assert.equal(await page.evaluate(() => ride?.id), 0);
    await page.keyboard.down('w');
    await page.waitForTimeout(550);
    await page.keyboard.up('w');
    await page.keyboard.down('Space');
    await page.waitForFunction(() => ride.speed === 0);
    await page.keyboard.up('Space');
    assert.ok(await page.evaluate(() => ride.x > 1.105));
    await press('f');
    assert.ok(await page.evaluate(() => !ride));
    await page.mouse.move(430, 300);
    await page.mouse.down();
    await page.mouse.move(510, 310);
    await page.mouse.up();
    assert.ok(await page.evaluate(() => heading > 0.1));
    await page.keyboard.down('w');
    await page.waitForTimeout(380);
    await page.keyboard.up('w');
    assert.ok((await page.evaluate(() => player.x)) > 1.04);
    await press('q');
    assert.equal(await page.evaluate(() => game.bag.decoy), 0);
    await press('Escape');
    await testState('pause');
    await click('home');
    await page.reload();
    await click('continue');
    await page.evaluate(() => {
      Object.assign(player, safe[0]);
      interact();
    });
    await testState('shelter');
    await click('hide');
    await press('e');
    assert.ok(await page.evaluate(() => !player.hidden));
    await page.evaluate(() => {
      player.hp = 1;
      player.immune = 0;
      Object.assign(robots[0], { x: player.x, y: player.y });
      tick(0.01);
    });
    await testState('lost');
    await click('retry');
    assert.equal(await page.evaluate(() => game.deaths), 1);
    console.log('UI, movement, hiding, death and retry passed');
    const results = await page.evaluate(() => {
      let out = [];
      const check = (x, msg) => {
        if (!x) throw Error(msg);
      };
      launch();
      vehicleKey();
      check(ride.id === 0, 'ride not available');
      Object.assign(ride, { x: 1.5, y: 9.09, angle: Math.PI / 2, slip: Math.PI / 2, speed: 0.49 });
      keys.add('KeyW');
      for (let i = 0; i < 42; i++) drive(1 / 60, 0, -1);
      check(ride.wear === 1 && !blocked(ride, 0.03), 'collision or hull damage');
      ride.speed = 0;
      vehicleKey();
      check(!ride, 'exit after collision');
      keys.clear();
      jump();
      travel(1 / 60, 0, 0);
      check(player.alt > 0, 'jump');
      out.push('EMP, camera, driving, collision, exit and jump passed');
      launch();
      const h = thieves[0];
      Object.assign(player, { x: 3, y: 5.06, immune: 0 });
      runHunter(h, 0.02);
      check(h.loot === 'decoy', 'theft');
      h.cool = 0;
      runHunter(h, 0.02);
      check(game.bag.decoy === 1 && !h.loot, 'reclaim');
      h.cool = 0;
      runHunter(h, 0.02);
      Object.assign(player, { x: 2, y: 6 });
      for (let i = 0; i < 100; i++) runHunter(h, 0.02);
      check(game.stashes.length === 1, 'stashed');
      Object.assign(player, { x: 3, y: 5 });
      interact();
      check(game.bag.decoy === 1 && !game.stashes.length, 'retrieve stash');
      out.push('hunter gear recovered by chasing and via stash');
      game.stage = 4;
      useShelter(safe[4], true);
      leaveShelter();
      useShelter(safe[4], false);
      check(!reserve(safe[4]) && reserve(safe[5]) === 2, 'charge limit');
      out.push('shelter power passed');
      launch();
      game.stage = 5;
      game.checkpoint = { x: 5, y: 5 };
      save();
      game.escape = 0.005;
      tick(0.01);
      check(state === 'lost', 'timeout');
      action('retry');
      check(
        state === 'play' &&
          game.escape === 75 &&
          player.x === 5 &&
          robots.length === roboStarts.length + gatePatrols.length,
        'retry',
      );
      out.push('escape timeout and retry passed');
      launch();
      Math.random = seeded(52);
      // Exercise the campaign without teleporting between blocks. Advance the simulation
      // at 60 Hz and provide the same key combinations as a keyboard player.
      const walk = (tx, ty, run = true) => {
        const start = game.time;
        while (Math.hypot(tx - player.x, ty - player.y) > 0.022) {
          check(state === 'play', 'unexpected state ' + state + ' at ' + player.x + ' / ' + player.y);
          check(game.time - start < 52, 'stuck ' + JSON.stringify([player.x, player.y, tx, ty]));
          keys.clear();
          if (run) keys.add('ShiftLeft');
          if (Math.abs(tx - player.x) > 0.015) {
            keys.add(tx > player.x ? 'KeyW' : 'KeyS');
          } else {
            keys.add(ty > player.y ? 'KeyD' : 'KeyA');
          }
          tick(1 / 60);
        }
        keys.clear();
      };
      const routes = [
        [
          [2, 9],
          [2, 7],
          [3, 7],
        ],
        [
          [2, 7],
          [2, 4],
          [1, 4],
          [1, 2],
        ],
        [
          [4, 2],
          [4, 1],
          [6, 1],
          [8, 1],
        ],
        [
          [9, 1],
          [9, 5],
          [9.43, 5],
          [9, 5],
          [9, 8],
        ],
        [
          [9, 6],
          [7, 6],
          [5, 6],
          [5, 5],
        ],
        [
          [3, 5],
          [3, 10],
          [0, 10],
        ],
      ];
      for (let i = 0; i < 6; i++) {
        if (i === 5) decoy();
        for (const [x, y] of routes[i]) {
          walk(x, y);
          if ((x === 6 && y === 1) || (i === 4 && x === 5 && y === 6)) {
            interact();
            check(state === 'shelter', 'on route shelter');
            action('charge');
            decoy();
          }
          if (i === 3 && y === 5 && x > 9) decoy();
        }
        out.push([i, game.time, player.hp, JSON.stringify(game.bag)]);
        interact();
        if (i === 5) {
          check(state === 'win', 'at gate');
          break;
        }
        check(state === 'puzzle', 'no puzzle at ' + i + JSON.stringify(game.bag) + ' ' + state);
        for (let j = 0; j < puzzle.value.length; j++) {
          let cycles = 0;
          while (puzzle.target[j] !== puzzle.value[j]) {
            check(++cycles <= 9, 'dial cannot turn');
            document.querySelector('[data-action=inc' + j + ']').click();
          }
        }
        check(state === 'shutdown', 'link error');
        check(game.stage === i + 1, 'wrong stage');
        resume();
      }
      return out;
    });
    console.log(results);
    await testState('win');

    await click('home');
    assert.equal(await page.locator('[data-action=continue]').count(), 0);
    assert.equal(errors.length, 0, errors.toString());
    console.log('Complete run passed');
  } finally {
    await browser.close();
  }
})();
