// Bundle the browser graphics runtime and all local files for offline use.
require('esbuild').buildSync({
  entryPoints: ['engine.mjs'],
  bundle: true,
  minify: true,
  format: 'iife',
  globalName: 'T',
  outfile: 'assets/engine.js',
});
const fs = require('node:fs');
fs.copyFileSync('node_modules/three/LICENSE', 'assets/three-license.txt');
const read = (file) => fs.readFileSync(file, 'utf8');
const css = read('style.css').replace(/url\(["']?(assets\/[^)"']+)["']?\)/g, (_, file) => {
  const mime = file.endsWith('.webp') ? 'image/webp' : 'font/woff2';
  return 'url(data:' + mime + ';base64,' + fs.readFileSync(file).toString('base64') + ')';
});
const licenses = fs
  .readdirSync('assets')
  .filter((name) => name.endsWith('-license.txt'))
  .map((name) => read('assets/' + name))
  .join('\n');
// file:// pages cannot upload a sibling JPEG to WebGL on all browsers.
const portrait = fs.readFileSync('assets/agent.jpg').toString('base64');
fs.writeFileSync(
  'assets/agent-texture.js',
  "const agentTextureURL='data:image/jpeg;base64," + portrait + "';\n",
);
const html = read('index.html')
  .replace(/^[ \t]*<link rel="preload"[^>]+>/m, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, name) => '<script>' + read(name) + '</script>')

  .replace(
    '</body>',
    () => '<script type="text/plain" id="font-licenses">' + licenses + '</script></body>',
  );
fs.writeFileSync('BLACKOUT.html', html);
