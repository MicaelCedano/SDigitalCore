const { getDefaultConfig } = require('expo/metro-config');
const { mergeConfig } = require('@react-native/metro-config');
const path = require('node:path');

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  maxWorkers: 4,
  watchFolders: [
    path.resolve(__dirname, '../../lib/mobile'),
    path.resolve(__dirname, '../../lib/movil'),
  ],
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
