const fs = require('node:fs');
const prettier = require('prettier');
(async () => {
  const files = [];
  for (const dir of ['apps-script', 'tests', 'scripts', 'crypto']) {
    for (const name of fs.readdirSync(dir)) {
      if (/\.(gs|cjs|js|html)$/.test(name) && name !== 'Crypto.gs' && !name.includes('.secret.'))
        files.push(dir + '/' + name);
    }
  }
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(
      file,
      await prettier.format(text, {
        parser: file.endsWith('.html') ? 'html' : 'babel',
        printWidth: 110,
        singleQuote: true,
      }),
    );
  }
  console.log('Formatted ' + files.length + ' source/test files.');
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
