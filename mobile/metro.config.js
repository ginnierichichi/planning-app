const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// axios v1.x uses private class fields (#field syntax) which Hermes can't
// execute unless Metro transpiles the package through Babel first.
// This pattern tells Metro to transpile axios alongside the usual Expo packages.
config.transformer.transformIgnorePatterns = [
  'node_modules/(?!(' +
    'react-native' +
    '|@react-native' +
    '|@react-navigation' +
    '|expo' +
    '|@expo' +
    '|@unimodules' +
    '|unimodules' +
    '|axios' +
  ')/)',
];

module.exports = config;
