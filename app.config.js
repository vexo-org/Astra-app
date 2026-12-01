const fs = require('fs');
const path = require('path');

const androidTVBanner = './assets/tv-banner.png';
const hasTVBanner = fs.existsSync(path.resolve(__dirname, androidTVBanner));

module.exports = () => {
  const IS_TV = process.env.EXPO_TV === '1' || process.env.APP_VARIANT === 'tv';

  const plugins = [
    'expo-router',
    'expo-sharing',
    'expo-image',
    'react-native-google-cast',
    'react-native-edge-to-edge',
    // TV support: adds leanback launcher, TV banner, and touchscreen
    // hardware features to the Android manifest (mirrors Vega).
    ...(IS_TV && hasTVBanner
      ? [
          [
            '@react-native-tvos/config-tv',
            {
              isTV: true,
              androidTVBanner,
            },
          ],
        ]
      : []),
  ];

  return {
    expo: {
      name: 'ASTRA',
      slug: 'astra',
      version: '5.5.2',
      orientation: 'default',
      scheme: 'astra',
      icon: './assets/icon.png',
      userInterfaceStyle: 'dark',
      ios: {
        supportsTablet: true,
        bundleIdentifier: 'app.astra.mobile',
      },
      android: {
        package: 'app.astra.mobile',
        versionCode: 55502,
        adaptiveIcon: {
          foregroundImage: './assets/android-icon-foreground.png',
          backgroundColor: '#0B0B12',
        },
        predictiveBackGestureEnabled: false,
      },
      web: {
        favicon: './assets/favicon.png',
        bundler: 'metro',
      },
      plugins,
      experiments: {
        typedRoutes: true,
      },
      extra: {
        isTV: IS_TV,
      },
    },
  };
};