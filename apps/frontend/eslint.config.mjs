import config from '@applypilot/eslint-config';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  ...config,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
    },
  },
];
