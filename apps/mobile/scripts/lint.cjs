const path = require('node:path');
const { spawnSync } = require('node:child_process');
const eslint = path.join(
  path.dirname(require.resolve('eslint/package.json')),
  'bin/eslint.js',
);
const result = spawnSync(
  process.execPath,
  [
    eslint,
    'App.tsx',
    'src',
    '__tests__',
    '--ext',
    '.ts,.tsx',
    ...process.argv.slice(2),
  ],
  {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, ESLINT_USE_FLAT_CONFIG: 'false' },
    stdio: 'inherit',
  },
);
process.exit(result.status ?? 1);
