const { chromium } = require('playwright');
const fs = require('fs');
const assert = require('node:assert/strict');
const [tag = 'smoke', mode = 'Auto', file = 'index.html', count = '50', mobile = ''] =
  process.argv.slice(2);
(async () => {
  fs.mkdirSync('.test', { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
      deviceScaleFactor: mobile ? 2 : 1,
      hasTouch: !!mobile,
      isMobile: !!mobile,
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' || /GL_INVALID|shader error/i.test(m.text())) {
        if (errors.length < 2) console.log(m.text().slice(0, 1700));
        errors.push(m.text());
      }
    });
    await page.goto(require('node:url').pathToFileURL(require('node:path').resolve(file)).href);
    await page.evaluate((mode) => {
      settings.audio = false;
      settings.graphics = mode;
      settings.movies = false;
    }, mode);
    await page.click('[data-action=new]');
    await page
      .waitForFunction(() => typeof renderer !== 'undefined' && renderer && worldTime > 0.1, null, {
        timeout: 20000,
      })
      .catch(() => {
        throw Error(errors.join('\n') || 'World failed to render');
      });
    await page.evaluate(async () => {
      await portraitPhoto.decode();
      if (!portraitPhoto.naturalWidth || !portraitPhoto.src.startsWith('data:image/jpeg'))
        throw Error('The offline face texture is missing');
      if (fleet.length !== cars.length || !fleet.every((car) => car.tires.length === 4))
        throw Error('Missing car geometry');
    });
    const sample = async (n) =>
      page.evaluate(async (n) => {
        const next = () => new Promise((r) => requestAnimationFrame(r));
        for (let i = 0; i < 10; i++) await next();
        let t = await next(),
          start = t,
          ms = [],
          calls = 0;
        for (let i = 0; i < n; i++) {
          let f = await next();
          ms.push(f - t);
          t = f;
          calls += renderer.info.render.calls;
        }
        const gl = renderer.getContext();
        if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('WebGL error');
        return {
          gpu: gl.getParameter(
            gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER,
          ),
          quality,
          fps: +((1000 * n) / (t - start)).toFixed(1),
          p95ms: Math.round(ms.sort((a, b) => a - b)[Math.floor(0.95 * n)]),
          calls: Math.round(calls / n),
          size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          triangles: renderer.info.render.triangles,
        };
      }, n);
    const result = await sample(+count);
    await page.screenshot({ path: '.test/' + tag + '.jpg', quality: 89 });
    if (mobile) {
      const clear = await page.evaluate(() => {
        const rect = (id) => $(id).getBoundingClientRect();
        return rect('feedback').bottom < Math.min(rect('readout').top, rect('pack').top);
      });
      assert.ok(clear, 'Touch prompts cover the status bars');
      await page.tap('[data-key=KeyF]');
      const stick = await page.locator('#stick').boundingBox();
      await page.mouse.move(stick.x + stick.width / 2, stick.y + 10);
      await page.mouse.down();
    } else {
      await page.keyboard.press('f');
      await page.keyboard.down('w');
    }
    await page.evaluate(() => {
      game.stage = 2;
      game.time = 160;
    });
    const dark = await sample(Math.max(16, Math.floor(+count / 2)));
    assert.ok(
      await page.evaluate(() => state === 'play' && ride && ride.x > 1.104 && $('radar').hidden),
    );
    if (+count >= 90) await page.screenshot({ path: '.test/' + tag + '-drive.jpg', quality: 88 });
    assert.equal(errors.length, 0, errors.join('\n').slice(0, 2000));
    console.log(JSON.stringify({ tag, mode, result, dark }));
  } finally {
    await browser.close();
  }
})();
