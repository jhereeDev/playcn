// Runs the React Compiler over registry components and lists any it skips. Expo templates turn the compiler on,
// so a skipped component still works but loses its memoisation. Run: node scripts/check-compiler.cjs
const fs = require('fs');
const babel = require('@babel/core');
const path = require('path');
const root = path.join(__dirname, '..', 'registry');
const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(root).flatMap((d) => fs.readdirSync(path.join(root, d)).filter((f) => f.endsWith('.tsx') && !f.includes('.test.')).map((f) => path.join('registry', d, f)));
let skipped = 0;
for (const file of files) {
  const errors = [];
  babel.transformSync(fs.readFileSync(file, 'utf8'), {
    filename: file,
    configFile: false,
    babelrc: false,
    parserOpts: { plugins: ['typescript', 'jsx'] },
    plugins: [[require('babel-plugin-react-compiler'), { target: '19', logger: { logEvent(_f, e) { if (e.kind === 'CompileError') errors.push(e); } } }]],
  });
  for (const e of errors) {
    const d = e.detail.options || e.detail;
    const where = (d.details || []).map((x) => `${x.loc?.start?.line}: ${x.message}`).join('; ');
    console.log(`${file}  ${d.reason}  ${where}`);
  }
  skipped += errors.length;
}
console.log(skipped ? `${skipped} compiler error(s)` : `all ${files.length} file(s) compile`);
