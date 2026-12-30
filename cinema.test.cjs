const { chromium } = require('playwright'),
  assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    const page = await browser.newPage({ viewport: { width: 1024, height: 576 }, offline: true });
    require('fs').mkdirSync('.test', { recursive: true });
    const errors = [];
    page.setDefaultTimeout(6000);
    page.on('pageerror', (e) => errors.push(e.stack));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto(
      require('url').pathToFileURL(require('node:path').resolve(process.argv[2] || 'index.html')).href,
    );
    await page.evaluate(() => {
      settings.reduced = false;
      settings.movies = true;
      settings.audio = false;
    });
    await page.click('[data-action=new]');
    await page.waitForFunction(() => !!shot && shot.elapsed > 0.35, null, { timeout: 12000 });
    const snap = (name) => page.screenshot({ path: '.test/' + name + '.jpg', quality: 87 });
    await snap('intro');
    await page.evaluate(() => {
      if (shot) $('skip').click();
    });
    await page.waitForFunction(() => state === 'play');
    await page.evaluate(() => {
      Object.assign(player, towers[0]);
      game.bag.cell = game.bag.chip = 1;
      shutdown();
    });
    const start = await page.evaluate(() => game.time);
    const fps = await page.evaluate(async () => {
      const next = () => new Promise((r) => requestAnimationFrame(r));
      const now = await next();
      for (let i = 0; i < 20; i++) await next();
      return 20000 / (performance.now() - now);
    });
    await snap('relay');
    assert.equal(await page.evaluate(() => game.time), start);
    await page.evaluate(() => {
      if (shot) $('skip').click();
    });
    assert.equal(await page.evaluate(() => state), 'shutdown');
    await page.evaluate(() => {
      resume();
      game.stage = 5;
      Object.assign(player, gate);
      finish();
    });
    await page.waitForFunction(() => shot?.elapsed > 2.64, null, { timeout: 14000 });
    await snap('finale');
    await page.waitForFunction(() => shot?.elapsed > 6.39, null, { timeout: 14000 });
    assert.ok(
      await page.evaluate(() => finale.eye.visible && $('caption').textContent.includes('SUIT')),
    );
    await snap('signal');
    await page.waitForFunction(() => state === 'win', null, { timeout: 14000 });
    assert.ok(
      await page.evaluate(() => !finale.root.visible && $('panel').textContent.includes('Relay 06')),
    );
    await page.click('[data-action=home]');
    await page.click('[data-action=new]');
    await page.keyboard.press('Escape');
    assert.ok(await page.evaluate(() => state === 'play' && game.stage === 0 && !shot));
    assert.deepEqual(errors, []);
    console.log('Intro, shutdown, ending, skips, replay passed. Relay sample', fps.toFixed(1), 'fps');
  } finally {
    await browser.close();
  }
})();
