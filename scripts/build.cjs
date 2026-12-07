const { buildSync } = require('esbuild');
const fs = require('node:fs');
const vm = require('node:vm');
buildSync({
  entryPoints: ['crypto/entry.js'],
  bundle: true,
  platform: 'neutral',
  target: 'es2019',
  format: 'iife',
  globalName: 'DmgCrypto',
  outfile: 'apps-script/Crypto.gs',
  legalComments: 'inline',
  banner: {
    js:
      '// Generated from @noble/hashes; npm run build. No secrets.\n/*\n' +
      fs.readFileSync('node_modules/@noble/hashes/LICENSE', 'utf8') +
      '\n*/',
  },
});
for (const name of fs.readdirSync('apps-script').filter((n) => n.endsWith('.gs'))) {
  new vm.Script(fs.readFileSync('apps-script/' + name, 'utf8'), { filename: name });
}
if (fs.existsSync('apps-script/Index.html')) {
  const html = fs.readFileSync('apps-script/Index.html', 'utf8');
  for (const script of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))
    new vm.Script(script[1], { filename: 'Index.html' });
}
console.log('Crypto bundle built; server and client syntax checked.');
