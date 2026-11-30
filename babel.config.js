module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Reanimated 4 / React Native Worklets: without this plugin every
    // `worklet` (gestures, shared values, RNGH) silently falls back to the JS
    // thread, making all animations/transitions slow and janky.
    plugins: ['react-native-worklets/plugin'],
  };
};