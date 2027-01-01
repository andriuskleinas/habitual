const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  // The rule can't see enums that expo-notifications re-exports; TypeScript can.
  { rules: { 'import/namespace': 'off' } },
  { ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*'] },
]);
