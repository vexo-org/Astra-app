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
    [
      'expo-build-properties',
      {
        android: {
          // ByeDPI and WARP run bundled binaries from nativeLibraryDir, so the
          // .so files must be extracted on install (mirrors Vega).
          useLegacyPackaging: true,
          enableProguardInReleaseBuilds: true,
          splits: {
            abi: {
              enable: true,
              reset: false,
              include: ['armeabi-v7a', 'arm64-v8a'],
              universalApk: true,
            },
          },
          buildVariants: {
            release: {
              minifyEnabled: true,
              shrinkResources: true,
              splits: {
                abi: {
                  enable: true,
                  reset: false,
                  include: ['armeabi-v7a', 'arm64-v8a'],
                },
              },
            },
            debug: { minifyEnabled: false, debuggable: true },
          },
        },
      },
    ],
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
      version: '5.6.0',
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
        versionCode: 56600,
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
      runtimeVersion: {
        policy: 'appVersion',
      },
      updates: {
        // Set OTA_UPDATE_URL to your EAS Update endpoint to enable OTA.
        url: process.env.OTA_UPDATE_URL,
        fallbackToCacheTimeout: 0,
      },
      extra: {
        isTV: IS_TV,
      },
    },
  };
};