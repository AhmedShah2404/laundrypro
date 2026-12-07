module.exports = function (api) {
  api.cache(true);
  return {
    // require.resolve: Metro transform workers sometimes fail to resolve bare module names
    presets: [require.resolve('babel-preset-expo')],
    plugins: [require.resolve('react-native-reanimated/plugin')],
  };
};
