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
    [
      'react-native-google-cast',
      {
        androidPlayServicesCastFrameworkVersion: '22.3.1',
        expandedController: true,
      },
    ],
    'react-native-edge-to-edge',
    './plugins/with-dynamic-launcher.js',
    './plugins/with-notifee-service.js',
    './plugins/with-android-notification-icons.js',
    './plugins/with-bootsplash.js',
    [
      'react-native-bootsplash',
      {
        assetsDir: 'assets/bootsplash',
        android: {
          parentTheme: 'EdgeToEdge',
        },
      },
    ],
    [
      'react-native-video',
      {
        enableNotificationControls: true,
        enableBackgroundAudio: true,
        enableAndroidPictureInPicture: true,
        androidExtensions: {
          useExoplayerRtsp: false,
          useExoplayerSmoothStreaming: true,
          useExoplayerHls: true,
          backgroundColor: '#000000',
        },
        launchMode: 'singleTask',
        supportsPictureInPicture: true,
      },
    ],
    [
      'expo-build-properties',
      {
        android: {
          // ByeDPI and WARP run bundled binaries from nativeLibraryDir, so the
          // .so files must be extracted on install.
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
    // hardware features to the Android manifest.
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
      name: 'VEDA',
      slug: 'veda',
      version: '6.0.1',
      orientation: 'default',
      scheme: 'veda',
      icon: './assets/icon_white.png',
      userInterfaceStyle: 'dark',
      ios: {
        supportsTablet: true,
        bundleIdentifier: 'app.veda.mobile',
      },
      android: {
        package: 'app.veda.mobile',
        versionCode: 60100,
        adaptiveIcon: {
          foregroundImage: './assets/icon_white.png',
          backgroundColor: '#000000',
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