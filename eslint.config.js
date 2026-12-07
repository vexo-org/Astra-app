const { FlatCompat } = require('@eslint/eslintrc');
const path = require('path');

const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: {},
});

module.exports = [
  ...compat.extends('@react-native'),
  {
    rules: {
      'prettier/prettier': 'off',
      'react-native/no-inline-styles': 'off',
      'react-hooks/exhaustive-deps': 'off',
      'react-hooks/rules-of-hooks': 'off',
      'react/no-unstable-nested-components': 'off',
      'no-new-func': 'off',
      '@typescript-eslint/no-unused-vars': 'warn',
    },
  },
];