// Marks dist/cjs as CommonJS so Node doesn't interpret its .js files as ESM
// (the package root is "type": "module" for the dist/esm build).
import { writeFileSync } from 'node:fs';

writeFileSync('dist/cjs/package.json', JSON.stringify({ type: 'commonjs' }, null, 2) + '\n');
