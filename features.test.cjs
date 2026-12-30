const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1152, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto(pathToFileURL(process.cwd() + '/BLACKOUT.html').href);
    await page.evaluate(() => {
      settings.movies = false;
      settings.audio = false;
      settings.graphics = 'Low';
      launch();
    });
    await page.waitForFunction(() => worldTime > 0.15);
    await page.evaluate(() => {
      const check = (ok, msg) => {
        if (!ok) throw Error(msg);
      };
      const b = blocks.find((b) => b.x > 0 && b.x < 1 && b.y > 0 && b.y < 1);
      const r = { x: b.x - b.w - 0.14, y: b.y };
      check(!scannerClear(r, { x: b.x + b.w + 0.13, y: b.y }, 2 * b.w + 0.27), 'scan through wall');
      check(scannerClear(r, { x: r.x + 0.1, y: r.y }, 0.1), 'street scan');
      streetMap();
      check(state === 'atlas' && $('atlas').width === 900, 'map');
      closePanel();
      const angled = blocks.filter((b) => Math.abs(b.yaw) > 0.2);
      check(angled.length >= 4, 'street rotation');
      for (const b of angled) {
        const src = { x: b.x - (b.w + 0.04) * b.cos, y: b.y - (b.w + 0.04) * b.sin };
        check(!insideLot(b, src.x, src.y, 0) && blocked(b), 'angled lot');
        check(Math.abs(sightRange(src, b.cos, b.sin, 1, [b]) - 0.04) < 0.001, 'angled scan');
      }
      for (const road of avenues)
        for (const point of road) check(!blocked(point, 0.1), 'avenue blocked');
      for (const o of [...safe, ...items, ...towers, ...cars])
        check(!blocked(o, 0.035), 'objective blocked');
      for (const d of venues) {
        Object.assign(player, { x: d.x, y: d.y });
        interact();
        check(player.inside === d, 'door ' + d.name);
        const x = player.x;
        travel(0.05, 0, -1);
        check(player.x > x && roomWall(d.x, d.y, 0.01), 'interior movement');
        drawCity(0.01);
        interact();
        check(!player.inside && !blocked(player, 0.014), 'exit');
      }
      createGame();
      for (const o of salvage.slice(0, 2)) {
        player.x = o.x;
        player.y = o.y;
        collectScrap();
      }
      check(game.scrap === 2, 'salvage');
      fieldKit();
      craft('hook');
      resume();
      check(game.hook && game.scrap === 0, 'hook crafting');
      player.x = 1.5;
      player.y = 9;
      heading = PI / 2;
      grapple();
      check(player.line, 'hook target');
      drawCity(0.01);
      for (let i = 0; i < 540; i++) travel(1 / 60, 0, 0);
      check(player.roof && player.alt > 9, 'roof climb');
      drawCity(0.01);
      grapple();
      for (let i = 0; i < 540; i++) travel(1 / 60, 0, 0);
      check(!player.roof && !player.alt && !blocked(player, 0.014), 'rappel');
      game.scrap = 3;
      fieldKit();
      craft('glider');
      resume();
      heading = PI / 2;
      grapple();
      for (let i = 0; i < 540; i++) travel(1 / 60, 0, 0);
      launchGlider();
      const bearing = heading;
      for (let i = 0; i < 35; i++) travel(1 / 60, 0.62, 0);
      check(player.gliding && heading !== bearing, 'glide controls');
      drawCity(0.01);
      for (let i = 0; i < 2200 && player.gliding; i++) travel(1 / 60, 0, 0);
      check(!player.gliding && !player.alt && !blocked(player, 0.014), 'glide landing');
      createGame();
      player.x = 1.38;
      player.y = 9;
      const bot = robots[0];
      bot.angle = PI;
      bot.y = 9;
      patrol(bot, 0.05);
      check(bot.lock > 0, 'scan before camouflage');
      camouflage();
      bot.angle = PI;
      patrol(bot, 0.05);
      check(bot.lock === 0 && cloakSeconds() === 300, 'scanner shield');
      drawCity(0.01);
      tick(0.1);
      camouflage();
      check(player.cloak < 15, 'cooldown');
      player.cloak = 0;
      game.cloakUntil = Date.now() - 1;
      camouflage();
      check(player.cloak === 15, 'recharge');
      createGame();
      chooseSiege();
      check(attack?.block, 'siege target');
      const target = attack.block;
      attack.bot.stun = 1;
      siege(0.05);
      check(!attack && !target.fallen && game.rescued > 0, 'EMP interrupt');
      check(game.evacuated.includes(target.seed), 'evacuation recorded');
      createGame();
      startSalvo(robots[1], target);
      siege(1.7);
      drawCity(0.01);
      siege(1.72);
      drawCity(0.01);
      check(target.fallen && game.casualties >= 5 && !blocked(target), 'strike');
      siege(4);
      drawCity(0.01);
      check(!attack, 'debris expiry');
      const saved = JSON.parse(JSON.stringify(game));
      createGame(saved);
      check(target.fallen, 'saved ruin');
      createGame();
      drawCity(0.01);
      check(!target.fallen && blocked(target), 'replay resets buildings');
      player.immune = 0;
      startSalvo(robots[0], null);
      siege(2.8);
      check(player.hp === 2, 'missile armor damage');
      createGame();
      game.scrap = 5;
      save();
      drawCity(0.01);
    });
    const press = (k) => page.keyboard.press(k);
    await press('k');
    await page.click('[data-action=make-hook]');
    await page.click('[data-action=make-glider]');
    await press('Escape');
    await press('v');
    await page.evaluate(() => {
      save();
      launch(saveData);
      if (!game.glider || !game.hook || game.scrap !== 0 || !cloakSeconds())
        throw Error('gear checkpoint');
    });
    await press('m');
    await page.waitForFunction(() => state === 'atlas');
    await press('Escape');
    await press('h');
    await page.waitForFunction(() => !!player.line);
    await page.evaluate(() => {
      for (let i = 0; i < 550; i++) travel(1 / 60, 0, 0);
    });
    await press('g');
    await page.waitForFunction(() => !!player.gliding);
    await page.waitForTimeout(240);
    if (errors.length) throw Error(errors.join(' ').slice(0, 1000));
    console.log('Feature checks passed');
  } finally {
    await browser.close();
  }
})();
