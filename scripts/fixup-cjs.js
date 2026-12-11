// Marks dist/cjs as CommonJS so Node doesn't interpret its .js files as ESM
// (the package root is "type": "module" for the dist/esm build).
import { appendFileSync, writeFileSync } from 'node:fs';

writeFileSync('dist/cjs/package.json', JSON.stringify({ type: 'commonjs' }, null, 2) + '\n');

// tsc's CJS output only attaches the client as `exports.default`, so
// `const Scaluto = require('scaluto')` gets the exports namespace object
// rather than the class, and `new Scaluto(...)` throws. Reassign
// module.exports to the default export itself (mirroring the ESM build's
// `import Scaluto from 'scaluto'`), then copy every named export onto it so
// both `require('scaluto')` and `require('scaluto').ScalutoError` etc. work.
appendFileSync(
  'dist/cjs/index.js',
  '\nmodule.exports = exports.default;\nObject.assign(module.exports, exports);\n',
);
