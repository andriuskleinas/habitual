const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// The scoring rules and friends live in the website's `src/lib`. Watch only
// that folder, and always resolve packages from this app: the website has its
// own copy of React next door.
config.watchFolders = [path.resolve(__dirname, '../src/lib')];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')];

module.exports = config;
